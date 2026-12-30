import { ThemeConfig } from '../types/theme.types';

/**
 * PhantomNight theme configuration
 * Dark theme lấy từ landing page Phantoma — nền void gần đen,
 * tím (violet) làm accent chính, cyan làm accent phụ.
 */
export const PhantomNight: ThemeConfig = {
  id: 'violet_abyss',
  name: 'VioletAbyss',
  type: 'dark',
  codemirror: {
    background: '#0a0a12',
    foreground: '#f4f4fb',
    caret: '#8b6dff',
    selection: '#2a2452',
    activeLine: '#121224',
    gutterForeground: '#6b6b8c',
    syntax: {
      comment: '#6b6b8c',
      keyword: '#a78bfa',
      string: '#34d399',
      number: '#fb923c',
      function: '#60a5fa',
      type: '#f472b6',
      variable: '#f4f4fb',
      operator: '#22d3ee',
      constant: '#22d3ee',
      tag: '#a78bfa',
      attribute: '#22d3ee',
      escape: '#fbbf24',
      invalid: '#f43f5e',
    },
  },
  tailwind: {
    //
    primary: 'rgb(139, 109, 255)',
    secondary: 'rgb(94, 214, 196)',
    //
    success: 'rgb(52, 211, 153)',
    error: 'rgb(244, 63, 94)',
    warn: 'rgb(251, 191, 36)',
    info: 'rgb(34, 211, 238)',
    //
    background: 'rgb(7, 7, 13)',
    //
    textPrimary: 'rgb(244, 244, 251)',
    textSecondary: 'rgb(154, 154, 184)',
    textForeground: 'rgb(255, 255, 255)',
    //
    border: 'rgb(38, 38, 58)',
    //
    cardBackground: 'rgb(15, 15, 26)',
    cardBackgroundHover: 'rgb(23, 23, 40)',
    //
    inputBackground: 'rgb(15, 15, 26)',
    //
    modalBackground: 'rgb(15, 15, 26)',
    //
    dropdownBackground: 'rgb(17, 17, 29)',
    dropdownItemHover: 'rgb(26, 26, 45)',
    //
    tooltipBackground: 'rgb(23, 23, 40)',
    //
    panelBackground: 'rgb(10, 10, 18)',
    //
    tableHeaderBackground: 'rgb(15, 15, 26)',
    tableFooterBackground: 'rgb(15, 15, 26)',
    tableRowHover: 'rgb(23, 23, 40)',
  },
  accentColors: [
    'rgb(139, 109, 255)', // Violet - primary accent
    'rgb(34, 211, 238)', // Cyan - secondary
    'rgb(244, 114, 182)', // Pink - tertiary
    'rgb(52, 211, 153)', // Green - success
    'rgb(251, 191, 36)', // Amber - warning
    'rgb(244, 63, 94)', // Rose - error
    'rgb(96, 165, 250)', // Blue - info
    'rgb(251, 146, 60)', // Orange - warm
    'rgb(167, 139, 250)', // Violet light - soft primary
    'rgb(14, 165, 198)', // Cyan dim - muted secondary
    'rgb(106, 106, 140)', // Neutral gray - inactive
  ],
  typography: {
    fontFamily: '"Inter", "IBM Plex Mono", system-ui, sans-serif',
  },
};
