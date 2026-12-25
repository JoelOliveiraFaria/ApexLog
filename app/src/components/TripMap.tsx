import React, { useMemo, useRef, useState } from 'react';
import { Modal, Pressable, Text, View } from 'react-native';
import Constants from 'expo-constants';
import MapView, { Marker, Polyline, PROVIDER_GOOGLE } from 'react-native-maps';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { RoutePoint } from '../domain/route';
import { useTheme } from '../theme';
import { Button } from './Button';
import { RouteMap } from './RouteMap';
import { createStyles } from './TripMap.styles';

const LINE_WIDTH = 5;
const EDGE_PADDING = { top: 48, right: 48, bottom: 48, left: 48 };

/** Definido em app.config.js: só há mapa da Google se a app foi compilada com uma chave. */
const HAS_GOOGLE_MAPS = Constants.expoConfig?.extra?.googleMaps === true;

interface TripMapProps {
  points: RoutePoint[];
  /** Mostrar as ruas; desligado, fica só o desenho do percurso e nada sai do telemóvel. */
  showTiles: boolean;
}

/**
 * O percurso da viagem no Google Maps. Na página o mapa está parado, para não prender o deslizar do
 * ecrã; ao tocar abre em ecrã inteiro com zoom. Sem chave ou sem ruas, usa o `RouteMap`.
 */
export function TripMap({ points, showTiles }: TripMapProps) {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const styles = useMemo(
    () => createStyles(colors, insets.top, insets.bottom),
    [colors, insets.top, insets.bottom]
  );
  const [expanded, setExpanded] = useState(false);

  if (!HAS_GOOGLE_MAPS || !showTiles || points.length < 2) {
    return <RouteMap points={points} showTiles={showTiles} />;
  }

  const close = () => setExpanded(false);

  return (
    <>
      <View style={styles.preview}>
        <GoogleRoute points={points} interactive={false} style={styles.fill} />
        <Pressable
          style={styles.fill}
          accessibilityRole="button"
          accessibilityLabel="Abrir o mapa do percurso em ecrã inteiro"
          onPress={() => setExpanded(true)}
        />
      </View>
      <Text style={styles.hint}>Toca no mapa para o abrir e fazer zoom.</Text>

      <Modal visible={expanded} animationType="fade" statusBarTranslucent navigationBarTranslucent onRequestClose={close}>
        <View style={styles.fullScreen}>
          <GoogleRoute points={points} interactive style={styles.fullMap} />
          <View style={styles.closeBar}>
            <Button label="Fechar mapa" onPress={close} />
          </View>
        </View>
      </Modal>
    </>
  );
}

interface GoogleRouteProps {
  points: RoutePoint[];
  interactive: boolean;
  style: React.ComponentProps<typeof MapView>['style'];
}

function GoogleRoute({ points, interactive, style }: GoogleRouteProps) {
  const { colors, isDark } = useTheme();
  const mapRef = useRef<MapView>(null);
  const coordinates = useMemo(() => points.map((p) => ({ latitude: p.lat, longitude: p.lon })), [points]);

  const showWholeRoute = () =>
    mapRef.current?.fitToCoordinates(coordinates, { edgePadding: EDGE_PADDING, animated: false });

  return (
    <MapView
      ref={mapRef}
      provider={PROVIDER_GOOGLE}
      style={style}
      userInterfaceStyle={isDark ? 'dark' : 'light'}
      initialRegion={{ ...coordinates[0], latitudeDelta: 0.05, longitudeDelta: 0.05 }}
      onMapReady={showWholeRoute}
      zoomEnabled={interactive}
      zoomControlEnabled={interactive}
      scrollEnabled={interactive}
      rotateEnabled={interactive}
      pitchEnabled={false}
      toolbarEnabled={false}
    >
      <Polyline coordinates={coordinates} strokeColor={colors.accent} strokeWidth={LINE_WIDTH} />
      <Marker coordinate={coordinates[0]} title="Início" pinColor="green" />
      <Marker coordinate={coordinates[coordinates.length - 1]} title="Fim" pinColor="red" />
    </MapView>
  );
}
