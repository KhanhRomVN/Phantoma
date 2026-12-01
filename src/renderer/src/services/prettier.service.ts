/**
 * ------------------------------------------------------------------
 * prettier.service.ts
 * ------------------------------------------------------------------
 * Service tích hợp Prettier standalone để format code trong CodeMirror.
 * Sử dụng các parser built-in của Prettier 3.x (không cần plugin riêng).
 * Lazy-load parser cho từng ngôn ngữ để tối ưu bundle size.
 * ------------------------------------------------------------------
 */

import * as prettier from 'prettier/standalone';

// Parser cache để tránh load lại
const parserCache = new Map<string, any>();

// Mapping ngôn ngữ -> parser cần thiết (dùng built-in parsers của Prettier 3.x)
const LANGUAGE_PARSER_MAP: Record<string, { parser: string; plugin: () => Promise<any> }> = {
  js: {
    parser: 'babel',
    plugin: () => import('prettier/plugins/babel'),
  },
  jsx: {
    parser: 'babel',
    plugin: () => import('prettier/plugins/babel'),
  },
  javascript: {
    parser: 'babel',
    plugin: () => import('prettier/plugins/babel'),
  },
  ts: {
    parser: 'typescript',
    plugin: () => import('prettier/plugins/typescript'),
  },
  tsx: {
    parser: 'typescript',
    plugin: () => import('prettier/plugins/typescript'),
  },
  typescript: {
    parser: 'typescript',
    plugin: () => import('prettier/plugins/typescript'),
  },
  json: {
    parser: 'json',
    plugin: () => import('prettier/plugins/babel'),
  },
  jsonc: {
    parser: 'json',
    plugin: () => import('prettier/plugins/babel'),
  },
  css: {
    parser: 'css',
    plugin: () => import('prettier/plugins/postcss'),
  },
  scss: {
    parser: 'scss',
    plugin: () => import('prettier/plugins/postcss'),
  },
  less: {
    parser: 'less',
    plugin: () => import('prettier/plugins/postcss'),
  },
  html: {
    parser: 'html',
    plugin: () => import('prettier/plugins/html'),
  },
  md: {
    parser: 'markdown',
    plugin: () => import('prettier/plugins/markdown'),
  },
  markdown: {
    parser: 'markdown',
    plugin: () => import('prettier/plugins/markdown'),
  },
};

/**
 * Lazy-load parser cho ngôn ngữ cụ thể
 */
async function loadParser(language: string): Promise<{ parser: string; plugins: any[] } | null> {
  const config = LANGUAGE_PARSER_MAP[language];
  if (!config) return null;

  const cacheKey = config.parser;
  if (parserCache.has(cacheKey)) {
    return { parser: config.parser, plugins: [parserCache.get(cacheKey)] };
  }

  try {
    const plugin = await config.plugin();
    parserCache.set(cacheKey, plugin.default || plugin);
    return { parser: config.parser, plugins: [parserCache.get(cacheKey)] };
  } catch (err) {
    console.error(`[Prettier] Failed to load parser for ${language}:`, err);
    return null;
  }
}

/**
 * Format code bằng Prettier
 */
export async function formatCode(
  code: string,
  language: string,
): Promise<{ success: boolean; code?: string; error?: string }> {
  const parserConfig = await loadParser(language.toLowerCase());

  if (!parserConfig) {
    return {
      success: false,
      error: `No parser available for language: ${language}`,
    };
  }

  try {
    const formatted = await prettier.format(code, {
      parser: parserConfig.parser,
      plugins: parserConfig.plugins,
      printWidth: 100,
      tabWidth: 2,
      useTabs: false,
      semi: true,
      singleQuote: true,
      trailingComma: 'all',
      bracketSpacing: true,
      arrowParens: 'always',
    });

    return { success: true, code: formatted };
  } catch (err: any) {
    console.error('[Prettier] Format error:', err);
    return {
      success: false,
      error: err?.message || 'Unknown format error',
    };
  }
}

/**
 * Kiểm tra ngôn ngữ có được hỗ trợ format không
 */
export function isLanguageSupported(language: string): boolean {
  return language.toLowerCase() in LANGUAGE_PARSER_MAP;
}