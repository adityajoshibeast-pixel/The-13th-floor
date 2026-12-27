type Child = Node | string | number | null | undefined | false | Child[];
type Props = Record<string, unknown> | null;
/** h('div.card#id', { onclick, title }, child, ...) */
export function h<T extends HTMLElement = HTMLElement>(sel: string, props?: Props, ...kids: Child[]): T {
  const m = sel.match(/^[a-z0-9]+/i), e = document.createElement(m ? m[0] : 'div'); for (const q of sel.slice(m ? m[0].length : 0).match(/[.#][^.#]+/g) ?? []) { if (q[0] === '.') e.classList.add(q.slice(1)); else e.id = q.slice(1); }
  if (e instanceof HTMLButtonElement) e.type = 'button'; for (const [k, v] of Object.entries(props ?? {})) { if (v === undefined || v === null || v === false) continue; if (k.startsWith('on')) e.addEventListener(k.slice(2), v as EventListener); else if (k === 'html') e.innerHTML = String(v); else if (k === 'style') e.setAttribute('style', String(v)); else if (k in e && !['list', 'form', 'role'].includes(k)) (e as unknown as Record<string, unknown>)[k] = v; else e.setAttribute(k, String(v === true ? '' : v)); } add(e, kids); return e as T;
}
function add(e: Node, kids: Child[]): void { for (const k of kids) { if (k === null || k === undefined || k === false) continue; if (Array.isArray(k)) add(e, k); else e.appendChild(k instanceof Node ? k : document.createTextNode(String(k))); } }
export const clear = (e: HTMLElement): HTMLElement => { e.replaceChildren(); return e; };
export const fmtTime = (s: number): string => { const q = Math.floor(s); return `${Math.floor(q / 3600)}:${String(Math.floor((q % 3600) / 60)).padStart(2, '0')}:${String(q % 60).padStart(2, '0')}`; };
/** arrow keys move focus through the buttons of a panel, like a gamepad would */
export function roving(root: HTMLElement): () => void { const f = (e: KeyboardEvent): void => { if (!['ArrowDown', 'ArrowUp'].includes(e.key) || e.target instanceof HTMLInputElement && e.target.type === 'range') return; const l = [...root.querySelectorAll<HTMLElement>('button:not([disabled]), input, select, [tabindex="0"]')].filter(x => x.offsetParent !== null); if (!l.length) return; const i = l.indexOf(document.activeElement as HTMLElement); e.preventDefault(); l[(i + (e.key === 'ArrowDown' ? 1 : -1) + l.length) % l.length].focus(); }; root.addEventListener('keydown', f); return () => root.removeEventListener('keydown', f); }
