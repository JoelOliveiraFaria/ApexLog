import {
  AutoRecordTracker,
  END_BLE_LOST_MS,
  IGNITION_OFF_STOP_MS,
  START_HOLD_MS,
  isTripTooShort,
  type AutoTickInput,
} from '../autoRecordRules';

function input(over: Partial<AutoTickInput> = {}): AutoTickInput {
  return { now: 0, speedKmh: 0, connectionReady: true, ignitionOff: false, recording: false, ...over };
}

describe('AutoRecordTracker: início', () => {
  it('só começa depois de 3 s seguidos a 5 km/h ou mais', () => {
    const tracker = new AutoRecordTracker();
    expect(tracker.tick(input({ now: 0, speedKmh: 8 }))).toBe('none');
    expect(tracker.tick(input({ now: START_HOLD_MS - 1, speedKmh: 8 }))).toBe('none');
    expect(tracker.tick(input({ now: START_HOLD_MS, speedKmh: 8 }))).toBe('start');
  });

  it('uma leitura abaixo de 5 km/h reinicia a contagem dos 3 s', () => {
    const tracker = new AutoRecordTracker();
    tracker.tick(input({ now: 0, speedKmh: 10 }));
    tracker.tick(input({ now: 2000, speedKmh: 2 }));
    expect(tracker.tick(input({ now: 3000, speedKmh: 10 }))).toBe('none');
    expect(tracker.tick(input({ now: 6000, speedKmh: 10 }))).toBe('start');
  });

  it('velocidade desconhecida (null) não conta como movimento', () => {
    const tracker = new AutoRecordTracker();
    tracker.tick(input({ now: 0, speedKmh: 10 }));
    expect(tracker.tick(input({ now: 4000, speedKmh: null }))).toBe('none');
  });

  it('não começa com a ligação perdida nem com a ECU sem resposta', () => {
    const tracker = new AutoRecordTracker();
    tracker.tick(input({ now: 0, speedKmh: 20, connectionReady: false }));
    expect(tracker.tick(input({ now: 5000, speedKmh: 20, connectionReady: false }))).toBe('none');
    tracker.tick(input({ now: 6000, speedKmh: 20, ignitionOff: true }));
    expect(tracker.tick(input({ now: 12000, speedKmh: 20, ignitionOff: true }))).toBe('none');
  });
});

describe('AutoRecordTracker: fim', () => {
  it('um semáforo (velocidade 0) não termina a viagem', () => {
    const tracker = new AutoRecordTracker();
    expect(tracker.tick(input({ now: 0, speedKmh: 0, recording: true }))).toBe('none');
    expect(tracker.tick(input({ now: 120000, speedKmh: 0, recording: true }))).toBe('none');
  });

  it('termina quando a ECU está sem resposta há 10 s', () => {
    const tracker = new AutoRecordTracker();
    tracker.tick(input({ now: 0, ignitionOff: true, recording: true }));
    expect(tracker.tick(input({ now: IGNITION_OFF_STOP_MS - 1, ignitionOff: true, recording: true }))).toBe('none');
    expect(tracker.tick(input({ now: IGNITION_OFF_STOP_MS, ignitionOff: true, recording: true }))).toBe('stop');
  });

  it('a ECU voltar a responder antes dos 10 s cancela o fim', () => {
    const tracker = new AutoRecordTracker();
    tracker.tick(input({ now: 0, ignitionOff: true, recording: true }));
    tracker.tick(input({ now: 5000, ignitionOff: false, recording: true }));
    expect(tracker.tick(input({ now: 12000, ignitionOff: true, recording: true }))).toBe('none');
  });

  it('termina quando a ligação está perdida há 3 min', () => {
    const tracker = new AutoRecordTracker();
    tracker.tick(input({ now: 0, connectionReady: false, recording: true }));
    expect(tracker.tick(input({ now: END_BLE_LOST_MS - 1, connectionReady: false, recording: true }))).toBe('none');
    expect(tracker.tick(input({ now: END_BLE_LOST_MS, connectionReady: false, recording: true }))).toBe('stop');
  });

  it('reconectar a tempo cancela o fim', () => {
    const tracker = new AutoRecordTracker();
    tracker.tick(input({ now: 0, connectionReady: false, recording: true }));
    tracker.tick(input({ now: 100000, connectionReady: true, recording: true }));
    expect(tracker.tick(input({ now: 200000, connectionReady: false, recording: true }))).toBe('none');
  });
});

describe('AutoRecordTracker: depois de acabar', () => {
  it('só volta a começar depois de a mota parar (paragem manual em andamento não reinicia)', () => {
    const tracker = new AutoRecordTracker();
    tracker.markStopped();
    expect(tracker.tick(input({ now: 0, speedKmh: 50 }))).toBe('none');
    expect(tracker.tick(input({ now: 5000, speedKmh: 50 }))).toBe('none');
    tracker.tick(input({ now: 6000, speedKmh: 0 })); // parou
    tracker.tick(input({ now: 7000, speedKmh: 30 }));
    expect(tracker.tick(input({ now: 10000, speedKmh: 30 }))).toBe('start');
  });

  it('o fim automático também exige uma paragem antes do próximo arranque', () => {
    const tracker = new AutoRecordTracker();
    tracker.tick(input({ now: 0, ignitionOff: true, recording: true }));
    expect(tracker.tick(input({ now: IGNITION_OFF_STOP_MS, ignitionOff: true, recording: true }))).toBe('stop');
    expect(tracker.tick(input({ now: 20000, speedKmh: 40 }))).toBe('none');
  });
});

describe('AutoRecordTracker: limiares configuráveis', () => {
  it('usa a velocidade de arranque e o tempo de ligação perdida das definições', () => {
    const tracker = new AutoRecordTracker({
      startSpeedKmh: 15,
      startHoldMs: 3000,
      endBleLostMs: 60_000,
      ignitionOffStopMs: 10_000,
    });
    tracker.tick(input({ now: 0, speedKmh: 10 }));
    expect(tracker.tick(input({ now: 5000, speedKmh: 10 }))).toBe('none'); // abaixo dos 15 km/h
    tracker.tick(input({ now: 6000, speedKmh: 20 }));
    expect(tracker.tick(input({ now: 9000, speedKmh: 20 }))).toBe('start');

    tracker.tick(input({ now: 0, connectionReady: false, recording: true }));
    expect(tracker.tick(input({ now: 60_000, connectionReady: false, recording: true }))).toBe('stop');
  });

  it('setConfig muda os limiares em andamento', () => {
    const tracker = new AutoRecordTracker();
    tracker.setConfig({ startSpeedKmh: 30, startHoldMs: 3000, endBleLostMs: 180_000, ignitionOffStopMs: 10_000 });
    tracker.tick(input({ now: 0, speedKmh: 20 }));
    expect(tracker.tick(input({ now: 4000, speedKmh: 20 }))).toBe('none');
  });
});

describe('isTripTooShort', () => {
  it('descarta menos de 1 min ou menos de 200 m', () => {
    expect(isTripTooShort(59_000, 5)).toBe(true);
    expect(isTripTooShort(300_000, 0.19)).toBe(true);
  });

  it('mantém viagens com pelo menos 1 min e 200 m', () => {
    expect(isTripTooShort(60_000, 0.2)).toBe(false);
    expect(isTripTooShort(600_000, 12.5)).toBe(false);
  });
});
