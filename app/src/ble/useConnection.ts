import { useEffect, useMemo, useState } from 'react';
import type { ConnectionSnapshot } from './ConnectionManager';
import { getConnectionManager } from './connectionSingleton';

export interface UseConnectionResult extends ConnectionSnapshot {
  retryPermissions: () => void;
  enableBluetooth: () => void;
  selectAdapter: (id: string) => void;
  forgetAdapter: () => void;
  rescan: () => void;
}

/**
 * Liga o ConnectionManager à UI. Com `enabled` a true começa a ligar sozinho ao adaptador
 * (permissões, Bluetooth, adaptador guardado, reconexão). Ao desmontar só deixa de ouvir: a ligação
 * e a gravação pertencem ao processo e continuam mesmo que o ecrã seja fechado.
 */
export function useConnection(enabled: boolean): UseConnectionResult {
  const manager = getConnectionManager();
  const [snapshot, setSnapshot] = useState<ConnectionSnapshot>(manager.getSnapshot());

  useEffect(() => {
    if (!enabled) return undefined;

    const unsubscribe = manager.subscribe(setSnapshot);
    setSnapshot(manager.getSnapshot());
    void manager.start(); // idempotente: se já está a correr, não faz nada

    return unsubscribe;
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
