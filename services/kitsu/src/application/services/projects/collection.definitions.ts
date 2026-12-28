import path from 'path';
import type { Character } from '../../../domain/character/character.types';
import type { Source } from '../../../domain/source/source.types';
import type { GlossaryEntry } from '../../../domain/glossary/glossary-entry.types';
import type { Volume } from '../../../domain/project/project.types';
import { AppError } from '../../errors/app.error';
import { optionalText, requireText, textList } from '../../validation/validation';

const GLOSSARY_TYPES: GlossaryEntry['type'][] = ['term', 'character', 'place'];

function requireNumber(value: unknown, field: string): number {
  if (typeof value !== 'number' || !Number.isFinite(value) || value < 0) throw new AppError(`${field} is invalid`);
  return value;
}

export const volumeDefinition = {
  file: 'volumes.json',
  idPrefix: 'vol',
  read: (input: Record<string, unknown>, current?: Volume) => ({
    number: requireNumber(input.number ?? current?.number, 'number'),
    title: optionalText(input.title, 'title', current?.title),
  }),
};

export const sourceDefinition = {
  file: 'sources.json',
  idPrefix: 'src',
  read: (input: Record<string, unknown>, current?: Source) => {
    const sourcePath = requireText(input.path ?? current?.path, 'path');
    if (!path.isAbsolute(sourcePath)) throw new AppError('path must be absolute');
    const watch = input.watch ?? current?.watch ?? false;
    if (typeof watch !== 'boolean') throw new AppError('watch is invalid');
    return { path: sourcePath, watch };
  },
};

export const ignoredDefinition = {
  file: 'inbox-ignored.json',
  idPrefix: 'ign',
  read: (input: Record<string, unknown>) => ({
    sourceId: requireText(input.sourceId, 'sourceId'),
    name: requireText(input.name, 'name'),
  }),
};

export const glossaryDefinition = {
  file: 'glossary.json',
  idPrefix: 'gls',
  read: (input: Record<string, unknown>, current?: GlossaryEntry) => {
    const type = (input.type ?? current?.type ?? 'term') as GlossaryEntry['type'];
    if (!GLOSSARY_TYPES.includes(type)) throw new AppError('type is invalid');
    return {
      source: requireText(input.source ?? current?.source, 'source'),
      target: requireText(input.target ?? current?.target, 'target'),
      type,
      note: optionalText(input.note, 'note', current?.note),
    };
  },
};

export const characterDefinition = {
  file: 'characters.json',
  idPrefix: 'chr',
  read: (input: Record<string, unknown>, current?: Character) => {
    const text = (field: keyof Character) =>
      optionalText(input[field], field, current?.[field] as string | undefined);
    return {
      name: requireText(input.name ?? current?.name, 'name'),
      translatedName: text('translatedName'),
      aliases: textList(input.aliases, 'aliases', current?.aliases),
      role: text('role'),
      gender: text('gender'),
      age: text('age'),
      look: text('look'),
      personality: text('personality'),
      speech: text('speech'),
      pronouns: text('pronouns'),
      bio: text('bio'),
      notes: text('notes'),
      relations: current?.relations ?? [],
      color: requireNumber(input.color ?? current?.color ?? 210, 'color'),
      font: text('font'),
    };
  },
};