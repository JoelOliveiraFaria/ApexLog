import { useCallback, useEffect, useRef, useState } from 'react';
import type { TelemetrySample } from '../types/telemetry';

const TICK_MS = 100;
/** A reprodução corre mais depressa do que a viagem real, para se ver uma volta inteira em pouco tempo. */
export const REPLAY_SPEED = 5;

export interface TripReplay {
  /** Amostra atual da reprodução; null quando não está a reproduzir. */
  sample: TelemetrySample | null;
  playing: boolean;
  /** 0 a 1. */
  progress: number;
  start: (samples: TelemetrySample[]) => void;
  stop: () => void;
}

/**
 * Reproduz uma viagem gravada como se fosse a mota ao vivo (o ecrã "Ao vivo" mostra a amostra
 * da reprodução em vez da leitura real). Serve para testar a interface no sofá, sem adaptador.
 * Não grava nada: a reprodução nunca cria viagens.
 */
export function useTripReplay(): TripReplay {
  const [sample, setSample] = useState<TelemetrySample | null>(null);
  const [playing, setPlaying] = useState(false);
  const [progress, setProgress] = useState(0);
  const timerRef = useRef<ReturnType<typeof setInterval> | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const stop = useCallback(() => {
    clearTimer();
    setPlaying(false);
    setSample(null);
    setProgress(0);
  }, [clearTimer]);

  const start = useCallback(
    (samples: TelemetrySample[]) => {
      clearTimer();
      if (samples.length === 0) return;

      const firstT = samples[0].t;
      const duration = Math.max(1, samples[samples.length - 1].t - firstT);
      let virtualElapsed = 0;
      let index = 0;

      setPlaying(true);
      setSample(samples[0]);
      setProgress(0);

      timerRef.current = setInterval(() => {
        virtualElapsed += TICK_MS * REPLAY_SPEED;
        while (index + 1 < samples.length && samples[index + 1].t - firstT <= virtualElapsed) {
          index += 1;
        }
        setSample(samples[index]);
        setProgress(Math.min(1, virtualElapsed / duration));

        if (virtualElapsed >= duration) {
          clearTimer();
          setPlaying(false);
          setSample(null);
          setProgress(0);
        }
      }, TICK_MS);
    },
    [clearTimer]
  );

  useEffect(() => clearTimer, [clearTimer]);

  return { sample, playing, progress, start, stop };
}
