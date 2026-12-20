import { StyleSheet } from 'react-native';
import { TAB_BAR_CLEARANCE, space } from '../theme';

export const createStyles = (topInset: number, bottomInset: number) =>
  StyleSheet.create({
    container: {
      flex: 1,
      paddingTop: topInset + space.lg,
      paddingHorizontal: space.lg,
    },
    content: {
      paddingBottom: TAB_BAR_CLEARANCE + bottomInset,
    },
  });
