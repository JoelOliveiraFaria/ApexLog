import { StyleSheet } from 'react-native';
import { fonts, rule, size, space, type ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    back: {
      marginBottom: space.lg,
    },
    title: {
      fontFamily: fonts.heavy,
      fontSize: size.display,
      color: colors.ink,
    },
    subtitle: {
      fontFamily: fonts.medium,
      fontSize: size.small,
      color: colors.muted,
      marginTop: space.xs,
      marginBottom: space.lg,
    },
    loading: {
      alignItems: 'center',
      gap: space.sm,
    },
    loadingText: {
      fontFamily: fonts.regular,
      fontSize: size.small,
      color: colors.muted,
    },
    errorText: {
      fontFamily: fonts.medium,
      fontSize: size.small,
      color: colors.danger,
    },
    figureRow: {
      flexDirection: 'row',
    },
    figureRowRule: {
      borderTopWidth: rule.hair,
      borderTopColor: colors.divider,
      marginTop: space.md,
      paddingTop: space.md,
    },
    figureCell: {
      flex: 1,
    },
    figureLabel: {
      fontFamily: fonts.medium,
      fontSize: size.caption,
      color: colors.muted,
    },
    figureValue: {
      fontFamily: fonts.heavy,
      fontSize: size.head,
      color: colors.ink,
      marginTop: space.xs,
      fontVariant: ['tabular-nums'],
    },
    figureUnit: {
      fontFamily: fonts.bold,
      fontSize: size.small,
      color: colors.muted,
    },
    mapWrap: {
      marginTop: space.md,
    },
    sectionTitle: {
      fontFamily: fonts.bold,
      fontSize: size.small,
      color: colors.inkSoft,
      marginBottom: space.sm,
    },
    charts: {
      marginTop: space.md,
    },
    actions: {
      gap: space.sm,
      marginTop: space.sm,
    },
  });
