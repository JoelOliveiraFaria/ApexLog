import React, { useEffect, useMemo, useState } from 'react';
import { ActivityIndicator, BackHandler, Text, View } from 'react-native';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useConnection } from './src/ble/useConnection';
import { MotorcycleSelector } from './src/components/MotorcycleSelector';
import { Screen } from './src/components/Screen';
import { getActiveMotorcycle, setActiveMotorcycle } from './src/data/motorcycleRepository';
import { listTrips, recoverOpenTrips } from './src/data/tripRepository';
import { useObdTelemetry } from './src/hooks/useObdTelemetry';
import { useTripReplay } from './src/hooks/useTripReplay';
import { TabBar, type TabName } from './src/navigation/TabBar';
import { LiveScreen } from './src/screens/LiveScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TripDetailScreen } from './src/screens/TripDetailScreen';
import { TripsScreen } from './src/screens/TripsScreen';
import { SettingsProvider, useSettings } from './src/settings/SettingsContext';
import { promptIgnoreBatteryOptimizations } from './src/system/batteryOptimization';
import { ThemeProvider, useTheme } from './src/theme';
import type { Motorcycle } from './src/types/motorcycle';
import type { Trip } from './src/types/trip';
import { createStyles } from './App.styles';

const TRIPS_LIST_LIMIT = 100;

export default function App() {
  return (
    <SafeAreaProvider>
      <ThemeProvider>
        <SettingsProvider>
          <AppContent />
        </SettingsProvider>
      </ThemeProvider>
    </SafeAreaProvider>
  );
}

function AppContent() {
  const { colors } = useTheme();
  const { settings } = useSettings();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [isDbReady, setIsDbReady] = useState(false);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [isTogglingRecording, setIsTogglingRecording] = useState(false);
  const [selectedMotorcycle, setSelectedMotorcycle] = useState<Motorcycle | null>(null);
  const [tab, setTab] = useState<TabName>('live');
  const [openTripId, setOpenTripId] = useState<string | null>(null);

  const refreshTrips = async () => {
    setTrips(await listTrips(TRIPS_LIST_LIMIT));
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

  const autoRecord = useMemo(
    () => ({
      enabled: settings.autoRecordEnabled,
      config: {
        startSpeedKmh: settings.startSpeedKmh,
        startHoldMs: 3000,
        endBleLostMs: settings.endBleLostMinutes * 60 * 1000,
        ignitionOffStopMs: 10 * 1000,
      },
    }),
    [settings.autoRecordEnabled, settings.startSpeedKmh, settings.endBleLostMinutes]
  );

  const telemetry = useObdTelemetry(connection.client, {
    motorcycleId: selectedMotorcycle?.id ?? null,
    autoRecord,
    // Viagens automáticas fecham sozinhas: atualiza a lista quando isso acontece.
    onTripClosed: () => {
      void refreshTrips();
    },
  });

  const replay = useTripReplay();

  // Na primeira vez que o adaptador fica pronto, pede (uma só vez) para a app não ser limitada em
  // segundo plano, senão o Android pode matá-la com o ecrã bloqueado e a viagem fica com buracos.
  useEffect(() => {
    if (connection.status === 'ready') {
      void promptIgnoreBatteryOptimizations();
    }
  }, [connection.status]);

  // Botão "voltar" do Android: fecha o detalhe da viagem, depois volta ao separador "Ao vivo", e só então sai.
  useEffect(() => {
    const subscription = BackHandler.addEventListener('hardwareBackPress', () => {
      if (openTripId) {
        setOpenTripId(null);
        return true;
      }
      if (tab !== 'live') {
        setTab('live');
        return true;
      }
      return false;
    });
    return () => subscription.remove();
  }, [openTripId, tab]);

  const handleToggleRecording = async () => {
    if (isTogglingRecording) return;
    if (!telemetry.isRecording && !selectedMotorcycle) {
      alert('Escolhe primeiro qual mota estás a usar.');
      return;
    }

    setIsTogglingRecording(true);
    try {
      if (telemetry.isRecording) {
        await telemetry.stopTripRecording();
        alert('Viagem guardada no telemóvel.');
      } else {
        await telemetry.startTripRecording(selectedMotorcycle!.id);
      }
    } catch (err) {
      console.log('Erro ao alternar gravação:', err);
      alert('Falha ao guardar a viagem no telemóvel.');
    } finally {
      setIsTogglingRecording(false);
    }
  };

  if (!isDbReady) {
    return (
      <View style={styles.loading}>
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  // Primeira utilização (ou mota apagada): escolher a mota antes de qualquer outro ecrã.
  if (!selectedMotorcycle) {
    return (
      <View style={styles.root}>
        <StatusBar style={colors.statusBarStyle} />
        <Screen>
          <View style={styles.header}>
            <Text style={styles.title}>
              APEXLOG <Text style={styles.subtitle}>MOBILE</Text>
            </Text>
            <Text style={styles.description}>Escolhe a mota que vais usar</Text>
          </View>
          <MotorcycleSelector selectedId={null} onSelect={handleSelectMotorcycle} />
        </Screen>
      </View>
    );
  }

  const motorcycleLabel = selectedMotorcycle.nickname || `${selectedMotorcycle.make} ${selectedMotorcycle.model}`;

  let content: React.ReactNode;
  if (openTripId) {
    content = (
      <TripDetailScreen
        tripId={openTripId}
        onBack={() => setOpenTripId(null)}
        onDeleted={() => {
          setOpenTripId(null);
          void refreshTrips();
        }}
        onReplay={(samples) => {
          replay.start(samples);
          setOpenTripId(null);
          setTab('live');
        }}
      />
    );
  } else if (tab === 'trips') {
    content = <TripsScreen trips={trips} onOpen={setOpenTripId} />;
  } else if (tab === 'settings') {
    content = (
      <SettingsScreen
        selectedMotorcycle={selectedMotorcycle}
        onSelectMotorcycle={handleSelectMotorcycle}
        connection={connection}
        isRecording={telemetry.isRecording}
      />
    );
  } else {
    content = (
      <LiveScreen
        connection={connection}
        telemetry={telemetry}
        replay={replay}
        motorcycleLabel={motorcycleLabel}
        isToggling={isTogglingRecording}
        onToggleRecording={handleToggleRecording}
      />
    );
  }

  return (
    <View style={styles.root}>
      <StatusBar style={colors.statusBarStyle} />
      <View style={styles.content}>{content}</View>
      <TabBar
        current={tab}
        onChange={(next) => {
          setOpenTripId(null);
          setTab(next);
        }}
      />
    </View>
  );
}
