import React from 'react';
import { Stack, Redirect, usePathname } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import Splash from '../../src/components/Splash';

export default function AuthLayout() {
  const { isLoading, session } = useAuth();
  const pathname = usePathname();
  // A reset link signs the user in, but they must stay here to set a password.
  const isResetting = pathname === '/auth/reset-password';
  if (isLoading && !isResetting) return <Splash />;
  if (session && !isResetting) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />;
}
