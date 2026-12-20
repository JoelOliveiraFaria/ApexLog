import React, { createContext, useContext, useEffect, useMemo, useState } from 'react';
import { Appearance, type ImageSourcePropType } from 'react-native';
// Cada peso importado do seu próprio ficheiro: o índice do pacote arrastaria todos os pesos para a APK.
import { Manrope_400Regular } from '@expo-google-fonts/manrope/400Regular';
import { Manrope_500Medium } from '@expo-google-fonts/manrope/500Medium';
import { Manrope_700Bold } from '@expo-google-fonts/manrope/700Bold';
import { Manrope_800ExtraBold } from '@expo-google-fonts/manrope/800ExtraBold';
import { getSetting, setSetting } from './data/settingsRepository';

/**
 * Sistema visual "Visor": painéis de vidro fosco sobre campos de cor suaves, como ver os
 * instrumentos através da viseira. Vidro leitoso no esquema claro, vidro fumado no escuro; azul-gelo
 * como acento e ciano para o que está vivo. Tipografia Manrope com algarismos de largura fixa.
 *
 * Exceção declarada à skill Hallmark (gate 29, névoa e brilho): o vidro precisa de um fundo para
 * refratar, e o utilizador escolheu este fundo de campos de cor. O resto das regras mantém-se:
 * tudo por tokens, rótulos sem maiúsculas nem espaçamento, contraste, sem estilos inline.
 */

export type ThemeName = 'light' | 'dark';

export interface ColorPalette {
  ink: string;
  inkSoft: string;
  muted: string;
  /** Vidro: preenchimento translúcido dos painéis. */
  glass: string;
  /** Vidro mais denso: controlos e campos de texto. */
  glassStrong: string;
  /** Aresta clara do vidro. */
  glassBorder: string;
  /** Peça selecionada de um grupo de escolha. */
  chip: string;
  divider: string;
  /** Reflexo diagonal do vidro: de `sheenFrom` (canto) a `sheenTo` (transparente). */
  sheenFrom: string;
  sheenTo: string;
  shadow: string;
  accent: string;
  accentInk: string;
  accentSoft: string;
  /** Ciano: o que está vivo (leitura em curso, barras, linhas). */
  live: string;
  warn: string;
  warnInk: string;
  danger: string;
  blurTint: 'light' | 'dark';
  statusBarStyle: 'light' | 'dark';
}

const lightGlass: ColorPalette = {
  ink: '#0b1b2b',
  inkSoft: '#33485c',
  muted: '#586b7f',
  glass: 'rgba(255, 255, 255, 0.56)',
  glassStrong: 'rgba(255, 255, 255, 0.78)',
  glassBorder: 'rgba(255, 255, 255, 0.92)',
  chip: 'rgba(255, 255, 255, 0.96)',
  divider: 'rgba(11, 27, 43, 0.10)',
  sheenFrom: 'rgba(255, 255, 255, 0.65)',
  sheenTo: 'rgba(255, 255, 255, 0)',
  shadow: '#143c6e',
  accent: '#0b74b8',
  accentInk: '#ffffff',
  accentSoft: 'rgba(11, 116, 184, 0.14)',
  live: '#0891b2',
  warn: '#f6c25b',
  warnInk: '#3a2a05',
  danger: '#c2271c',
  blurTint: 'light',
  statusBarStyle: 'dark',
};

const smokedGlass: ColorPalette = {
  ink: '#eef6fc',
  inkSoft: '#c3d3e0',
  muted: '#93a7ba',
  glass: 'rgba(255, 255, 255, 0.09)',
  glassStrong: 'rgba(255, 255, 255, 0.15)',
  glassBorder: 'rgba(255, 255, 255, 0.22)',
  chip: 'rgba(255, 255, 255, 0.24)',
  divider: 'rgba(255, 255, 255, 0.12)',
  sheenFrom: 'rgba(255, 255, 255, 0.16)',
  sheenTo: 'rgba(255, 255, 255, 0)',
  shadow: '#000000',
  accent: '#5cc8ff',
  accentInk: '#04243a',
  accentSoft: 'rgba(92, 200, 255, 0.18)',
  live: '#38d7f0',
  warn: '#f6c25b',
  warnInk: '#2b1f02',
  danger: '#ff8a80',
  blurTint: 'dark',
  statusBarStyle: 'light',
};

/** Cor de realce da notificação do serviço em segundo plano (o Android pinta o ícone com ela). */
export const notificationColor = lightGlass.accent;

/** Manrope nos quatro pesos do sistema. */
export const fonts = {
  regular: 'Manrope_400Regular',
  medium: 'Manrope_500Medium',
  bold: 'Manrope_700Bold',
  heavy: 'Manrope_800ExtraBold',
} as const;

/** Ficheiros das fontes, para `useFonts` no arranque. */
export const fontSources = {
  [fonts.regular]: Manrope_400Regular,
  [fonts.medium]: Manrope_500Medium,
  [fonts.bold]: Manrope_700Bold,
  [fonts.heavy]: Manrope_800ExtraBold,
};

/** Escala tipográfica (razão 1.2) e os tamanhos de valor medido. */
export const size = {
  caption: 12,
  small: 14,
  body: 16,
  title: 19,
  head: 24,
  display: 32,
  figure: 36,
  speed: 100,
} as const;

export const space = {
  xs: 4,
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  xxl: 32,
  xxxl: 48,
} as const;

/** Raios: o painel é o mais redondo, os controlos mais fechados, e cada nível aninhado encolhe. */
export const radius = {
  panel: 28,
  tile: 20,
  control: 16,
  pill: 999,
} as const;

export const rule = { hair: 1 } as const;

/** Altura de controlo com a área de toque mínima. */
export const hit = 48;

/** Espaço que o conteúdo deixa em baixo para não ficar por trás da barra flutuante. */
export const TAB_BAR_CLEARANCE = 104;

const THEME_STORAGE_KEY = 'apexlog_theme';

const backdrops: Record<ThemeName, ImageSourcePropType> = {
  light: require('../assets/backdrop-light.png'),
  dark: require('../assets/backdrop-dark.png'),
};

interface ThemeContextValue {
  theme: ThemeName;
  colors: ColorPalette;
  isDark: boolean;
  backdrop: ImageSourcePropType;
  setTheme: (theme: ThemeName) => void;
}

const ThemeContext = createContext<ThemeContextValue | null>(null);

export function ThemeProvider({ children }: { children: React.ReactNode }) {
  const [theme, setThemeState] = useState<ThemeName>(Appearance.getColorScheme() === 'dark' ? 'dark' : 'light');

  useEffect(() => {
    (async () => {
      try {
        const stored = await getSetting(THEME_STORAGE_KEY);
        if (stored === 'light' || stored === 'dark') {
          setThemeState(stored);
        }
      } catch {
        // Sem preferência guardada (ou BD indisponível): fica o tema do sistema.
      }
    })();
  }, []);

  const value = useMemo<ThemeContextValue>(
    () => ({
      theme,
      colors: theme === 'dark' ? smokedGlass : lightGlass,
      isDark: theme === 'dark',
      backdrop: backdrops[theme],
      setTheme: (next: ThemeName) => {
        setThemeState(next);
        void setSetting(THEME_STORAGE_KEY, next).catch(() => {});
      },
    }),
    [theme]
  );

  return React.createElement(ThemeContext.Provider, { value }, children);
}

export function useTheme(): ThemeContextValue {
  const ctx = useContext(ThemeContext);
  if (!ctx) throw new Error('useTheme must be used within a ThemeProvider');
  return ctx;
}
