import { createHash, createHmac } from "node:crypto";

export interface BucketConfig {
  endpoint: string;
  bucket: string;
  region: string;
  accessKeyId: string;
  secretAccessKey: string;
  pathStyle: boolean;
}

export interface BucketObject {
  key: string;
  size: number;
}

export interface Bucket {
  put(key: string, body: Uint8Array, contentType?: string): Promise<void>;
  get(key: string): Promise<Uint8Array | null>;
  list(prefix: string): Promise<BucketObject[]>;
  remove(key: string): Promise<void>;
}

type Fetcher = (url: URL, init: RequestInit) => Promise<Response>;

export function bucketConfig(env: NodeJS.ProcessEnv = process.env): BucketConfig | null {
  const { BUCKET, ACCESS_KEY_ID, SECRET_ACCESS_KEY, ENDPOINT } = env;
  if (!BUCKET || !ACCESS_KEY_ID || !SECRET_ACCESS_KEY || !ENDPOINT) return null;
  return { endpoint: ENDPOINT.replace(/\/+$/, ""), bucket: BUCKET, region: env.REGION || "auto", accessKeyId: ACCESS_KEY_ID, secretAccessKey: SECRET_ACCESS_KEY, pathStyle: env.BUCKET_PATH_STYLE === "1" };
}

const sha256 = (data: string | Uint8Array) => createHash("sha256").update(data).digest("hex");
const hmac = (key: string | Buffer, data: string) => createHmac("sha256", key).update(data).digest();
export const encodeS3 = (value: string) => encodeURIComponent(value).replace(/[!'()*]/g, (char) => `%${char.charCodeAt(0).toString(16).toUpperCase()}`);
const encodePath = (key: string) => key.split("/").map(encodeS3).join("/");

export function canonicalQuery(params: Record<string, string>): string {
  return Object.entries(params)
    .map(([name, value]) => [encodeS3(name), encodeS3(value)] as const)
    .sort(([a, av], [b, bv]) => (a === b ? (av < bv ? -1 : 1) : a < b ? -1 : 1))
    .map(([name, value]) => `${name}=${value}`)
    .join("&");
}

export function signRequest(request: { method: string; host: string; path: string; query: string; headers: Record<string, string>; payloadHash: string; now: Date }, config: Pick<BucketConfig, "region" | "accessKeyId" | "secretAccessKey">): Record<string, string> {
  const amzDate = request.now.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
  const day = amzDate.slice(0, 8);
  const headers: Record<string, string> = { host: request.host, "x-amz-content-sha256": request.payloadHash, "x-amz-date": amzDate };
  for (const [name, value] of Object.entries(request.headers)) headers[name.toLowerCase()] = value;
  const names = Object.keys(headers).sort();
  const canonicalHeaders = names.map((name) => `${name}:${headers[name]!.trim().replace(/\s+/g, " ")}\n`).join("");
  const signedHeaders = names.join(";");
  const canonical = [request.method, request.path, request.query, canonicalHeaders, signedHeaders, request.payloadHash].join("\n");
  const scope = `${day}/${config.region}/s3/aws4_request`;
  const toSign = ["AWS4-HMAC-SHA256", amzDate, scope, sha256(canonical)].join("\n");
  const key = hmac(hmac(hmac(hmac(`AWS4${config.secretAccessKey}`, day), config.region), "s3"), "aws4_request");
  const signature = createHmac("sha256", key).update(toSign).digest("hex");
  const { host: _host, ...rest } = headers;
  return { ...rest, authorization: `AWS4-HMAC-SHA256 Credential=${config.accessKeyId}/${scope}, SignedHeaders=${signedHeaders}, Signature=${signature}` };
}

const unescapeXml = (text: string) => text.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, "&");

export function parseList(xml: string): { objects: BucketObject[]; next: string | null } {
  const objects: BucketObject[] = [];
  for (const match of xml.matchAll(/<Contents>([\s\S]*?)<\/Contents>/g)) {
    const key = /<Key>([\s\S]*?)<\/Key>/.exec(match[1]!)?.[1];
    const size = /<Size>(\d+)<\/Size>/.exec(match[1]!)?.[1];
    if (key !== undefined) objects.push({ key: unescapeXml(key), size: Number(size ?? 0) });
  }
  const truncated = /<IsTruncated>true<\/IsTruncated>/.test(xml);
  const next = /<NextContinuationToken>([\s\S]*?)<\/NextContinuationToken>/.exec(xml)?.[1];
  return { objects, next: truncated && next ? unescapeXml(next) : null };
}

export function createBucket(config: BucketConfig, fetcher: Fetcher = (url, init) => fetch(url, init)): Bucket {
  const base = new URL(config.endpoint);
  const host = config.pathStyle ? base.host : `${config.bucket}.${base.host}`;
  const pathFor = (key: string) => (config.pathStyle ? (key ? `/${config.bucket}/${encodePath(key)}` : `/${config.bucket}`) : `/${encodePath(key)}`);

  async function send(method: string, key: string, options: { body?: Uint8Array; params?: Record<string, string>; contentType?: string } = {}) {
    const path = pathFor(key);
    const query = options.params ? canonicalQuery(options.params) : "";
    const body = options.body ?? new Uint8Array();
    const extra: Record<string, string> = options.contentType ? { "content-type": options.contentType } : {};
    const headers = signRequest({ method, host, path, query, headers: extra, payloadHash: sha256(body), now: new Date() }, config);
    const url = new URL(`${base.protocol}//${host}${path}${query ? `?${query}` : ""}`);
    return fetcher(url, { method, headers, body: options.body ? Buffer.from(body) : undefined, signal: AbortSignal.timeout(120_000) });
  }

  const fail = async (what: string, response: Response) => new Error(`${what}: HTTP ${response.status} ${(await response.text()).slice(0, 200)}`);

  return {
    async put(key, body, contentType = "application/octet-stream") {
      const response = await send("PUT", key, { body, contentType });
      if (!response.ok) throw await fail(`put ${key}`, response);
      await response.arrayBuffer();
    },
    async get(key) {
      const response = await send("GET", key);
      if (response.status === 404) return null;
      if (!response.ok) throw await fail(`get ${key}`, response);
      return new Uint8Array(await response.arrayBuffer());
    },
    async list(prefix) {
      const objects: BucketObject[] = [];
      let token: string | null = null;
      do {
        const params: Record<string, string> = { "list-type": "2", prefix };
        if (token) params["continuation-token"] = token;
        const response = await send("GET", "", { params });
        if (!response.ok) throw await fail(`list ${prefix}`, response);
        const page = parseList(await response.text());
        objects.push(...page.objects);
        token = page.next;
      } while (token);
      return objects;
    },
    async remove(key) {
      const response = await send("DELETE", key);
      if (!response.ok && response.status !== 404) throw await fail(`delete ${key}`, response);
      await response.arrayBuffer();
    },
  };
}
