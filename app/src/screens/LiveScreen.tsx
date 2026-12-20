import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, Pressable, Text, View } from 'react-native';
import type { UseConnectionResult } from '../ble/useConnection';
import { Button } from '../components/Button';
import { Glass } from '../components/Glass';
import { RingGauge } from '../components/RingGauge';
import { Screen } from '../components/Screen';
import { formatClock } from '../domain/format';
import { formatSpeed, formatTemperature, speedUnit, temperatureUnit } from '../domain/units';
import type { UseObdTelemetryResult } from '../hooks/useObdTelemetry';
import { REPLAY_SPEED, type TripReplay } from '../hooks/useTripReplay';
import { useSettings } from '../settings/SettingsContext';
import { useTheme } from '../theme';
import { createStyles } from './LiveScreen.styles';

/** Fim de escala do anel de RPM. */
const TACH_MAX_RPM = 10500;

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
  const target = connection.adapterName ?? 'o adaptador';
  switch (connection.status) {
    case 'connecting':
      return `A ligar a ${target}`;
    case 'initializing':
      return 'A inicializar o protocolo ELM327';
    case 'lost':
      return connection.attempt > 0
        ? `Ligação perdida. A reconectar, tentativa ${connection.attempt}`
        : 'Ligação perdida. A reconectar';
    case 'ready':
      return `Ligado a ${target}`;
    default:
      return 'A preparar o Bluetooth';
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

  const rpm = sample?.rpm ?? null;
  const speedText = formatSpeed(sample?.speedKmh ?? null, units);
  const recordingMeta = telemetry.isRecording
    ? `${telemetry.pointsRecorded} leituras guardadas`
    : settings.autoRecordEnabled
      ? 'A viagem começa sozinha quando arrancares.'
      : 'Gravação automática desligada. Usa o botão.';

  return (
    <Screen>
      <View style={styles.header}>
        <Text style={styles.title} accessibilityRole="header">
          Ao vivo
        </Text>
        <Text style={styles.subtitle}>{motorcycleLabel}</Text>
      </View>

      {replaying && (
        <Glass variant="tile">
          <Text style={styles.signTitle}>Replay x{REPLAY_SPEED}</Text>
          <Text style={styles.signBody}>
            {Math.round(replay.progress * 100)}% de uma viagem gravada. Nada é guardado.
          </Text>
          <View style={styles.signActions}>
            <Button label="Parar replay" variant="glass" onPress={replay.stop} />
          </View>
        </Glass>
      )}

      {showGauges ? (
        <>
          {!replaying && connection.status === 'ready' && (
            <Glass variant="flat" strong>
              <View style={styles.statusRow}>
                <View style={styles.liveDot} />
                <Text style={styles.statusText}>{describeConnection(connection)}</Text>
              </View>
            </Glass>
          )}

          {!replaying && connection.status !== 'ready' && (
            <View style={styles.warn}>
              <Text style={styles.warnText}>{describeConnection(connection)}</Text>
            </View>
          )}

          {!replaying && connection.status === 'ready' && telemetry.ignitionOff && (
            <View style={[styles.warn, styles.gap]}>
              <Text style={styles.warnText}>A mota não responde. A ler de 5 em 5 segundos até voltar.</Text>
            </View>
          )}

          {telemetry.lastError && !replaying && (
            <View style={styles.gap}>
              <Glass variant="flat" strong>
                <Text style={styles.errorText}>{telemetry.lastError}</Text>
              </Glass>
            </View>
          )}

          <View style={styles.gap}>
            <Glass variant="panel">
              <View style={styles.ringWrap}>
                <RingGauge value={rpm === null ? null : rpm / TACH_MAX_RPM}>
                  <Text style={styles.speedFigure} accessibilityLabel={`Velocidade ${speedText} ${speedUnit(units)}`}>
                    {speedText}
                  </Text>
                  <Text style={styles.speedUnit}>{speedUnit(units)}</Text>
                </RingGauge>
              </View>
              <View style={styles.rpmRow}>
                <Text style={styles.rpmLabel}>Rotações por minuto</Text>
                <Text style={styles.rpmFigure}>{rpm ?? '--'}</Text>
              </View>
            </Glass>
          </View>

          <View style={styles.tiles}>
            <View style={styles.tile}>
              <Glass variant="tile">
                <Text style={styles.tileLabel}>Acelerador</Text>
                <Text style={styles.tileFigure}>
                  {sample?.throttlePct ?? '--'}
                  <Text style={styles.tileUnit}> %</Text>
                </Text>
              </Glass>
            </View>
            <View style={styles.tile}>
              <Glass variant="tile">
                <Text style={styles.tileLabel}>Motor</Text>
                <Text style={styles.tileFigure}>
                  {formatTemperature(sample?.engineTempC ?? null, units)}
                  <Text style={styles.tileUnit}> {temperatureUnit(units)}</Text>
                </Text>
              </Glass>
            </View>
          </View>

          {!replaying && (
            <>
              <View style={styles.gap}>
                <Glass variant="tile">
                  <View style={styles.recordTop}>
                    <Text style={styles.recordState}>{telemetry.isRecording ? 'A gravar' : 'À espera'}</Text>
                    {telemetry.isRecording && (
                      <Text style={styles.recordClock}>
                        {formatClock(now - (telemetry.recordingStartedAt ?? now))}
                      </Text>
                    )}
                  </View>
                  <Text style={styles.recordMeta}>{recordingMeta}</Text>
                </Glass>
              </View>

              <View style={styles.gap}>
                <Button
                  label={telemetry.isRecording ? 'Finalizar viagem' : 'Iniciar gravação'}
                  variant={telemetry.isRecording ? 'danger' : 'primary'}
                  disabled={isToggling}
                  onPress={onToggleRecording}
                />
              </View>
            </>
          )}
        </>
      ) : (
        <>
          {connection.status === 'permissionsDenied' && (
            <Glass>
              <Text style={styles.signTitle}>Faltam permissões</Text>
              <Text style={styles.signBody}>Sem Bluetooth a app não consegue ligar ao adaptador.</Text>
              <View style={styles.signActions}>
                <Button label="Dar permissões" onPress={connection.retryPermissions} />
              </View>
            </Glass>
          )}

          {connection.status === 'bluetoothOff' && (
            <Glass>
              <Text style={styles.signTitle}>Bluetooth desligado</Text>
              <Text style={styles.signBody}>Liga-o e a app continua sozinha.</Text>
              <View style={styles.signActions}>
                <Button label="Ligar Bluetooth" onPress={connection.enableBluetooth} />
              </View>
            </Glass>
          )}

          {connection.status === 'scanning' && (
            <>
              <Glass>
                <Text style={styles.signTitle}>Escolhe o adaptador</Text>
                <Text style={styles.signBody}>Só da primeira vez. Depois liga sozinho.</Text>
                {connection.adapters.length === 0 && (
                  <View style={styles.searching}>
                    <ActivityIndicator color={colors.accent} />
                    <Text style={styles.searchingText}>A procurar. Liga a mota para o adaptador aparecer.</Text>
                  </View>
                )}
              </Glass>

              {connection.adapters.length > 0 && (
                <View style={styles.gap}>
                  <Glass variant="tile">
                    {connection.adapters.map((adapter) => (
                      <Pressable
                        key={adapter.id}
                        accessibilityRole="button"
                        accessibilityLabel={`Ligar a ${adapter.name}`}
                        style={styles.adapter}
                        onPress={() => connection.selectAdapter(adapter.id)}
                      >
                        <View>
                          <Text style={styles.adapterName}>{adapter.name}</Text>
                          <Text style={styles.adapterId}>{adapter.id}</Text>
                        </View>
                        <Text style={styles.adapterAction}>Ligar</Text>
                      </Pressable>
                    ))}
                  </Glass>
                </View>
              )}

              {connection.error && (
                <View style={styles.gap}>
                  <Glass variant="flat" strong>
                    <Text style={styles.errorText}>{connection.error}</Text>
                  </Glass>
                </View>
              )}
            </>
          )}

          {(connection.status === 'idle' ||
            connection.status === 'connecting' ||
            connection.status === 'initializing' ||
            connection.status === 'lost') && (
            <>
              <Glass>
                <Text style={styles.signTitle}>{describeConnection(connection)}</Text>
                <Text style={styles.signBody}>Liga a mota. A app liga sozinha ao adaptador.</Text>
              </Glass>

              {connection.error && connection.status === 'lost' && (
                <View style={styles.gap}>
                  <Glass variant="flat" strong>
                    <Text style={styles.errorText}>{connection.error}</Text>
                  </Glass>
                </View>
              )}
            </>
          )}
        </>
      )}
    </Screen>
  );
}
