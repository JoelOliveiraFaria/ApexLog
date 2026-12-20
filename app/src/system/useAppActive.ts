import { useEffect, useState } from 'react';
import { AppState } from 'react-native';

/** True enquanto a app está visível em primeiro plano. */
export function useAppActive(): boolean {
  const [active, setActive] = useState(AppState.currentState === 'active');

  useEffect(() => {
    const subscription = AppState.addEventListener('change', (state) => setActive(state === 'active'));
    return () => subscription.remove();
  }, []);

  return active;
}
