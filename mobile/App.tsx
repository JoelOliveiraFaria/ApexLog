import React, { useState, useEffect, useMemo } from 'react';
import {
  StyleSheet,
  Text,
  View,
  TouchableOpacity,
  FlatList,
  PermissionsAndroid,
  Platform,
  ActivityIndicator,
  ScrollView,
} from 'react-native';
import { BleManager, Device } from 'react-native-ble-plx';
import { StatusBar } from 'expo-status-bar';
import { Elm327Client } from './src/ble/Elm327Client';
import { useObdTelemetry } from './src/hooks/useObdTelemetry';
import { MotorcycleSelector } from './src/components/MotorcycleSelector';
import { getActiveMotorcycle, setActiveMotorcycle } from './src/data/motorcycleRepository';
import { listTrips, recoverOpenTrips } from './src/data/tripRepository';
import type { Motorcycle } from './src/types/motorcycle';
import type { Trip } from './src/types/trip';
import { ThemeProvider, useTheme, type ColorPalette } from './src/theme';

// Criar a instância global do gestor de Bluetooth
const manager = new BleManager();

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

  const [isScanning, setIsScanning] = useState(false);
  const [devices, setDevices] = useState<Device[]>([]);
  const [connectedDevice, setConnectedDevice] = useState<Device | null>(null);
  const [elmClient, setElmClient] = useState<Elm327Client | null>(null);
  const [isInitializingElm, setIsInitializingElm] = useState(false);
  const [selectedMotorcycle, setSelectedMotorcycle] = useState<Motorcycle | null>(null);

  const refreshTrips = async () => {
    setTrips(await listTrips(10));
  };

  // Arranque: abre a BD (aplica migrações), fecha viagens que ficaram abertas (app morta a meio)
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

  const {
    latestSample,
    isRecording,
    pointsRecorded,
    lastError,
    startTripRecording,
    stopTripRecording,
  } = useObdTelemetry(elmClient);

  // 1. Pedir permissões de Hardware (Crítico para Android 12+)
  const requestPermissions = async () => {
    if (Platform.OS === 'android') {
      const scanGranted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_SCAN,
        {
          title: "Permissão de Scan Bluetooth",
          message: "O ApexLog precisa de acesso para procurar o iCar Pro.",
          buttonNeutral: "Depois",
          buttonNegative: "Cancelar",
          buttonPositive: "Aceitar",
        }
      );
      const connectGranted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.BLUETOOTH_CONNECT,
        {
          title: "Permissão de Conexão Bluetooth",
          message: "O ApexLog precisa de autorização para ligar ao OBD2.",
          buttonNeutral: "Depois",
          buttonNegative: "Cancelar",
          buttonPositive: "Aceitar",
        }
      );
      const locationGranted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.ACCESS_FINE_LOCATION,
        {
          title: "Permissão de Localização",
          message: "O Bluetooth necessita de localização para detetar aparelhos próximos.",
          buttonNeutral: "Depois",
          buttonNegative: "Cancelar",
          buttonPositive: "Aceitar",
        }
      );

      return (
        scanGranted === PermissionsAndroid.RESULTS.GRANTED &&
        connectGranted === PermissionsAndroid.RESULTS.GRANTED &&
        locationGranted === PermissionsAndroid.RESULTS.GRANTED
      );
    }
    return true; // iOS lida com isto via app.json
  };

  // 2. Iniciar a busca pelo vGate iCar Pro
  const startScan = async () => {
    const hasPermission = await requestPermissions();
    if (!hasPermission) {
      alert("Permissões de Bluetooth rejeitadas.");
      return;
    }

    setDevices([]);
    setIsScanning(true);

    manager.startDeviceScan(null, null, (error, device) => {
      if (error) {
        console.log("Erro no Scan:", error);
        setIsScanning(false);
        return;
      }

      if (device && device.name) {
        setDevices((prevDevices) => {
          // Evitar duplicados na lista do ecrã
          if (prevDevices.some((d) => d.id === device.id)) {
            return prevDevices;
          }
          return [...prevDevices, device];
        });
      }
    });

    // Parar o scan automaticamente após 10 segundos para poupar bateria
    setTimeout(() => {
      manager.stopDeviceScan();
      setIsScanning(false);
    }, 10000);
  };

  // 3. Ligar ao Dispositivo OBD2 e inicializar o protocolo ELM327
  const connectToDevice = async (device: Device) => {
    manager.stopDeviceScan();
    setIsScanning(false);

    try {
      console.log(`A tentar ligar a: ${device.name}`);
      const connected = await manager.connectToDevice(device.id);
      const discovered = await connected.discoverAllServicesAndCharacteristics();
      setConnectedDevice(discovered);

      setIsInitializingElm(true);
      const client = await Elm327Client.discover(discovered);
      await client.initializeProtocol();
      setElmClient(client);
    } catch (err) {
      console.log("Erro ao conectar/inicializar ELM327:", err);
      alert("Falha na conexão ou inicialização do adaptador OBD2. Verifica se está ligado à mota.");
      setConnectedDevice(null);
    } finally {
      setIsInitializingElm(false);
    }
  };

  // 4. Desligar e voltar ao ecrã de scan
  const disconnect = async () => {
    try {
      elmClient?.destroy();
      if (connectedDevice) {
        await manager.cancelDeviceConnection(connectedDevice.id);
      }
    } finally {
      setElmClient(null);
      setConnectedDevice(null);
    }
  };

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
        <ActivityIndicator color="#10b981" />
      </View>
    );
  }

  // Ecrã 1: escolher (ou criar) a mota antes de sequer procurar o OBD2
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

  // Ecrã de Telemetria (pós-conexão + protocolo ELM327 inicializado)
  if (connectedDevice && elmClient) {
    return (
      <ScrollView style={styles.container} contentContainerStyle={{ paddingBottom: 60 }}>
        <StatusBar style={colors.statusBarStyle} />

        <View style={styles.header}>
          <Text style={styles.title}>APEXLOG <Text style={styles.subtitle}>TELEMETRIA</Text></Text>
          <Text style={styles.description}>{connectedDevice.name}</Text>
        </View>

        <View style={styles.statusBox}>
          <Text style={styles.statusLabel}>Estado da Gravação:</Text>
          <Text style={[styles.statusValue, isRecording ? styles.textGreen : styles.textOrange]}>
            {isRecording ? `A GRAVAR → ${pointsRecorded} pontos` : 'PARADA'}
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
          <Text style={styles.statusValue}>
            {selectedMotorcycle.nickname || `${selectedMotorcycle.make} ${selectedMotorcycle.model}`}
          </Text>
        </View>

        <TouchableOpacity
          style={[styles.button, isRecording && styles.buttonStop, isTogglingRecording && styles.buttonDisabled]}
          onPress={handleToggleRecording}
          disabled={isTogglingRecording}
        >
          <Text style={styles.buttonText}>{isRecording ? 'Finalizar Viagem' : 'Iniciar Gravação'}</Text>
        </TouchableOpacity>

        {/* Não se pode desligar o adaptador a meio de uma gravação: finaliza a viagem primeiro. */}
        {!isRecording && (
          <TouchableOpacity style={styles.linkButton} onPress={disconnect}>
            <Text style={styles.linkButtonText}>Desligar do adaptador</Text>
          </TouchableOpacity>
        )}
      </ScrollView>
    );
  }

  return (
    <View style={styles.container}>
      <StatusBar style={colors.statusBarStyle} />

      {/* Cabeçalho */}
      <View style={styles.header}>
        <Text style={styles.title}>APEXLOG <Text style={styles.subtitle}>MOBILE</Text></Text>
        <Text style={styles.description}>Unidade de Aquisição de Telemetria OBD2</Text>
      </View>

      {/* Estado da Conexão */}
      <View style={styles.statusBox}>
        <Text style={styles.statusLabel}>Mota selecionada:</Text>
        <Text style={styles.statusValue}>
          {selectedMotorcycle.nickname || `${selectedMotorcycle.make} ${selectedMotorcycle.model}`}
        </Text>
      </View>
      <TouchableOpacity onPress={() => setSelectedMotorcycle(null)} style={styles.linkButton}>
        <Text style={styles.linkButtonText}>Trocar mota</Text>
      </TouchableOpacity>

      <View style={styles.statusBox}>
        <Text style={styles.statusLabel}>Estado do Hardware:</Text>
        <Text style={styles.statusValue}>
          {isInitializingElm ? 'A INICIALIZAR PROTOCOLO ELM327...' : 'DESCONECTADO'}
        </Text>
      </View>

      {/* Últimas viagens guardadas no telemóvel */}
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

      {/* Botão de Ação */}
      <TouchableOpacity
        style={[styles.button, (isScanning || isInitializingElm) && styles.buttonDisabled]}
        onPress={startScan}
        disabled={isScanning || isInitializingElm}
      >
        {isScanning || isInitializingElm ? (
          <ActivityIndicator color="#10b981" />
        ) : (
          <Text style={styles.buttonText}>Procurar iCar Pro (OBD2)</Text>
        )}
      </TouchableOpacity>

      {/* Lista de Dispositivos Encontrados */}
      <Text style={styles.sectionTitle}>Dispositivos detetados:</Text>
      <FlatList
        data={devices}
        keyExtractor={(item) => item.id}
        renderItem={({ item }) => (
          <TouchableOpacity style={styles.deviceCard} onPress={() => connectToDevice(item)}>
            <View>
              <Text style={styles.deviceName}>{item.name}</Text>
              <Text style={styles.deviceMac}>{item.id}</Text>
            </View>
            <Text style={styles.connectLink}>Ligar →</Text>
          </TouchableOpacity>
        )}
        ListEmptyComponent={
          !isScanning ? (
            <Text style={styles.emptyText}>Nenhum dispositivo Bluetooth na área.</Text>
          ) : null
        }
      />
    </View>
  );
}

