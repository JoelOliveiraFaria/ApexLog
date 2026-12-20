import { useEffect, useMemo, useState } from 'react';
import { BleManager } from 'react-native-ble-plx';
import { ConnectionManager, type ConnectionSnapshot } from './ConnectionManager';

let instance: ConnectionManager | null = null;

/** Um único BleManager e ConnectionManager para toda a app (criados só quando são precisos). */
function getConnectionManager(): ConnectionManager {
  if (!instance) {
    instance = new ConnectionManager(new BleManager());
  }
  return instance;
}

export interface UseConnectionResult extends ConnectionSnapshot {
  retryPermissions: () => void;
  enableBluetooth: () => void;
  selectAdapter: (id: string) => void;
  forgetAdapter: () => void;
  rescan: () => void;
}

/**
 * Liga o ConnectionManager à UI. Com `enabled` a true começa a ligar sozinho ao adaptador
 * (permissões, Bluetooth, adaptador guardado, reconexão); com false (ou ao desmontar) pára tudo.
 */
export function useConnection(enabled: boolean): UseConnectionResult {
  const manager = getConnectionManager();
  const [snapshot, setSnapshot] = useState<ConnectionSnapshot>(manager.getSnapshot());

  useEffect(() => {
    if (!enabled) return undefined;

    const unsubscribe = manager.subscribe(setSnapshot);
    setSnapshot(manager.getSnapshot());
    void manager.start();

    return () => {
      unsubscribe();
      manager.stop();
    };
  }, [enabled, manager]);

  const actions = useMemo(
    () => ({
      retryPermissions: () => void manager.start(),
      enableBluetooth: () => void manager.enableBluetooth(),
      selectAdapter: (id: string) => void manager.selectAdapter(id),
      forgetAdapter: () => void manager.forgetAdapter(),
      rescan: () => void manager.rescan(),
    }),
    [manager]
  );

  return { ...snapshot, ...actions };
}
