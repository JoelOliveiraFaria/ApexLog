import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, BackHandler, Text, View } from 'react-native';
import { BlurTargetView } from 'expo-blur';
import { useFonts } from 'expo-font';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { StatusBar } from 'expo-status-bar';
import { useConnection } from './src/ble/useConnection';
import { Backdrop } from './src/components/Backdrop';
import { Glass } from './src/components/Glass';
import { MotorcycleSelector } from './src/components/MotorcycleSelector';
import { Screen } from './src/components/Screen';
import { getActiveMotorcycle, setActiveMotorcycle } from './src/data/motorcycleRepository';
import { listTrips, recoverOpenTrips } from './src/data/tripRepository';
import { telemetryEngine } from './src/engine/TelemetryEngine';
import { useObdTelemetry } from './src/hooks/useObdTelemetry';
import { useTripReplay } from './src/hooks/useTripReplay';
import { TabBar, type TabName } from './src/navigation/TabBar';
import { LiveScreen } from './src/screens/LiveScreen';
import { SettingsScreen } from './src/screens/SettingsScreen';
import { TripDetailScreen } from './src/screens/TripDetailScreen';
import { TripsScreen } from './src/screens/TripsScreen';
import { SettingsProvider, useSettings } from './src/settings/SettingsContext';
import { promptIgnoreBatteryOptimizations } from './src/system/batteryOptimization';
import { ensureLocationPermission } from './src/system/location';
import { useAppActive } from './src/system/useAppActive';
import { ThemeProvider, fontSources, useTheme } from './src/theme';
import type { Motorcycle } from './src/types/motorcycle';
import type { Trip } from './src/types/trip';
import { createStyles } from './App.styles';

const TRIPS_LIST_LIMIT = 100;

/** Não desenha nada até a fonte do sistema (Manrope) estar carregada; se falhar, segue com a do telemóvel. */
function FontGate({ children }: { children: React.ReactNode }) {
  const [loaded, error] = useFonts(fontSources);
  if (!loaded && !error) return null;
  return <>{children}</>;
}

export default function App() {
  return (
    <SafeAreaProvider>
      <FontGate>
        <ThemeProvider>
          <SettingsProvider>
            <AppContent />
          </SettingsProvider>
        </ThemeProvider>
      </FontGate>
    </SafeAreaProvider>
  );
}

function AppContent() {
  const { colors } = useTheme();
  const { settings, loaded: settingsLoaded } = useSettings();
  const styles = useMemo(() => createStyles(colors), [colors]);

  const [isDbReady, setIsDbReady] = useState(false);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [isTogglingRecording, setIsTogglingRecording] = useState(false);
  const [selectedMotorcycle, setSelectedMotorcycle] = useState<Motorcycle | null>(null);
  const [tab, setTab] = useState<TabName>('live');
  const [openTripId, setOpenTripId] = useState<string | null>(null);
  const blurTargetRef = useRef<View>(null);
  const [locationAsked, setLocationAsked] = useState(false);

  const refreshTrips = async () => {
    setTrips(await listTrips(TRIPS_LIST_LIMIT));
  };

  // Arranque: abre a BD (cria o esquema), fecha viagens que ficaram abertas (app morta a meio)
  // e carrega a mota ativa. Tudo local, sem rede.
  useEffect(() => {
    (async () => {
      try {
        // Se o ecrã foi reaberto com a app viva, o motor pode ter uma viagem a gravar: essa não se fecha.
        await recoverOpenTrips(telemetryEngine.currentTripId);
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
  // A localização pede-se antes de ligar ao adaptador: o serviço em segundo plano só pode declarar o
  // tipo "localização" (e o GPS funcionar com o ecrã bloqueado) se a permissão já existir quando arranca.
  useEffect(() => {
    if (!isDbReady || !settingsLoaded || locationAsked) return;
    (async () => {
      if (settings.gpsEnabled) await ensureLocationPermission().catch(() => false);
      setLocationAsked(true);
    })();
  }, [isDbReady, settingsLoaded, locationAsked, settings.gpsEnabled]);

  const connection = useConnection(isDbReady && locationAsked);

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

  // O serviço em segundo plano arranca com a app visível e as permissões do Bluetooth já dadas (o
  // Android 12+ não o deixa arrancar do segundo plano), mesmo antes de haver adaptador.
  const appActive = useAppActive();
  const serviceReady =
    appActive && connection.status !== 'idle' && connection.status !== 'permissionsDenied';

  const telemetry = useObdTelemetry({
    motorcycleId: selectedMotorcycle?.id ?? null,
    autoRecord,
    gpsEnabled: settings.gpsEnabled,
    serviceReady,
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
        const closedTripId = await telemetry.stopTripRecording();
        if (closedTripId) alert('Viagem guardada no telemóvel.');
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
        <Backdrop />
        <ActivityIndicator color={colors.accent} />
      </View>
    );
  }

  // Primeira utilização (ou mota apagada): escolher a mota antes de qualquer outro ecrã.
  if (!selectedMotorcycle) {
    return (
      <View style={styles.root}>
        <Backdrop />
        <StatusBar style={colors.statusBarStyle} />
        <Screen>
          <View style={styles.header}>
            <Text style={styles.title} accessibilityRole="header">
              ApexLog
            </Text>
            <Text style={styles.description}>Escolhe a mota que vais usar.</Text>
          </View>
          <Glass>
            <MotorcycleSelector selectedId={null} onSelect={handleSelectMotorcycle} />
          </Glass>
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
      <BlurTargetView ref={blurTargetRef} style={styles.target}>
        <Backdrop />
        <View style={styles.content}>{content}</View>
      </BlurTargetView>
      <TabBar
        current={tab}
        blurTarget={blurTargetRef}
        onChange={(next) => {
          setOpenTripId(null);
          setTab(next);
        }}
      />
    </View>
  );
}
