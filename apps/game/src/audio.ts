export type SoundId = "ui_click"|"ui_cancel"|"reel_start"|"reel_stop"|"key_land"|"vault_open"|"vault_upgrade"|"circuit_join"|"scatter_collect"|"blackout_enter"|"retrigger"|"payout_tick"|"payout_small"|"big_end"|"mega_end"|"epic_end"|"cap_end"|"network_notice";

export type AudioExtension = "ogg" | "mp3";

export interface AudioRuntime {
  readonly document: Pick<Document, "hidden" | "addEventListener" | "removeEventListener" | "createElement">;
  create(src: string): HTMLAudioElement;
}

const variantCounts: Partial<Record<SoundId, number>> = { ui_click: 3, reel_stop: 3, key_land: 3, payout_tick: 3 };

export function selectAudioExtension(canPlayType: (mime: string) => string): AudioExtension | null {
  if (canPlayType('audio/ogg; codecs="vorbis"')) return "ogg";
  if (canPlayType("audio/mpeg")) return "mp3";
  return null;
}

function browserRuntime(): AudioRuntime {
  return { document, create: (src) => new Audio(src) };
}

export class AudioDirector {
  private readonly runtime: AudioRuntime;
  private readonly extension: AudioExtension | null;
  private readonly base: HTMLAudioElement;
  private readonly blackout: HTMLAudioElement;
  private readonly voices = new Set<HTMLAudioElement>();
  private muted = true;
  private blackoutActive = false;
  private effectsVolume = .62;
  private captureContext?: AudioContext;
  private captureDestination?: MediaStreamAudioDestinationNode;
  private capturedElements = new WeakSet<HTMLAudioElement>();

  constructor(runtime: AudioRuntime = browserRuntime()) {
    this.runtime = runtime;
    const probe = runtime.document.createElement("audio");
    this.extension = selectAudioExtension((mime) => probe.canPlayType(mime));
    const fallbackExtension = this.extension ?? "mp3";
    this.base = runtime.create(`/assets/audio/music_base_98bpm.${fallbackExtension}`);
    this.blackout = runtime.create(`/assets/audio/music_blackout_stem_98bpm.${fallbackExtension}`);
    this.base.loop = this.blackout.loop = true;
    this.base.volume = .24;
    this.blackout.volume = .16;
    runtime.document.addEventListener("visibilitychange", this.onVisibility);
  }

  async setMuted(value: boolean): Promise<void> {
    this.muted = value;
    this.base.muted = value;
    this.blackout.muted = value;
    for (const voice of this.voices) voice.muted = value;
    if (value) {
      this.base.pause();
      this.blackout.pause();
      this.clearVoices();
      return;
    }
    await this.resumeMusic();
  }

  async setBlackout(active: boolean): Promise<void> {
    this.blackoutActive = active;
    if (!active) {
      this.blackout.pause();
      return;
    }
    this.syncBlackout();
    if (this.canPlay()) await this.safePlay(this.blackout);
  }

  setVolumes(music: number, effects: number): void {
    this.base.volume = Math.max(0, Math.min(1, music));
    this.blackout.volume = Math.max(0, Math.min(1, music * .67));
    this.effectsVolume = Math.max(0, Math.min(1, effects));
  }

  play(id: SoundId, decorativeSeed = 0): void {
    if (!this.canPlay() || this.voices.size >= 16) return;
    const count = variantCounts[id] ?? 1;
    const variant = count > 1 ? `_v${Math.abs(decorativeSeed) % count + 1}` : "";
    const voice = this.runtime.create(`/assets/audio/${id}${variant}.${this.extension}`);
    this.routeToCapture(voice);
    voice.volume = this.effectsVolume * (id.startsWith("ui_") ? .72 : 1);
    this.voices.add(voice);
    const release = () => this.releaseVoice(voice);
    voice.addEventListener("ended", release, { once: true });
    voice.addEventListener("error", release, { once: true });
    voice.addEventListener("abort", release, { once: true });
    void voice.play().catch(release);
  }

  async createCaptureStream(): Promise<MediaStream | null> {
    if (typeof AudioContext === "undefined") return null;
    this.captureContext ??= new AudioContext();
    this.captureDestination ??= this.captureContext.createMediaStreamDestination();
    this.routeToCapture(this.base); this.routeToCapture(this.blackout);
    await this.captureContext.resume();
    return this.captureDestination.stream;
  }

  private routeToCapture(element: HTMLAudioElement): void {
    if (!this.captureContext || !this.captureDestination || this.capturedElements.has(element)) return;
    const source = this.captureContext.createMediaElementSource(element);
    source.connect(this.captureContext.destination); source.connect(this.captureDestination);
    this.capturedElements.add(element);
  }

  private canPlay(): boolean {
    return this.extension !== null && !this.muted && !this.runtime.document.hidden;
  }

  private syncBlackout(): void {
    if (Math.abs(this.blackout.currentTime - this.base.currentTime) > .08) {
      this.blackout.currentTime = this.base.currentTime;
    }
  }

  private async safePlay(track: HTMLAudioElement): Promise<void> {
    try { await track.play(); } catch { /* gesture and codec failures never block the round */ }
  }

  private async resumeMusic(): Promise<void> {
    if (!this.canPlay()) return;
    await this.safePlay(this.base);
    if (this.blackoutActive) {
      this.syncBlackout();
      await this.safePlay(this.blackout);
    }
  }

  private releaseVoice(voice: HTMLAudioElement): void {
    if (!this.voices.delete(voice)) return;
    voice.pause();
    voice.removeAttribute("src");
    try { voice.load(); } catch { /* already detached */ }
  }

  private clearVoices(): void {
    for (const voice of [...this.voices]) this.releaseVoice(voice);
  }

  private readonly onVisibility = () => {
    if (this.runtime.document.hidden) {
      this.base.pause();
      this.blackout.pause();
      this.clearVoices();
    } else if (!this.muted) {
      void this.resumeMusic();
    }
  };

  dispose(): void {
    this.runtime.document.removeEventListener("visibilitychange", this.onVisibility);
    this.base.pause();
    this.blackout.pause();
    this.clearVoices();
    void this.captureContext?.close();
  }
}
