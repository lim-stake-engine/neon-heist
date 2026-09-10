#!/usr/bin/env node
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const [url, output = "docs/evidence/remediation/video/r5-normal-walkthrough.mp4"] = process.argv.slice(2);
if (!url) throw new Error("usage: record_walkthrough.mjs URL [OUTPUT]");
const width = 1366, height = 768, fps = 10;
const profile = await mkdtemp(join(tmpdir(), "neon-heist-video-chrome-"));
const frames = await mkdtemp(join(tmpdir(), "neon-heist-video-frames-"));
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", [
  "--headless=new", "--hide-scrollbars", "--mute-audio", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"
], { stdio: "ignore" });

try {
  let port;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try { port = Number((await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]); break; } catch { await sleep(50); }
  }
  if (!port) throw new Error("Chrome DevTools port unavailable");
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = targets.find((candidate) => candidate.type === "page");
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolveOpen, reject) => { socket.addEventListener("open", resolveOpen, { once: true }); socket.addEventListener("error", reject, { once: true }); });
  let commandId = 0;
  const pending = new Map();
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(String(data)), waiter = pending.get(message.id);
    if (waiter) { pending.delete(message.id); message.error ? waiter.reject(new Error(message.error.message)) : waiter.resolve(message.result); }
  });
  const send = (method, params = {}) => new Promise((resolveSend, reject) => {
    const id = ++commandId; pending.set(id, { resolve: resolveSend, reject }); socket.send(JSON.stringify({ id, method, params }));
  });
  const evaluate = async (expression, userGesture = false) => (await send("Runtime.evaluate", { expression, returnByValue: true, userGesture })).result.value;
  const waitFor = async (expression, timeoutMs = 30_000) => {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) { if (await evaluate(expression)) return; await sleep(50); }
    throw new Error(`walkthrough timeout: ${expression}`);
  };

  await send("Page.enable"); await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url });
  await waitFor("document.querySelector('main')?.dataset.state === 'IDLE'");

  let recording = true, frameIndex = 0;
  const startedAt = Date.now();
  const capture = (async () => {
    while (recording) {
      const targetAt = startedAt + frameIndex * (1000 / fps);
      const delay = targetAt - Date.now(); if (delay > 0) await sleep(delay);
      const shot = await send("Page.captureScreenshot", { format: "jpeg", quality: 84, captureBeyondViewport: false, fromSurface: true });
      await writeFile(join(frames, `frame-${String(frameIndex).padStart(5, "0")}.jpg`), Buffer.from(shot.data, "base64"));
      frameIndex += 1;
    }
  })();

  for (let round = 0; round < 6; round += 1) {
    await evaluate("[...document.querySelectorAll('button')].find((button) => /Spin|Вращать/.test((button.getAttribute('aria-label') || '') + button.textContent))?.click()", true);
    await sleep(100);
    await waitFor("document.querySelector('main')?.dataset.state === 'RESULT'", 20_000);
    await sleep(250);
  }
  await evaluate("[...document.querySelectorAll('button')].find((button) => /Buy Blackout|Купить Blackout/.test(button.textContent))?.click()", true);
  await waitFor("Boolean(document.querySelector('.dialog'))");
  await evaluate("[...document.querySelectorAll('.dialog-actions button')].at(-1)?.click()", true);
  await waitFor("Boolean(document.querySelector('.bonus-intro'))", 20_000);
  await sleep(500);
  await evaluate("document.querySelector('.bonus-intro button')?.click()", true);
  await waitFor("document.querySelector('main')?.dataset.state === 'RESULT'", 30_000);
  while (Date.now() - startedAt < 30_000) await sleep(250);
  await sleep(750);
  recording = false;
  await capture;
  socket.close();

  const absoluteOutput = resolve(output);
  await mkdir(dirname(absoluteOutput), { recursive: true });
  const ffmpeg = spawn("/opt/homebrew/bin/ffmpeg", ["-hide_banner", "-loglevel", "error", "-y", "-framerate", String(fps), "-i", join(frames, "frame-%05d.jpg"), "-c:v", "libx264", "-preset", "medium", "-crf", "20", "-pix_fmt", "yuv420p", "-movflags", "+faststart", absoluteOutput], { stdio: "inherit" });
  const exitCode = await new Promise((resolveExit) => ffmpeg.once("exit", resolveExit));
  if (exitCode !== 0) throw new Error(`ffmpeg exited ${exitCode}`);
  process.stdout.write(JSON.stringify({ output: absoluteOutput, width, height, fps, frames: frameIndex, durationSeconds: frameIndex / fps }) + "\n");
} finally {
  chrome.kill("SIGTERM");
  await Promise.race([new Promise((resolveExit) => chrome.once("exit", resolveExit)), sleep(2_000)]);
  await rm(profile, { recursive: true, force: true }).catch(() => undefined);
  await rm(frames, { recursive: true, force: true }).catch(() => undefined);
}
