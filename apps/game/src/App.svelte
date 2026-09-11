<script lang="ts">
  import { onMount } from "svelte";
  import type { GameBook, GameEvent } from "@neon-heist/contracts";
  import { payoutMicro, roundCostMicro } from "@neon-heist/contracts";
  import { replayBook, type ReplayState } from "@neon-heist/replay-core";
  import { RoundController } from "@neon-heist/game-core";
  import { fetchReplay, RgsClient, type Jurisdiction, type Transport } from "@neon-heist/rgs-client";
  import { BONUS_COST_MULTIPLIER, CAP_X100, ordinarySymbols, paylines, paytableX100, type Mode, type RawGrid, type Vaults, type Win } from "@neon-heist/rules";
  import { selectDictionary, selectLocale, type Dictionary, type Locale } from "./i18n";
  import { AudioDirector } from "./audio";
  import { formatMicro } from "./money";
  import { VaultScene } from "./scene";
  import { playTimeline, PresentationClock, type TimelineId } from "./timelines";

  type Tempo = "normal" | "fast" | "reduced";
  const params = new URLSearchParams(location.search);
  const presentationClock = new PresentationClock();
  const readSetting = (key: string) => { try { return localStorage.getItem(`neon-heist.${key}`); } catch { return null; } };
  const saveSetting = (key: string, value: string) => { try { localStorage.setItem(`neon-heist.${key}`, value); } catch { /* optional storage must never block a round */ } };
  const readVolume = (key: string, fallback: number) => { const raw = readSetting(key); if (raw === null) return fallback; const value = Number(raw); return Number.isFinite(value) && value >= 0 && value <= 1 ? value : fallback; };
  let host: HTMLDivElement;
  let scene: VaultScene | undefined;
  let locale: Locale = selectLocale(params.get("lang") ?? readSetting("locale"));
  let social = params.get("social") === "true";
  let t: Dictionary = selectDictionary(locale, social);
  let state = "BOOT";
  let balanceMicro = 0n;
  let baseBetMicro = params.has("amount") && /^\d+$/.test(params.get("amount")!) ? BigInt(params.get("amount")!) * 1_000_000n : 1_000_000n;
  let currentRoundCostMicro = baseBetMicro;
  let currency = params.get("currency") ?? "";
  let payoutX100 = 0;
  let capReached = false;
  let capForfeited = 0;
  let vaults: Vaults = [0,0,0,0,0];
  let grid: RawGrid = [["H1","H3","L3","L2"],["H2","L2","L4","H1"],["H3","L3","H1","L1"],["H2","L1","L2","L3"],["H1","H4","L1","L4"]];
  let wins: Win[] = [];
  let busy = false;
  let actionPending = false;
  let skipAllowed = false;
  let activeBook: GameBook | null = null;
  let replayMode = params.get("replay") === "true";
  let replayReady = false;
  let dialog: "rules" | "settings" | "buy" | "details" | null = null;
  let rulesTab: "mechanics" | "symbols" | "lines" | "information" = "mechanics";
  let returnFocus: HTMLElement | null = null;
  let errorMessage = "";
  const savedTempo = readSetting("tempo");
  let tempo: Tempo = savedTempo === "normal" || savedTempo === "fast" || savedTempo === "reduced" ? savedTempo : (matchMedia("(prefers-reduced-motion: reduce)").matches ? "reduced" : "normal");
  let muted = readSetting("muted") !== "false";
  let musicVolume = readVolume("music", .24);
  let effectsVolume = readVolume("effects", .62);
  let jurisdiction: Jurisdiction = {
    socialCasino: social, disabledFullscreen: false, disabledTurbo: false, disabledSuperTurbo: true,
    disabledAutoplay: true, disabledSlamstop: true, disabledSpacebar: false, disabledBuyFeature: false,
    displayNetPosition: false, displayRTP: false, displaySessionTimer: false, minimumRoundDuration: 0
  };
  let controller: RoundController | null = null;
  let betLevels: bigint[] = [];
  let bonusReady = false;
  let blackoutActive = false;
  let bonusPlayed = 0, bonusAwarded = 0, bonusRemaining = 0, bonusPayoutX100 = 0, spinPayoutX100 = 0;
  let continueBonus: (() => void) | null = null;
  let sessionSeconds = 0, sessionStartBalance: bigint | null = null;
  let audio: AudioDirector | undefined;

  const delayFor = (event: GameEvent) => tempo === "reduced" ? 120 : tempo === "fast" ? (event.type === "spin_result" ? 500 : 120) : (event.type === "spin_result" ? 900 : 180);
  async function present(id: TimelineId, onMarker: (name: string) => void = () => {}, allowFromStart = true) {
    skipAllowed = allowFromStart;
    try { return await playTimeline(id, tempo, onMarker, undefined, presentationClock); }
    finally { skipAllowed = false; }
  }
  const statusLabel = () => ({
    BOOT: t.loading, LOADING: t.loading, IDLE: t.idle, REQUESTING: t.requesting, PLAYING: t.playing, RESULT: t.resultState,
    RECONCILING: t.reconciling, BLOCKED: t.blocked, RECOVERING: t.loading, REPLAY_LOADING: t.replayLoading,
    REPLAY_READY: t.replayReady, REPLAY_PLAYING: t.replayPlaying, REPLAY_RESULT: t.replayResult
  }[state] ?? state);
  const format = (micro: bigint) => formatMicro(micro, locale, currency);
  const modeCost = (mode: Mode) => roundCostMicro(baseBetMicro, mode === "bonus" ? BONUS_COST_MULTIPLIER : 1);
  const canAfford = (mode: Mode) => balanceMicro >= modeCost(mode);

  function hydrateSnapshot(snapshot: ReplayState): void {
    if (snapshot.grid) grid = snapshot.grid;
    vaults = snapshot.vaults; wins = [...snapshot.wins]; payoutX100 = snapshot.totalPayoutX100; spinPayoutX100 = snapshot.spinPayoutX100;
    capReached = snapshot.stopReason === "cap"; capForfeited = snapshot.capForfeitedSpins;
    bonusPlayed = snapshot.bonus?.played ?? 0; bonusAwarded = snapshot.bonus?.awarded ?? 0; bonusRemaining = snapshot.bonus?.remaining ?? 0; bonusPayoutX100 = snapshot.bonus?.payoutX100 ?? 0;
    scene?.hydrate(snapshot.grid, snapshot.vaults, snapshot.wins);
  }

  async function displayBook(book: GameBook, startAfter = -1, onEventComplete: (index: number) => Promise<void> = async () => {}): Promise<void> {
    hydrateSnapshot(replayBook(book, startAfter));
    for (const event of book.events) {
      if (event.index <= startAfter) continue;
      if (event.type === "spin_result") {
        grid = event.rawGrid; vaults = event.vaultBefore; scene?.hydrate(grid, vaults); audio?.play("reel_start", book.id + event.spinIndex);
        skipAllowed = !jurisdiction.disabledSlamstop;
        try { await scene?.spinTo(event.rawGrid, tempo, (col) => audio?.play("reel_stop", book.id + event.spinIndex + col)); }
        finally { skipAllowed = false; }
        if (event.scatterPositions.length) await present("M05", () => audio?.play("scatter_collect", book.id + event.spinIndex), false);
        const opens = event.keyChanges.some((change) => change.from === 0);
        const upgrades = event.keyChanges.some((change) => change.from !== 0);
        const applyFinal = () => { vaults = event.vaultAfter; scene?.hydrate(grid, vaults); };
        if (opens || upgrades) {
          audio?.play(opens ? "key_land" : "vault_upgrade", book.id + event.spinIndex);
          skipAllowed = true;
          try { await scene?.transitionVaults(event.vaultBefore, event.vaultAfter, tempo); }
          finally { skipAllowed = false; }
          applyFinal();
        } else applyFinal();
        if (event.keyChanges.length && event.groups.length) await present("M04", (marker) => { if (marker === "bridge_join") { audio?.play("circuit_join"); scene?.setCircuits(vaults, true); } });
        wins = event.wins; payoutX100 = event.totalPayoutX100; spinPayoutX100 = event.spinCreditedX100;
        bonusPlayed = event.counters?.played ?? bonusPlayed; bonusAwarded = event.counters?.awarded ?? bonusAwarded; bonusRemaining = event.counters?.remaining ?? bonusRemaining;
        if (event.phase === "bonus") bonusPayoutX100 += event.spinCreditedX100;
        scene?.highlightWin(wins[0] ?? null);
      } else if (event.type === "bonus_start") {
        blackoutActive = true;
        vaults = event.vaults; bonusPlayed = 0; bonusAwarded = event.awarded; bonusRemaining = event.awarded; bonusPayoutX100 = 0;
        scene?.hydrate(grid, vaults); audio?.play("blackout_enter", book.id); void audio?.setBlackout(true); await present("M06");
        bonusReady = true; await new Promise<void>((resolve) => { continueBonus = resolve; }); continueBonus = null; bonusReady = false;
      }
      else if (event.type === "bonus_extend") await present("M08", (marker) => { if (marker === "added") audio?.play("retrigger", book.id); });
      else if (event.type === "cap_reached") { capReached = true; capForfeited = event.forfeitedSpins; await present("M11", (marker) => { if (marker === "cap_visible") audio?.play("cap_end", book.id); if (marker === "skip_enabled") skipAllowed = true; }, false); }
      else if (event.type === "round_end") {
        blackoutActive = false;
        void audio?.setBlackout(false);
        const cost = book.events[0]?.type === "round_start" ? book.events[0].costMultiplier : 1;
        const ratio = event.payoutX100 / (100 * cost);
        if (event.stopReason !== "cap") {
          const endMarker = (marker: string) => { if (marker === "skip_enabled") skipAllowed = true; };
          if (ratio >= 100) { audio?.play("epic_end", book.id); await present("M09_EPIC", endMarker, false); }
          else if (ratio >= 50) { audio?.play("mega_end", book.id); await present("M09_MEGA", endMarker, false); }
          else if (ratio >= 20) { audio?.play("big_end", book.id); await present("M09_BIG", endMarker, false); }
          else if (ratio > 1) { audio?.play("payout_small", book.id); await present("M10"); }
        }
      }
      else await new Promise((resolve) => setTimeout(resolve, delayFor(event)));
      await onEventComplete(event.index);
    }
    replayBook(book);
  }

  async function initialize(): Promise<void> {
    const rgsUrl = params.get("rgs_url");
    if (replayMode) {
      state = "REPLAY_LOADING";
      const required = ["game", "version", "mode", "event"] as const;
      if (!rgsUrl || required.some((name) => !params.get(name))) throw new Error("Missing replay parameters");
      const result = await fetchReplay({ fetch: globalThis.fetch.bind(globalThis) } satisfies Transport, rgsUrl, {
        game: params.get("game")!, version: params.get("version")!, mode: params.get("mode")!, event: params.get("event")!
      });
      activeBook = result.book; replayReady = true; state = "REPLAY_READY"; return;
    }
    const sessionID = params.get("sessionID");
    if (!__FIXTURE_BUILD__ && (!sessionID || !rgsUrl)) throw new Error("Live mode requires Engine launch parameters");
    const port = __FIXTURE_BUILD__
      ? new (await import("./demo")).LocalRoundPort(params.get("fixture"))
      : new RgsClient(sessionID!, rgsUrl!);
    controller = new RoundController(port, { hydrate: hydrateSnapshot, play: displayBook });
    controller.subscribe((view) => {
      state = view.state; busy = !["IDLE","RESULT","BLOCKED"].includes(view.state);
      if (view.balance) { balanceMicro = view.balance.amountMicro; currency = view.balance.currency; if (sessionStartBalance === null) sessionStartBalance = balanceMicro; }
      if (view.config) { betLevels = view.config.betLevelsMicro; if (!view.round) baseBetMicro = betLevels.includes(baseBetMicro) ? baseBetMicro : view.config.defaultBetMicro; }
      if (view.jurisdiction) { jurisdiction = view.jurisdiction; social ||= jurisdiction.socialCasino; t = selectDictionary(locale, social); if (jurisdiction.disabledTurbo && tempo === "fast") tempo = matchMedia("(prefers-reduced-motion: reduce)").matches ? "reduced" : "normal"; }
      if (view.round) { baseBetMicro = view.round.baseBetMicro; currentRoundCostMicro = view.round.costMicro; currency = view.round.currency; activeBook = controller?.currentRound?.book ?? null; }
      errorMessage = view.lastError ? (__FIXTURE_BUILD__ ? `${t.blocked}: ${view.lastError}` : t.blocked) : "";
    });
    await controller.boot();
  }

  onMount(() => {
    let disposed = false;
    audio = new AudioDirector(); audio.setVolumes(musicVolume, effectsVolume); void audio.setMuted(muted);
    if (__FIXTURE_BUILD__ && params.get("record") === "true") {
      (window as Window & { __NEON_HEIST_CAPTURE_AUDIO__?: () => Promise<MediaStream | null> }).__NEON_HEIST_CAPTURE_AUDIO__ = () => audio?.createCaptureStream() ?? Promise.resolve(null);
    }
    scene = new VaultScene(presentationClock);
    void scene.mount(host).then(async () => {
      if (disposed) return;
      scene?.draw(grid, vaults);
      try { await initialize(); } catch { errorMessage = t.blocked; state = "BLOCKED"; audio?.play("network_notice"); }
    });
    const keydown = (event: KeyboardEvent) => {
      if (dialog) {
        if (event.key === "Escape") { event.preventDefault(); closeDialog(); return; }
        if (event.key === "Tab") {
          const modal = document.querySelector<HTMLElement>(".dialog");
          const focusable = [...(modal?.querySelectorAll<HTMLElement>('button:not([disabled]),select:not([disabled]),input:not([disabled]),[tabindex]:not([tabindex="-1"])') ?? [])];
          if (focusable.length) {
            const first = focusable[0]!, last = focusable.at(-1)!;
            if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
            else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
          }
        }
        return;
      }
      if (event.code !== "Space" || event.repeat || jurisdiction.disabledSpacebar || dialog || replayMode || busy || actionPending) return;
      const target = event.target as HTMLElement | null;
      if (target?.matches("input,textarea,button,select,[contenteditable=true]")) return;
      event.preventDefault(); void requestRound("base");
    };
    addEventListener("keydown", keydown);
    const timer = setInterval(() => { sessionSeconds += 1; }, 1000);
    return () => { disposed = true; clearInterval(timer); removeEventListener("keydown", keydown); delete (window as Window & { __NEON_HEIST_CAPTURE_AUDIO__?: unknown }).__NEON_HEIST_CAPTURE_AUDIO__; scene?.destroy(); presentationClock.dispose(); audio?.dispose(); };
  });

  async function requestRound(mode: Mode) {
    if (!controller || busy || actionPending || (state !== "IDLE" && state !== "RESULT")) return;
    actionPending = true;
    const requestedBet = baseBetMicro;
    try {
      if (state === "RESULT") controller.acknowledgeResult();
      currentRoundCostMicro = modeCost(mode);
      capReached = false; capForfeited = 0; payoutX100 = 0; spinPayoutX100 = 0; wins = []; bonusPlayed = bonusAwarded = bonusRemaining = bonusPayoutX100 = 0;
      await present("M12", () => { vaults = [0,0,0,0,0]; scene?.setCircuits(vaults, false); scene?.hydrate(grid, vaults, []); });
      await controller.request(requestedBet, mode);
    } finally {
      actionPending = false;
    }
  }

  async function playReplay() {
    if (!activeBook || busy) return;
    busy = true; state = "REPLAY_PLAYING";
    try { await displayBook(activeBook); state = "REPLAY_RESULT"; } catch { errorMessage = t.blocked; state = "BLOCKED"; }
    finally { busy = false; }
  }

  function changeLocale(next: Locale) { locale = next; t = selectDictionary(next, social); saveSetting("locale", next); }
  async function toggleMute() { muted = !muted; saveSetting("muted", String(muted)); await audio?.setMuted(muted); }
  function updateVolumes() { audio?.setVolumes(musicVolume, effectsVolume); saveSetting("music", String(musicVolume)); saveSetting("effects", String(effectsVolume)); }
  function updateTempo() { saveSetting("tempo", tempo); }
  function openDialog(next: NonNullable<typeof dialog>) { returnFocus = document.activeElement as HTMLElement | null; dialog = next; if (next === "rules") rulesTab = "mechanics"; }
  function closeDialog() { dialog = null; scene?.highlightWin(null); const target = returnFocus; returnFocus = null; queueMicrotask(() => target?.focus()); }
  function resumeBonus() { const resume = continueBonus; continueBonus = null; resume?.(); }
  function setBet(event: Event) { baseBetMicro = BigInt((event.currentTarget as HTMLSelectElement).value); }
  function symbolAsset(id: string) { const version = id === "L1" || id === "S" ? "v2" : "v1"; return `/assets/art/remediation/${id}-${version}.webp`; }
  function fixtureHref(scenario: string) { const url = new URL(location.href); url.searchParams.set("fixture", scenario); url.searchParams.set("gallery", "true"); return `${url.pathname}${url.search}`; }
  function focusOnMount(node: HTMLElement) { queueMicrotask(() => node.focus()); return {}; }
  const sessionTime = () => `${String(Math.floor(sessionSeconds / 60)).padStart(2,"0")}:${String(sessionSeconds % 60).padStart(2,"0")}`;
