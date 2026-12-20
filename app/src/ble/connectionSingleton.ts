import { BleManager } from 'react-native-ble-plx';
import { ConnectionManager } from './ConnectionManager';

let instance: ConnectionManager | null = null;

/**
 * Um único BleManager e ConnectionManager para toda a app, criados só quando são precisos. Vivem
 * enquanto o processo viver (não dependem de nenhum ecrã), para a ligação ao adaptador e a gravação
 * continuarem mesmo que o ecrã seja fechado.
 */
export function getConnectionManager(): ConnectionManager {
  if (!instance) {
    instance = new ConnectionManager(new BleManager());
  }
  return instance;
}
