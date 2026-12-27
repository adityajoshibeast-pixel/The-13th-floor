import { Config } from './Config';
export interface SaveData {
  version: number; slot: string; protagonist: 'alex' | 'amelia'; protagonistName: string; chapter: number; chapterName: string; playtime: number; date: number; completion: number;
  world: Record<string, string | number | boolean>; inventory: unknown; puzzles: unknown; objective: string | null; zone: string; room: string; position: [number, number, number]; yaw: number; pitch: number; versions: Record<string, string>; doors: Record<string, string>; flashlight: boolean;
}
const DB = 't13-saves', STORE = 'saves', LS = 't13.save.';
/** IndexedDB with a versioned localStorage mirror, so a blocked database never loses progress. */
export class SaveManager {
  private db: IDBDatabase | null = null; readonly slots = ['auto', 'slot1', 'slot2', 'slot3'];
  async init(): Promise<void> {
    this.db = await new Promise(res => { try { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => r.result.createObjectStore(STORE); r.onsuccess = () => res(r.result); r.onerror = () => res(null); r.onblocked = () => res(null); } catch { res(null); } });
  }
  static migrate(d: SaveData | null | undefined): SaveData | null { if (!d || typeof d !== 'object' || !d.world || !d.protagonist) return null; if ((d.version ?? 0) > Config.saveVersion) return null; return { ...d, version: Config.saveVersion, versions: d.versions ?? {}, doors: d.doors ?? {} }; }
  async write(d: SaveData): Promise<boolean> {
    let ok = false; const s = JSON.stringify(d);
    try { localStorage.setItem(LS + d.slot, s); ok = true; } catch { /* storage full or blocked */ }
    if (this.db) ok = await new Promise<boolean>(res => { const t = this.db!.transaction(STORE, 'readwrite'); t.objectStore(STORE).put(s, d.slot); t.oncomplete = () => res(true); t.onerror = () => res(ok); }) || ok;
    return ok;
  }
  async read(slot: string): Promise<SaveData | null> {
    let s: string | null = null;
    if (this.db) s = await new Promise(res => { const r = this.db!.transaction(STORE).objectStore(STORE).get(slot); r.onsuccess = () => res((r.result as string) ?? null); r.onerror = () => res(null); });
    if (!s) { try { s = localStorage.getItem(LS + slot); } catch { s = null; } }
    try { return SaveManager.migrate(s ? JSON.parse(s) as SaveData : null); } catch { return null; }
  }
  async list(): Promise<Record<string, SaveData | null>> { const o: Record<string, SaveData | null> = {}; for (const s of this.slots) o[s] = await this.read(s); return o; }
  async remove(slot: string): Promise<void> { try { localStorage.removeItem(LS + slot); } catch { /* ignore */ } if (this.db) await new Promise<void>(res => { const t = this.db!.transaction(STORE, 'readwrite'); t.objectStore(STORE).delete(slot); t.oncomplete = () => res(); t.onerror = () => res(); }); }
}
