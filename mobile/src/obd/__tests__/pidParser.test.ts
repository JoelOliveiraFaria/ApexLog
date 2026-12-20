import {
  cleanElmResponse,
  parseEngineCoolantTemp,
  parseEngineRpm,
  parseThrottlePosition,
  parseVehicleSpeed,
} from '../pidParser';

describe('pidParser', () => {
  it('lê RPM: 41 0C 1A F8 = 1726 rpm', () => {
    expect(parseEngineRpm('41 0C 1A F8\r\r>')).toBe(1726);
  });

  it('lê velocidade: 41 0D 3C = 60 km/h', () => {
    expect(parseVehicleSpeed('410D3C\r>')).toBe(60);
  });

  it('lê acelerador: 41 11 80 = 50 %', () => {
    expect(parseThrottlePosition('41 11 80')).toBe(50);
  });

  it('lê temperatura: 41 05 7B = 83 ºC', () => {
    expect(parseEngineCoolantTemp('41 05 7B')).toBe(83);
  });

  it('ignora o ruído SEARCHING... antes da resposta', () => {
    expect(parseVehicleSpeed('SEARCHING...\r41 0D 28\r>')).toBe(40);
  });

  it('devolve null para NO DATA, UNABLE TO CONNECT e ERROR', () => {
    expect(parseEngineRpm('NO DATA\r>')).toBeNull();
    expect(parseVehicleSpeed('UNABLE TO CONNECT')).toBeNull();
    expect(parseThrottlePosition('BUS ERROR')).toBeNull();
  });

  it('devolve null para lixo, vazio ou resposta de outro PID', () => {
    expect(parseEngineRpm('???')).toBeNull();
    expect(parseEngineRpm('')).toBeNull();
    expect(parseEngineRpm('41 0D 3C')).toBeNull();
  });

  it('devolve null quando faltam bytes de dados', () => {
    expect(parseEngineRpm('41 0C 1A')).toBeNull();
  });

  it('cleanElmResponse remove delimitadores e espaços repetidos', () => {
    expect(cleanElmResponse('41  0D\r3C\r\r>')).toBe('41 0D 3C');
  });
});
