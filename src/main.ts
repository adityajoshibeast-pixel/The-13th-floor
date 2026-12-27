import './ui/fonts.css';
import './ui/style.css';
import { Game } from './core/Game';
const canvas = document.getElementById('view') as HTMLCanvasElement, root = document.getElementById('ui') as HTMLElement;
const fail = (title: string, text: string): void => { root.innerHTML = ''; const d = document.createElement('div'); d.className = 'lost'; const h = document.createElement('h2'), p = document.createElement('p'); h.textContent = title; p.textContent = text; d.append(h, p); root.append(d); };
try { const game = new Game(canvas, root); game.boot().catch((e: unknown) => { console.error(e); fail('The game could not start', String((e as Error)?.message ?? e)); }); } catch (e) { console.error(e); fail('This computer cannot show the game', 'It needs WebGL 2. Updating the graphics driver usually helps.'); }
