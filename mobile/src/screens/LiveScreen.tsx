import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Text, TouchableOpacity, View } from 'react-native';
import type { UseConnectionResult } from '../ble/useConnection';
import { Screen } from '../components/Screen';
import { formatClock } from '../domain/format';
import { formatSpeed, formatTemperature, speedUnit, temperatureUnit } from '../domain/units';
import type { UseObdTelemetryResult } from '../hooks/useObdTelemetry';
import { REPLAY_SPEED, type TripReplay } from '../hooks/useTripReplay';
import { useSettings } from '../settings/SettingsContext';
import { useTheme } from '../theme';
import { createStyles } from './LiveScreen.styles';

interface LiveScreenProps {
  connection: UseConnectionResult;
  telemetry: UseObdTelemetryResult;
  replay: TripReplay;
  motorcycleLabel: string;
  isToggling: boolean;
  onToggleRecording: () => void;
}

/** Texto do estado da ligação ao adaptador. */
function describeConnection(connection: UseConnectionResult): string {
  const target = connection.adapterName ?? 'adaptador';
  switch (connection.status) {
    case 'connecting':
      return `A ligar a ${target}...`;
    case 'initializing':
      return 'A inicializar o protocolo ELM327...';
    case 'lost':
      return `Ligação perdida. A tentar reconectar${connection.attempt > 0 ? ` (tentativa ${connection.attempt})` : ''}...`;
    case 'ready':
      return `Ligado a ${target}`;
    default:
      return 'A preparar o Bluetooth...';
  }
}

