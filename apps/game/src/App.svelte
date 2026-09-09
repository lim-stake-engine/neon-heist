<script lang="ts">
  import { onMount } from "svelte";
  import type { GameBook, GameEvent } from "@neon-heist/contracts";
  import { payoutMicro, roundCostMicro } from "@neon-heist/contracts";
  import { replayBook } from "@neon-heist/replay-core";
  import { fetchReplay, RgsClient, RgsError, type Jurisdiction, type Transport } from "@neon-heist/rgs-client";
  import { BONUS_COST_MULTIPLIER, CAP_X100, type Mode, type RawGrid, type Vaults, type Win } from "@neon-heist/rules";
  import { selectDictionary, selectLocale, type Dictionary, type Locale } from "./i18n";
  import { AudioDirector } from "./audio";
  import { VaultScene } from "./scene";
  import { playTimeline, timelineDuration } from "./timelines";

  type Tempo = "normal" | "fast" | "reduced";
  const params = new URLSearchParams(location.search);
  const readSetting = (key: string) => { try { return localStorage.getItem(`neon-heist.${key}`); } catch { return null; } };
  const saveSetting = (key: string, value: string) => { try { localStorage.setItem(`neon-heist.${key}`, value); } catch { /* optional storage must never block a round */ } };
  const readVolume = (key: string, fallback: number) => { const raw = readSetting(key); if (raw === null) return fallback; const value = Number(raw); return Number.isFinite(value) && value >= 0 && value <= 1 ? value : fallback; };
  let host: HTMLDivElement;
  let scene: VaultScene | undefined;
  let locale: Locale = selectLocale(params.get("lang") ?? readSetting("locale"));
  let social = params.get("social") === "true";
  let t: Dictionary = selectDictionary(locale, social);
  let state = "BOOT";
  let balanceMicro = 1_000_000_000n;
  let baseBetMicro = params.has("amount") && /^\d+$/.test(params.get("amount")!) ? BigInt(params.get("amount")!) * 1_000_000n : 1_000_000n;
  let currency = params.get("currency") ?? "USD";
  let payoutX100 = 0;
  let capReached = false;
  let capForfeited = 0;
  let vaults: Vaults = [0,0,0,0,0];
  let grid: RawGrid = [["H1","H3","L3","L2"],["H2","L2","L4","H1"],["H3","L3","H1","L1"],["H2","L1","L2","L3"],["H1","H4","L1","L4"]];
  let wins: Win[] = [];
  let busy = false;
  let activeBook: GameBook | null = null;
  let replayMode = params.get("replay") === "true";
  let replayReady = false;
  let dialog: "rules" | "settings" | "buy" | "details" | null = null;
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
  let live: RgsClient | null = null;
  let audio: AudioDirector | undefined;

  const delayFor = (event: GameEvent) => tempo === "reduced" ? 120 : tempo === "fast" ? (event.type === "spin_result" ? 500 : 120) : (event.type === "spin_result" ? 900 : 180);
  const statusLabel = () => ({
    BOOT: t.loading, LOADING: t.loading, IDLE: t.idle, REQUESTING: t.requesting, PLAYING: t.playing, RESULT: t.resultState,
    RECONCILING: t.reconciling, BLOCKED: t.blocked, RECOVERING: t.loading, REPLAY_LOADING: t.replayLoading,
    REPLAY_READY: t.replayReady, REPLAY_PLAYING: t.replayPlaying, REPLAY_RESULT: t.replayResult
  }[state] ?? state);
  const format = (micro: bigint) => new Intl.NumberFormat(locale, { style: "currency", currency, minimumFractionDigits: 2, maximumFractionDigits: 4 }).format(Number(micro) / 1_000_000);
  const modeCost = (mode: Mode) => roundCostMicro(baseBetMicro, mode === "bonus" ? BONUS_COST_MULTIPLIER : 1);
  const canAfford = (mode: Mode) => balanceMicro >= modeCost(mode);

  async function displayBook(book: GameBook, startAfter = -1): Promise<void> {
    replayBook(book, startAfter);
    for (const event of book.events) {
      if (event.index <= startAfter) continue;
      if (event.type === "spin_result") {
        const revealId = event.phase === "base" ? "M01" : "M07";
        const canvas = host.querySelector("canvas");
        const revealMotion = canvas?.animate(tempo === "reduced"
          ? [{ opacity: .72 }, { opacity: 1 }]
          : [{ transform: "translateY(0)" }, { transform: "translateY(-4%)", offset: .07 }, { transform: "translateY(0)" }],
          { duration: timelineDuration(revealId, tempo), easing: "cubic-bezier(.22,1,.36,1)" });
        await playTimeline(revealId, tempo, (marker) => {
          if (marker === "reels_start" || marker === "bonus_reels") audio?.play("reel_start", book.id + event.spinIndex);
          if (marker.startsWith("reel_")) audio?.play("reel_stop", book.id + event.spinIndex + Number(marker.at(-1) ?? 0));
          if (marker === "raw_readable") { grid = event.rawGrid; vaults = event.vaultBefore; scene?.draw(grid, vaults); }
        });
        revealMotion?.cancel();
        if (event.scatterPositions.length) await playTimeline("M05", tempo, () => audio?.play("scatter_collect", book.id + event.spinIndex));
        const opens = event.keyChanges.some((change) => change.from === 0);
        const upgrades = event.keyChanges.some((change) => change.from !== 0);
        const applyFinal = () => { vaults = event.vaultAfter; scene?.draw(grid, vaults, event.keyChanges.length === 0); };
        if (opens || upgrades) {
          await Promise.all([
            opens ? playTimeline("M02", tempo, (marker) => { if (marker === "key_land") audio?.play("key_land", book.id + event.spinIndex); if (marker === "doors_open") audio?.play("vault_open"); if (marker === "wild_on") applyFinal(); }) : Promise.resolve(""),
            upgrades ? playTimeline("M03", tempo, (marker) => { if (marker === "level_change") { audio?.play("vault_upgrade"); applyFinal(); } }) : Promise.resolve("")
          ]);
        } else applyFinal();
        if (event.keyChanges.length && event.groups.length) await playTimeline("M04", tempo, (marker) => { if (marker === "bridge_join") { audio?.play("circuit_join"); scene?.draw(grid, vaults, true); } });
        wins = event.wins; payoutX100 = event.totalPayoutX100;
        continue;
      } else if (event.type === "bonus_start") { vaults = event.vaults; audio?.play("blackout_enter", book.id); void audio?.setBlackout(true); await playTimeline("M06", tempo); }
      else if (event.type === "bonus_extend") await playTimeline("M08", tempo, (marker) => { if (marker === "added") audio?.play("retrigger", book.id); });
      else if (event.type === "cap_reached") { capReached = true; capForfeited = event.forfeitedSpins; await playTimeline("M11", tempo, (marker) => { if (marker === "cap_visible") audio?.play("cap_end", book.id); }); }
      else if (event.type === "round_end") {
        void audio?.setBlackout(false);
        const cost = book.events[0]?.type === "round_start" ? book.events[0].costMultiplier : 1;
        const ratio = event.payoutX100 / (100 * cost);
        if (event.stopReason !== "cap") {
          if (ratio >= 100) { audio?.play("epic_end", book.id); await playTimeline("M09_EPIC", tempo); }
          else if (ratio >= 50) { audio?.play("mega_end", book.id); await playTimeline("M09_MEGA", tempo); }
          else if (ratio >= 20) { audio?.play("big_end", book.id); await playTimeline("M09_BIG", tempo); }
          else if (ratio > 1) { audio?.play("payout_small", book.id); await playTimeline("M10", tempo); }
        }
      }
      else await new Promise((resolve) => setTimeout(resolve, delayFor(event)));
    }
    replayBook(book);
  }

  async function initialize(): Promise<void> {
    if (__FIXTURE_BUILD__) { state = "IDLE"; return; }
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
    if (!sessionID || !rgsUrl) throw new Error("Live mode requires Engine launch parameters");
    state = "LOADING"; live = new RgsClient(sessionID, rgsUrl);
    const auth = await live.authenticate();
    balanceMicro = auth.balance.amountMicro; currency = auth.balance.currency; jurisdiction = auth.jurisdiction; social ||= jurisdiction.socialCasino; t = selectDictionary(locale, social);
    baseBetMicro = auth.config.defaultBetMicro;
    if (auth.round) {
      state = "RECOVERING"; activeBook = auth.round.book;
      const match = auth.round.cursor ? /^nh1:\d+:(\d+)$/.exec(auth.round.cursor) : null;
      await displayBook(auth.round.book, match ? Number(match[1]) : -1);
      if (auth.round.active) balanceMicro = (await live.endRound()).amountMicro;
      state = "RESULT";
    } else state = "IDLE";
  }

  onMount(() => {
    let disposed = false;
    audio = new AudioDirector(); audio.setVolumes(musicVolume, effectsVolume); void audio.setMuted(muted);
    scene = new VaultScene();
    void scene.mount(host).then(async () => {
      if (disposed) return;
      scene?.draw(grid, vaults);
      try { await initialize(); } catch { errorMessage = t.blocked; state = "BLOCKED"; audio?.play("network_notice"); }
    });
    const keydown = (event: KeyboardEvent) => {
      if (event.code !== "Space" || event.repeat || jurisdiction.disabledSpacebar || dialog || replayMode || busy) return;
      const target = event.target as HTMLElement | null;
      if (target?.matches("input,textarea,button,select,[contenteditable=true]")) return;
      event.preventDefault(); void requestRound("base");
    };
    addEventListener("keydown", keydown);
    return () => { disposed = true; removeEventListener("keydown", keydown); scene?.destroy(); audio?.dispose(); };
  });

  async function requestRound(mode: Mode) {
    if (busy || (state !== "IDLE" && state !== "RESULT")) return;
    busy = true; state = "REQUESTING"; errorMessage = ""; capReached = false; capForfeited = 0;
    try {
      if (__FIXTURE_BUILD__) {
        const fixture = await import("./fixture");
        activeBook = mode === "bonus"
          ? (params.get("fixture") === "merge" ? fixture.fixtureMergeBook : params.get("fixture") === "cap" ? fixture.fixtureCapBook : fixture.fixtureBonusBook)
          : fixture.fixtureBook;
      } else {
        if (!live) throw new Error("RGS is not authenticated");
        const response = await live.play(baseBetMicro, mode); balanceMicro = response.balance.amountMicro; activeBook = response.round.book;
      }
      state = "PLAYING"; await displayBook(activeBook!);
      if (!__FIXTURE_BUILD__ && live) balanceMicro = (await live.endRound()).amountMicro;
      state = "RESULT";
    } catch (error) {
      if (error instanceof RgsError && error.ambiguous && live) {
        state = "RECONCILING";
        try {
          const auth = await live.authenticate();
          balanceMicro = auth.balance.amountMicro; currency = auth.balance.currency;
          if (!auth.round) throw new Error("ROUND_STATUS_UNCERTAIN");
          activeBook = auth.round.book;
          const cursor = auth.round.cursor ? /^nh1:\d+:(\d+)$/.exec(auth.round.cursor) : null;
          await displayBook(auth.round.book, cursor ? Number(cursor[1]) : -1);
          if (auth.round.active) balanceMicro = (await live.endRound()).amountMicro;
          state = "RESULT";
        } catch { errorMessage = t.reconciling; state = "BLOCKED"; audio?.play("network_notice"); }
      } else { errorMessage = t.blocked; state = "BLOCKED"; audio?.play("network_notice"); }
    } finally { busy = false; }
  }

  async function playReplay() {
    if (!activeBook || busy) return;
    busy = true; state = "REPLAY_PLAYING"; await displayBook(activeBook); state = "REPLAY_RESULT"; busy = false;
  }

  function changeLocale(next: Locale) { locale = next; t = selectDictionary(next, social); saveSetting("locale", next); }
  async function toggleMute() { muted = !muted; saveSetting("muted", String(muted)); await audio?.setMuted(muted); }
  function updateVolumes() { audio?.setVolumes(musicVolume, effectsVolume); saveSetting("music", String(musicVolume)); saveSetting("effects", String(effectsVolume)); }
  function updateTempo() { saveSetting("tempo", tempo); }
  function closeDialog() { dialog = null; }
