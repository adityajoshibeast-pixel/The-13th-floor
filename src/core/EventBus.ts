/** Tiny typed event bus; every system talks through this. */
export interface GameEvents {
  interact: { id: string }; enterRoom: { room: string; from: string | null }; flag: { key: string; value: unknown }; puzzleSolved: { id: string }; puzzleFailed: { id: string };
  dialogueEnd: { id: string }; dialogueStart: { id: string; npc: string }; evidence: { id: string }; item: { id: string }; objective: { id: string; text: string }; objectiveDone: { id: string };
  chapter: { n: number }; subtitle: { speaker: string; text: string; seconds: number }; toast: { text: string; kind?: string }; quality: { preset: string }; settings: Record<string, never>;
  lift: { state: string; floor: string }; saved: { slot: string }; door: { id: string; open: boolean }; anomaly: { id: string; phase: 'start' | 'end' }; footstep: { surface: string; run: boolean };
}
type Fn<T> = (e: T) => void;
export class EventBus {
  private map = new Map<string, Set<Fn<never>>>();
  on<K extends keyof GameEvents>(k: K, fn: Fn<GameEvents[K]>): () => void {
    let s = this.map.get(k); if (!s) this.map.set(k, (s = new Set())); s.add(fn as Fn<never>); return () => s.delete(fn as Fn<never>);
  }
  emit<K extends keyof GameEvents>(k: K, e: GameEvents[K]): void { for (const fn of [...(this.map.get(k) ?? [])]) (fn as Fn<GameEvents[K]>)(e); }
  clear(): void { this.map.clear(); }
}
export const bus = new EventBus();
