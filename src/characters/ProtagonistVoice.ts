import type { ProtagonistManager } from './ProtagonistManager';
/** File naming for spoken lines. Lines that mention the protagonist, or are spoken by them, exist once per protagonist. */
export class ProtagonistVoice {
  constructor(private who: ProtagonistManager) {}
  static varies(speaker: string, text: string): boolean { return speaker === 'player' || /\{\w+\}/.test(text); }
  path(lineId: string, speaker: string, text: string): string { const id = this.who.getSelected().protagonistId; return ProtagonistVoice.varies(speaker, text) ? `audio/${speaker === 'player' ? `protagonists/${id}` : 'voice'}/${lineId}${speaker === 'player' ? '' : '.' + id}` : `audio/voice/${lineId}`; }
}
