export interface Character {
  id: string;
  projectId: string;
  name: string;
  translatedName: string;
  aliases: string[];
  role: string;
  gender: string;
  age: string;
  look: string;
  personality: string;
  speech: string;
  pronouns: string;
  bio: string;
  notes: string;
  relations: { characterId: string; relation: string }[];
  color: number;
  font: string;
}