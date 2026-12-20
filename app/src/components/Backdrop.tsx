import React from 'react';
import { Image, StyleSheet } from 'react-native';
import { useTheme } from '../theme';

const styles = StyleSheet.create({
  image: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    width: '100%',
    height: '100%',
  },
});

/** Campos de cor suaves por trás de tudo: é o que o vidro desfoca e deixa ver. */
export function Backdrop() {
  const { backdrop } = useTheme();
  return <Image source={backdrop} style={styles.image} resizeMode="cover" accessibilityElementsHidden />;
}
