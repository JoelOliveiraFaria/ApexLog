import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';
import { csvFileName, samplesToCsv } from '../domain/exportCsv';
import type { TelemetrySample } from '../types/telemetry';
import type { Trip } from '../types/trip';

/** Escreve a viagem em CSV na cache da app e abre o menu de partilha do Android (guardar, enviar...). */
export async function exportTripCsv(trip: Trip, samples: TelemetrySample[]): Promise<void> {
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('A partilha de ficheiros não está disponível neste telemóvel.');
  }

  const file = new File(Paths.cache, csvFileName(trip));
  if (file.exists) file.delete();
  file.create();
  file.write(samplesToCsv(samples));

  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    dialogTitle: 'Exportar viagem',
    UTI: 'public.comma-separated-values-text',
  });
}
