import assert from "node:assert/strict";
import { mkdtempSync, rmSync } from "node:fs";
import { mkdir, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import { after, describe, it } from "node:test";
import type { AddressInfo } from "node:net";
import type { Db } from "../src/db.ts";
import { catalogPath, catalogTo, seedCatalog } from "../src/history-catalog.ts";
import { OPEN_PATHS, serve } from "../src/http.ts";

const scratch = mkdtempSync(join(tmpdir(), "atlas-hosting-"));
after(() => rmSync(scratch, { recursive: true, force: true }));

async function catalogIn(dir: string, to: string) {
  await mkdir(join(dir, "usgs"), { recursive: true });
  await writeFile(catalogPath(dir), gzipSync(JSON.stringify({ to, rows: [] })));
}

describe("the catalog on a volume", () => {
  it("copies the repository catalog into an empty volume", async () => {
    const repo = join(scratch, "repo-a");
    const volume = join(scratch, "volume-a");
    await catalogIn(repo, "2026-11-30");
    assert.equal(await seedCatalog(repo, volume), "copied");
    assert.equal(await catalogTo(volume), Date.parse("2026-11-30"));
  });

  it("keeps a newer catalog the engine already refreshed on the volume", async () => {
    const repo = join(scratch, "repo-b");
    const volume = join(scratch, "volume-b");
    await catalogIn(repo, "2026-11-30");
    await catalogIn(volume, "2027-01-02");
    assert.equal(await seedCatalog(repo, volume), "kept");
    assert.equal(await catalogTo(volume), Date.parse("2027-01-02"));
  });

  it("replaces an older catalog when the repository brings a newer one", async () => {
    const repo = join(scratch, "repo-c");
    const volume = join(scratch, "volume-c");
    await catalogIn(repo, "2027-03-01");
    await catalogIn(volume, "2027-01-02");
    assert.equal(await seedCatalog(repo, volume), "copied");
    assert.equal(await catalogTo(volume), Date.parse("2027-03-01"));
  });

  it("does nothing when the catalog lives in the repository", async () => {
    assert.equal(await seedCatalog(join(scratch, "repo-a"), join(scratch, "repo-a")), "same");
  });
});

describe("routes open without the key", () => {
  const start = async (query: () => Promise<unknown>) => {
    const server = serve({ query } as unknown as Db, 0, "secret");
    await new Promise<void>((resolve) => server.once("listening", () => resolve()));
    const { port } = server.address() as AddressInfo;
    return { server, get: (path: string) => fetch(`http://127.0.0.1:${port}${path}`) };
  };

  it("answers the liveness check and the health page without the key, and nothing else", async () => {
    assert.deepEqual([...OPEN_PATHS].sort(), ["/health", "/live"]);
    const { server, get } = await start(async () => ({ rows: [] }));
    try {
      assert.equal((await get("/live")).status, 200);
      assert.notEqual((await get("/health")).status, 401);
      assert.equal((await get("/now")).status, 401);
      assert.equal((await get("/status")).status, 401);
    } finally {
      server.close();
    }
  });

  it("reports the engine as not alive when the database does not answer", async () => {
    const { server, get } = await start(async () => {
      throw new Error("database down");
    });
    try {
      const response = await get("/live");
      assert.equal(response.status, 503);
      assert.deepEqual(await response.json(), { ok: false });
    } finally {
      server.close();
    }
  });
});
