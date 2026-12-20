/**
 * Uma leitura OBD2. Cada campo é `null` quando o PID falhou (NO DATA, timeout, ...):
 * uma leitura falhada nunca vira 0, para não estragar máximos, médias e gráficos.
 */
export interface TelemetrySample {
  /** Instante da leitura em milissegundos desde a época (Date.now()). */
  t: number;
  rpm: number | null;
  speedKmh: number | null;
  throttlePct: number | null;
  engineTempC: number | null;
  lat?: number | null;
  lon?: number | null;
}
