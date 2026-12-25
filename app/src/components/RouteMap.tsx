import React, { useEffect, useMemo, useState } from 'react';
import { Text, View, type LayoutChangeEvent } from 'react-native';
import Svg, { Circle, Image as SvgImage, Line, Path } from 'react-native-svg';
import { buildMapView } from '../domain/mapTiles';
import type { RoutePoint } from '../domain/route';
import { loadMapTile } from '../system/mapTileCache';
import { useTheme } from '../theme';
import { createStyles } from './RouteMap.styles';

const GRID_STEP = 48;
const LINE_WIDTH = 5;
const CASING_WIDTH = 9;
const MARKER_RADIUS = 8;

interface RouteMapProps {
  points: RoutePoint[];
  /** Desenhar as ruas (mosaicos do OpenStreetMap) por baixo do percurso; sem internet ficam em falta. */
  showTiles: boolean;
}

/**
 * O percurso da viagem desenhado sobre um fundo de vidro (sempre, sem internet). Com `showTiles`,
 * os mosaicos do OpenStreetMap entram por baixo na mesma projeção; se falharem, fica só a linha.
 */
export function RouteMap({ points, showTiles }: RouteMapProps) {
  const { colors } = useTheme();
  const styles = useMemo(() => createStyles(colors), [colors]);
  const [box, setBox] = useState({ width: 0, height: 0 });

  const view = useMemo(() => buildMapView(points, box.width, box.height), [points, box.width, box.height]);

  /** Ficheiros locais dos mosaicos já disponíveis, pelo nome na cache. */
  const [tileFiles, setTileFiles] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!showTiles || !view) return;
    let cancelled = false;
    for (const tile of view.tiles) {
      void loadMapTile(tile).then((uri) => {
        if (uri && !cancelled) setTileFiles((current) => ({ ...current, [tile.fileName]: uri }));
      });
    }
    return () => {
      cancelled = true;
    };
  }, [showTiles, view]);

  const readyTiles = showTiles && view ? view.tiles.filter((tile) => tileFiles[tile.fileName]) : [];
  const hasTiles = readyTiles.length > 0;

  const path = useMemo(() => {
    if (!view) return '';
    return points
      .map((p, i) => {
        const { x, y } = view.project(p);
        return `${i === 0 ? 'M' : 'L'}${x.toFixed(1)} ${y.toFixed(1)}`;
      })
      .join(' ');
  }, [view, points]);

  const handleLayout = (event: LayoutChangeEvent) =>
    setBox({ width: event.nativeEvent.layout.width, height: event.nativeEvent.layout.height });

  if (points.length < 2) {
    return <Text style={styles.empty}>Sem posição GPS nesta viagem.</Text>;
  }

  const start = view ? view.project(points[0]) : null;
  const end = view ? view.project(points[points.length - 1]) : null;
  const gridX =
    box.width > 0 ? Array.from({ length: Math.floor(box.width / GRID_STEP) }, (_, i) => (i + 1) * GRID_STEP) : [];
  const gridY =
    box.height > 0 ? Array.from({ length: Math.floor(box.height / GRID_STEP) }, (_, i) => (i + 1) * GRID_STEP) : [];

  return (
    <View style={styles.frame} onLayout={handleLayout} accessibilityLabel="Mapa do percurso da viagem">
      {view && start && end && (
        <Svg width={box.width} height={box.height}>
          {!hasTiles &&
            gridX.map((x) => (
              <Line key={`gx${x}`} x1={x} y1={0} x2={x} y2={box.height} stroke={colors.divider} strokeWidth={1} />
            ))}
          {!hasTiles &&
            gridY.map((y) => (
              <Line key={`gy${y}`} x1={0} y1={y} x2={box.width} y2={y} stroke={colors.divider} strokeWidth={1} />
            ))}

          {readyTiles.map((tile) => (
            <SvgImage
              key={tile.key}
              x={tile.left}
              y={tile.top}
              width={tile.size}
              height={tile.size}
              href={{ uri: tileFiles[tile.fileName] }}
              preserveAspectRatio="none"
            />
          ))}

          <Path
            d={path}
            stroke={colors.chip}
            strokeWidth={CASING_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />
          <Path
            d={path}
            stroke={colors.accent}
            strokeWidth={LINE_WIDTH}
            strokeLinecap="round"
            strokeLinejoin="round"
            fill="none"
          />

          <Circle cx={start.x} cy={start.y} r={MARKER_RADIUS} fill={colors.live} stroke={colors.chip} strokeWidth={3} />
          <Circle cx={end.x} cy={end.y} r={MARKER_RADIUS} fill={colors.ink} stroke={colors.chip} strokeWidth={3} />
        </Svg>
      )}
      {hasTiles && <Text style={styles.attribution}>© OpenStreetMap</Text>}
    </View>
  );
}
