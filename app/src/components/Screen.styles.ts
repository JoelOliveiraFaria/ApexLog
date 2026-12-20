import { StyleSheet } from 'react-native';
import type { ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette, topInset: number) =>
  StyleSheet.create({
    container: {
      flex: 1,
      backgroundColor: colors.background,
      paddingTop: topInset + 16,
      paddingHorizontal: 20,
    },
    content: {
      paddingBottom: 24,
    },
  });
