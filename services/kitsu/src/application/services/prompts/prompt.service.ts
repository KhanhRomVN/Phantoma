import type { Character } from '../../../domain/character/character.types';
import type { GlossaryEntry } from '../../../domain/glossary/glossary-entry.types';
import type { PromptSet } from '../../../domain/prompt/prompt.types';
import { AppError } from '../../errors/app.error';
import type { ProjectFileSystemPort } from '../../ports/filesystem/project-file-system.port';
import { asObject, requireText } from '../../validation/validation';
import type { ProjectService } from '../projects/project.service';

const block = (id: string, title: string, text: string) => ({ id, title, enabled: true, text });

const DEFAULT_PROMPTS: PromptSet = {
  temperature: 0.4,
  maxTokens: 4096,
  blocks: [
    block('sys', 'Role & rules', 'You are a professional manga translator working from {{source}} into {{target}}. Preserve tone, humor and each character’s voice.'),
    block('chars', 'Characters', 'Cast and how they speak:\n{{characters}}'),
    block('gloss', 'Glossary', 'Always use these fixed translations:\n{{glossary}}'),
    block('input', 'Page input', 'Translate these lines, in reading order:\n{{lines}}'),
    block('out', 'Output format', 'Return only valid JSON: [{"n": number, "text": string}]'),
  ],
};

export class PromptService {
  constructor(
    private readonly projects: ProjectService,
    private readonly files: ProjectFileSystemPort,
  ) {}

  async get(projectId: string): Promise<PromptSet> {
    return (await this.files.readJson<PromptSet>(await this.path(projectId))) ?? DEFAULT_PROMPTS;
  }

  async save(projectId: string, body: unknown): Promise<PromptSet> {
    const { temperature, maxTokens, blocks } = asObject(body);
    if (typeof temperature !== 'number' || temperature < 0 || temperature > 2) throw new AppError('temperature is invalid');
    if (typeof maxTokens !== 'number' || !Number.isInteger(maxTokens) || maxTokens < 1) throw new AppError('maxTokens is invalid');
    if (!Array.isArray(blocks)) throw new AppError('blocks must be an array');
    const prompts: PromptSet = {
      temperature,
      maxTokens,
      blocks: blocks.map((raw) => {
        const item = asObject(raw);
        return {
          id: requireText(item.id, 'blocks.id'),
          title: requireText(item.title, 'blocks.title'),
          enabled: item.enabled !== false,
          text: requireText(item.text, 'blocks.text'),
        };
      }),
    };
    await this.files.writeJson(await this.path(projectId), prompts);
    return prompts;
  }

  // Chỉ ghép chuỗi từ dữ liệu project, không gọi LLM.
  async preview(projectId: string): Promise<{ text: string }> {
    const project = await this.projects.get(projectId);
    const characters = (await this.files.readJson<Character[]>(`${project.folder}/characters.json`)) ?? [];
    const glossary = (await this.files.readJson<GlossaryEntry[]>(`${project.folder}/glossary.json`)) ?? [];
    const values: Record<string, string> = {
      source: project.sourceLang,
      target: project.targetLang,
      characters: characters.map((c) => `- ${c.translatedName || c.name}: ${c.speech}`).join('\n'),
      glossary: glossary.map((g) => `- ${g.source} => ${g.target}`).join('\n'),
      lines: '1. <dòng thoại của trang>',
    };
    const { blocks } = await this.get(projectId);
    const text = blocks
      .filter((item) => item.enabled)
      .map((item) => item.text.replace(/\{\{\s*(\w+)\s*\}\}/g, (match, name) => values[name] ?? match))
      .join('\n\n');
    return { text };
  }

  private async path(projectId: string): Promise<string> {
    return `${(await this.projects.get(projectId)).folder}/prompts.json`;
  }
}