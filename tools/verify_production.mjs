#!/usr/bin/env node
import { readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const dist = fileURLToPath(new URL("../apps/game/dist", import.meta.url));
const forbidden = ["LocalRoundPort", "fixture-v1", "fixture-purchase-9002", "fixture-retrigger-9005", "fixture-natural3-9105", "demoBaseBooks", "__FIXTURE_BUILD__"];
let bytes = 0;
let files = 0;

async function inspect(directory) {
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    if (entry.isDirectory()) { await inspect(path); continue; }
    const size = (await stat(path)).size;
    bytes += size;
    files += 1;
    if (/\.(?:html|js|css|json|txt|svg)$/.test(entry.name)) {
      const content = await readFile(path, "utf8");
      for (const token of forbidden) if (content.includes(token)) throw new Error(`PRODUCTION_FIXTURE_LEAK:${token}:${path}`);
    }
  }
}

await inspect(dist);
if (bytes > 25_000_000) throw new Error(`PRODUCTION_BUDGET_EXCEEDED:${bytes}`);
console.log(JSON.stringify({ status: "PASS", files, bytes, forbiddenTokens: forbidden.length }));
