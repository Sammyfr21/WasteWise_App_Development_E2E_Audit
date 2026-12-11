import React, { useEffect } from 'react';
import { Stack, ThemeProvider, DefaultTheme } from 'expo-router';
import { PaperProvider } from 'react-native-paper';
import { useFonts, Manrope_700Bold, Manrope_800ExtraBold } from '@expo-google-fonts/manrope';
import { Inter_400Regular, Inter_500Medium, Inter_600SemiBold } from '@expo-google-fonts/inter';
import * as SplashScreen from 'expo-splash-screen';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { paperTheme, colors } from '../constants/theme';
import { AuthProvider } from '../src/context/AuthContext';
import { OnboardingProvider } from '../src/context/OnboardingContext';
import { NotificationsProvider } from '../src/context/NotificationsContext';
import ErrorBoundary from '../src/components/ErrorBoundary';
import SplashComponent from '../src/components/Splash';

SplashScreen.preventAutoHideAsync();

const navTheme = {
  ...DefaultTheme,
  colors: { ...DefaultTheme.colors, background: colors.background },
};

export default function RootLayout() {
  const [fontsLoaded, fontError] = useFonts({
    Manrope_700Bold, Manrope_800ExtraBold,
    Inter_400Regular, Inter_500Medium, Inter_600SemiBold,
  });

  useEffect(() => {
    if (fontsLoaded || fontError) SplashScreen.hideAsync();
  }, [fontsLoaded, fontError]);

  if (!fontsLoaded && !fontError) return <SplashComponent />;

  return (
    <ErrorBoundary>
      <SafeAreaProvider>
        <PaperProvider theme={paperTheme}>
          <ThemeProvider value={navTheme}>
            <OnboardingProvider>
              <AuthProvider>
                <NotificationsProvider>
                  <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />
                </NotificationsProvider>
              </AuthProvider>
            </OnboardingProvider>
          </ThemeProvider>
        </PaperProvider>
      </SafeAreaProvider>
    </ErrorBoundary>
  );
}
