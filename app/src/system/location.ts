import { PermissionsAndroid, Platform } from 'react-native';

const FINE_LOCATION = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;
const COARSE_LOCATION = PermissionsAndroid.PERMISSIONS.ACCESS_COARSE_LOCATION;

/** A localização precisa já foi concedida? (A aproximada não chega para desenhar um percurso.) */
export async function hasLocationPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  return PermissionsAndroid.check(FINE_LOCATION);
}

/**
 * Pede a localização, só "enquanto a app está em uso" (o serviço em primeiro plano da gravação
 * chega para continuar com o ecrã bloqueado, não é preciso a localização em segundo plano).
 *
 * O Android 12 ou superior ignora um pedido só da localização precisa: tem de vir junto com a
 * aproximada, e o utilizador escolhe "precisa" ou "aproximada" no diálogo. Por isso pedem-se as duas
 * e só a precisa conta como concedida. Devolve true se a precisa está concedida.
 */
export async function ensureLocationPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  if (await PermissionsAndroid.check(FINE_LOCATION)) return true;

  const result = await PermissionsAndroid.requestMultiple([FINE_LOCATION, COARSE_LOCATION]);
  return result[FINE_LOCATION] === PermissionsAndroid.RESULTS.GRANTED;
}
