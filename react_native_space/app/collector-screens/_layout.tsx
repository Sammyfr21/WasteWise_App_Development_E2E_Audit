import React from 'react';
import { Stack, Redirect } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import Splash from '../../src/components/Splash';
import { colors } from '../../constants/theme';

export default function CollectorScreensLayout() {
  const { isLoading, session, profile, role } = useAuth();
  if (isLoading) return <Splash />;
  if (!session) return <Redirect href="/auth/login" />;
  if (profile && !profile?.is_active) return <Redirect href="/suspended" />;
  if (role && role !== 'collector') return <Redirect href="/" />;
  return <Stack screenOptions={{ headerTintColor: colors.primary, headerTitleStyle: { fontFamily: 'Inter_600SemiBold' } }} />;
}
