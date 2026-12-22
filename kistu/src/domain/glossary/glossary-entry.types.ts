export interface GlossaryEntry {
  id: string;
  projectId: string;
  source: string;
  target: string;
  type: 'term' | 'character' | 'place';
  note: string;
}