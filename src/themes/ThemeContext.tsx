import { createContext, useContext, useMemo, type ReactNode } from 'react';
import { THEMES, type ThemeId } from './index';
import type { BoardSkin, Theme } from './types';

interface ThemeValue {
  theme: Theme;
  skin: BoardSkin;
}

const ThemeContext = createContext<ThemeValue | null>(null);

export function ThemeProvider({ themeId, children }: { themeId: ThemeId; children: ReactNode }) {
  const value = useMemo(() => {
    const theme = THEMES[themeId];
    return { theme, skin: theme.createSkin() };
  }, [themeId]);
  return <ThemeContext.Provider value={value}>{children}</ThemeContext.Provider>;
}

export function useTheme(): ThemeValue {
  const value = useContext(ThemeContext);
  if (!value) throw new Error('useTheme must be used inside <ThemeProvider>');
  return value;
}
