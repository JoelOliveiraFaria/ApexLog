import { Alert, Platform } from 'react-native';
import Constants from 'expo-constants';
import { startActivityAsync } from 'expo-intent-launcher';
import { getSetting, setSetting } from '../data/settingsRepository';

const SETTING_BATTERY_PROMPT_SHOWN = 'batteryPromptShown';
const ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS = 'android.settings.REQUEST_IGNORE_BATTERY_OPTIMIZATIONS';

/**
 * Pede, uma só vez, que o Android não limite a app em segundo plano. Sem isto, alguns telemóveis
 * (Xiaomi, Huawei, Samsung) matam o serviço de telemetria com o ecrã bloqueado e a viagem fica
 * com buracos. Explica o motivo antes de abrir o diálogo do sistema; se o utilizador recusar,
 * não volta a insistir (pode mudar em Definições do Android).
 */
export async function promptIgnoreBatteryOptimizations(): Promise<void> {
  if (Platform.OS !== 'android') return;

  try {
    if ((await getSetting(SETTING_BATTERY_PROMPT_SHOWN)) === '1') return;
    await setSetting(SETTING_BATTERY_PROMPT_SHOWN, '1');
  } catch {
    return; // sem BD não se sabe se já foi pedido: melhor não insistir
  }

  const packageName = Constants.expoConfig?.android?.package;
  if (!packageName) return;

  Alert.alert(
    'Gravar com o ecrã bloqueado',
    'Para o ApexLog não ser fechado pelo Android enquanto andas de mota, permite que ignore a otimização de bateria. A seguir vai aparecer o pedido do sistema.',
    [
      { text: 'Agora não', style: 'cancel' },
      {
        text: 'Continuar',
        onPress: () => {
          startActivityAsync(ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, {
            data: `package:${packageName}`,
          }).catch(() => {});
        },
      },
    ]
  );
}
