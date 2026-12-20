import React, { useMemo } from 'react';
import { Alert, Switch, Text, TouchableOpacity, View } from 'react-native';
import Constants from 'expo-constants';
import type { UseConnectionResult } from '../ble/useConnection';
import { MotorcycleSelector } from '../components/MotorcycleSelector';
import { Screen } from '../components/Screen';
import { Stepper } from '../components/Stepper';
import { END_BLE_LOST_RANGE, START_SPEED_RANGE } from '../domain/appSettings';
import { useSettings } from '../settings/SettingsContext';
import { useTheme } from '../theme';
import type { Motorcycle } from '../types/motorcycle';
import { createStyles } from './SettingsScreen.styles';

interface SettingsScreenProps {
  selectedMotorcycle: Motorcycle | null;
  onSelectMotorcycle: (motorcycle: Motorcycle) => void;
  connection: UseConnectionResult;
  isRecording: boolean;
}

export function SettingsScreen({
  selectedMotorcycle,
  onSelectMotorcycle,
  connection,
  isRecording,
}: SettingsScreenProps) {
  const { colors, isDark, toggleTheme } = useTheme();
  const { settings, update } = useSettings();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const handleForgetAdapter = () => {
    Alert.alert(
      'Esquecer adaptador',
      'A app deixa de ligar sozinha a este adaptador e volta a pedir que escolhas um.',
      [
        { text: 'Cancelar', style: 'cancel' },
        { text: 'Esquecer', style: 'destructive', onPress: connection.forgetAdapter },
      ]
    );
  };

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>
          APEXLOG <Text style={styles.subtitle}>DEFINIÇÕES</Text>
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Mota ativa</Text>
        <MotorcycleSelector
          selectedId={selectedMotorcycle?.id ?? null}
          onSelect={onSelectMotorcycle}
          disabled={isRecording}
        />
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Adaptador OBD2</Text>
        <Text style={styles.value}>
          {connection.hasSavedAdapter ? (connection.adapterName ?? 'Adaptador guardado') : 'Nenhum adaptador guardado'}
        </Text>
        <Text style={styles.hint}>
          {connection.hasSavedAdapter
            ? 'A app liga sozinha a este adaptador quando a mota está ligada.'
            : 'Na primeira ligação escolhes o adaptador no ecrã Ao vivo.'}
        </Text>
        {connection.hasSavedAdapter && (
          <TouchableOpacity
            style={[styles.dangerButton, isRecording && styles.disabled]}
            onPress={handleForgetAdapter}
            disabled={isRecording}
          >
            <Text style={styles.dangerButtonText}>Esquecer adaptador</Text>
          </TouchableOpacity>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Gravação automática</Text>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Começar e acabar viagens sozinha</Text>
          <Switch
            value={settings.autoRecordEnabled}
            onValueChange={(value) => update('autoRecordEnabled', value)}
            trackColor={{ false: colors.border, true: colors.accent }}
          />
        </View>
        <Stepper
          label="Começa acima de"
          value={settings.startSpeedKmh}
          unit="km/h"
          min={START_SPEED_RANGE.min}
          max={START_SPEED_RANGE.max}
          onChange={(value) => update('startSpeedKmh', value)}
        />
        <Stepper
          label="Acaba com ligação perdida há"
          value={settings.endBleLostMinutes}
          unit="min"
          min={END_BLE_LOST_RANGE.min}
          max={END_BLE_LOST_RANGE.max}
          onChange={(value) => update('endBleLostMinutes', value)}
        />
        <Text style={styles.hint}>
          Viagens automáticas com menos de 1 min ou 200 m são descartadas. O botão manual funciona sempre.
        </Text>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Apresentação</Text>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Unidades imperiais (mph, mi, ºF)</Text>
          <Switch
            value={settings.units === 'imperial'}
            onValueChange={(value) => update('units', value ? 'imperial' : 'metric')}
            trackColor={{ false: colors.border, true: colors.accent }}
          />
        </View>
        <View style={styles.row}>
          <Text style={styles.rowLabel}>Tema escuro</Text>
          <Switch value={isDark} onValueChange={toggleTheme} trackColor={{ false: colors.border, true: colors.accent }} />
        </View>
      </View>

      <View style={styles.section}>
        <Text style={styles.sectionTitle}>Sobre</Text>
        <Text style={styles.value}>ApexLog {Constants.expoConfig?.version ?? ''}</Text>
        <Text style={styles.hint}>Tudo fica guardado no telemóvel: sem conta, sem servidor, sem internet.</Text>
      </View>
    </Screen>
  );
}
