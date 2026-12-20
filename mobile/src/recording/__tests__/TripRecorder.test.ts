import { TripRecorder } from '../TripRecorder';
import { appendSamples, finishTrip, startTrip } from '../../data/tripRepository';
import type { TelemetrySample } from '../../types/telemetry';

// Factory explícita: o automock carregaria o módulo real (expo-sqlite/expo-crypto, que são ESM nativos).
jest.mock('../../data/tripRepository', () => ({
  startTrip: jest.fn(),
  appendSamples: jest.fn(),
  finishTrip: jest.fn(),
}));

const mockStart = startTrip as jest.MockedFunction<typeof startTrip>;
const mockAppend = appendSamples as jest.MockedFunction<typeof appendSamples>;
const mockFinish = finishTrip as jest.MockedFunction<typeof finishTrip>;

function sample(t: number): TelemetrySample {
  return { t, rpm: 3000, speedKmh: 50, throttlePct: 10, engineTempC: 90 };
}

beforeEach(() => {
  jest.resetAllMocks();
  mockStart.mockResolvedValue('trip-1');
  mockAppend.mockResolvedValue(undefined);
  mockFinish.mockResolvedValue(undefined);
});

describe('TripRecorder', () => {
  it('escreve o buffer no flush e fecha a viagem no stop', async () => {
    const recorder = new TripRecorder();
    await recorder.start('moto-1');
    recorder.push(sample(1));
    recorder.push(sample(2));

    expect(await recorder.stop()).toBe('trip-1');
    expect(mockAppend).toHaveBeenCalledWith('trip-1', [sample(1), sample(2)]);
    expect(mockFinish).toHaveBeenCalledTimes(1);
    expect(recorder.isRecording).toBe(false);
  });

  it('recusa um segundo start() concorrente (duplo toque)', async () => {
    const recorder = new TripRecorder();
    const first = recorder.start('moto-1');
    await expect(recorder.start('moto-1')).rejects.toThrow('Já existe uma viagem');
    await first;
    expect(mockStart).toHaveBeenCalledTimes(1);
    await recorder.stop();
  });

  it('stop() não descarta amostras quando a escrita falha: lança e mantém a viagem aberta', async () => {
    const onError = jest.fn();
    const recorder = new TripRecorder(onError);
    await recorder.start('moto-1');
    recorder.push(sample(1));
    mockAppend.mockRejectedValue(new Error('disco cheio'));

    await expect(recorder.stop()).rejects.toThrow('por guardar');
    expect(mockFinish).not.toHaveBeenCalled();
    expect(recorder.isRecording).toBe(true);
    expect(onError).toHaveBeenCalled();

    // A escrita volta a funcionar: um novo stop() grava as amostras retidas e fecha a viagem.
    mockAppend.mockResolvedValue(undefined);
    expect(await recorder.stop()).toBe('trip-1');
    expect(mockAppend).toHaveBeenLastCalledWith('trip-1', [sample(1)]);
    expect(mockFinish).toHaveBeenCalledTimes(1);
  });

  it('se o finishTrip falhar, o stop() pode ser repetido (não fica bloqueado)', async () => {
    const recorder = new TripRecorder();
    await recorder.start('moto-1');
    mockFinish.mockRejectedValueOnce(new Error('I/O'));

    await expect(recorder.stop()).rejects.toThrow('I/O');
    expect(recorder.isRecording).toBe(true);

    expect(await recorder.stop()).toBe('trip-1');
    expect(recorder.isRecording).toBe(false);
  });

  it('stop(endedAt) fecha a viagem no instante dado (último dado, não "agora")', async () => {
    const recorder = new TripRecorder();
    await recorder.start('moto-1');
    await recorder.stop(12345);
    expect(mockFinish).toHaveBeenCalledWith('trip-1', 12345);
  });

  it('stop() sem viagem devolve null', async () => {
    expect(await new TripRecorder().stop()).toBeNull();
  });
});
