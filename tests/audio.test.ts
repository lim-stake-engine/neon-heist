import { describe, expect, it } from "vitest";
import { AudioDirector, selectAudioExtension, type AudioRuntime } from "../apps/game/src/audio";

class FakeAudio {
  src: string;
  loop = false;
  muted = false;
  volume = 1;
  currentTime = 0;
  paused = true;
  loadCalls = 0;
  playCalls = 0;
  private listeners = new Map<string, Set<() => void>>();
  constructor(src = "") { this.src = src; }
  canPlayType(mime: string): CanPlayTypeResult { return mime === "audio/mpeg" ? "probably" : ""; }
  async play(): Promise<void> { this.paused = false; this.playCalls += 1; }
  pause(): void { this.paused = true; }
  load(): void { this.loadCalls += 1; }
  removeAttribute(name: string): void { if (name === "src") this.src = ""; }
  addEventListener(type: string, listener: () => void): void {
    const listeners = this.listeners.get(type) ?? new Set(); listeners.add(listener); this.listeners.set(type, listeners);
  }
  dispatch(type: string): void { for (const listener of this.listeners.get(type) ?? []) listener(); }
}

function fakeRuntime() {
  let hidden = false;
  const listeners = new Set<() => void>();
  const created: FakeAudio[] = [];
  const runtime = {
    document: {
      get hidden() { return hidden; },
      addEventListener: (_type: string, listener: () => void) => listeners.add(listener),
      removeEventListener: (_type: string, listener: () => void) => listeners.delete(listener),
      createElement: () => new FakeAudio()
    },
    create: (src: string) => { const audio = new FakeAudio(src); created.push(audio); return audio; }
  } as unknown as AudioRuntime;
  return {
    runtime, created,
    visibility(value: boolean) { hidden = value; for (const listener of listeners) listener(); }
  };
}

describe("AudioDirector", () => {
  it("prefers OGG, falls back to MP3, and disables unsupported playback", () => {
    expect(selectAudioExtension((mime) => mime.startsWith("audio/ogg") ? "probably" : "")).toBe("ogg");
    expect(selectAudioExtension((mime) => mime === "audio/mpeg" ? "maybe" : "")).toBe("mp3");
    expect(selectAudioExtension(() => "")).toBeNull();
  });

  it("cleans hidden voices and resumes both active music stems", async () => {
    const fake = fakeRuntime();
    const director = new AudioDirector(fake.runtime);
    await director.setMuted(false);
    await director.setBlackout(true);
    director.play("reel_start");
    const [base, blackout, voice] = fake.created;
    expect(base.src.endsWith(".mp3")).toBe(true);
    expect(blackout.playCalls).toBe(1);
    expect(voice.paused).toBe(false);

    fake.visibility(true);
    expect(voice.paused).toBe(true);
    expect(voice.src).toBe("");
    expect(voice.loadCalls).toBe(1);

    fake.visibility(false);
    await Promise.resolve();
    await Promise.resolve();
    expect(base.playCalls).toBe(2);
    expect(blackout.playCalls).toBe(2);
  });

  it("releases ended voices so saturation cannot leak", async () => {
    const fake = fakeRuntime();
    const director = new AudioDirector(fake.runtime);
    await director.setMuted(false);
    for (let index = 0; index < 16; index += 1) director.play("reel_start", index);
    director.play("retrigger");
    expect(fake.created).toHaveLength(18);
    fake.created[2].dispatch("ended");
    director.play("retrigger");
    expect(fake.created).toHaveLength(19);
  });
});
