import React from 'react';
import { Stack, Redirect } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import Splash from '../../src/components/Splash';

export default function AuthLayout() {
  const { isLoading, session } = useAuth();
  if (isLoading) return <Splash />;
  if (session) return <Redirect href="/" />;
  return <Stack screenOptions={{ headerShown: false, animation: 'slide_from_right' }} />;
}
