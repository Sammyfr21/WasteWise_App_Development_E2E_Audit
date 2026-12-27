import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { Button } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@react-native-vector-icons/ionicons';
import { router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';
import type { ComponentProps } from 'react';

type IoniconsName = ComponentProps<typeof Ionicons>['name'];

const rows: { icon: IoniconsName; label: string; route: string }[] = [
  { icon: 'create', label: 'Edit Profile', route: '/resident-screens/profile-edit' },
  { icon: 'lock-closed', label: 'Change Password', route: '/change-password' },
  { icon: 'document-text', label: 'My Requests', route: '/resident/requests' },
  { icon: 'calendar', label: 'Collection Schedule', route: '/resident-screens/schedule' },
  { icon: 'cash', label: 'Payments', route: '/resident-screens/payments/' },
  { icon: 'notifications', label: 'Notification Preferences', route: '/resident-screens/notification-prefs' },
  { icon: 'book', label: 'Recycling Guide', route: '/resident-screens/education/' },
];

export default function ProfileTab() {
  const { profile, signOut } = useAuth();
  const insets = useSafeAreaInsets();

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ paddingBottom: 48 }}>
      <View style={[styles.hero, { paddingTop: insets.top + 24 }]}>
        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{profile?.full_name?.charAt(0)?.toUpperCase() ?? 'U'}</Text>
        </View>
        <Text style={styles.name}>{profile?.full_name ?? 'User'}</Text>
        <Text style={styles.email}>{profile?.email ?? ''}</Text>
        <View style={styles.chipRow}>
          <View style={styles.chip}><Text style={styles.chipText}>{profile?.account_type ?? 'household'}</Text></View>
          <View style={styles.chip}><Text style={styles.chipText}>{profile?.community ?? ''}</Text></View>
        </View>
      </View>
      <View style={styles.content}>
        {rows.map(r => (
          <Pressable key={r.label} style={styles.row} onPress={() => router.push(r.route as any)}>
            <View style={styles.rowIcon}><Ionicons name={r.icon} size={20} color={colors.primary} /></View>
            <Text style={styles.rowLabel}>{r.label}</Text>
            <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
          </Pressable>
        ))}
        <Button mode="outlined" onPress={signOut} textColor={colors.error} style={styles.logout}>Log Out</Button>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  hero: { backgroundColor: colors.primary, paddingBottom: 32, alignItems: 'center', borderBottomLeftRadius: radii.xl, borderBottomRightRadius: radii.xl },
  avatar: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.accent, justifyContent: 'center', alignItems: 'center', marginBottom: 12 },
  avatarText: { fontFamily: fonts.display, fontSize: 28, color: '#FFF' },
  name: { fontFamily: fonts.title, fontSize: 20, color: '#FFF', marginBottom: 4 },
  email: { fontFamily: fonts.body, fontSize: 14, color: 'rgba(255,255,255,0.8)', marginBottom: 12 },
  chipRow: { flexDirection: 'row', gap: spacing.sm },
  chip: { backgroundColor: 'rgba(255,255,255,0.2)', borderRadius: radii.full, paddingHorizontal: 12, paddingVertical: 4 },
  chipText: { fontFamily: fonts.caption, fontSize: 12, color: '#FFF' },
  content: { padding: spacing.md },
  row: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radii.lg, padding: 14, marginBottom: spacing.sm, ...shadows.card },
  rowIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.tint, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  rowLabel: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text, flex: 1 },
  logout: { marginTop: spacing.lg, borderColor: colors.error, borderRadius: radii.md },
});
