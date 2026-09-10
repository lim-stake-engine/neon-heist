#!/usr/bin/env node
import { spawn } from "node:child_process";
import { mkdtemp, readFile, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";

const [url, widthText, heightText, output, scenario = "base"] = process.argv.slice(2);
if (!url || !widthText || !heightText || !output) throw new Error("usage: capture_browser.mjs URL WIDTH HEIGHT OUTPUT");
const width = Number(widthText), height = Number(heightText);
const profile = await mkdtemp(join(tmpdir(), "neon-heist-chrome-"));
const chrome = spawn("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome", [
  "--headless=new", "--hide-scrollbars", "--remote-debugging-port=0", `--user-data-dir=${profile}`, "about:blank"
], { stdio: "ignore" });
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
try {
  let port;
  for (let attempt = 0; attempt < 100; attempt += 1) {
    try { port = Number((await readFile(join(profile, "DevToolsActivePort"), "utf8")).split("\n")[0]); break; } catch { await sleep(50); }
  }
  if (!port) throw new Error("Chrome DevTools port unavailable");
  const targets = await (await fetch(`http://127.0.0.1:${port}/json/list`)).json();
  const target = targets.find((candidate) => candidate.type === "page");
  if (!target) throw new Error("Chrome page target unavailable");
  const socket = new WebSocket(target.webSocketDebuggerUrl);
  await new Promise((resolve, reject) => { socket.addEventListener("open", resolve, { once: true }); socket.addEventListener("error", reject, { once: true }); });
  let id = 0; const pending = new Map();
  socket.addEventListener("message", ({ data }) => {
    const message = JSON.parse(String(data)); const waiter = pending.get(message.id);
    if (waiter) { pending.delete(message.id); message.error ? waiter.reject(new Error(message.error.message)) : waiter.resolve(message.result); }
  });
  const send = (method, params = {}) => new Promise((resolve, reject) => {
    const commandId = ++id; pending.set(commandId, { resolve, reject }); socket.send(JSON.stringify({ id: commandId, method, params }));
  });
  await send("Page.enable"); await send("Runtime.enable");
  await send("Emulation.setDeviceMetricsOverride", { width, height, deviceScaleFactor: 1, mobile: width <= 600 });
  await send("Page.navigate", { url });
  let status = "";
  for (let attempt = 0; attempt < 160; attempt += 1) {
    await sleep(100);
    const result = await send("Runtime.evaluate", { expression: "document.querySelector('.status span')?.textContent || ''", returnByValue: true });
    status = result.result.value;
    if (status && !/BOOT|Loading|Загрузка/.test(status)) break;
  }
  if (!status || /BOOT|Loading|Загрузка/.test(status)) throw new Error(`app did not become ready: ${status || "empty"}`);
  if (scenario === "rules" || scenario === "rules-symbols") {
    await send("Runtime.evaluate", { expression: "[...document.querySelectorAll('button')].find((button) => /Rules|Правила/.test(button.textContent))?.click()", userGesture: true });
    for (let attempt = 0; attempt < 100; attempt += 1) {
      await sleep(50);
      const visible = await send("Runtime.evaluate", { expression: "Boolean(document.querySelector('.dialog'))", returnByValue: true });
      if (visible.result.value) break;
    }
    if (scenario === "rules-symbols") {
      await send("Runtime.evaluate", { expression: "document.querySelectorAll('.rule-tabs button')[1]?.click()", userGesture: true });
      await sleep(200);
    }
  } else if (scenario !== "base") {
    await send("Runtime.evaluate", { expression: "localStorage.setItem('neon-heist.tempo','reduced')" });
    await send("Page.reload"); await sleep(700);
    for (let attempt = 0; attempt < 160; attempt += 1) {
      const ready = await send("Runtime.evaluate", { expression: "document.querySelector('.status span')?.textContent || ''", returnByValue: true });
      status = ready.result.value; if (/Ready|Готово/.test(status)) break; await sleep(100);
    }
    const buttonText = scenario === "base-result" ? "Spin" : "Blackout";
    await send("Runtime.evaluate", { expression: `[...document.querySelectorAll('button')].find((button) => (button.textContent + ' ' + (button.getAttribute('aria-label') || '')).includes(${JSON.stringify(buttonText)}))?.click()` });
    if (scenario !== "base-result") {
      await sleep(100);
      await send("Runtime.evaluate", { expression: "[...document.querySelectorAll('button')].find((button) => /Confirm|Подтвердить/.test(button.textContent))?.click()" });
    }
    if (scenario === "bonus-intro") {
      for (let attempt = 0; attempt < 200; attempt += 1) {
        await sleep(100);
        const visible = await send("Runtime.evaluate", { expression: "Boolean(document.querySelector('.bonus-intro'))", returnByValue: true });
        if (visible.result.value) break;
      }
    } else {
    for (let attempt = 0; attempt < 400; attempt += 1) {
      await sleep(100);
      await send("Runtime.evaluate", { expression: "document.querySelector('.bonus-intro button')?.click()", userGesture: true });
      const result = await send("Runtime.evaluate", { expression: "document.querySelector('.status span')?.textContent || ''", returnByValue: true });
      status = result.result.value;
      const state = await send("Runtime.evaluate", { expression: "document.querySelector('main')?.dataset.state || ''", returnByValue: true });
      if (state.result.value === "RESULT") break;
    }
    const finalState = await send("Runtime.evaluate", { expression: "document.querySelector('main')?.dataset.state || ''", returnByValue: true });
    if (finalState.result.value !== "RESULT") {
      const debug = await send("Runtime.evaluate", { expression: "JSON.stringify({status: document.querySelector('.status span')?.textContent, intro: Boolean(document.querySelector('.bonus-intro')), error: document.querySelector('.blocking')?.textContent, readout: document.querySelector('.readout')?.textContent})", returnByValue: true });
      throw new Error(`scenario did not finish: ${status}; ${debug.result.value}`);
    }
    }
  }
  await sleep(400);
  const shot = await send("Page.captureScreenshot", { format: "png", captureBeyondViewport: false, fromSurface: true });
  await writeFile(output, Buffer.from(shot.data, "base64"));
  socket.close();
  process.stdout.write(JSON.stringify({ output, width, height, status, scenario }) + "\n");
} finally {
  chrome.kill("SIGTERM");
  await Promise.race([new Promise((resolve) => chrome.once("exit", resolve)), sleep(2_000)]);
  await rm(profile, { recursive: true, force: true }).catch(() => undefined);
}
