export interface PromptBlock {
  id: string;
  title: string;
  enabled: boolean;
  text: string;
}

export interface PromptSet {
  temperature: number;
  maxTokens: number;
  blocks: PromptBlock[];
}

export interface Cover {
  id: string;
  volumeId: string | null;
  file: string;
  primary: boolean;
}