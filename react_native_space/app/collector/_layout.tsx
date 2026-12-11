import React from 'react';
import { Tabs, Redirect } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@react-native-vector-icons/ionicons';
import { useAuth } from '../../src/context/AuthContext';
import Splash from '../../src/components/Splash';
import { colors, fonts } from '../../constants/theme';
import type { ColorValue } from 'react-native';

export default function CollectorLayout() {
  const { isLoading, session, profile, role } = useAuth();
  const insets = useSafeAreaInsets();
  if (isLoading) return <Splash />;
  if (!session) return <Redirect href="/auth/login" />;
  if (profile && !profile?.is_active) return <Redirect href="/suspended" />;
  if (role && role !== 'collector') return <Redirect href="/" />;
  return (
    <Tabs screenOptions={{
      headerShown: false,
      tabBarActiveTintColor: colors.primary,
      tabBarInactiveTintColor: colors.textSecondary,
      tabBarLabelStyle: { fontFamily: fonts.caption, fontSize: 11 },
      tabBarStyle: { paddingBottom: insets.bottom, height: 60 + insets.bottom, borderTopColor: colors.border },
    }}>
      <Tabs.Screen name="index" options={{ title: 'Home', tabBarIcon: ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name="home" size={size} color={color} /> }} />
      <Tabs.Screen name="jobs" options={{ title: 'Jobs', tabBarIcon: ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name="briefcase" size={size} color={color} /> }} />
      <Tabs.Screen name="schedule" options={{ title: 'Schedule', tabBarIcon: ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name="calendar" size={size} color={color} /> }} />
      <Tabs.Screen name="history" options={{ title: 'History', tabBarIcon: ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name="time" size={size} color={color} /> }} />
      <Tabs.Screen name="profile" options={{ title: 'Profile', tabBarIcon: ({ color, size }: { color: ColorValue; size: number }) => <Ionicons name="person" size={size} color={color} /> }} />
    </Tabs>
  );
}
