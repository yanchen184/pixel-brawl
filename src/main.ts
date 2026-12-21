import { Hud } from './app/hud';
import { Sound } from './app/sound';
import { Keyboard, P1_KEYS, P2_KEYS } from './app/keyboard';
import { Match } from './app/match';
import { Menu, renderMoveList } from './app/menu';
import { readParams } from './app/params';
import type { MatchConfig, RosterEntry } from './app/roster';
import { isShakeReduced } from './app/settings';
import { TouchControls } from './app/touch';
import { prefersReducedMotion } from './effects';
import { CHAR_IDS, NO_INPUT, type GameState } from './logic';
import type { CameraView } from './render/camera';
import { Renderer, type FighterTag } from './render/renderer';
import { loadArt, type Art } from './render/art';
import { variantCount } from './render/sprites';
import { resultText } from './app/result';
import { OnlineController, type OnlineScreen, type OnlineTestInfo } from './online/onlineController';
import { IS_CG } from './platform/target';
import { cg } from './cg/bridge';
import { CgArcade } from './cg/arcadeUi';
import { buzz } from './app/haptics';
import { L, applyStaticText, setLang } from './i18n';
import './style.css';

type Screen = 'title' | 'menu' | 'play' | 'paused' | 'result' | 'cg-result' | `online-${OnlineScreen}`;

const $ = <T extends HTMLElement>(sel: string): T => {
  const el = document.querySelector<T>(sel);
  if (!el) throw new Error(`Missing element: ${sel}`);
  return el;
};

function makeTags(roster: readonly RosterEntry[]): Map<number, FighterTag> {
  const seen = new Map<string, number>();
  return new Map(
    roster.map((r, id) => {
      const n = seen.get(r.setup.charId) ?? 0;
      seen.set(r.setup.charId, n + 1);
      const label = r.seat === 'cpu' ? 'CPU' : r.seat.toUpperCase();
      return [id, { label, sheetKey: `${r.setup.charId}-${n % variantCount(r.setup.charId)}` }];
    }),
  );
}

interface TestHook {
  readonly screen: () => Screen;
  readonly state: () => GameState | null;
  readonly online: () => OnlineTestInfo;
  readonly drop: () => void;
  readonly camera: () => CameraView | null;
  readonly adPaused: () => boolean;
  /** Ends the current arcade fight as a player-1 win. */
  readonly arcadeWin: () => void;
}

declare global {
  interface Window {
    __brawl?: TestHook;
  }
}