</script>

<svelte:head><meta name="description" content="Neon Heist slot client" /></svelte:head>

<main data-state={state} inert={dialog ? true : undefined} class:blocked={state === "BLOCKED" || state === "RECONCILING"} class:blackout={blackoutActive}>
  <img class="vex" src="/assets/art/vex-master-v2.webp" alt="" aria-hidden="true" />
  <header>
    <div><h1>{t.title}</h1>{#if __FIXTURE_BUILD__}<p class="prototype">{t.technologyBuild}</p>{/if}</div>
    <nav aria-label={t.serviceActions}>
      <button on:click={() => openDialog("rules")}>{t.rules}</button>
      <button on:click={() => openDialog("settings")}>{t.speed}</button>
      <button aria-label={muted ? t.unmute : t.mute} aria-pressed={!muted} on:click={toggleMute}>{muted ? "◉" : "◎"}</button>
    </nav>
  </header>
  <section class="jurisdiction" aria-label={t.sessionInformation}><span>{jurisdiction.displayRTP ? "RTP —" : ""}</span><span>{jurisdiction.displaySessionTimer ? sessionTime() : ""}</span><span>{jurisdiction.displayNetPosition && sessionStartBalance !== null ? `${t.net} ${format(balanceMicro - sessionStartBalance)}` : ""}</span></section>
  <section class="status" class:cap={capReached} aria-live="polite"><span>{capReached ? `${t.maxReached} · ${capForfeited} ${t.stoppedSpins}` : state === "RESULT" ? statusLabel() : bonusAwarded ? `${t.bonusName} · ${bonusRemaining}/${bonusAwarded}` : statusLabel()}</span>{#if skipAllowed}<button class="skip" on:click={() => presentationClock.finish()}>{t.skip}</button>{/if}<strong>{payoutX100 / 100}× B</strong></section>
  <div class="scene" bind:this={host} role="img" aria-label={t.reelsLabel}></div>
  <section class="readout" aria-live="polite"><span>{bonusAwarded ? `${t.bonusName} · ${bonusPlayed} / ${bonusAwarded} · ${t.currentSpin} ${spinPayoutX100 / 100}B` : t.result}</span><strong>{format(payoutMicro(baseBetMicro, bonusAwarded ? bonusPayoutX100 : payoutX100))}</strong>{#if wins.length}<button class="details" on:click={() => { openDialog("details"); scene?.highlightWin(wins[0] ?? null); }}>{t.details} · {wins.length}</button>{/if}</section>
  <footer>
    <dl><div><dt>{t.balance}</dt><dd>{replayMode && !currency ? "—" : format(balanceMicro)}</dd></div><div><dt>{t.base}</dt><dd>{#if betLevels.length && state === "IDLE"}<select class="bet-select" value={String(baseBetMicro)} on:change={setBet}>{#each betLevels as level}<option value={String(level)}>{format(level)}</option>{/each}</select>{:else}{format(baseBetMicro)}{/if}</dd></div><div><dt>{t.cost}</dt><dd>{format(state === "IDLE" ? modeCost("base") : currentRoundCostMicro)}</dd></div></dl>
    <div class="actions">
      {#if replayMode}
        <button class="buy" disabled={!replayReady || busy} on:click={playReplay}>{state === "REPLAY_RESULT" ? t.replayAgain : t.replayPlay}</button>
      {:else}
        <button class="buy" disabled={jurisdiction.disabledBuyFeature || !canAfford("bonus") || busy || actionPending || (state !== "IDLE" && state !== "RESULT")} on:click={() => openDialog("buy")}>{t.buy}<small>{BONUS_COST_MULTIPLIER}× B</small></button>
        <button class="spin" disabled={!canAfford("base") || busy || actionPending || (state !== "IDLE" && state !== "RESULT")} aria-label={social ? t.play : t.spin} on:click={() => requestRound("base")}>↻</button>
      {/if}
    </div>
  </footer>
  {#if bonusReady}<div class="bonus-intro" role="dialog" aria-modal="true"><small>{t.bonusName.toUpperCase()}</small><strong>{bonusAwarded}</strong><span>{t.spins}</span><button use:focusOnMount on:click={resumeBonus}>{t.continue}</button></div>{/if}
  {#if errorMessage}<div class="blocking" role="alert"><span>{errorMessage}</span><button on:click={() => location.reload()}>{t.retry}</button></div>{/if}
</main>

{#if __FIXTURE_BUILD__ && params.get("gallery") === "true"}
  <nav class="qa-gallery" aria-label="QA scenario gallery">
    {#each ["base", "natural3", "natural4", "natural5", "retrigger", "merge", "cap"] as scenario}
      <a class:active={(params.get("fixture") ?? "base") === scenario} href={fixtureHref(scenario)}>{scenario}</a>
    {/each}
  </nav>
{/if}

{#if dialog}
  <div class="backdrop" role="presentation" on:click|self={closeDialog}>
    <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
      <button class="close" use:focusOnMount aria-label={t.close} on:click={closeDialog}>×</button>
      {#if dialog === "rules"}
        <h2 id="dialog-title">{t.rules}</h2>
        <div class="rule-tabs" role="tablist">
          {#each ["mechanics","symbols","lines","information"] as tab}<button role="tab" aria-selected={rulesTab === tab} on:click={() => rulesTab = tab as typeof rulesTab}>{t[tab as keyof Dictionary]}</button>{/each}
        </div>
        {#if rulesTab === "mechanics"}<p>{t.rulesP1}</p><p>{t.rulesP2}</p><p>{t.upgrades}</p><p>{t.bonusRules}</p>
        {:else if rulesTab === "symbols"}<div class="paytable">
          {#each ordinarySymbols as id}<article><img src={symbolAsset(id)} alt={id} /><strong>{id}</strong><span>3: {paytableX100[id][3] / 100}B</span><span>4: {paytableX100[id][4] / 100}B</span><span>5: {paytableX100[id][5] / 100}B</span></article>{/each}
          {#each ["K","S"] as id}<article><img src={symbolAsset(id)} alt={id} /><strong>{id}</strong><span>{id === "K" ? t.upgrades : t.bonusRules}</span></article>{/each}
        </div>
        {:else if rulesTab === "lines"}<ol class="line-table">{#each paylines as line, index}<li><strong>{index + 1}</strong> {line.map((row) => row + 1).join("–")}</li>{/each}</ol>
        {:else}<p>{t.rtpPending}</p><p>{t.rulesP3}</p><p>{t.disclaimer}</p>{/if}
      {:else if dialog === "settings"}
        <h2 id="dialog-title">{t.settings}</h2>
        <label>{t.language} <select value={locale} on:change={(event) => changeLocale(event.currentTarget.value as Locale)}><option value="en">English</option><option value="ru">Русский</option></select></label>
        <label>{t.motion} <select bind:value={tempo} disabled={jurisdiction.disabledTurbo} on:change={updateTempo}><option value="normal">{t.normal}</option><option value="fast">{t.fast}</option><option value="reduced">{t.reduced}</option></select></label>
        <label>{t.music} <input type="range" min="0" max="1" step="0.05" bind:value={musicVolume} on:input={updateVolumes} /></label>
        <label>{t.effects} <input type="range" min="0" max="1" step="0.05" bind:value={effectsVolume} on:input={updateVolumes} /></label>
      {:else if dialog === "buy"}
        <h2 id="dialog-title">{t.buyTitle}</h2>
        <dl class="confirm"><div><dt>{t.base}</dt><dd>{format(baseBetMicro)}</dd></div><div><dt>{t.cost}</dt><dd>{format(modeCost("bonus"))}</dd></div><div><dt>{t.spins}</dt><dd>8</dd></div><div><dt>{t.maximum}</dt><dd>{CAP_X100 / 100}× {t.base}</dd></div></dl>
        <div class="dialog-actions"><button on:click={closeDialog}>{t.cancel}</button><button on:click={() => { closeDialog(); void requestRound("bonus"); }}>{t.confirm} {format(modeCost("bonus"))}</button></div>
      {:else}
        <h2 id="dialog-title">{t.details}</h2>
        <ol>{#each wins as win}<li><button class="win-line" on:click={() => scene?.highlightWin(win)}>{t.line} {win.lineId} · {win.symbol} × {win.length} · {t.chain} {win.multiplier}× · {win.creditedX100 / 100}B</button></li>{/each}</ol>
      {/if}
    </div>
  </div>
{/if}
