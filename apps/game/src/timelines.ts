export type TimelineId = "M00"|"M01"|"M02"|"M03"|"M04"|"M05"|"M06"|"M07"|"M08"|"M09_BIG"|"M09_MEGA"|"M09_EPIC"|"M10"|"M11"|"M12";
export type TimelineTempo = "normal" | "fast" | "reduced";
export type TimelineSpec = { durations: Record<TimelineTempo, number>; markers: ReadonlyArray<{ name: string; at: number }>; endStateId: string };

export const timelineSpecs: Record<TimelineId, TimelineSpec> = {
  M00: { durations:{normal:400,fast:400,reduced:160}, markers:[{name:"scene_ready",at:0}], endStateId:"scene.visible" },
  M01: { durations:{normal:1800,fast:1080,reduced:700}, markers:[{name:"reels_start",at:0},{name:"reel_1",at:.578},{name:"reel_2",at:.633},{name:"reel_3",at:.689},{name:"reel_4",at:.744},{name:"reel_5",at:.8},{name:"raw_readable",at:1}], endStateId:"grid.raw" },
  M02: { durations:{normal:600,fast:360,reduced:180}, markers:[{name:"key_glow",at:0},{name:"key_land",at:.4},{name:"doors_open",at:.7},{name:"wild_on",at:.7}], endStateId:"vault.open" },
  M03: { durations:{normal:360,fast:240,reduced:120}, markers:[{name:"contact",at:0},{name:"level_change",at:.611}], endStateId:"vault.upgraded" },
  M04: { durations:{normal:720,fast:420,reduced:180}, markers:[{name:"contacts",at:0},{name:"bridge_join",at:.417},{name:"sum",at:.639},{name:"multiplier",at:.861}], endStateId:"circuit.joined" },
  M05: { durations:{normal:240,fast:180,reduced:120}, markers:[{name:"scatter_count",at:0}], endStateId:"scatter.counted" },
  M06: { durations:{normal:2200,fast:1400,reduced:500}, markers:[{name:"environment_dim",at:0},{name:"panels_close",at:.1},{name:"inner_vault",at:.264},{name:"centre_vault",at:.491},{name:"title",at:.709},{name:"continue",at:.864}], endStateId:"blackout.ready" },
  M07: { durations:{normal:2000,fast:1200,reduced:800}, markers:[{name:"bonus_reels",at:0},{name:"raw_readable",at:.8},{name:"counter_once",at:1}], endStateId:"bonus.raw" },
  M08: { durations:{normal:800,fast:500,reduced:180}, markers:[{name:"scatters",at:0},{name:"added",at:.225},{name:"remaining",at:.525}], endStateId:"bonus.extended" },
  M09_BIG: { durations:{normal:1200,fast:1200,reduced:300}, markers:[{name:"skip_enabled",at:.417}], endStateId:"result.big" },
  M09_MEGA: { durations:{normal:1800,fast:1800,reduced:300}, markers:[{name:"skip_enabled",at:.278}], endStateId:"result.mega" },
  M09_EPIC: { durations:{normal:2400,fast:2400,reduced:300}, markers:[{name:"skip_enabled",at:.208}], endStateId:"result.epic" },
  M10: { durations:{normal:360,fast:240,reduced:120}, markers:[{name:"prize_accent",at:0}], endStateId:"prize.settled" },
  M11: { durations:{normal:4000,fast:4000,reduced:600}, markers:[{name:"cap_visible",at:0},{name:"skip_enabled",at:.125},{name:"cap_title",at:.2},{name:"cap_count",at:.4},{name:"card",at:.8}], endStateId:"result.cap" },
  M12: { durations:{normal:240,fast:160,reduced:120}, markers:[{name:"close_vaults",at:0}], endStateId:"base.closed" }
};

export const timelineDuration = (id: TimelineId, tempo: TimelineTempo): number => timelineSpecs[id].durations[tempo];

type ActiveStage = {
  duration: number; elapsed: number; lastAt: number; frame: number | null;
  onProgress: (progress: number) => void; resolve: () => void; signal?: AbortSignal; abort?: () => void;
};

export class PresentationClock {
  private active: ActiveStage | null = null;
  constructor() { document.addEventListener("visibilitychange", this.onVisibility); }

  run(duration: number, onProgress: (progress: number) => void, signal?: AbortSignal): Promise<void> {
    if (this.active) throw new Error("PRESENTATION_CLOCK_BUSY");
    return new Promise((resolve) => {
      const stage: ActiveStage = { duration, elapsed: 0, lastAt: performance.now(), frame: null, onProgress, resolve };
      if (signal) {
        stage.signal = signal;
        stage.abort = () => { if (this.active === stage) this.finish(); };
        signal.addEventListener("abort", stage.abort, { once: true });
      }
      this.active = stage;
      onProgress(0);
      if (duration <= 0 || signal?.aborted) this.finish(); else this.schedule();
    });
  }

  finish(): boolean {
    const stage = this.active;
    if (!stage) return false;
    this.active = null;
    if (stage.frame !== null) cancelAnimationFrame(stage.frame);
    if (stage.signal && stage.abort) stage.signal.removeEventListener("abort", stage.abort);
    stage.onProgress(1);
    stage.resolve();
    return true;
  }

  private schedule(): void {
    if (!this.active || this.active.frame !== null || document.hidden) return;
    this.active.frame = requestAnimationFrame(this.tick);
  }

  private readonly tick = (now: number) => {
    const stage = this.active;
    if (!stage) return;
    stage.frame = null;
    if (document.hidden) { stage.lastAt = now; return; }
    stage.elapsed += Math.max(0, now - stage.lastAt);
    stage.lastAt = now;
    if (stage.elapsed >= stage.duration) this.finish();
    else { stage.onProgress(stage.elapsed / stage.duration); this.schedule(); }
  };

  private readonly onVisibility = () => {
    if (!this.active) return;
    this.active.lastAt = performance.now();
    if (!document.hidden) this.schedule();
  };

  dispose(): void {
    document.removeEventListener("visibilitychange", this.onVisibility);
    this.finish();
  }
}

export async function playTimeline(id: TimelineId, tempo: TimelineTempo, onMarker: (name: string) => void = () => {}, signal?: AbortSignal, sharedClock?: PresentationClock): Promise<string> {
  const spec = timelineSpecs[id], clock = sharedClock ?? new PresentationClock();
  let markerIndex = 0;
  await clock.run(spec.durations[tempo], (progress) => {
    while (markerIndex < spec.markers.length && progress >= spec.markers[markerIndex]!.at) {
      onMarker(spec.markers[markerIndex]!.name);
      markerIndex += 1;
    }
  }, signal);
  if (!sharedClock) clock.dispose();
  return spec.endStateId;
}
