import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { loadAppSettings, saveAppSetting } from '../data/appSettingsRepository';
import { DEFAULT_SETTINGS, type AppSettings } from '../domain/appSettings';

interface SettingsContextValue {
  settings: AppSettings;
  /** True quando as definições guardadas já foram lidas (antes disso valem os padrões). */
  loaded: boolean;
  update: <K extends keyof AppSettings>(key: K, value: AppSettings[K]) => void;
}

const SettingsContext = createContext<SettingsContextValue | null>(null);

/** Definições da app (gravação automática, unidades, GPS), guardadas na tabela `settings`. */
export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const [settings, setSettings] = useState<AppSettings>(DEFAULT_SETTINGS);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    loadAppSettings()
      .then(setSettings)
      .catch(() => {
        // BD indisponível: ficam os valores padrão.
      })
      .finally(() => setLoaded(true));
  }, []);

  const update = useCallback(<K extends keyof AppSettings>(key: K, value: AppSettings[K]) => {
    setSettings((previous) => ({ ...previous, [key]: value }));
    saveAppSetting(key, value).catch(() => {});
  }, []);

  const value = useMemo(() => ({ settings, loaded, update }), [settings, loaded, update]);

  return <SettingsContext.Provider value={value}>{children}</SettingsContext.Provider>;
}

export function useSettings(): SettingsContextValue {
  const context = useContext(SettingsContext);
  if (!context) throw new Error('useSettings tem de ser usado dentro de <SettingsProvider>.');
  return context;
}
