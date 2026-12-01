export interface PageCompileInput {
  designRoot: string;
  pagePath: string;
  sources: string;
}

export interface PageCompilerPort {
  compile(input: PageCompileInput): Promise<string>;
}