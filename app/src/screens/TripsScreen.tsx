import React, { useMemo } from 'react';
import { Pressable, Text, View } from 'react-native';
import { Glass } from '../components/Glass';
import { Screen } from '../components/Screen';
import { formatDay, formatDuration, formatTimeOfDay } from '../domain/format';
import { distanceUnit, formatDistance, formatSpeed, speedUnit } from '../domain/units';
import { useSettings } from '../settings/SettingsContext';
import { useTheme } from '../theme';
import type { Trip } from '../types/trip';
import { createStyles } from './TripsScreen.styles';

interface TripsScreenProps {
  trips: Trip[];
  onOpen: (tripId: string) => void;
}

/** As viagens, uma peça de vidro por viagem, com a distância em destaque. */
export function TripsScreen({ trips, onOpen }: TripsScreenProps) {
  const { colors } = useTheme();
  const { settings } = useSettings();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const units = settings.units;

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Viagens
        </Text>
        <Text style={styles.subtitle}>Guardadas neste telemóvel</Text>
      </View>

      {trips.length === 0 ? (
        <Glass>
          <Text style={styles.emptyTitle}>Sem viagens</Text>
          <Text style={styles.emptyBody}>Liga a mota e arranca. A gravação começa sozinha.</Text>
        </Glass>
      ) : (
        trips.map((trip) => {
          const distance = `${formatDistance(trip.distanceKm, units)} ${distanceUnit(units)}`;
          const duration = trip.endedAt ? formatDuration(trip.endedAt - trip.startedAt) : '--';
          const top = `${formatSpeed(trip.maxSpeedKmh, units)} ${speedUnit(units)}`;
          return (
            <Pressable
              key={trip.id}
              accessibilityRole="button"
              accessibilityLabel={`Viagem de ${formatDay(trip.startedAt)} às ${formatTimeOfDay(trip.startedAt)}, ${distance}, ${duration}`}
              onPress={() => onOpen(trip.id)}
              style={styles.item}
            >
              <Glass variant="flat">
                <View style={styles.row}>
                  <View style={styles.colWhen}>
                    <Text style={styles.day}>{formatDay(trip.startedAt)}</Text>
                    <Text style={styles.time}>{formatTimeOfDay(trip.startedAt)}</Text>
                  </View>
                  <View style={styles.colDistance}>
                    <Text style={styles.distance}>
                      {formatDistance(trip.distanceKm, units)}
                      <Text style={styles.distanceUnit}> {distanceUnit(units)}</Text>
                    </Text>
                  </View>
                  <View style={styles.colRest}>
                    <Text style={styles.duration}>{duration}</Text>
                    <Text style={styles.top}>máx {top}</Text>
                  </View>
                </View>
              </Glass>
            </Pressable>
          );
        })
      )}
    </Screen>
  );
}
