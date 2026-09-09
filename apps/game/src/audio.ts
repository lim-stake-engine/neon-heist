export type SoundId = "ui_click"|"ui_cancel"|"reel_start"|"reel_stop"|"key_land"|"vault_open"|"vault_upgrade"|"circuit_join"|"scatter_collect"|"blackout_enter"|"retrigger"|"payout_tick"|"payout_small"|"big_end"|"mega_end"|"epic_end"|"cap_end"|"network_notice";

const variantCounts: Partial<Record<SoundId, number>> = { ui_click: 3, reel_stop: 3, key_land: 3, payout_tick: 3 };

export class AudioDirector {
  private readonly base = new Audio("/assets/audio/music_base_98bpm.ogg");
  private readonly blackout = new Audio("/assets/audio/music_blackout_stem_98bpm.ogg");
  private readonly voices = new Set<HTMLAudioElement>();
  private muted = true;
  private effectsVolume = .62;
  constructor() {
    this.base.loop = this.blackout.loop = true; this.base.volume = .24; this.blackout.volume = .16;
    document.addEventListener("visibilitychange", this.onVisibility);
  }
  async setMuted(value: boolean): Promise<void> {
    this.muted = value; this.base.muted = value; this.blackout.muted = value;
    for (const voice of this.voices) voice.muted = value;
    if (!value && !document.hidden) { try { await this.base.play(); } catch { /* browser gesture policy: information remains visual */ } }
    if (value) { this.base.pause(); this.blackout.pause(); }
  }
  async setBlackout(active: boolean): Promise<void> {
    if (!active) { this.blackout.pause(); return; }
    this.blackout.currentTime = this.base.currentTime;
    if (!this.muted && !document.hidden) { try { await this.blackout.play(); } catch { /* non-blocking audio policy */ } }
  }
  setVolumes(music: number, effects: number): void {
    this.base.volume = Math.max(0, Math.min(1, music));
    this.blackout.volume = Math.max(0, Math.min(1, music * .67));
    this.effectsVolume = Math.max(0, Math.min(1, effects));
  }
  play(id: SoundId, decorativeSeed = 0): void {
    if (this.muted || document.hidden || this.voices.size >= 16) return;
    const count = variantCounts[id] ?? 1; const variant = count > 1 ? `_v${Math.abs(decorativeSeed) % count + 1}` : "";
    const voice = new Audio(`/assets/audio/${id}${variant}.ogg`); voice.volume = this.effectsVolume * (id.startsWith("ui_") ? .72 : 1);
    this.voices.add(voice); voice.addEventListener("ended", () => this.voices.delete(voice), { once: true });
    void voice.play().catch(() => this.voices.delete(voice));
  }
  private readonly onVisibility = () => {
    if (document.hidden) { this.base.pause(); this.blackout.pause(); for (const voice of this.voices) voice.pause(); }
    else if (!this.muted) void this.base.play().catch(() => undefined);
  };
  dispose(): void { document.removeEventListener("visibilitychange", this.onVisibility); this.base.pause(); this.blackout.pause(); for (const voice of this.voices) voice.pause(); this.voices.clear(); }
}
