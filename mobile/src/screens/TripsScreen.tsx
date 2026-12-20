import React, { useMemo } from 'react';
import { FlatList, Text, TouchableOpacity, View } from 'react-native';
import { Screen } from '../components/Screen';
import { formatDateTime, formatDuration } from '../domain/format';
import { distanceUnit, formatDistance, formatSpeed, speedUnit } from '../domain/units';
import { useSettings } from '../settings/SettingsContext';
import { useTheme } from '../theme';
import type { Trip } from '../types/trip';
import { createStyles } from './TripsScreen.styles';

interface TripsScreenProps {
  trips: Trip[];
  onOpen: (tripId: string) => void;
}

export function TripsScreen({ trips, onOpen }: TripsScreenProps) {
  const { colors } = useTheme();
  const { settings } = useSettings();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const units = settings.units;

  return (
    <Screen scroll={false}>
      <View style={styles.header}>
        <Text style={styles.title}>
          APEXLOG <Text style={styles.subtitle}>VIAGENS</Text>
        </Text>
        <Text style={styles.description}>As tuas viagens, guardadas no telemóvel</Text>
      </View>

      <FlatList
        data={trips}
        keyExtractor={(trip) => trip.id}
        contentContainerStyle={styles.list}
        ListEmptyComponent={
          <Text style={styles.empty}>
            Ainda não há viagens. Liga a mota e arranca: a gravação começa sozinha.
          </Text>
        }
        renderItem={({ item: trip }) => (
          <TouchableOpacity style={styles.card} onPress={() => onOpen(trip.id)}>
            <Text style={styles.cardDate}>{formatDateTime(trip.startedAt)}</Text>
            <View style={styles.cardStats}>
              <View style={styles.stat}>
                <Text style={styles.statLabel}>Duração</Text>
                <Text style={styles.statValue}>
                  {trip.endedAt ? formatDuration(trip.endedAt - trip.startedAt) : '--'}
                </Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statLabel}>Distância</Text>
                <Text style={styles.statValue}>
                  {formatDistance(trip.distanceKm, units)} {distanceUnit(units)}
                </Text>
              </View>
              <View style={styles.stat}>
                <Text style={styles.statLabel}>Máx.</Text>
                <Text style={styles.statValue}>
                  {formatSpeed(trip.maxSpeedKmh, units)} {speedUnit(units)}
                </Text>
              </View>
            </View>
          </TouchableOpacity>
        )}
      />
    </Screen>
  );
}
