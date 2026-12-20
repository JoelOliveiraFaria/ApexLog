import { StyleSheet } from 'react-native';
import { fonts, size, space, type ColorPalette } from '../theme';

export const createStyles = (colors: ColorPalette) =>
  StyleSheet.create({
    header: {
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
    },
    item: {
      marginBottom: space.md,
    },
    row: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    colWhen: {
      flex: 10,
    },
    colDistance: {
      flex: 13,
    },
    colRest: {
      flex: 12,
      alignItems: 'flex-end',
    },
    day: {
      fontFamily: fonts.heavy,
      fontSize: size.title,
      color: colors.ink,
    },
    time: {
      fontFamily: fonts.regular,
      fontSize: size.caption,
      color: colors.muted,
      marginTop: space.xs,
    },
    distance: {
      fontFamily: fonts.heavy,
      fontSize: size.display,
      color: colors.accent,
      fontVariant: ['tabular-nums'],
    },
    distanceUnit: {
      fontFamily: fonts.bold,
      fontSize: size.small,
      color: colors.muted,
    },
    duration: {
      fontFamily: fonts.bold,
      fontSize: size.small,
      color: colors.ink,
    },
    top: {
      fontFamily: fonts.regular,
      fontSize: size.caption,
      color: colors.muted,
      marginTop: space.xs,
    },
    emptyTitle: {
      fontFamily: fonts.heavy,
      fontSize: size.display,
      color: colors.ink,
    },
    emptyBody: {
      fontFamily: fonts.regular,
      fontSize: size.body,
      lineHeight: size.body + space.sm,
      color: colors.inkSoft,
      marginTop: space.sm,
    },
  });
