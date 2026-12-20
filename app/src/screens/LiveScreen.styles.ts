import { StyleSheet } from 'react-native';
import { fonts, radius, size, space, type ColorPalette } from '../theme';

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
    gap: {
      marginTop: space.md,
    },
    statusRow: {
      flexDirection: 'row',
      alignItems: 'center',
    },
    liveDot: {
      width: space.md,
      height: space.md,
      borderRadius: radius.pill,
      backgroundColor: colors.live,
      marginRight: space.sm,
    },
    statusText: {
      flex: 1,
      fontFamily: fonts.bold,
      fontSize: size.small,
      color: colors.ink,
    },
    warn: {
      backgroundColor: colors.warn,
      borderRadius: radius.tile,
      paddingHorizontal: space.lg,
      paddingVertical: space.md,
    },
    warnText: {
      fontFamily: fonts.bold,
      fontSize: size.small,
      color: colors.warnInk,
    },
    ringWrap: {
      width: '100%',
      maxWidth: 300,
      alignSelf: 'center',
    },
    speedFigure: {
      fontFamily: fonts.heavy,
      fontSize: size.speed,
      lineHeight: size.speed + space.sm,
      color: colors.ink,
      fontVariant: ['tabular-nums'],
    },
    speedUnit: {
      fontFamily: fonts.bold,
      fontSize: size.title,
      color: colors.accent,
      marginTop: -space.sm,
    },
    rpmRow: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
      marginTop: space.xs,
    },
    rpmLabel: {
      fontFamily: fonts.medium,
      fontSize: size.small,
      color: colors.muted,
    },
    rpmFigure: {
      fontFamily: fonts.heavy,
      fontSize: size.head,
      color: colors.ink,
      fontVariant: ['tabular-nums'],
    },
    tiles: {
      flexDirection: 'row',
      gap: space.md,
      marginTop: space.md,
    },
    tile: {
      flex: 1,
    },
    tileLabel: {
      fontFamily: fonts.medium,
      fontSize: size.small,
      color: colors.muted,
    },
    tileFigure: {
      fontFamily: fonts.heavy,
      fontSize: size.figure,
      color: colors.ink,
      marginTop: space.xs,
      fontVariant: ['tabular-nums'],
    },
    tileUnit: {
      fontFamily: fonts.bold,
      fontSize: size.small,
      color: colors.muted,
    },
    recordTop: {
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'baseline',
    },
    recordState: {
      fontFamily: fonts.heavy,
      fontSize: size.title,
      color: colors.ink,
    },
    recordClock: {
      fontFamily: fonts.heavy,
      fontSize: size.display,
      color: colors.accent,
      fontVariant: ['tabular-nums'],
    },
    recordMeta: {
      fontFamily: fonts.regular,
      fontSize: size.small,
      color: colors.muted,
      marginTop: space.xs,
    },
    errorText: {
      fontFamily: fonts.medium,
      fontSize: size.small,
      color: colors.danger,
    },
    signTitle: {
      fontFamily: fonts.heavy,
      fontSize: size.display,
      lineHeight: size.display + space.xs,
      color: colors.ink,
    },
    signBody: {
      fontFamily: fonts.regular,
      fontSize: size.body,
      lineHeight: size.body + space.sm,
      color: colors.inkSoft,
      marginTop: space.sm,
    },
    signActions: {
      marginTop: space.lg,
    },
    adapter: {
      minHeight: 60,
      borderRadius: radius.control,
      paddingVertical: space.md,
      flexDirection: 'row',
      justifyContent: 'space-between',
      alignItems: 'center',
    },
    adapterName: {
      fontFamily: fonts.bold,
      fontSize: size.body,
      color: colors.ink,
    },
    adapterId: {
      fontFamily: fonts.regular,
      fontSize: size.caption,
      color: colors.muted,
      marginTop: space.xs,
    },
    adapterAction: {
      fontFamily: fonts.heavy,
      fontSize: size.small,
      color: colors.accent,
    },
    searching: {
      alignItems: 'center',
      gap: space.sm,
      paddingVertical: space.lg,
    },
    searchingText: {
      fontFamily: fonts.regular,
      fontSize: size.small,
      color: colors.muted,
      textAlign: 'center',
    },
  });
