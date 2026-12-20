/** "45 s", "12 min" ou "1 h 05 min". */
export function formatDuration(ms: number): string {
  const totalSeconds = Math.max(0, Math.round(ms / 1000));
  if (totalSeconds < 60) return `${totalSeconds} s`;

  const totalMinutes = Math.floor(totalSeconds / 60);
  if (totalMinutes < 60) return `${totalMinutes} min`;

  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  return `${hours} h ${String(minutes).padStart(2, '0')} min`;
}

/** Cronómetro "mm:ss" (ou "h:mm:ss" a partir de 1 h), para a duração da viagem em curso. */
export function formatClock(ms: number): string {
  const totalSeconds = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(totalSeconds / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;
  const mm = String(minutes).padStart(2, '0');
  const ss = String(seconds).padStart(2, '0');
  return hours > 0 ? `${hours}:${mm}:${ss}` : `${mm}:${ss}`;
}

/** "20/12" (dia e mês, no formato português). */
export function formatDay(timestampMs: number): string {
  return new Date(timestampMs).toLocaleDateString('pt-PT', { day: '2-digit', month: '2-digit' });
}

/** "14:05" (hora e minutos, 24 horas). */
export function formatTimeOfDay(timestampMs: number): string {
  return new Date(timestampMs).toLocaleTimeString('pt-PT', { hour: '2-digit', minute: '2-digit', hour12: false });
}

/** "20/12 14:05" (dia/mês e hora, no formato português). */
export function formatDateTime(timestampMs: number): string {
  return new Date(timestampMs).toLocaleString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}