export function LiveScreen({
  connection,
  telemetry,
  replay,
  motorcycleLabel,
  isToggling,
  onToggleRecording,
}: LiveScreenProps) {
  const { colors } = useTheme();
  const { settings } = useSettings();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const units = settings.units;
  const [now, setNow] = useState(Date.now());

  // Cronómetro da viagem em curso.
  useEffect(() => {
    if (telemetry.recordingStartedAt === null) return undefined;
    setNow(Date.now());
    const id = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(id);
  }, [telemetry.recordingStartedAt]);

  const replaying = replay.playing;
  const sample = replaying ? replay.sample : telemetry.latestSample;
  const connected = connection.status === 'ready' && connection.client !== null;
  const showGauges = replaying || connected || telemetry.isRecording;

  const recordingText = telemetry.isRecording
    ? `A GRAVAR · ${formatClock(now - (telemetry.recordingStartedAt ?? now))} · ${telemetry.pointsRecorded} pontos`
    : settings.autoRecordEnabled
      ? 'À ESPERA · começa sozinha ao arrancar'
      : 'GRAVAÇÃO MANUAL';

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title}>
          APEXLOG <Text style={styles.subtitle}>AO VIVO</Text>
        </Text>
        <Text style={styles.description}>
          {motorcycleLabel} · {replaying ? 'Replay de viagem' : describeConnection(connection)}
        </Text>
      </View>

      {replaying && (
        <View style={styles.replayBox}>
          <Text style={styles.replayText}>
            REPLAY ×{REPLAY_SPEED} · {Math.round(replay.progress * 100)}% (dados de uma viagem gravada)
          </Text>
          <TouchableOpacity style={styles.secondaryButton} onPress={replay.stop}>
            <Text style={styles.secondaryButtonText}>Parar replay</Text>
          </TouchableOpacity>
        </View>
      )}

      {showGauges ? (
        <>
          {!replaying && connection.status !== 'ready' && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{describeConnection(connection)}</Text>
            </View>
          )}

          {!replaying && connection.status === 'ready' && telemetry.ignitionOff && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>
                A mota não responde (ignição desligada?). A ler de 5 em 5 segundos até voltar.
              </Text>
            </View>
          )}

          {telemetry.lastError && !replaying && (
            <View style={styles.errorBox}>
              <Text style={styles.errorText}>{telemetry.lastError}</Text>
            </View>
          )}

          <View style={styles.speedCard}>
            <Text style={styles.speedValue}>{formatSpeed(sample?.speedKmh ?? null, units)}</Text>
            <Text style={styles.speedUnit}>{speedUnit(units)}</Text>
          </View>

          <View style={styles.gaugeRow}>
            <View style={styles.gaugeCard}>
              <Text style={styles.gaugeLabel}>RPM</Text>
              <Text style={styles.gaugeValue}>{sample?.rpm ?? '--'}</Text>
            </View>
            <View style={styles.gaugeCard}>
              <Text style={styles.gaugeLabel}>Acelerador</Text>
              <Text style={styles.gaugeValue}>
                {sample?.throttlePct ?? '--'} <Text style={styles.gaugeUnit}>%</Text>
              </Text>
            </View>
            <View style={styles.gaugeCard}>
              <Text style={styles.gaugeLabel}>Motor</Text>
              <Text style={styles.gaugeValue}>
                {formatTemperature(sample?.engineTempC ?? null, units)}{' '}
                <Text style={styles.gaugeUnit}>{temperatureUnit(units)}</Text>
              </Text>
            </View>
          </View>

          {!replaying && (
            <>
              <View style={styles.statusBox}>
                <Text style={styles.statusLabel}>Gravação</Text>
                <Text style={[styles.statusValue, telemetry.isRecording ? styles.textGreen : styles.textOrange]}>
                  {recordingText}
                </Text>
              </View>

              <TouchableOpacity
                style={[
                  styles.button,
                  telemetry.isRecording && styles.buttonStop,
                  isToggling && styles.buttonDisabled,
                ]}
                onPress={onToggleRecording}
                disabled={isToggling}
              >
                <Text style={styles.buttonText}>
                  {telemetry.isRecording ? 'Finalizar viagem' : 'Iniciar gravação'}
                </Text>
              </TouchableOpacity>
            </>
          )}
        </>
      ) : (
        <>
          {connection.status === 'permissionsDenied' && (
            <>
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>
                  Faltam as permissões de Bluetooth. Sem elas a app não consegue ligar ao adaptador.
                </Text>
              </View>
              <TouchableOpacity style={styles.button} onPress={connection.retryPermissions}>
                <Text style={styles.buttonText}>Dar permissões</Text>
              </TouchableOpacity>
            </>
          )}

          {connection.status === 'bluetoothOff' && (
            <>
              <View style={styles.statusBox}>
                <Text style={styles.statusLabel}>Bluetooth</Text>
                <Text style={styles.statusValue}>DESLIGADO</Text>
              </View>
              <TouchableOpacity style={styles.button} onPress={connection.enableBluetooth}>
                <Text style={styles.buttonText}>Ligar Bluetooth</Text>
              </TouchableOpacity>
            </>
          )}

          {connection.status === 'scanning' && (
            <>
              <Text style={styles.sectionTitle}>Escolhe o teu adaptador OBD2 (só da primeira vez):</Text>
              {connection.adapters.map((adapter) => (
                <TouchableOpacity
                  key={adapter.id}
                  style={styles.deviceCard}
                  onPress={() => connection.selectAdapter(adapter.id)}
                >
                  <View>
                    <Text style={styles.deviceName}>{adapter.name}</Text>
                    <Text style={styles.deviceMac}>{adapter.id}</Text>
                  </View>
                  <Text style={styles.connectLink}>Ligar →</Text>
                </TouchableOpacity>
              ))}
              {connection.adapters.length === 0 && (
                <View>
                  <ActivityIndicator color={colors.accent} />
                  <Text style={styles.emptyText}>
                    A procurar o adaptador. Liga a mota (ou a ignição) para ele ligar.
                  </Text>
                </View>
              )}
              {connection.error && <Text style={styles.errorText}>{connection.error}</Text>}
            </>
          )}

          {(connection.status === 'idle' ||
            connection.status === 'connecting' ||
            connection.status === 'initializing' ||
            connection.status === 'lost') && (
            <>
              <View style={styles.statusBox}>
                <Text style={styles.statusLabel}>Estado do adaptador</Text>
                <Text style={styles.statusValue}>{describeConnection(connection)}</Text>
              </View>

              {connection.error && connection.status === 'lost' && (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{connection.error}</Text>
                </View>
              )}
            </>
          )}
        </>
      )}
    </Screen>
  );
}
