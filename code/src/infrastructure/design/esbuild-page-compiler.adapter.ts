import path from 'path';
import { context } from 'esbuild';
import postcss from 'postcss';
import tailwindcss from 'tailwindcss';
import { AppError } from '../../application/errors/app.error';
import type { PageCompileInput, PageCompilerPort } from '../../application/ports/design/page-compiler.port';

const COMPILE_TIMEOUT_MS = 30_000;
const MAX_BUNDLE_BYTES = 8 * 1024 * 1024;
const TAILWIND_ENTRY = '@tailwind base;@tailwind components;@tailwind utilities;';

export class EsbuildPageCompilerAdapter implements PageCompilerPort {
  constructor(private readonly nodePaths: string[]) {}

  async compile({ designRoot, pagePath, sources }: PageCompileInput): Promise<string> {
    const js = await this.bundle(designRoot, pagePath);
    const css = (
      await postcss([tailwindcss({ content: [{ raw: sources, extension: 'tsx' }] })]).process(TAILWIND_ENTRY, {
        from: undefined,
      })
    ).css;

    const safeJs = js.split('</script').join('<\u005c/script');
    return `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style><style>*{scrollbar-width:none}*::-webkit-scrollbar{display:none}</style></head><body><div id="root"></div><script>${safeJs}</script></body></html>`;
  }

  private async bundle(designRoot: string, pagePath: string): Promise<string> {
    const ctx = await context({
      stdin: {
        contents: [
          "import { createRoot } from 'react-dom/client';",
          `import Page from ${JSON.stringify(pagePath)};`,
          "createRoot(document.getElementById('root')!).render(<Page />);",
        ].join('\n'),
        loader: 'tsx',
        resolveDir: designRoot,
        sourcefile: 'entry.tsx',
      },
      bundle: true,
      write: false,
      format: 'iife',
      platform: 'browser',
      target: 'es2020',
      jsx: 'automatic',
      nodePaths: this.nodePaths.map((p) => path.resolve(p)),
      define: { 'process.env.NODE_ENV': '"development"' },
      logLevel: 'silent',
    });

    let timer: NodeJS.Timeout | undefined;
    try {
      const result = await Promise.race([
        ctx.rebuild(),
        new Promise<never>((_, reject) => {
          timer = setTimeout(() => reject(new AppError('Design compile timed out', 504)), COMPILE_TIMEOUT_MS);
        }),
      ]);
      const js = result.outputFiles?.[0]?.text ?? '';
      if (Buffer.byteLength(js) > MAX_BUNDLE_BYTES) throw new AppError('Design bundle is too large', 413);
      return js;
    } finally {
      clearTimeout(timer);
      await ctx.dispose();
    }
  }
}