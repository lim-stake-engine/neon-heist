#!/usr/bin/env node
import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { readdir, readFile, stat, writeFile } from "node:fs/promises";
import { relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const output = "release/handoff-manifest.sha256";
const sourceCommit = execFileSync("git", ["rev-parse", "HEAD"], { cwd: root, encoding: "utf8" }).trim();
const tracked = execFileSync("git", ["ls-files", "-z"], { cwd: root })
  .toString("utf8").split("\0").filter((path) => path && path !== output);

async function filesBelow(directory) {
  const result = [];
  for (const entry of await readdir(resolve(root, directory), { withFileTypes: true })) {
    const path = `${directory}/${entry.name}`;
    if (entry.isDirectory()) result.push(...await filesBelow(path));
    else result.push(path);
  }
  return result;
}

const mathManifest = JSON.parse(await readFile(resolve(root, "release/math-artifacts.json"), "utf8"));
const delivered = [
  ...tracked,
  ...await filesBelow("apps/game/dist"),
  ...mathManifest.artifacts.map((item) => `${mathManifest.artifactDirectory}/${item.file}`),
  `${mathManifest.artifactDirectory}/checksums.sha256`,
];
const paths = [...new Set(delivered)].sort();
const lines = [`# sourceCommit ${sourceCommit}`, "# tracked source plus reproduced production and draft math artifacts"];
for (const path of paths) {
  const absolute = resolve(root, path);
  if (!(await stat(absolute)).isFile()) continue;
  const hash = createHash("sha256").update(await readFile(absolute)).digest("hex");
  lines.push(`${hash}  ${relative(root, absolute)}`);
}
await writeFile(resolve(root, output), `${lines.join("\n")}\n`, "utf8");
console.log(JSON.stringify({ status: "PASS", sourceCommit, files: paths.length, output }));