</script>

<svelte:head><meta name="description" content="Neon Heist slot client" /></svelte:head>

<main class:blocked={state === "BLOCKED" || state === "RECONCILING"}>
  <img class="vex" src="/assets/art/vex-master-v2.png" alt="" aria-hidden="true" />
  <header>
    <div><h1>{t.title}</h1>{#if __FIXTURE_BUILD__}<p class="prototype">{locale === "ru" ? "Технологическая сборка · fixture mode" : "Technology build · fixture mode"}</p>{/if}</div>
    <nav aria-label="Service actions">
      <button on:click={() => dialog = "rules"}>{t.rules}</button>
      <button on:click={() => dialog = "settings"}>{t.speed}</button>
      <button aria-label={muted ? t.unmute : t.mute} aria-pressed={!muted} on:click={toggleMute}>{muted ? "◉" : "◎"}</button>
    </nav>
  </header>
  {#if jurisdiction.displayRTP || jurisdiction.displaySessionTimer || jurisdiction.displayNetPosition}
    <section class="jurisdiction"><span>{jurisdiction.displayRTP ? "RTP 96.50%" : ""}</span><span>{jurisdiction.displaySessionTimer ? "00:00" : ""}</span><span>{jurisdiction.displayNetPosition ? "Net 0.00" : ""}</span></section>
  {/if}
  <section class="status" class:cap={capReached} aria-live="polite"><span>{capReached ? `${t.maxReached} · ${capForfeited} ${t.stoppedSpins}` : statusLabel()}</span><strong>{payoutX100 / 100}× B</strong></section>
  <section class="vault-labels" aria-hidden="true">{#each vaults as value}<span>{value ? `${value}×` : t.locked}</span>{/each}</section>
  <div class="scene" bind:this={host} role="img" aria-label="Five vault reels with four rows each"></div>
  <section class="readout" aria-live="polite"><span>{t.result}</span><strong>{format(payoutMicro(baseBetMicro, payoutX100))}</strong>{#if wins.length}<button class="details" on:click={() => dialog = "details"}>{t.details} · {wins.length}</button>{/if}</section>
  <footer>
    <dl><div><dt>{t.balance}</dt><dd>{format(balanceMicro)}</dd></div><div><dt>{t.base}</dt><dd>{format(baseBetMicro)}</dd></div><div><dt>{t.cost}</dt><dd>{format(modeCost("base"))}</dd></div></dl>
    <div class="actions">
      {#if replayMode}
        <button class="buy" disabled={!replayReady || busy} on:click={playReplay}>{state === "REPLAY_RESULT" ? t.replayAgain : t.replayPlay}</button>
      {:else}
        <button class="buy" disabled={jurisdiction.disabledBuyFeature || !canAfford("bonus") || busy || (state !== "IDLE" && state !== "RESULT")} on:click={() => dialog = "buy"}>{t.buy}<small>{BONUS_COST_MULTIPLIER}× B</small></button>
        <button class="spin" disabled={!canAfford("base") || busy || (state !== "IDLE" && state !== "RESULT")} aria-label={social ? t.play : t.spin} on:click={() => requestRound("base")}>↻</button>
      {/if}
    </div>
  </footer>
  {#if errorMessage}<div class="blocking" role="alert"><span>{errorMessage}</span><button on:click={() => location.reload()}>{t.retry}</button></div>{/if}
</main>

{#if dialog}
  <div class="backdrop" role="presentation" on:click|self={closeDialog}>
    <div class="dialog" role="dialog" aria-modal="true" aria-labelledby="dialog-title">
      <button class="close" aria-label={t.close} on:click={closeDialog}>×</button>
      {#if dialog === "rules"}
        <h2 id="dialog-title">{t.rules}</h2>
        <p>{t.rulesP1}</p><p>{t.rulesP2}</p><p>{t.rulesP3}</p><p>{t.disclaimer}</p>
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
        <ol>{#each wins as win}<li>{t.line} {win.lineId} · {win.symbol} × {win.length} · {t.chain} {win.multiplier}× · {win.creditedX100 / 100}B</li>{/each}</ol>
      {/if}
    </div>
  </div>
{/if}
