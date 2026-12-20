import { SETTING_KEYS, parseSettings, serializeSetting, type AppSettings } from '../domain/appSettings';
import { getSetting, setSetting } from './settingsRepository';

/** Lê as definições da app da tabela `settings`; o que faltar ou estiver inválido cai no padrão. */
export async function loadAppSettings(): Promise<AppSettings> {
  const entries = await Promise.all(
    (Object.keys(SETTING_KEYS) as (keyof AppSettings)[]).map(
      async (key) => [key, await getSetting(SETTING_KEYS[key])] as const
    )
  );
  return parseSettings(Object.fromEntries(entries));
}

export async function saveAppSetting<K extends keyof AppSettings>(key: K, value: AppSettings[K]): Promise<void> {
  await setSetting(SETTING_KEYS[key], serializeSetting(key, value));
}
