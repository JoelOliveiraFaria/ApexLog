import type { TelemetrySample } from '../types/telemetry';

export interface ChartPoint {
  /** Instante em ms desde a época. */
  x: number;
  /** Valor médio do intervalo; null se não houve nenhuma leitura válida (buraco no gráfico). */
  y: number | null;
}

/**
 * Reduz as amostras de uma viagem a no máximo `maxPoints` pontos para o gráfico: agrupa amostras
 * consecutivas e usa a média dos valores válidos de cada grupo. Valores null não contam; um grupo
 * sem nenhum valor válido fica a null, para o gráfico mostrar um buraco em vez de inventar uma linha.
 * Uma viagem de 1 h tem 12 000 a 24 000 amostras, o que um gráfico não consegue (nem precisa de) desenhar.
 */
export function downsample(
  samples: TelemetrySample[],
  pick: (sample: TelemetrySample) => number | null,
  maxPoints: number
): ChartPoint[] {
  if (samples.length === 0 || maxPoints <= 0) return [];

  const bucketSize = Math.max(1, Math.ceil(samples.length / maxPoints));
  const points: ChartPoint[] = [];

  for (let start = 0; start < samples.length; start += bucketSize) {
    const end = Math.min(start + bucketSize, samples.length);
    let sum = 0;
    let count = 0;
    for (let i = start; i < end; i += 1) {
      const value = pick(samples[i]);
      if (value !== null) {
        sum += value;
        count += 1;
      }
    }
    points.push({ x: samples[start].t, y: count > 0 ? sum / count : null });
  }

  return points;
}
