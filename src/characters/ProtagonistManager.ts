import data from '../data/protagonists.json';
import type { CharacterFactory, CharId, Rig } from './CharacterFactory';
export type ProtagonistId = 'alex' | 'amelia';
export interface Protagonist { protagonistId: ProtagonistId; protagonistName: string; fullName: string; age: number; profession: string; subjectPronoun: string; objectPronoun: string; possessivePronoun: string; voiceProfile: string; characterModel: string; animationProfile: string; biography: string; eyeOffset: number }
/** Single source of truth for who is being played. Dialogue, voice, body, mirrors, saves and endings all read from here. */
export class ProtagonistManager {
  private sel: Protagonist = (data as Protagonist[])[0]; private rigs = new Map<string, Rig>(); private listeners = new Set<(p: Protagonist) => void>();
  constructor(private factory: CharacterFactory) {}
  getAvailableCharacters(): Protagonist[] { return data as Protagonist[]; }
  select(id: ProtagonistId): Protagonist { const p = (data as Protagonist[]).find(q => q.protagonistId === id); if (p) { this.sel = p; for (const f of this.listeners) f(p); } return this.sel; }
  onSelect(f: (p: Protagonist) => void): void { this.listeners.add(f); }
  getSelected(): Protagonist { return this.sel; }
  /** loads (once) the rig of the selected character */
  async getModel(id: ProtagonistId = this.sel.protagonistId): Promise<Rig> { let r = this.rigs.get(id); if (!r) { r = await this.factory.create(id as CharId); this.rigs.set(id, r); } return r; }
  unloadUnused(): void { for (const [k, r] of [...this.rigs]) if (k !== this.sel.protagonistId) { r.dispose(); this.rigs.delete(k); } }
  getVoiceProfile(): string { return this.sel.voiceProfile; }
  getPronouns(): { subject: string; object: string; possessive: string } { return { subject: this.sel.subjectPronoun, object: this.sel.objectPronoun, possessive: this.sel.possessivePronoun }; }
  /** replaces {name} {fullName} {they} {them} {their} (and capitalised forms) in shared text */
  fill(s: string): string { const p = this.sel, cap = (x: string): string => x[0].toUpperCase() + x.slice(1); return s.replace(/\{(\w+)\}/g, (m, k: string) => ({ name: p.protagonistName, fullName: p.fullName, NAME: p.protagonistName.toUpperCase(), they: p.subjectPronoun, them: p.objectPronoun, their: p.possessivePronoun, They: cap(p.subjectPronoun), Them: cap(p.objectPronoun), Their: cap(p.possessivePronoun) } as Record<string, string>)[k] ?? m); }
  serialize(): { protagonist: ProtagonistId } { return { protagonist: this.sel.protagonistId }; }
  restore(d: { protagonist?: string }): void { this.select(d.protagonist === 'amelia' ? 'amelia' : 'alex'); }
}
