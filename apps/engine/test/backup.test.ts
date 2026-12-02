import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import { latestSnapshot, localCaptureFiles, pendingFiles, snapshotName, snapshotsToRemove } from "../src/backup.ts";
import { bucketConfig, canonicalQuery, createBucket, parseList, signRequest } from "../src/s3.ts";

const scratch = mkdtempSync(join(tmpdir(), "atlas-backup-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

describe("S3 signing", () => {
  it("matches the GET Object example published by AWS", () => {
    const headers = signRequest(
      {
        method: "GET",
        host: "examplebucket.s3.amazonaws.com",
        path: "/test.txt",
        query: "",
        headers: { Range: "bytes=0-9" },
        payloadHash: "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855",
        now: new Date("2013-05-24T00:00:00Z"),
      },
      { region: "us-east-1", accessKeyId: "AKIAIOSFODNN7EXAMPLE", secretAccessKey: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY" },
    );
    assert.equal(
      headers.authorization,
      "AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20130524/us-east-1/s3/aws4_request, SignedHeaders=host;range;x-amz-content-sha256;x-amz-date, Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41",
    );
  });

  it("sorts and encodes the query the way S3 expects", () => {
    assert.equal(canonicalQuery({ prefix: "moments/", "list-type": "2", "continuation-token": "a+b/c=" }), "continuation-token=a%2Bb%2Fc%3D&list-type=2&prefix=moments%2F");
  });

  it("reads the bucket settings only when all of them are present", () => {
    assert.equal(bucketConfig({ BUCKET: "b", ACCESS_KEY_ID: "k" }), null);
    assert.deepEqual(bucketConfig({ BUCKET: "b", ACCESS_KEY_ID: "k", SECRET_ACCESS_KEY: "s", ENDPOINT: "https://t3.storageapi.dev/" }), {
      endpoint: "https://t3.storageapi.dev",
      bucket: "b",
      region: "auto",
      accessKeyId: "k",
      secretAccessKey: "s",
      pathStyle: false,
    });
  });
});

describe("the bucket client", () => {
  const xml = `<ListBucketResult><IsTruncated>true</IsTruncated><Contents><Key>captures/2026-12-02/a&amp;b.json.gz</Key><Size>120</Size></Contents><Contents><Key>captures/2026-12-02/index.jsonl</Key><Size>9</Size></Contents><NextContinuationToken>next&amp;1</NextContinuationToken></ListBucketResult>`;

  it("reads a listing page, with escaped keys and the next token", () => {
    assert.deepEqual(parseList(xml), {
      objects: [
        { key: "captures/2026-12-02/a&b.json.gz", size: 120 },
        { key: "captures/2026-12-02/index.jsonl", size: 9 },
      ],
      next: "next&1",
    });
    assert.equal(parseList("<ListBucketResult><IsTruncated>false</IsTruncated></ListBucketResult>").next, null);
  });

  it("puts, gets, lists across pages and removes through signed requests", async () => {
    const store = new Map<string, Uint8Array>();
    const seen: string[] = [];
    const fetcher = async (url: URL, init: RequestInit) => {
      const headers = init.headers as Record<string, string>;
      assert.match(headers.authorization!, /^AWS4-HMAC-SHA256 Credential=key\/\d{8}\/auto\/s3\/aws4_request, SignedHeaders=/);
      seen.push(`${init.method} ${url.host}${url.pathname}`);
      const key = decodeURIComponent(url.pathname.slice(1));
      if (init.method === "PUT") store.set(key, new Uint8Array(init.body as Buffer));
      if (init.method === "DELETE") store.delete(key);
      if (init.method === "GET" && url.searchParams.get("list-type") === "2") {
        const keys = [...store.keys()].filter((name) => name.startsWith(url.searchParams.get("prefix") ?? "")).sort();
        const start = Number(url.searchParams.get("continuation-token") ?? 0);
        const page = keys.slice(start, start + 2);
        const more = start + 2 < keys.length;
        const body = `<ListBucketResult><IsTruncated>${more}</IsTruncated>${page.map((name) => `<Contents><Key>${name}</Key><Size>${store.get(name)!.length}</Size></Contents>`).join("")}${more ? `<NextContinuationToken>${start + 2}</NextContinuationToken>` : ""}</ListBucketResult>`;
        return new Response(body);
      }
      if (init.method === "GET") return store.has(key) ? new Response(Buffer.from(store.get(key)!)) : new Response("", { status: 404 });
      return new Response("");
    };
    const bucket = createBucket({ endpoint: "https://t3.storageapi.dev", bucket: "atlas-bk", region: "auto", accessKeyId: "key", secretAccessKey: "secret", pathStyle: false }, fetcher);
    for (const name of ["captures/a", "captures/b", "captures/c", "moments/x"]) await bucket.put(name, new TextEncoder().encode(name));
    assert.deepEqual((await bucket.list("captures/")).map((object) => object.key), ["captures/a", "captures/b", "captures/c"]);
    assert.equal(new TextDecoder().decode((await bucket.get("moments/x"))!), "moments/x");
    assert.equal(await bucket.get("moments/none"), null);
    await bucket.remove("captures/b");
    assert.deepEqual((await bucket.list("captures/")).map((object) => object.key), ["captures/a", "captures/c"]);
    assert.ok(seen.every((line) => line.includes("atlas-bk.t3.storageapi.dev/")));
  });
});

describe("what a backup sends and keeps", () => {
  it("sends new files and files that grew, like the index of the current day", async () => {
    const dataDir = join(scratch, "data");
    await mkdir(join(dataDir, "captures", "2026-12-01"), { recursive: true });
    await mkdir(join(dataDir, "captures", "2026-12-02"), { recursive: true });
    await writeFile(join(dataDir, "captures", "2026-12-01", "index.jsonl"), "one\n");
    await writeFile(join(dataDir, "captures", "2026-12-02", "index.jsonl"), "one\ntwo\n");
    await writeFile(join(dataDir, "captures", "2026-12-02", "1-usgs-all_day.json.gz"), "gz");
    await writeFile(join(dataDir, "captures", "2026-12-02", "2-usgs-all_day.json.gz.part"), "half");
    const local = await localCaptureFiles(dataDir);
    assert.deepEqual([...local.keys()], ["2026-12-01/index.jsonl", "2026-12-02/1-usgs-all_day.json.gz", "2026-12-02/index.jsonl"]);
    assert.deepEqual(pendingFiles(local, { "2026-12-01/index.jsonl": 4, "2026-12-02/index.jsonl": 4 }), ["2026-12-02/1-usgs-all_day.json.gz", "2026-12-02/index.jsonl"]);
  });

  it("names snapshots by UTC minute and keeps the 14 most recent", () => {
    assert.equal(snapshotName(Date.UTC(2026, 11, 2, 17, 5)), "moments/2026-12-02T1705.json.gz");
    const keys = Array.from({ length: 16 }, (_, day) => snapshotName(Date.UTC(2026, 11, day + 1, 4)));
    assert.deepEqual(snapshotsToRemove([...keys].reverse()), keys.slice(0, 2));
    assert.equal(latestSnapshot([...keys, "captures/x"]), keys[15]);
    assert.equal(latestSnapshot([]), null);
  });
});
