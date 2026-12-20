import { PermissionsAndroid, Platform } from 'react-native';

/**
 * Pede as permissões de Bluetooth certas para a versão do Android:
 * - Android 12+ (API 31): BLUETOOTH_SCAN e BLUETOOTH_CONNECT (sem localização; o scan é
 *   declarado com neverForLocation no manifesto).
 * - Android 11 ou inferior: localização, exigida pelo sistema para o scan BLE.
 * - Android 13+ (API 33): POST_NOTIFICATIONS, só para a notificação do serviço de gravação.
 *   Não bloqueia a ligação se for recusada.
 * Devolve true se as permissões necessárias à ligação foram concedidas.
 */
export async function requestBlePermissions(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;

  const apiLevel = Number(Platform.Version);
  let granted: boolean;

  if (apiLevel >= 31) {
    const results = await PermissionsAndroid.requestMultiple([
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
      PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
    ]);
    granted =
      results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN] === PermissionsAndroid.RESULTS.GRANTED &&
      results[PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT] === PermissionsAndroid.RESULTS.GRANTED;
  } else {
    const result = await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION);
    granted = result === PermissionsAndroid.RESULTS.GRANTED;
  }

  if (apiLevel >= 33) {
    await PermissionsAndroid.request(PermissionsAndroid.PERMISSIONS.POST_NOTIFICATIONS);
  }

  return granted;
}
