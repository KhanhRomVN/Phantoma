export interface ThemeColors {
  primary: string;
  background: string;
  textPrimary: string;
  textSecondary: string;
  border: string;
  [key: string]: string;
}

export interface CodeMirrorTheme {
  background: string;
  foreground: string;
  caret: string;
  selection: string;
  activeLine: string;
  gutterForeground: string;
  syntax: {
    comment: string;
    keyword: string;
    string: string;
    number: string;
    function: string;
    type: string;
    variable: string;
    operator: string;
    constant: string;
    tag: string;
    attribute: string;
    escape: string;
    invalid: string;
  };
}

export type ThemeType = 'light' | 'dark';

export interface ThemeConfig {
  id: string;
  name: string;
  type: ThemeType;
  codemirror: CodeMirrorTheme;
  tailwind: ThemeColors;
  accentColors: string[];
  typography?: {
    fontFamily: string;
  };
}

export interface ThemePreset {
  name: string;
  modes: {
    light: ThemeConfig;
    dark: ThemeConfig;
  };
}

export type ThemeMode = 'light' | 'dark' | 'system';
