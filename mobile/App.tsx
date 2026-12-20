import React, { useState, useEffect, useMemo } from 'react';
import { Text, View, TouchableOpacity, FlatList, ActivityIndicator, ScrollView } from 'react-native';
import { StatusBar } from 'expo-status-bar';
import { useConnection, type UseConnectionResult } from './src/ble/useConnection';
import { useObdTelemetry } from './src/hooks/useObdTelemetry';
import { MotorcycleSelector } from './src/components/MotorcycleSelector';
import { getActiveMotorcycle, setActiveMotorcycle } from './src/data/motorcycleRepository';
import { listTrips, recoverOpenTrips } from './src/data/tripRepository';
import { promptIgnoreBatteryOptimizations } from './src/system/batteryOptimization';
import type { Motorcycle } from './src/types/motorcycle';
import type { Trip } from './src/types/trip';
import { ThemeProvider, useTheme } from './src/theme';
import { createStyles } from './App.styles';

function formatTripLine(trip: Trip): string {
  const date = new Date(trip.startedAt).toLocaleString('pt-PT', {
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
  const minutes = trip.endedAt ? Math.round((trip.endedAt - trip.startedAt) / 60000) : 0;
  return `${date} · ${minutes} min · ${trip.distanceKm.toFixed(1)} km · máx ${trip.maxSpeedKmh ?? '--'} km/h`;
}

/** Texto do estado da ligação ao adaptador, para o ecrã de espera e para o aviso durante a gravação. */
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

export default function App() {
  return (
    <ThemeProvider>
      <AppContent />
    </ThemeProvider>
  );
}

function AppContent() {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [isDbReady, setIsDbReady] = useState(false);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [isTogglingRecording, setIsTogglingRecording] = useState(false);
  const [selectedMotorcycle, setSelectedMotorcycle] = useState<Motorcycle | null>(null);

  const refreshTrips = async () => {
    setTrips(await listTrips(10));
  };

  // Arranque: abre a BD (cria o esquema), fecha viagens que ficaram abertas (app morta a meio)
  // e carrega a mota ativa. Tudo local, sem rede.
  useEffect(() => {
    (async () => {
      try {
        await recoverOpenTrips();
        setSelectedMotorcycle(await getActiveMotorcycle());
        await refreshTrips();
      } catch (err) {
        console.log('Erro ao iniciar a base de dados:', err);
        alert('Falha ao abrir a base de dados local.');
      } finally {
        setIsDbReady(true);
      }
    })();
  }, []);

  const handleSelectMotorcycle = async (motorcycle: Motorcycle) => {
    setSelectedMotorcycle(motorcycle);
    await setActiveMotorcycle(motorcycle.id);
  };

  // Liga sozinho ao adaptador (guardado) assim que a BD está pronta: permissões, Bluetooth,
  // reconexão e scan só na primeira vez.
  const connection = useConnection(isDbReady);

  const {
    latestSample,
    isRecording,
    pointsRecorded,
    lastError,
    ignitionOff,
    startTripRecording,
    stopTripRecording,
  } = useObdTelemetry(connection.client, {
    motorcycleId: selectedMotorcycle?.id ?? null,
    // Viagens automáticas fecham sozinhas: atualiza a lista quando isso acontece.
    onTripClosed: () => {
      void refreshTrips();
    },
  });

  // Na primeira vez que o adaptador fica pronto, pede (uma só vez) para a app não ser limitada em
  // segundo plano, senão o Android pode matá-la com o ecrã bloqueado e a viagem fica com buracos.
  useEffect(() => {
    if (connection.status === 'ready') {
      void promptIgnoreBatteryOptimizations();
    }
  }, [connection.status]);

  const handleToggleRecording = async () => {
    if (isTogglingRecording) return;
    if (!isRecording && !selectedMotorcycle) {
      alert('Escolhe primeiro qual mota estás a usar.');
      return;
    }

    setIsTogglingRecording(true);
    try {
      if (isRecording) {
        await stopTripRecording();
        await refreshTrips();
        alert('Viagem guardada no telemóvel.');
      } else {
        await startTripRecording(selectedMotorcycle!.id);
      }
    } catch (err) {
      console.log('Erro ao alternar gravação:', err);
      alert('Falha ao guardar a viagem no telemóvel.');
    } finally {
      setIsTogglingRecording(false);
    }
  };

  // Ecrã 0: nada a mostrar enquanto a base de dados abre e recupera viagens abertas
  if (!isDbReady) {
    return (
      <View style={styles.container}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  // Ecrã 1: escolher (ou criar) a mota antes de sequer ligar ao OBD2
  if (!selectedMotorcycle) {
    return (
      <View style={styles.container}>
        <StatusBar style={colors.statusBarStyle} />

        <View style={styles.header}>
          <Text style={styles.title}>APEXLOG <Text style={styles.subtitle}>MOBILE</Text></Text>
          <Text style={styles.description}>Escolhe a mota que vais usar nesta viagem</Text>
        </View>

        <MotorcycleSelector selectedId={null} onSelect={handleSelectMotorcycle} />
      </View>
    );
  }

  const motorcycleLabel = selectedMotorcycle.nickname || `${selectedMotorcycle.make} ${selectedMotorcycle.model}`;

  // Ecrã de Telemetria. Fica visível também se a ligação cair a meio de uma gravação, para
  // se poder finalizar a viagem e ver que o adaptador está a reconectar.
  if ((connection.status === 'ready' && connection.client) || isRecording) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={styles.scrollContent}>
        <StatusBar style={colors.statusBarStyle} />

        <View style={styles.header}>
          <Text style={styles.title}>APEXLOG <Text style={styles.subtitle}>TELEMETRIA</Text></Text>
          <Text style={styles.description}>{describeConnection(connection)}</Text>
        </View>

        {connection.status !== 'ready' && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{describeConnection(connection)}</Text>
          </View>
        )}

        {connection.status === 'ready' && ignitionOff && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>
              A mota não responde (ignição desligada?). A ler de 5 em 5 segundos até voltar.
            </Text>
          </View>
        )}

        <View style={styles.statusBox}>
          <Text style={styles.statusLabel}>Estado da Gravação:</Text>
          <Text style={[styles.statusValue, isRecording ? styles.textGreen : styles.textOrange]}>
            {isRecording ? `A GRAVAR → ${pointsRecorded} pontos` : 'À ESPERA (começa sozinha ao arrancar)'}
          </Text>
        </View>

        {lastError && (
          <View style={styles.errorBox}>
            <Text style={styles.errorText}>{lastError}</Text>
          </View>
        )}

        <View style={styles.gaugeGrid}>
          <View style={styles.gaugeCard}>
            <Text style={styles.gaugeLabel}>RPM</Text>
            <Text style={styles.gaugeValue}>{latestSample?.rpm ?? '--'}</Text>
          </View>
          <View style={styles.gaugeCard}>
            <Text style={styles.gaugeLabel}>Velocidade</Text>
            <Text style={styles.gaugeValue}>{latestSample?.speedKmh ?? '--'} <Text style={styles.gaugeUnit}>km/h</Text></Text>
          </View>
          <View style={styles.gaugeCard}>
            <Text style={styles.gaugeLabel}>Acelerador</Text>
            <Text style={styles.gaugeValue}>{latestSample?.throttlePct ?? '--'} <Text style={styles.gaugeUnit}>%</Text></Text>
          </View>
          <View style={styles.gaugeCard}>
            <Text style={styles.gaugeLabel}>Temp. Motor</Text>
            <Text style={styles.gaugeValue}>{latestSample?.engineTempC ?? '--'} <Text style={styles.gaugeUnit}>ºC</Text></Text>
          </View>
        </View>

        <View style={styles.statusBox}>
          <Text style={styles.statusLabel}>Mota utilizada:</Text>
          <Text style={styles.statusValue}>{motorcycleLabel}</Text>
        </View>

        <TouchableOpacity
          style={[styles.button, isRecording && styles.buttonStop, isTogglingRecording && styles.buttonDisabled]}
          onPress={handleToggleRecording}
          disabled={isTogglingRecording}
        >
          <Text style={styles.buttonText}>{isRecording ? 'Finalizar Viagem' : 'Iniciar Gravação'}</Text>
        </TouchableOpacity>

        {/* Não se esquece o adaptador a meio de uma gravação: finaliza a viagem primeiro. */}
        {!isRecording && (
          <TouchableOpacity style={styles.linkButton} onPress={connection.forgetAdapter}>
            <Text style={styles.linkButtonText}>Esquecer adaptador</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    );
  }

  // Ecrã de ligação: mostra o estado do Bluetooth/adaptador e, só na primeira vez, a lista para escolher.
  return (
    <View style={styles.container}>
      <StatusBar style={colors.statusBarStyle} />

      <View style={styles.header}>
        <Text style={styles.title}>APEXLOG <Text style={styles.subtitle}>MOBILE</Text></Text>
        <Text style={styles.description}>Unidade de Aquisição de Telemetria OBD2</Text>
      </View>

      <View style={styles.statusBox}>
        <Text style={styles.statusLabel}>Mota selecionada:</Text>
        <Text style={styles.statusValue}>{motorcycleLabel}</Text>
      </View>
      <TouchableOpacity onPress={() => setSelectedMotorcycle(null)} style={styles.linkButton}>
        <Text style={styles.linkButtonText}>Trocar mota</Text>
      </TouchableOpacity>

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
          <FlatList
            data={connection.adapters}
            keyExtractor={(item) => item.id}
            renderItem={({ item }) => (
              <TouchableOpacity style={styles.deviceCard} onPress={() => connection.selectAdapter(item.id)}>
                <View>
                  <Text style={styles.deviceName}>{item.name}</Text>
                  <Text style={styles.deviceMac}>{item.id}</Text>
                </View>
                <Text style={styles.connectLink}>Ligar →</Text>
              </TouchableOpacity>
            )}
            ListEmptyComponent={
              <View>
                <ActivityIndicator color={colors.accent} />
                <Text style={styles.emptyText}>
                  A procurar o adaptador. Liga a mota (ou a ignição) para ele ligar.
                </Text>
              </View>
            }
          />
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

          {trips.length > 0 && (
            <View style={styles.statusBox}>
              <Text style={styles.statusLabel}>Últimas viagens</Text>
              {trips.slice(0, 3).map((trip) => (
                <Text key={trip.id} style={styles.tripText}>
                  {formatTripLine(trip)}
                </Text>
              ))}
            </View>
          )}

          {connection.hasSavedAdapter && (
            <TouchableOpacity style={styles.linkButton} onPress={connection.forgetAdapter}>
              <Text style={styles.linkButtonText}>Esquecer adaptador e escolher outro</Text>
            </TouchableOpacity>
          )}
        </>
      )}
    </View>
  );
}
