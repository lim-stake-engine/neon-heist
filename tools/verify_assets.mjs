#!/usr/bin/env node
import { createHash } from "node:crypto";
import { access, readFile, readdir, stat } from "node:fs/promises";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const root = new URL("../", import.meta.url);
const fromRoot = (path) => new URL(path, root);
const digest = async (path) => createHash("sha256").update(await readFile(fromRoot(path))).digest("hex");
const required = ["assetId", "semanticId", "visualVersion", "status", "file", "sha256", "source", "licenseProvenance", "sourceSize", "contentBounds", "pivot", "anchors", "layers", "animationIds"];

const visual = JSON.parse(await readFile(fromRoot("assets/manifest.json"), "utf8"));
const seen = new Set();
for (const asset of visual.assets) {
  for (const key of required) if (!(key in asset)) throw new Error(`ASSET_FIELD_MISSING:${asset.assetId ?? "unknown"}:${key}`);
  if (seen.has(asset.assetId)) throw new Error(`DUPLICATE_ASSET:${asset.assetId}`);
  seen.add(asset.assetId);
  await access(fromRoot(asset.file));
  await access(fromRoot(asset.source));
  if (await digest(asset.file) !== asset.sha256) throw new Error(`ASSET_HASH_MISMATCH:${asset.assetId}`);
  const [width, height] = asset.sourceSize;
  const [x, y, contentWidth, contentHeight] = asset.contentBounds;
  if ([width, height, x, y, contentWidth, contentHeight].some((value) => !Number.isInteger(value) || value < 0)
      || contentWidth < 1 || contentHeight < 1 || x + contentWidth > width || y + contentHeight > height) {
    throw new Error(`ASSET_BOUNDS_INVALID:${asset.assetId}`);
  }
}

const audio = JSON.parse(await readFile(fromRoot("assets/audio/manifest.json"), "utf8"));
const variants = new Set(audio.threeVariantIds);
for (const id of audio.requiredSoundIds) {
  const suffixes = variants.has(id) ? ["_v1", "_v2", "_v3"] : [""];
  for (const suffix of suffixes) for (const extension of ["ogg", "mp3"]) {
    await access(fromRoot(`apps/game/public/assets/audio/${id}${suffix}.${extension}`));
  }
}
for (const track of Object.values(audio.music)) {
  if (await digest(track.browser) !== track.sha256) throw new Error("AUDIO_HASH_MISMATCH:ogg");
  if (await digest(track.fallback) !== track.fallbackSha256) throw new Error("AUDIO_HASH_MISMATCH:mp3");
}

async function directoryBytes(directory) {
  let total = 0;
  for (const entry of await readdir(directory, { withFileTypes: true })) {
    const path = join(directory, entry.name);
    total += entry.isDirectory() ? await directoryBytes(path) : (await stat(path)).size;
  }
  return total;
}

const publicBytes = await directoryBytes(fileURLToPath(fromRoot("apps/game/public")));
if (publicBytes > 25_000_000) throw new Error(`PUBLIC_BUDGET_EXCEEDED:${publicBytes}`);
console.log(JSON.stringify({ status: "PASS", visualAssets: seen.size, audioFormats: audio.browserFormats, publicBytes }));