async function boot(): Promise<void> {
  const params = readParams(window.location.search);
  const canvas = $<HTMLCanvasElement>('#screen');
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('2D canvas is not available');
  ctx.imageSmoothingEnabled = false;

  if (IS_CG) {
    await cg().init();
    cg().loadingStart();
    setLang(cg().lang);
    document.documentElement.lang = cg().lang === 'zh' ? 'zh-Hant' : 'en';
    applyStaticText(document.body);
  }
  watchTouchUi();
  const reducedMotion = (): boolean => prefersReducedMotion() || isShakeReduced();
  const art: Art = await loadArt(CHAR_IDS);
  const keyboard = new Keyboard(window);
  const touch = new TouchControls($('#stick'), $('#knob'), [...document.querySelectorAll<HTMLElement>('.pad-btn')], () => performance.now());
  const hud = new Hud($('#hud'));
  const sound = new Sound();
  const muteBtn = $('#btn-mute');
  const syncMute = (): void => {
    muteBtn.textContent = sound.muted ? '🔇' : '🔊';
    muteBtn.setAttribute('aria-pressed', String(sound.muted));
  };
  syncMute();
  muteBtn.addEventListener('click', () => {
    sound.unlock();
    sound.setMuted(!sound.muted);
    syncMute();
  });
  let sdkMuted = false;
  let adPaused = false;
  const syncExternalMute = (): void => sound.setExternalMute(sdkMuted || adPaused);
  if (IS_CG)
    cg().onMuteChange((m) => {
      sdkMuted = m;
      syncExternalMute();
    });
  const unlockAudio = (): void => sound.unlock();
  window.addEventListener('pointerdown', unlockAudio, { once: true });
  window.addEventListener('keydown', unlockAudio, { once: true });
  const menu = new Menu($('#menu'));
  renderMoveList($('#move-list'));
  if (params.mode) menu.select('mode', params.mode);
  if (params.stage) menu.select('stage', params.stage);
  if (params.char) menu.select('char', params.char);

  let screen: Screen = 'title';
  let match = new Match({ mode: '2v2', p1Char: 'bram', p2Char: 'suzu', p2: 'off', seed: 99, autoP1: true }, 1);
  let renderer = new Renderer(ctx, art, makeTags(match.roster), reducedMotion);
  let arcade: CgArcade | null = null;

  const setGameplay = (on: boolean): void => {
    if (!IS_CG) return;
    if (on) cg().gameplayStart();
    else cg().gameplayStop();
  };

  const show = (next: Screen): void => {
    screen = next;
    $('#title').hidden = next !== 'title';
    $('#menu').hidden = next !== 'menu';
    $('#help').hidden = true;
    $('#result').hidden = next !== 'result';
    arcade?.setResultVisible(next === 'cg-result');
    setGameplay(next === 'play');
    $('#online').hidden = next !== 'online-room';
    $('#online-result').hidden = next !== 'online-result';
    $('#hud').hidden = next === 'title' || next === 'menu' || next === 'online-room';
    $('#btn-pause').hidden = next !== 'play';
    $('#btn-online-quit').hidden = next !== 'online-play';
    $('#btn-mute').hidden = next !== 'play' && next !== 'online-play';
    document.body.dataset.screen = next;
  };

  let onlineView: GameState | null = null;
  const online = new OnlineController({
    show: (next) => {
      if (next === null) {
        onlineView = null;
        show('menu');
        return;
      }
      show(`online-${next}`);
    },
    startMatch: (tags, entries) => {
      renderer = new Renderer(ctx, art, tags, reducedMotion);
      hud.buildEntries(entries);
      onlineView = null;
    },
    events: (events, s) => {
      renderer.handleEvents(events, s);
      sound.play(events);
    },
  });

  const start = (config: MatchConfig): void => {
    match = new Match(config, params.speed);
    renderer = new Renderer(ctx, art, makeTags(match.roster), reducedMotion);
    hud.build(match.roster);
    show('play');
  };

  const startFromMenu = (): void => {
    const seed = params.seed ?? Math.floor(Math.random() * 2 ** 31);
    start({ ...menu.value, seed, autoP1: params.auto });
  };

  const openHelp = (fromGame: boolean): void => {
    if (fromGame) {
      screen = 'paused';
      setGameplay(false);
    }
    $('#help').hidden = false;
    $('#btn-quit').hidden = !fromGame;
  };

  const closeHelp = (): void => {
    $('#help').hidden = true;
    if (screen === 'paused') {
      screen = 'play';
      setGameplay(true);
    }
  };

  $('#btn-start').addEventListener('click', startFromMenu);
  $('#btn-help').addEventListener('click', () => openHelp(false));
  $('#btn-help-close').addEventListener('click', closeHelp);
  $('#btn-pause').addEventListener('click', () => openHelp(true));
  $('#btn-quit').addEventListener('click', () => {
    if (arcade?.active) {
      arcade.leave();
      arcade.renderTitle();
      show('title');
      return;
    }
    show('menu');
  });
  $('#btn-rematch').addEventListener('click', () => start({ ...match.config, seed: match.config.seed + 1 }));
  $('#btn-menu').addEventListener('click', () => show('menu'));
  $('#btn-online').addEventListener('click', () => void online.open(null));
  $('#btn-title-start').addEventListener('click', () => show('menu'));
  $('#btn-title-online').addEventListener('click', () => void online.open(null));
  $('#btn-to-title').addEventListener('click', () => show('title'));
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape') return;
    if (screen === 'play') openHelp(true);
    else if (screen === 'paused') closeHelp();
  });

  const finish = (): void => {
    if (arcade?.active) {
      arcade.finish(match.current.winner);
      return;
    }
    const r = resultText(match.current.winner, match.roster, match.config);
    $('#result-title').textContent = r.title;
    $('#result-sub').textContent = r.sub;
    $('#result').dataset.winner = String(match.current.winner);
    show('result');
  };

  let last = performance.now();
  const frame = (now: number): void => {
    const dt = (now - last) / 1000;
    last = now;
    if (online.active) {
      const playing = screen === 'online-play';
      const input = playing ? merge(keyboard.read(P1_KEYS), touch.read()) : NO_INPUT;
      onlineView = online.frame(dt, input) ?? onlineView;
      if (onlineView && screen !== 'online-room') {
        renderer.render(onlineView, dt);
        hud.update(onlineView);
      } else {
        renderer.render(match.current, 0);
      }
      requestAnimationFrame(frame);
      return;
    }
    const running = !adPaused && (screen === 'play' || screen === 'menu' || screen === 'result' || screen === 'cg-result');
    if (running) {
      const human = screen === 'play';
      const solo = IS_CG && match.config.p2 === 'off';
      const keys = solo ? merge(keyboard.read(P1_KEYS), keyboard.read(P2_KEYS)) : keyboard.read(P1_KEYS);
      const p1 = human ? merge(keys, touch.read()) : NO_INPUT;
      const p2 = human && !solo ? keyboard.read(P2_KEYS) : NO_INPUT;
      match.advance(dt, { p1, p2 }, (events, s) => {
        renderer.handleEvents(events, s);
        if (human) sound.play(events);
        if (human) buzz(events, reducedMotion());
        if (human && arcade) for (const e of events) if (e.type === 'cast' && e.fighter === 0) arcade.noteCast();
      });
      if (screen === 'menu' && match.resultReady) {
        match = new Match({ ...match.config, seed: match.config.seed + 1 }, 1);
        renderer = new Renderer(ctx, art, makeTags(match.roster), reducedMotion);
      }
      if (screen === 'play' && match.resultReady) finish();
    }
    renderer.render(match.current, running ? dt : 0);
    if (screen !== 'menu' && screen !== 'title') hud.update(match.current);
    requestAnimationFrame(frame);
  };

  if (IS_CG) {
    for (const id of ['#btn-online', '#btn-title-online']) $(id).hidden = true;
    arcade = new CgArcade({
      start: (config) => start({ ...config, autoP1: config.autoP1 || params.auto }),
      showTitle: () => show('title'),
      showFreeBattle: () => show('menu'),
      showResult: () => show('cg-result'),
      setAdPause: (on) => {
        adPaused = on;
        syncExternalMute();
      },
    });
    arcade.mount($('#title .title-body'), $('#app'), $('#stage-wrap'));
  }

  if (params.test) {
    window.__brawl = {
      screen: () => screen,
      state: () => (online.active ? onlineView : screen === 'menu' || screen === 'title' ? null : match.current),
      online: () => online.testInfo(),
      drop: () => online.dropForTest(),
      camera: () => renderer.camera,
      adPaused: () => adPaused,
      arcadeWin: () => {
        if (screen === 'play' && arcade?.active) arcade.finish(0);
      },
    };
  }
  show(params.start || params.room || params.online ? 'menu' : 'title');
  menu.refresh();
  if (params.room || params.online) void online.open(params.room);
  else if (params.start) startFromMenu();
  if (IS_CG) cg().loadingStop();
  requestAnimationFrame(frame);
}

/** Marks <html> with `touch-ui` when the on-screen controls are used: the SDK device type on CrazyGames, a coarse pointer elsewhere. */
function watchTouchUi(): void {
  const root = document.documentElement;
  if (IS_CG) {
    root.classList.toggle('touch-ui', cg().deviceType !== 'desktop');
    return;
  }
  const coarse = window.matchMedia('(pointer: coarse)');
  const sync = (): void => void root.classList.toggle('touch-ui', coarse.matches);
  sync();
  coarse.addEventListener('change', sync);
}

function merge(a: typeof NO_INPUT, b: typeof NO_INPUT): typeof NO_INPUT {
  return {
    up: a.up || b.up,
    down: a.down || b.down,
    left: a.left || b.left,
    right: a.right || b.right,
    attack: a.attack || b.attack,
    jump: a.jump || b.jump,
    defend: a.defend || b.defend,
  };
}

boot().catch((err: unknown) => {
  const msg = err instanceof Error ? err.message : String(err);
  const fatal = document.createElement('p');
  fatal.className = 'fatal';
  fatal.textContent = L(`遊戲載入失敗：${msg}`, `The game failed to load: ${msg}`);
  document.body.replaceChildren(fatal);
});
