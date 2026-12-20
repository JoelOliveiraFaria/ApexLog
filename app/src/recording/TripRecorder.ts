import { appendSamples, finishTrip, startTrip } from '../data/tripRepository';
import type { TelemetrySample } from '../types/telemetry';

export const FLUSH_INTERVAL_MS = 1000;

type ErrorListener = (message: string) => void;

/**
 * Grava uma viagem no SQLite. As amostras vão para um buffer e são escritas em lote, numa
 * transação, a cada FLUSH_INTERVAL_MS: nenhuma amostra fica só em memória mais do que isso.
 * Os flushes são serializados numa cadeia de promessas, por isso `stop()` espera por qualquer
 * flush em curso e nunca há duas escritas concorrentes da mesma viagem.
 */
export class TripRecorder {
  private tripId: string | null = null;
  private buffer: TelemetrySample[] = [];
  private timer: ReturnType<typeof setInterval> | null = null;
  private chain: Promise<void> = Promise.resolve();
  private starting = false;

  constructor(private readonly onError?: ErrorListener) {}

  get isRecording(): boolean {
    return this.tripId !== null;
  }

  get currentTripId(): string | null {
    return this.tripId;
  }

  async start(motorcycleId: string): Promise<string> {
    // `starting` é marcado de forma síncrona: um segundo start() antes de o primeiro acabar é recusado.
    if (this.tripId || this.starting) throw new Error('Já existe uma viagem em gravação.');
    this.starting = true;
    try {
      const id = await startTrip(motorcycleId, Date.now());
      this.tripId = id;
      this.buffer = [];
      this.startTimer();
      return id;
    } finally {
      this.starting = false;
    }
  }

  private startTimer(): void {
    if (this.timer) clearInterval(this.timer);
    this.timer = setInterval(() => void this.flush(), FLUSH_INTERVAL_MS);
  }

  push(sample: TelemetrySample): void {
    if (!this.tripId) return;
    this.buffer.push(sample);
  }

  /** Escreve o buffer atual; falhas devolvem as amostras ao início do buffer para a próxima tentativa. */
  flush(): Promise<void> {
    // A cadeia nunca rejeita (doFlush apanha os erros), o que mantém a serialização.
    this.chain = this.chain.then(() => this.doFlush());
    return this.chain;
  }

  private async doFlush(): Promise<void> {
    const tripId = this.tripId;
    if (!tripId || this.buffer.length === 0) return;

    const batch = this.buffer;
    this.buffer = [];
    try {
      await appendSamples(tripId, batch);
    } catch (err) {
      this.buffer = [...batch, ...this.buffer];
      this.onError?.(err instanceof Error ? err.message : 'Falha ao guardar telemetria.');
    }
  }

  /**
   * Para o timer, escreve o que falta e fecha a viagem (calcula as estatísticas). Devolve o id fechado.
   * `endedAt` define o fim da viagem (por omissão, agora): quando a viagem acaba por perda de ligação
   * ou ignição desligada, é o instante do último dado e não o de quando se deu por isso.
   * Se ainda sobrarem amostras por escrever, ou se o fecho falhar, lança o erro SEM limpar o estado:
   * a viagem continua aberta e um novo `stop()` volta a tentar (nada é descartado em silêncio).
   */
  async stop(endedAt?: number): Promise<string | null> {
    const tripId = this.tripId;
    if (!tripId) return null;

    if (this.timer) {
      clearInterval(this.timer);
      this.timer = null;
    }

    try {
      for (let attempt = 0; attempt < 3 && this.buffer.length > 0; attempt += 1) {
        await this.flush();
      }
      if (this.buffer.length > 0) {
        throw new Error(`${this.buffer.length} amostras por guardar; tenta finalizar outra vez.`);
      }

      await finishTrip(tripId, endedAt ?? Date.now());
    } catch (err) {
      // A viagem continua aberta: volta a escrever o buffer a cada segundo até um novo stop() ter sucesso.
      this.startTimer();
      throw err;
    }

    this.tripId = null;
    this.buffer = [];
    return tripId;
  }
}
