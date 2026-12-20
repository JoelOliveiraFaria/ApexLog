import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Text, View } from 'react-native';
import { Button } from '../components/Button';
import { Glass } from '../components/Glass';
import { LineChart } from '../components/LineChart';
import { RouteMap } from '../components/RouteMap';
import { Screen } from '../components/Screen';
import { deleteTrip, getSamples, getTrip } from '../data/tripRepository';
import { downsample } from '../domain/downsample';
import { formatDateTime, formatDuration } from '../domain/format';
import { extractRoute, simplifyRoute } from '../domain/route';
import {
  convertSpeed,
  convertTemperature,
  distanceUnit,
  formatDistance,
  formatSpeed,
  formatTemperature,
  speedUnit,
  temperatureUnit,
} from '../domain/units';
import { useSettings } from '../settings/SettingsContext';
import { exportTripCsv } from '../system/exportTrip';
import { useTheme } from '../theme';
import type { TelemetrySample } from '../types/telemetry';
import type { Trip } from '../types/trip';
import { createStyles } from './TripDetailScreen.styles';

const CHART_POINTS = 240;

interface TripDetailScreenProps {
  tripId: string;
  onBack: () => void;
  onDeleted: () => void;
  onReplay: (samples: TelemetrySample[]) => void;
}

export function TripDetailScreen({ tripId, onBack, onDeleted, onReplay }: TripDetailScreenProps) {
  const { colors } = useTheme();
  const { settings } = useSettings();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const units = settings.units;

  const [trip, setTrip] = useState<Trip | null>(null);
  const [samples, setSamples] = useState<TelemetrySample[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const [loadedTrip, loadedSamples] = await Promise.all([getTrip(tripId), getSamples(tripId)]);
        if (cancelled) return;
        if (!loadedTrip) {
          setError('Esta viagem já não existe.');
        } else {
          setTrip(loadedTrip);
          setSamples(loadedSamples);
        }
      } catch (err) {
        if (!cancelled) setError(err instanceof Error ? err.message : 'Falha ao carregar a viagem.');
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [tripId]);

  // Séries dos gráficos: no máximo CHART_POINTS pontos cada (a viagem pode ter dezenas de milhares de amostras).
  const charts = useMemo(
    () => ({
      speed: downsample(
        samples,
        (s) => (s.speedKmh === null ? null : convertSpeed(s.speedKmh, units)),
        CHART_POINTS
      ),
      rpm: downsample(samples, (s) => s.rpm, CHART_POINTS),
      throttle: downsample(samples, (s) => s.throttlePct, CHART_POINTS),
      temp: downsample(
        samples,
        (s) => (s.engineTempC === null ? null : convertTemperature(s.engineTempC, units)),
        CHART_POINTS
      ),
    }),
    [samples, units]
  );

  // O percurso vem das posições GPS das amostras, reduzido para o desenho (500 pontos chegam).
  const route = useMemo(() => simplifyRoute(extractRoute(samples), 500), [samples]);

  const handleExport = async () => {
    if (!trip || exporting) return;
    setExporting(true);
    try {
      await exportTripCsv(trip, samples);
    } catch (err) {
      Alert.alert('Não foi possível exportar', err instanceof Error ? err.message : 'Erro desconhecido.');
    } finally {
      setExporting(false);
    }
  };

  const handleDelete = () => {
    Alert.alert('Apagar viagem', 'Esta viagem e todas as suas leituras vão ser apagadas do telemóvel.', [
      { text: 'Cancelar', style: 'cancel' },
      {
        text: 'Apagar',
        style: 'destructive',
        onPress: async () => {
          try {
            await deleteTrip(tripId);
            onDeleted();
          } catch (err) {
            Alert.alert('Não foi possível apagar', err instanceof Error ? err.message : 'Erro desconhecido.');
          }
        },
      },
    ]);
  };

  return (
    <Screen>
      <View style={styles.back}>
        <Button label="Voltar às viagens" variant="glass" onPress={onBack} />
      </View>

      {loading && (
        <Glass>
          <View style={styles.loading}>
            <ActivityIndicator color={colors.accent} />
            <Text style={styles.loadingText}>A carregar a viagem.</Text>
          </View>
        </Glass>
      )}

      {error && (
        <Glass variant="tile">
          <Text style={styles.errorText}>{error}</Text>
        </Glass>
      )}

      {trip && (
        <>
          <Text style={styles.title} accessibilityRole="header">
            {formatDateTime(trip.startedAt)}
          </Text>
          <Text style={styles.subtitle}>{samples.length} leituras guardadas</Text>

          <Glass>
            <View style={styles.figureRow}>
              <View style={styles.figureCell}>
                <Text style={styles.figureLabel}>Duração</Text>
                <Text style={styles.figureValue}>
                  {trip.endedAt ? formatDuration(trip.endedAt - trip.startedAt) : '--'}
                </Text>
              </View>
              <View style={styles.figureCell}>
                <Text style={styles.figureLabel}>Distância</Text>
                <Text style={styles.figureValue}>
                  {formatDistance(trip.distanceKm, units)}
                  <Text style={styles.figureUnit}> {distanceUnit(units)}</Text>
                </Text>
              </View>
            </View>
            <View style={[styles.figureRow, styles.figureRowRule]}>
              <View style={styles.figureCell}>
                <Text style={styles.figureLabel}>Velocidade máxima</Text>
                <Text style={styles.figureValue}>
                  {formatSpeed(trip.maxSpeedKmh, units)}
                  <Text style={styles.figureUnit}> {speedUnit(units)}</Text>
                </Text>
              </View>
              <View style={styles.figureCell}>
                <Text style={styles.figureLabel}>Velocidade média</Text>
                <Text style={styles.figureValue}>
                  {formatSpeed(trip.avgSpeedKmh, units)}
                  <Text style={styles.figureUnit}> {speedUnit(units)}</Text>
                </Text>
              </View>
            </View>
            <View style={[styles.figureRow, styles.figureRowRule]}>
              <View style={styles.figureCell}>
                <Text style={styles.figureLabel}>RPM máximo</Text>
                <Text style={styles.figureValue}>{trip.maxRpm === null ? '--' : Math.round(trip.maxRpm)}</Text>
              </View>
              <View style={styles.figureCell}>
                <Text style={styles.figureLabel}>Motor, máximo</Text>
                <Text style={styles.figureValue}>
                  {formatTemperature(trip.maxEngineTempC, units)}
                  <Text style={styles.figureUnit}> {temperatureUnit(units)}</Text>
                </Text>
              </View>
            </View>
          </Glass>

          <View style={styles.mapWrap}>
            <Glass variant="tile">
              <Text style={styles.sectionTitle}>Percurso</Text>
              <RouteMap points={route} showTiles={settings.showMapTiles} />
            </Glass>
          </View>

          <View style={styles.charts}>
            <LineChart title="Velocidade" unit={speedUnit(units)} points={charts.speed} tone="accent" />
            <LineChart title="Rotações por minuto" unit="rpm" points={charts.rpm} tone="live" />
            <LineChart title="Acelerador" unit="%" points={charts.throttle} tone="ink" />
            <LineChart title="Temperatura do motor" unit={temperatureUnit(units)} points={charts.temp} tone="ink" />
          </View>

          <View style={styles.actions}>
            <Button label={exporting ? 'A exportar' : 'Exportar CSV'} disabled={exporting} onPress={handleExport} />
            <Button
              label="Reproduzir no ecrã Ao vivo"
              variant="glass"
              disabled={samples.length === 0}
              onPress={() => onReplay(samples)}
            />
            <Button label="Apagar viagem" variant="glass" onPress={handleDelete} />
          </View>
        </>
      )}
    </Screen>
  );
}
