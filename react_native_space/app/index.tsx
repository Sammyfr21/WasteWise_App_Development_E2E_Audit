import React from 'react';
import { Redirect } from 'expo-router';
import { useAuth } from '../src/context/AuthContext';
import { useOnboarding } from '../src/context/OnboardingContext';
import Splash from '../src/components/Splash';
import ErrorState from '../src/components/ErrorState';

export default function Index() {
  const { session, profile, profileError, role, isLoading, refreshProfile } = useAuth();
  const { isOnboarded, isLoading: onbLoading } = useOnboarding();

  if (isLoading || onbLoading) return <Splash />;
  if (session && !profile && profileError) return <ErrorState message={profileError} onRetry={() => { void refreshProfile(); }} />;
  if (!isOnboarded) return <Redirect href="/onboarding" />;
  if (!session) return <Redirect href="/auth/login" />;
  if (profile && !profile.is_active) return <Redirect href="/suspended" />;

  if (role === 'collector') return <Redirect href="/collector" />;
  if (role === 'admin') return <Redirect href="/admin" />;
  return <Redirect href="/resident" />;
}
