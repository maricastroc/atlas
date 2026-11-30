import { spawn, execFileSync, type ChildProcess } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";

export const CHROME = process.env.CHROME_PATH ?? "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

export interface LaunchOptions {
  width: number;
  height: number;
  uncapped: boolean;
}

type Pending = { resolve: (value: unknown) => void; reject: (error: Error) => void };

export class Cdp {
  private id = 0;
  private pending = new Map<number, Pending>();
  socket: WebSocket;

  private constructor(socket: WebSocket) {
    this.socket = socket;
    socket.addEventListener("message", (event) => {
      const message = JSON.parse(String(event.data));
      if (message.id && this.pending.has(message.id)) {
        const { resolve, reject } = this.pending.get(message.id)!;
        this.pending.delete(message.id);
        if (message.error) reject(new Error(message.error.message));
        else resolve(message.result);
      }
    });
  }

  static connect(url: string): Promise<Cdp> {
    return new Promise((resolve, reject) => {
      const socket = new WebSocket(url);
      socket.addEventListener("open", () => resolve(new Cdp(socket)));
      socket.addEventListener("error", () => reject(new Error(`CDP connection failed: ${url}`)));
    });
  }

  send<T = any>(method: string, params: Record<string, unknown> = {}): Promise<T> {
    const id = ++this.id;
    this.socket.send(JSON.stringify({ id, method, params }));
    return new Promise((resolve, reject) => {
      const timer = setTimeout(() => {
        this.pending.delete(id);
        reject(new Error(`CDP timeout: ${method}`));
      }, 30_000);
      this.pending.set(id, {
        resolve: (value) => {
          clearTimeout(timer);
          (resolve as (v: unknown) => void)(value);
        },
        reject: (error) => {
          clearTimeout(timer);
          reject(error);
        },
      });
    });
  }

  async evaluate<T = any>(expression: string): Promise<T> {
    const result = await this.send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true });
    return result.result?.value as T;
  }

  close() {
    this.socket.close();
  }
}

export interface Browser {
  page: Cdp;
  version: Record<string, string>;
  profile: string;
  process: ChildProcess;
  processMemory(): Promise<{ browserMB: number; rendererMB: number; gpuMB: number }>;
  close(): Promise<void>;
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export async function launch(options: LaunchOptions): Promise<Browser> {
  if (!existsSync(CHROME)) throw new Error(`Chrome not found at ${CHROME}`);
  const profile = mkdtempSync(join(tmpdir(), "atlas-bench-"));
  const args = [
    `--user-data-dir=${profile}`,
    "--remote-debugging-port=0",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
    "--disable-component-update",
    "--disable-sync",
    "--disable-background-networking",
    "--disable-background-timer-throttling",
    "--disable-renderer-backgrounding",
    "--disable-backgrounding-occluded-windows",
    "--enable-precise-memory-info",
    `--window-size=${options.width},${options.height}`,
    "--window-position=20,20",
    ...(options.uncapped ? ["--disable-gpu-vsync", "--disable-frame-rate-limit"] : []),
    "--app=about:blank",
  ];
  const child = spawn(CHROME, args, { stdio: "ignore" });
  const portFile = join(profile, "DevToolsActivePort");
  for (let i = 0; i < 100 && !existsSync(portFile); i++) await sleep(100);
  const [port] = readFileSync(portFile, "utf8").split("\n");
  let targets: { type: string; webSocketDebuggerUrl: string }[] = [];
  for (let i = 0; i < 50; i++) {
    targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
    if (targets.some((t) => t.type === "page")) break;
    await sleep(100);
  }
  const version = await (await fetch(`http://127.0.0.1:${port}/json/version`)).json();
  const browserSocket = await Cdp.connect(version.webSocketDebuggerUrl);
  const page = await Cdp.connect(targets.find((t) => t.type === "page")!.webSocketDebuggerUrl);
  await page.send("Page.enable");
  await page.send("Runtime.enable");
  await page.send("Performance.enable");

  return {
    page,
    version,
    profile,
    process: child,
    async processMemory() {
      const info = await browserSocket.send<{ processInfo: { type: string; id: number }[] }>("SystemInfo.getProcessInfo");
      const rss = (pid: number) => {
        try {
          return Number(execFileSync("ps", ["-o", "rss=", "-p", String(pid)]).toString().trim()) / 1024;
        } catch {
          return 0;
        }
      };
      const sum = (type: string) => info.processInfo.filter((p) => p.type === type).reduce((total, p) => total + rss(p.id), 0);
      return { browserMB: Math.round(sum("browser")), rendererMB: Math.round(sum("renderer")), gpuMB: Math.round(sum("GPU")) };
    },
    async close() {
      try {
        await browserSocket.send("Browser.close");
      } catch {}
      browserSocket.close();
      page.close();
      await sleep(500);
      child.kill();
      rmSync(profile, { recursive: true, force: true });
    },
  };
}

export async function waitFor<T>(check: () => Promise<T | null | undefined | false>, timeoutMs: number, intervalMs = 500): Promise<T | null> {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    const value = await check().catch(() => null);
    if (value) return value;
    await sleep(intervalMs);
  }
  return null;
}
