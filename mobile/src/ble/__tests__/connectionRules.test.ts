import { IgnitionTracker, isLikelyObdAdapter, nextBackoffMs } from '../connectionRules';

describe('nextBackoffMs', () => {
  it('segue 1 s, 2 s, 5 s, 10 s e fica a 10 s', () => {
    expect([0, 1, 2, 3, 4, 10, 100].map(nextBackoffMs)).toEqual([1000, 2000, 5000, 10000, 10000, 10000, 10000]);
  });

  it('trata valores negativos como a primeira tentativa', () => {
    expect(nextBackoffMs(-3)).toBe(1000);
  });
});

describe('isLikelyObdAdapter', () => {
  it('aceita o serviço FFF0 mesmo sem nome', () => {
    expect(isLikelyObdAdapter({ name: null, serviceUUIDs: ['0000FFF0-0000-1000-8000-00805F9B34FB'] })).toBe(true);
  });

  it('aceita o serviço FFE0', () => {
    expect(isLikelyObdAdapter({ serviceUUIDs: ['0000ffe0-0000-1000-8000-00805f9b34fb'] })).toBe(true);
  });

  it('aceita nomes típicos (iCar Pro, OBDII, vLinker)', () => {
    expect(isLikelyObdAdapter({ name: 'Vgate iCar Pro' })).toBe(true);
    expect(isLikelyObdAdapter({ name: 'OBDII' })).toBe(true);
    expect(isLikelyObdAdapter({ name: 'vLinker FS' })).toBe(true);
  });

  it('rejeita dispositivos sem relação (sem nome e sem serviço conhecido)', () => {
    expect(isLikelyObdAdapter({ name: 'Galaxy Buds', serviceUUIDs: [] })).toBe(false);
    expect(isLikelyObdAdapter({ name: null, serviceUUIDs: null })).toBe(false);
    expect(isLikelyObdAdapter({})).toBe(false);
  });
});

describe('IgnitionTracker', () => {
  it('só declara ignição desligada ao fim de 3 ciclos sem dados seguidos', () => {
    const tracker = new IgnitionTracker();
    expect(tracker.record(false)).toBe(false);
    expect(tracker.record(false)).toBe(false);
    expect(tracker.record(false)).toBe(true);
    expect(tracker.record(false)).toBe(true);
  });

  it('um ciclo com dados repõe o estado normal e zera a contagem', () => {
    const tracker = new IgnitionTracker();
    tracker.record(false);
    tracker.record(false);
    tracker.record(false);
    expect(tracker.record(true)).toBe(false);
    expect(tracker.record(false)).toBe(false);
    expect(tracker.record(false)).toBe(false);
  });

  it('reset() limpa a contagem', () => {
    const tracker = new IgnitionTracker(2);
    tracker.record(false);
    tracker.record(false);
    expect(tracker.isOff).toBe(true);
    tracker.reset();
    expect(tracker.isOff).toBe(false);
  });
});
