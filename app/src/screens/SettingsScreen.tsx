import React, { useMemo } from 'react';
import { Alert, Text, View } from 'react-native';
import Constants from 'expo-constants';
import type { UseConnectionResult } from '../ble/useConnection';
import { Button } from '../components/Button';
import { Choice } from '../components/Choice';
import { Glass } from '../components/Glass';
import { MotorcycleSelector } from '../components/MotorcycleSelector';
import { Screen } from '../components/Screen';
import { Stepper } from '../components/Stepper';
import { END_BLE_LOST_RANGE, START_SPEED_RANGE } from '../domain/appSettings';
import type { UnitSystem } from '../domain/units';
import { useSettings } from '../settings/SettingsContext';
import { ensureLocationPermission } from '../system/location';
import { useTheme, type ThemeName } from '../theme';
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
  const { colors, theme, setTheme } = useTheme();
  const { settings, update } = useSettings();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const handleGpsChange = async (value: 'on' | 'off') => {
    update('gpsEnabled', value === 'on');
    if (value === 'on' && !(await ensureLocationPermission())) {
      Alert.alert(
        'Localização recusada',
        'Para as viagens terem mapa, escolhe a localização "precisa" e "Enquanto a app estiver em uso". Podes dá-la nas definições do Android.'
      );
    }
  };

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
        <Text style={styles.title} accessibilityRole="header">
          Definições
        </Text>
      </View>

      <View style={styles.group}>
        <Glass>
          <Text style={styles.groupTitle}>Mota</Text>
          <MotorcycleSelector
            selectedId={selectedMotorcycle?.id ?? null}
            onSelect={onSelectMotorcycle}
            disabled={isRecording}
          />
        </Glass>
      </View>

      <View style={styles.group}>
        <Glass>
          <Text style={styles.groupTitle}>Adaptador OBD2</Text>
          <Text style={styles.value}>
            {connection.hasSavedAdapter ? (connection.adapterName ?? 'Adaptador guardado') : 'Nenhum guardado'}
          </Text>
          <Text style={styles.hint}>
            {connection.hasSavedAdapter
              ? 'A app liga sozinha a este adaptador quando a mota está ligada.'
              : 'Na primeira ligação escolhes o adaptador no ecrã Ao vivo.'}
          </Text>
          {connection.hasSavedAdapter && (
            <View style={styles.action}>
              <Button
                label="Esquecer adaptador"
                variant="glass"
                disabled={isRecording}
                onPress={handleForgetAdapter}
              />
            </View>
          )}
        </Glass>
      </View>

      <View style={styles.group}>
        <Glass>
          <Text style={styles.groupTitle}>Gravação automática</Text>
          <View style={styles.field}>
            <Choice<'on' | 'off'>
              accessibilityLabel="Gravação automática"
              value={settings.autoRecordEnabled ? 'on' : 'off'}
              onChange={(value) => update('autoRecordEnabled', value === 'on')}
              options={[
                { value: 'on', label: 'Ligada' },
                { value: 'off', label: 'Desligada' },
              ]}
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
        </Glass>
      </View>

      <View style={styles.group}>
        <Glass>
          <Text style={styles.groupTitle}>Mapa e GPS</Text>
          <View style={styles.field}>
            <Choice<'on' | 'off'>
              accessibilityLabel="Gravar o GPS"
              value={settings.gpsEnabled ? 'on' : 'off'}
              onChange={handleGpsChange}
              options={[
                { value: 'on', label: 'GPS ligado' },
                { value: 'off', label: 'GPS desligado' },
              ]}
            />
          </View>
          <Choice<'tiles' | 'route'>
            accessibilityLabel="Mapa"
            value={settings.showMapTiles ? 'tiles' : 'route'}
            onChange={(value) => update('showMapTiles', value === 'tiles')}
            options={[
              { value: 'tiles', label: 'Ruas e percurso' },
              { value: 'route', label: 'Só o percurso' },
            ]}
          />
          <Text style={styles.hint}>
            O GPS guarda a posição só neste telemóvel. As ruas vêm do Google Maps (ou do OpenStreetMap, se a
            app não tiver chave da Google) e precisam de internet; ao mostrá-las, esse serviço vê a zona da viagem
            que estás a abrir. Se o GPS foi ligado agora, reinicia
            a app para ele funcionar com o ecrã bloqueado.
          </Text>
        </Glass>
      </View>

      <View style={styles.group}>
        <Glass>
          <Text style={styles.groupTitle}>Unidades</Text>
          <Choice<UnitSystem>
            accessibilityLabel="Unidades"
            value={settings.units}
            onChange={(value) => update('units', value)}
            options={[
              { value: 'metric', label: 'km/h, km, ºC' },
              { value: 'imperial', label: 'mph, mi, ºF' },
            ]}
          />
        </Glass>
      </View>

      <View style={styles.group}>
        <Glass>
          <Text style={styles.groupTitle}>Tema</Text>
          <Choice<ThemeName>
            accessibilityLabel="Tema"
            value={theme}
            onChange={setTheme}
            options={[
              { value: 'light', label: 'Claro' },
              { value: 'dark', label: 'Escuro' },
            ]}
          />
        </Glass>
      </View>

      <View style={styles.group}>
        <Glass variant="tile">
          <Text style={styles.groupTitle}>ApexLog {Constants.expoConfig?.version ?? ''}</Text>
          <Text style={styles.hint}>Tudo fica guardado no telemóvel: sem conta, sem servidor, sem internet.</Text>
        </Glass>
      </View>
    </Screen>
  );
}
