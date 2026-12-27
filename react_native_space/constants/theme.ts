import { MD3LightTheme, configureFonts } from 'react-native-paper';
import { Platform, StyleSheet } from 'react-native';

export const colors = {
  primary: '#1B5E20',
  secondary: '#2E7D32',
  accent: '#8BC34A',
  background: '#F5F5F5',
  surface: '#FFFFFF',
  text: '#212121',
  textSecondary: '#616161',
  tint: '#E8F5E9',
  limeTint: '#F1F8E9',
  border: '#E0E0E0',
  error: '#C62828',
  warning: '#EF6C00',
  info: '#1565C0',
  skeleton: '#EEF3EE',
} as const;

export const statusColors: Record<string, { bg: string; text: string }> = {
  pending: { bg: '#EEEEEE', text: '#757575' },
  approved: { bg: '#E3F2FD', text: '#1565C0' },
  assigned: { bg: '#E8EAF6', text: '#3949AB' },
  on_the_way: { bg: '#FFF3E0', text: '#EF6C00' },
  in_progress: { bg: '#FFF8E1', text: '#F9A825' },
  collected: { bg: '#E0F2F1', text: '#00897B' },
  completed: { bg: '#E8F5E9', text: '#2E7D32' },
  cancelled: { bg: '#F5F5F5', text: '#9E9E9E' },
  rejected: { bg: '#FFEBEE', text: '#C62828' },
  submitted: { bg: '#E3F2FD', text: '#1565C0' },
  under_review: { bg: '#FFF3E0', text: '#EF6C00' },
  resolved: { bg: '#E8F5E9', text: '#2E7D32' },
  active: { bg: '#E8F5E9', text: '#2E7D32' },
  suspended: { bg: '#FFEBEE', text: '#C62828' },
  unpaid: { bg: '#FFEBEE', text: '#C62828' },
  paid: { bg: '#E8F5E9', text: '#2E7D32' },
  failed: { bg: '#FFEBEE', text: '#B71C1C' },
  refunded: { bg: '#E3F2FD', text: '#1565C0' },
};

const fallbackFont = Platform.select({
  ios: 'System',
  android: 'Roboto',
  default: 'Arial, sans-serif',
}) as string;

export const fonts = {
  display: 'Manrope_800ExtraBold',
  title: 'Manrope_700Bold',
  subtitle: 'Inter_600SemiBold',
  body: 'Inter_400Regular',
  bodyMedium: 'Inter_500Medium',
  bodySemiBold: 'Inter_600SemiBold',
  caption: 'Inter_500Medium',
  fallback: fallbackFont,
};

export const typeScale = {
  display: { fontFamily: fonts.display, fontSize: 32, lineHeight: 38 },
  title: { fontFamily: fonts.title, fontSize: 22, lineHeight: 28 },
  subtitle: { fontFamily: fonts.subtitle, fontSize: 17, lineHeight: 24 },
  body: { fontFamily: fonts.body, fontSize: 15, lineHeight: 22 },
  caption: { fontFamily: fonts.caption, fontSize: 12, lineHeight: 16 },
} as const;

export const spacing = {
  xs: 4,
  sm: 8,
  md: 16,
  lg: 24,
  xl: 32,
  xxl: 48,
} as const;

export const radii = {
  sm: 8,
  md: 12,
  lg: 16,
  xl: 24,
  full: 9999,
} as const;

export const shadows = StyleSheet.create({
  card: Platform.select({
    ios: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
    },
    android: {
      elevation: 2,
    },
    default: {
      shadowColor: '#000',
      shadowOffset: { width: 0, height: 2 },
      shadowOpacity: 0.06,
      shadowRadius: 8,
    },
  }) as any,
});

export const paperTheme = {
  ...MD3LightTheme,
  colors: {
    ...MD3LightTheme.colors,
    primary: colors.primary,
    secondary: colors.secondary,
    background: colors.background,
    surface: colors.surface,
    error: colors.error,
    onPrimary: '#FFFFFF',
    onSecondary: '#FFFFFF',
    onBackground: colors.text,
    onSurface: colors.text,
    outline: colors.border,
  },
};
