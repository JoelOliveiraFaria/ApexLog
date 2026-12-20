export type UnitSystem = 'metric' | 'imperial';

const KM_PER_MILE = 1.609344;

/** Valores guardados e calculados são sempre métricos (km/h, km, ºC); só a apresentação converte. */
export function convertSpeed(kmh: number, units: UnitSystem): number {
  return units === 'imperial' ? kmh / KM_PER_MILE : kmh;
}

export function convertDistance(km: number, units: UnitSystem): number {
  return units === 'imperial' ? km / KM_PER_MILE : km;
}

export function convertTemperature(celsius: number, units: UnitSystem): number {
  return units === 'imperial' ? (celsius * 9) / 5 + 32 : celsius;
}

export function speedUnit(units: UnitSystem): string {
  return units === 'imperial' ? 'mph' : 'km/h';
}

export function distanceUnit(units: UnitSystem): string {
  return units === 'imperial' ? 'mi' : 'km';
}

export function temperatureUnit(units: UnitSystem): string {
  return units === 'imperial' ? 'ºF' : 'ºC';
}

/** "--" quando o valor é null (leitura falhada), inteiro arredondado caso contrário. */
export function formatSpeed(kmh: number | null, units: UnitSystem): string {
  return kmh === null ? '--' : String(Math.round(convertSpeed(kmh, units)));
}

export function formatTemperature(celsius: number | null, units: UnitSystem): string {
  return celsius === null ? '--' : String(Math.round(convertTemperature(celsius, units)));
}

/** Distância com uma casa decimal; "--" se null. */
export function formatDistance(km: number | null, units: UnitSystem): string {
  return km === null ? '--' : convertDistance(km, units).toFixed(1);
}
