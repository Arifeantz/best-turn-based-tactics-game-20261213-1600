// Mouse and keyboard input. Translates raw events into game intents and
// hands them to the hooks main.js registers: button presses, tile clicks,
// cursor movement and shortcuts (arrows/WASD, Enter, Esc, Tab, Space, 1/2/3).
import { G } from './state.js';
import { LAYOUT, tileFromPixel } from './effects.js';
import { uiButtons } from './render-hud.js';
import { ensureAudio } from './audio.js';

export function attachInput(canvas, hooks) {
  G.mouse = { x: -99, y: -99 };

  function toGameCoords(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) * (LAYOUT.W / rect.width),
      y: (event.clientY - rect.top) * (LAYOUT.H / rect.height),
    };
  }

  canvas.addEventListener('mousemove', (event) => {
    const p = toGameCoords(event);
    G.mouse = p;
    const tile = tileFromPixel(p.x, p.y);
    G.hover = tile;
    if (tile) G.cursor = { x: tile.x, y: tile.y };
    hooks.onHover(tile, p);
  });

  canvas.addEventListener('mouseleave', () => {
    G.hover = null;
    G.mouse = { x: -99, y: -99 };
  });

  canvas.addEventListener('click', (event) => {
    ensureAudio();
    const p = toGameCoords(event);
    const hit = uiButtons.slice().reverse().find((b) =>
      p.x >= b.x && p.x <= b.x + b.w && p.y >= b.y && p.y <= b.y + b.h);
    if (hit) { hooks.onButton(hit.id); return; }
    const tile = tileFromPixel(p.x, p.y);
    if (tile) hooks.onTile(tile.x, tile.y);
  });

  canvas.addEventListener('contextmenu', (event) => {
    event.preventDefault();
    hooks.onCancel();
  });

  window.addEventListener('keydown', (event) => {
    ensureAudio();
    const key = event.key;
    const move = (dx, dy) => {
      event.preventDefault();
      G.cursor = {
        x: Math.max(0, Math.min(11, G.cursor.x + dx)),
        y: Math.max(0, Math.min(8, G.cursor.y + dy)),
      };
      G.hover = { x: G.cursor.x, y: G.cursor.y };
      hooks.onHover(G.cursor, null);
    };
    if (key === 'ArrowLeft' || key === 'a' || key === 'A') move(-1, 0);
    else if (key === 'ArrowRight' || key === 'd' || key === 'D') move(1, 0);
    else if (key === 'ArrowUp' || key === 'w' || key === 'W') move(0, -1);
    else if (key === 'ArrowDown' || key === 's' || key === 'S') move(0, 1);
    else if (key === 'Enter') { event.preventDefault(); hooks.onTile(G.cursor.x, G.cursor.y); }
    else if (key === 'Escape') hooks.onCancel();
    else if (key === 'Tab') { event.preventDefault(); hooks.onInspectNext(); }
    else if (key === ' ') { event.preventDefault(); hooks.onButton('end-activation'); }
    else if (key === '1') hooks.onButton('mode-move');
    else if (key === '2') hooks.onButton('mode-attack');
    else if (key === '3') hooks.onButton('mode-ability');
    else if (key === 'h' || key === 'H' || key === '?') hooks.onButton('help');
    else if (key === 'm' || key === 'M') hooks.onButton('sound');
  });
}
