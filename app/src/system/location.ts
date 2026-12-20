import { PermissionsAndroid, Platform } from 'react-native';

const FINE_LOCATION = PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION;

/** A localização precisa já foi concedida? */
export async function hasLocationPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  return PermissionsAndroid.check(FINE_LOCATION);
}

/**
 * Pede a localização precisa (só "enquanto a app está em uso"; o serviço em primeiro plano da
 * gravação chega para continuar com o ecrã bloqueado, não é preciso a localização em segundo plano).
 * Devolve true se está concedida.
 */
export async function ensureLocationPermission(): Promise<boolean> {
  if (Platform.OS !== 'android') return true;
  if (await PermissionsAndroid.check(FINE_LOCATION)) return true;

  const result = await PermissionsAndroid.request(FINE_LOCATION, {
    title: 'Localização para o mapa',
    message: 'O ApexLog guarda a posição durante as viagens, só no telemóvel, para desenhar o percurso no mapa.',
    buttonPositive: 'Permitir',
    buttonNegative: 'Agora não',
  });
  return result === PermissionsAndroid.RESULTS.GRANTED;
}