const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: 60,
      paddingHorizontal: 24,
    },
    header: {
      marginBottom: 24,
    },
    title: {
      fontSize: 28,
      fontWeight: 'bold',
      color: colors.textPrimary,
      letterSpacing: 1,
    },
    subtitle: {
      color: colors.accent,
    },
    description: {
      color: colors.textSecondary,
      fontSize: 14,
      marginTop: 4,
    },
    statusBox: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 16,
      marginBottom: 24,
    },
    statusLabel: {
      color: colors.textMuted,
      fontSize: 12,
      fontWeight: '600',
      textTransform: 'uppercase',
    },
    statusValue: {
      fontSize: 16,
      fontWeight: 'bold',
      marginTop: 4,
      color: colors.warning,
    },
    textGreen: { color: colors.accent },
    textOrange: { color: colors.warning },
    errorBox: {
      backgroundColor: colors.dangerBg,
      borderWidth: 1,
      borderColor: colors.dangerBorder,
      borderRadius: 16,
      padding: 16,
      marginBottom: 24,
    },
    errorText: {
      color: colors.danger,
      fontSize: 13,
    },
    gaugeGrid: {
      flexDirection: 'row',
      flexWrap: 'wrap',
      justifyContent: 'space-between',
      marginBottom: 24,
    },
    gaugeCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 16,
      width: '48%',
      marginBottom: 12,
    },
    gaugeLabel: {
      color: colors.textMuted,
      fontSize: 11,
      fontWeight: '600',
      textTransform: 'uppercase',
      marginBottom: 6,
    },
    gaugeValue: {
      color: colors.textPrimary,
      fontSize: 24,
      fontWeight: 'bold',
    },
    gaugeUnit: {
      fontSize: 12,
      color: colors.textSecondary,
      fontWeight: '500',
    },
    input: {
      backgroundColor: colors.input,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 16,
      color: colors.textPrimary,
      marginBottom: 12,
    },
    button: {
      backgroundColor: colors.accent,
      borderRadius: 16,
      paddingVertical: 16,
      alignItems: 'center',
      justifyContent: 'center',
      marginTop: 8,
      marginBottom: 24,
      shadowColor: colors.accent,
      shadowOffset: { width: 0, height: 4 },
      shadowOpacity: 0.2,
      shadowRadius: 8,
    },
    buttonStop: {
      backgroundColor: '#ef4444',
      shadowColor: '#ef4444',
    },
    buttonDisabled: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    buttonText: {
      color: '#ffffff',
      fontSize: 16,
      fontWeight: 'bold',
    },
    linkButton: {
      alignItems: 'center',
      paddingBottom: 24,
    },
    linkButtonText: {
      color: colors.textMuted,
      fontSize: 14,
      fontWeight: '600',
    },
    sectionTitle: {
      color: colors.textSecondary,
      fontSize: 14,
      fontWeight: '600',
      marginBottom: 12,
      textTransform: 'uppercase',
    },
    deviceCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 16,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
      marginBottom: 12,
    },
    deviceName: {
      color: colors.textPrimary,
      fontSize: 16,
      fontWeight: 'bold',
    },
    deviceMac: {
      color: colors.textMuted,
      fontSize: 12,
      marginTop: 2,
    },
    connectLink: {
      color: colors.accent,
      fontWeight: 'bold',
      fontSize: 14,
    },
    tripText: {
      color: colors.textSecondary,
      fontSize: 13,
      marginTop: 6,
    },
    emptyText: {
      color: colors.placeholder,
      textAlign: 'center',
      marginTop: 40,
      fontSize: 14,
    },
  });
