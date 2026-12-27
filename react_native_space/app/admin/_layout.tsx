import React, { useState } from 'react';
import { View, Text, StyleSheet, Pressable, useWindowDimensions, ScrollView } from 'react-native';
import { Stack, Redirect, router, usePathname } from 'expo-router';
import { Portal } from 'react-native-paper';
import Ionicons from '@react-native-vector-icons/ionicons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import Splash from '../../src/components/Splash';
import { colors, fonts, spacing, radii } from '../../constants/theme';
import type { ComponentProps } from 'react';

type IoniconsName = ComponentProps<typeof Ionicons>['name'];

const MENU: { label: string; icon: IoniconsName; path: string }[] = [
  { label: 'Dashboard', icon: 'grid', path: '/admin' },
  { label: 'Users', icon: 'people', path: '/admin/users' },
  { label: 'Collectors', icon: 'car', path: '/admin/collectors' },
  { label: 'Requests', icon: 'document-text', path: '/admin/requests' },
  { label: 'Reports', icon: 'megaphone', path: '/admin/reports' },
  { label: 'Centers', icon: 'leaf', path: '/admin/centers' },
  { label: 'Payments', icon: 'cash', path: '/admin/payments' },
  { label: 'Analytics', icon: 'bar-chart', path: '/admin/analytics' },
  { label: 'Announcements', icon: 'volume-high', path: '/admin/announcements' },
  { label: 'Settings', icon: 'settings', path: '/admin/settings' },
];

export default function AdminLayout() {
  const { isLoading, session, profile, role } = useAuth();
  const { width } = useWindowDimensions();
  const insets = useSafeAreaInsets();
  const pathname = usePathname();
  const [drawerOpen, setDrawerOpen] = useState(false);
  const isWide = width >= 900;

  if (isLoading) return <Splash />;
  if (!session) return <Redirect href="/auth/login" />;
  if (profile && !profile?.is_active) return <Redirect href="/suspended" />;
  if (role && role !== 'admin') return <Redirect href="/" />;

  const navigate = (path: string) => { router.replace(path as any); setDrawerOpen(false); };

  const sidebar = (
    <ScrollView style={[styles.sidebar, { paddingTop: insets.top + 16 }]}>
      <Text style={styles.sidebarTitle}>WasteWise</Text>
      <Text style={styles.sidebarSub}>Admin Panel</Text>
      {MENU.map(m => {
        const active = pathname === m.path || (m.path !== '/admin' && pathname.startsWith(m.path));
        return (
          <Pressable key={m.path} style={[styles.menuItem, active && styles.menuItemActive]} onPress={() => navigate(m.path)}>
            <Ionicons name={m.icon} size={20} color={active ? colors.accent : 'rgba(255,255,255,0.7)'} />
            <Text style={[styles.menuLabel, active && styles.menuLabelActive]}>{m.label}</Text>
          </Pressable>
        );
      })}
    </ScrollView>
  );

  if (isWide) {
    return (
      <View style={styles.row}>
        <View style={{ width: 240 }}>{sidebar}</View>
        <View style={{ flex: 1 }}>
          <Stack screenOptions={{ headerTintColor: colors.primary, headerTitleStyle: { fontFamily: 'Inter_600SemiBold' } }} />
        </View>
      </View>
    );
  }

  return (
    <>
      <Stack screenOptions={{
        headerTintColor: colors.primary,
        headerTitleStyle: { fontFamily: 'Inter_600SemiBold' },
        headerLeft: ({ canGoBack }) => (
          <View style={styles.headerLeft}>
            {canGoBack ? <Pressable onPress={() => router.back()} hitSlop={8} accessibilityRole="button" accessibilityLabel="Back"><Ionicons name="arrow-back" size={26} color={colors.primary} /></Pressable> : null}
            <Pressable onPress={() => setDrawerOpen(true)} hitSlop={8} accessibilityRole="button" accessibilityLabel="Menu"><Ionicons name="menu" size={28} color={colors.primary} /></Pressable>
          </View>
        ),
      }} />
      {drawerOpen && (
        <Portal>
          <Pressable style={styles.overlay} onPress={() => setDrawerOpen(false)} />
          <View style={[styles.drawerSheet, { paddingTop: insets.top }]}>{sidebar}</View>
        </Portal>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  row: { flex: 1, flexDirection: 'row' },
  sidebar: { flex: 1, backgroundColor: colors.primary, paddingHorizontal: spacing.md },
  sidebarTitle: { fontFamily: fonts.display, fontSize: 20, color: '#FFF', marginBottom: 2 },
  sidebarSub: { fontFamily: fonts.caption, fontSize: 12, color: 'rgba(255,255,255,0.6)', marginBottom: spacing.lg },
  menuItem: { flexDirection: 'row', alignItems: 'center', gap: 12, paddingVertical: 12, paddingHorizontal: spacing.sm, borderRadius: radii.sm, marginBottom: 2 },
  menuItemActive: { backgroundColor: 'rgba(139,195,74,0.15)' },
  menuLabel: { fontFamily: fonts.bodyMedium, fontSize: 14, color: 'rgba(255,255,255,0.7)' },
  menuLabelActive: { color: '#FFF' },
  headerLeft: { flexDirection: 'row', alignItems: 'center', gap: 16, marginHorizontal: 8 },
  overlay: { position: 'absolute', top: 0, left: 0, right: 0, bottom: 0, backgroundColor: 'rgba(0,0,0,0.4)' },
  drawerSheet: { position: 'absolute', top: 0, left: 0, bottom: 0, width: 280, backgroundColor: colors.primary },
});
