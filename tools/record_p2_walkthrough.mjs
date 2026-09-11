#!/usr/bin/env node
import { spawn } from "node:child_process";
import { mkdtemp, mkdir, readFile, rename, rm, stat, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { dirname, join, resolve } from "node:path";

const [url, output = "docs/evidence/art-rescue-v4/video/p2-normal-live.webm"] = process.argv.slice(2);
if (!url) throw new Error("usage: record_p2_walkthrough.mjs URL [OUTPUT]");
const width = 1920, height = 1080, minimumDurationMs = 30_000;
const profile = await mkdtemp(join(tmpdir(), "neon-heist-p2-chrome-"));
const downloads = await mkdtemp(join(tmpdir(), "neon-heist-p2-download-"));
const sleep = (ms) => new Promise((resolveSleep) => setTimeout(resolveSleep, ms));
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", [
  "--headless=new", "--hide-scrollbars", "--autoplay-policy=no-user-gesture-required", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"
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
  const evaluate = async (expression, userGesture = false) => {
    const result = await send("Runtime.evaluate", { expression, returnByValue: true, awaitPromise: true, userGesture });
    if (result.exceptionDetails) throw new Error(result.exceptionDetails.exception?.description ?? "browser evaluation failed");
    return result.result.value;
  };
  const waitFor = async (expression, timeoutMs = 30_000) => {
    const started = Date.now();
    while (Date.now() - started < timeoutMs) { if (await evaluate(expression)) return; await sleep(50); }
    throw new Error(`walkthrough timeout: ${expression}`);
  };

  await send("Page.enable"); await send("Runtime.enable");
  await send("Browser.setDownloadBehavior", { behavior: "allow", downloadPath: downloads, eventsEnabled: true });
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: false });
  await send("Page.navigate", { url });
  await waitFor("document.querySelector('main')?.dataset.state === 'IDLE'");

  const captureInfo = await evaluate(`(async () => {
    const canvas = document.querySelector('.scene canvas');
    const audio = await window.__NEON_HEIST_CAPTURE_AUDIO__?.();
    if (!canvas || !audio) throw new Error('capture streams unavailable');
    const stream = canvas.captureStream(30);
    for (const track of audio.getAudioTracks()) stream.addTrack(track);
    const mimeType = ['video/webm;codecs=vp9,opus','video/webm;codecs=vp8,opus','video/webm'].find((type) => MediaRecorder.isTypeSupported(type));
    if (!mimeType) throw new Error('MediaRecorder WebM unavailable');
    window.__p2Chunks = []; window.__p2FrameTimes = []; window.__p2Recording = true;
    let previous = performance.now();
    const trace = (now) => { window.__p2FrameTimes.push(now - previous); previous = now; if (window.__p2Recording) requestAnimationFrame(trace); };
    requestAnimationFrame(trace);
    const recorder = window.__p2Recorder = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 8_000_000, audioBitsPerSecond: 192_000 });
    recorder.ondataavailable = (event) => { if (event.data.size) window.__p2Chunks.push(event.data); };
    recorder.start(250);
    return { mimeType, videoTracks: stream.getVideoTracks().length, audioTracks: stream.getAudioTracks().length, width: canvas.width, height: canvas.height };
  })()`);
  if (captureInfo.audioTracks < 1 || captureInfo.videoTracks < 1) throw new Error(`invalid capture streams ${JSON.stringify(captureInfo)}`);
  const startedAt = Date.now();

  await evaluate("document.querySelector('button[aria-label=Unmute]')?.click()", true);
  await evaluate("document.querySelector('button.spin')?.click()", true);
  await sleep(100); await waitFor("document.querySelector('main')?.dataset.state === 'RESULT'", 20_000); await sleep(500);
  await evaluate("[...document.querySelectorAll('button')].find((button) => /Buy Blackout|Купить Blackout/.test(button.textContent))?.click()", true);
  await waitFor("Boolean(document.querySelector('.dialog'))");
  await evaluate("[...document.querySelectorAll('.dialog-actions button')].at(-1)?.click()", true);
  await waitFor("Boolean(document.querySelector('.bonus-intro'))", 20_000); await sleep(500);
  await evaluate("document.querySelector('.bonus-intro button')?.click()", true);
  await waitFor("document.querySelector('main')?.dataset.state === 'RESULT'", 45_000);
  while (Date.now() - startedAt < minimumDurationMs) await sleep(100);

  const trace = await evaluate(`new Promise((resolve) => {
    const recorder = window.__p2Recorder;
    recorder.onstop = () => {
      window.__p2Recording = false;
      const blob = new Blob(window.__p2Chunks, { type: recorder.mimeType });
      const link = document.createElement('a'); link.href = URL.createObjectURL(blob); link.download = 'p2-normal-live.webm'; link.click();
      resolve({ frameTimes: window.__p2FrameTimes, durationMs: ${Date.now()} - ${startedAt}, bytes: blob.size, mimeType: recorder.mimeType });
    };
    recorder.stop();
  })`);

  const downloaded = join(downloads, "p2-normal-live.webm");
  for (let attempt = 0; attempt < 200; attempt += 1) { try { if ((await stat(downloaded)).size > 0) break; } catch {} await sleep(50); }
  const absoluteOutput = resolve(output); await mkdir(dirname(absoluteOutput), { recursive: true }); await rename(downloaded, absoluteOutput);
  const tracePath = absoluteOutput.replace(/\.webm$/, "-frametimes.json");
  await writeFile(tracePath, JSON.stringify({ source: "requestAnimationFrame in the recorded real-time browser session", viewport: [width, height], capture: captureInfo, ...trace }, null, 2) + "\n");
  socket.close();
  process.stdout.write(JSON.stringify({ output: absoluteOutput, trace: tracePath, capture: captureInfo, durationSeconds: trace.durationMs / 1000, bytes: trace.bytes }) + "\n");
} finally {
  chrome.kill("SIGTERM"); await Promise.race([new Promise((resolveExit) => chrome.once("exit", resolveExit)), sleep(2_000)]);
  await rm(profile, { recursive: true, force: true }).catch(() => undefined); await rm(downloads, { recursive: true, force: true }).catch(() => undefined);
}
