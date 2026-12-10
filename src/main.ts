import { Hud } from './app/hud';
import { Keyboard, P1_KEYS, P2_KEYS } from './app/keyboard';
import { Match } from './app/match';
import { Menu, renderMoveList } from './app/menu';
import { readParams } from './app/params';
import type { MatchConfig, RosterEntry } from './app/roster';
import { TouchControls } from './app/touch';
import { prefersReducedMotion } from './effects';
import { CHAR_IDS, NO_INPUT, type GameState } from './logic';
import { Renderer, type FighterTag } from './render/renderer';
import { loadSheets, variantCount, type SpriteSheet } from './render/sprites';
import { resultText } from './app/result';
import './style.css';

type Screen = 'menu' | 'play' | 'paused' | 'result';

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

  const sheets: ReadonlyMap<string, SpriteSheet> = await loadSheets(CHAR_IDS);
  const keyboard = new Keyboard(window);
  const touch = new TouchControls($('#stick'), $('#knob'), [...document.querySelectorAll<HTMLElement>('.pad-btn')]);
  const hud = new Hud($('#hud'));
  const menu = new Menu($('#menu'));
  renderMoveList($('#move-list'));
  if (params.mode) menu.setMode(params.mode);

  let screen: Screen = 'menu';
  let match = new Match({ mode: '2v2', p1Char: 'bram', p2Char: 'suzu', p2: 'off', seed: 99, autoP1: true }, 1);
  let renderer = new Renderer(ctx, sheets, makeTags(match.roster), prefersReducedMotion);

  const show = (next: Screen): void => {
    screen = next;
    $('#menu').hidden = next !== 'menu';
    $('#help').hidden = true;
    $('#result').hidden = next !== 'result';
    $('#hud').hidden = next === 'menu';
    $('#btn-pause').hidden = next !== 'play';
    document.body.dataset.screen = next;
  };

  const start = (config: MatchConfig): void => {
    match = new Match(config, params.speed);
    renderer = new Renderer(ctx, sheets, makeTags(match.roster), prefersReducedMotion);
    hud.build(match.roster);
    show('play');
  };

  const startFromMenu = (): void => {
    const seed = params.seed ?? Math.floor(Math.random() * 2 ** 31);
    start({ ...menu.value, seed, autoP1: params.auto });
  };

  const openHelp = (fromGame: boolean): void => {
    if (fromGame) screen = 'paused';
    $('#help').hidden = false;
    $('#btn-quit').hidden = !fromGame;
  };

  const closeHelp = (): void => {
    $('#help').hidden = true;
    if (screen === 'paused') screen = 'play';
  };

  $('#btn-start').addEventListener('click', startFromMenu);
  $('#btn-help').addEventListener('click', () => openHelp(false));
  $('#btn-help-close').addEventListener('click', closeHelp);
  $('#btn-pause').addEventListener('click', () => openHelp(true));
  $('#btn-quit').addEventListener('click', () => show('menu'));
  $('#btn-rematch').addEventListener('click', () => start({ ...match.config, seed: match.config.seed + 1 }));
  $('#btn-menu').addEventListener('click', () => show('menu'));
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'Escape') return;
    if (screen === 'play') openHelp(true);
    else if (screen === 'paused') closeHelp();
  });

  const finish = (): void => {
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
    const running = screen === 'play' || screen === 'menu' || screen === 'result';
    if (running) {
      const human = screen === 'play';
      const p1 = human ? merge(keyboard.read(P1_KEYS), touch.read()) : NO_INPUT;
      const p2 = human ? keyboard.read(P2_KEYS) : NO_INPUT;
      match.advance(dt, { p1, p2 }, (events, s) => renderer.handleEvents(events, s));
      if (screen === 'menu' && match.resultReady) {
        match = new Match({ ...match.config, seed: match.config.seed + 1 }, 1);
        renderer = new Renderer(ctx, sheets, makeTags(match.roster), prefersReducedMotion);
      }
      if (screen === 'play' && match.resultReady) finish();
    }
    renderer.render(match.current, running ? dt : 0);
    if (screen !== 'menu') hud.update(match.current);
    requestAnimationFrame(frame);
  };

  if (params.test) window.__brawl = { screen: () => screen, state: () => (screen === 'menu' ? null : match.current) };
  show('menu');
  menu.refresh();
  if (params.start) startFromMenu();
  requestAnimationFrame(frame);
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
  document.body.innerHTML = `<p class="fatal">遊戲載入失敗：${msg}</p>`;
});
