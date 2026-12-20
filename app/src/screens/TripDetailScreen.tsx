import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Alert, Text, TouchableOpacity, View } from 'react-native';
import { LineChart } from '../components/LineChart';
import { Screen } from '../components/Screen';
import { deleteTrip, getSamples, getTrip } from '../data/tripRepository';
import { downsample } from '../domain/downsample';
import { formatDateTime, formatDuration } from '../domain/format';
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
    Alert.alert('Apagar viagem', 'Esta viagem e todos os seus dados vão ser apagados do telemóvel.', [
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
      <TouchableOpacity style={styles.backButton} onPress={onBack}>
        <Text style={styles.backText}>← Viagens</Text>
      </TouchableOpacity>

      {loading && <ActivityIndicator color={colors.accent} style={styles.loading} />}
      {error && <Text style={styles.errorText}>{error}</Text>}

      {trip && (
        <>
          <Text style={styles.title}>{formatDateTime(trip.startedAt)}</Text>
          <Text style={styles.description}>{samples.length} leituras guardadas</Text>

          <View style={styles.statsGrid}>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Duração</Text>
              <Text style={styles.statValue}>
                {trip.endedAt ? formatDuration(trip.endedAt - trip.startedAt) : '--'}
              </Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Distância</Text>
              <Text style={styles.statValue}>
                {formatDistance(trip.distanceKm, units)} {distanceUnit(units)}
              </Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Velocidade máx.</Text>
              <Text style={styles.statValue}>
                {formatSpeed(trip.maxSpeedKmh, units)} {speedUnit(units)}
              </Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Velocidade média</Text>
              <Text style={styles.statValue}>
                {formatSpeed(trip.avgSpeedKmh, units)} {speedUnit(units)}
              </Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>RPM máx.</Text>
              <Text style={styles.statValue}>{trip.maxRpm === null ? '--' : Math.round(trip.maxRpm)}</Text>
            </View>
            <View style={styles.statCard}>
              <Text style={styles.statLabel}>Temp. motor máx.</Text>
              <Text style={styles.statValue}>
                {formatTemperature(trip.maxEngineTempC, units)} {temperatureUnit(units)}
              </Text>
            </View>
          </View>

          <LineChart title="Velocidade" unit={speedUnit(units)} points={charts.speed} color={colors.accent} />
          <LineChart title="RPM" unit="rpm" points={charts.rpm} color="#f59e0b" />
          <LineChart title="Acelerador" unit="%" points={charts.throttle} color="#38bdf8" />
          <LineChart title="Temperatura do motor" unit={temperatureUnit(units)} points={charts.temp} color="#f87171" />

          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.button, exporting && styles.buttonDisabled]}
              onPress={handleExport}
              disabled={exporting}
            >
              <Text style={styles.buttonText}>{exporting ? 'A exportar...' : 'Exportar CSV'}</Text>
            </TouchableOpacity>
            <TouchableOpacity
              style={styles.secondaryButton}
              onPress={() => onReplay(samples)}
              disabled={samples.length === 0}
            >
              <Text style={styles.secondaryButtonText}>Reproduzir no ecrã Ao vivo</Text>
            </TouchableOpacity>
            <TouchableOpacity style={styles.deleteButton} onPress={handleDelete}>
              <Text style={styles.deleteButtonText}>Apagar viagem</Text>
            </TouchableOpacity>
          </View>
        </>
      )}
    </Screen>
  );
}
