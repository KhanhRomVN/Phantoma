export interface Rect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TextRegion extends Rect {
  id: string;
  order: number;
  type: 'speech' | 'thought' | 'narration';
  sourceText: string;
  translatedText: string;
  confidence: number;
  flag: '' | 'low-conf' | 'order';
  speakerId: string | null;
}

export interface SoundEffect extends Rect {
  id: string;
  sourceText: string;
  translatedText: string;
  kind: 'on-art' | 'texture';
  cleaned: boolean;
}

export interface MaskStroke {
  tool: 'mask' | 'clone' | 'heal';
  radius: number;
  points: { x: number; y: number }[];
}

export interface TextLayer extends Rect {
  id: string;
  regionId: string | null;
  text: string;
  font: string;
  size: number;
}

export interface Page {
  schemaVersion: number;
  id: string;
  chapterId: string;
  number: number;
  width: number;
  height: number;
  regions: TextRegion[];
  soundEffects: SoundEffect[];
  strokes: MaskStroke[];
  layers: TextLayer[];
  reviewed: boolean;
  version: number;
}