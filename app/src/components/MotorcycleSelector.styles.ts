import { StyleSheet } from 'react-native';
import { fonts, radius, rule, size, space, type ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    stateBox: {
      alignItems: 'center',
      gap: space.sm,
      paddingVertical: space.md,
    },
    stateText: {
      fontFamily: fonts.regular,
      fontSize: size.small,
      color: colors.muted,
    },
    errorText: {
      fontFamily: fonts.medium,
      fontSize: size.small,
      color: colors.danger,
    },
    row: {
      minHeight: 60,
      borderRadius: radius.control,
      borderWidth: rule.hair,
      borderColor: colors.divider,
      paddingHorizontal: space.lg,
      paddingVertical: space.md,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    rowSpaced: {
      marginTop: space.sm,
    },
    rowSelected: {
      backgroundColor: colors.accentSoft,
      borderColor: colors.accent,
    },
    nickname: {
      fontFamily: fonts.bold,
      fontSize: size.body,
      color: colors.ink,
    },
    details: {
      fontFamily: fonts.regular,
      fontSize: size.small,
      color: colors.muted,
      marginTop: space.xs,
    },
    active: {
      fontFamily: fonts.heavy,
      fontSize: size.small,
      color: colors.accent,
    },
    form: {
      marginTop: space.md,
      gap: space.sm,
    },
    input: {
      minHeight: 52,
      borderRadius: radius.control,
      borderWidth: rule.hair,
      borderColor: colors.glassBorder,
      backgroundColor: colors.glassStrong,
      paddingHorizontal: space.md,
      fontFamily: fonts.regular,
      fontSize: size.body,
      color: colors.ink,
    },
    actions: {
      flexDirection: 'row',
      gap: space.sm,
    },
    action: {
      flex: 1,
    },
    add: {
      marginTop: space.md,
    },
  });
