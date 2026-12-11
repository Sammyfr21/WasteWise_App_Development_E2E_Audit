import React from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { Button, Divider } from 'react-native-paper';
import { Stack, router } from 'expo-router';
import Ionicons from '@react-native-vector-icons/ionicons';
import { useAuth } from '../../src/context/AuthContext';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';

export default function AdminSettings() {
  const { profile, signOut } = useAuth();

  const handleLogout = async () => { await signOut?.(); };

  return (
    <>
      <Stack.Screen options={{ title: 'Settings' }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }}>
        <View style={styles.card}>
          <View style={styles.avatarCircle}>
            <Ionicons name="person" size={36} color={colors.primary} />
          </View>
          <Text style={styles.name}>{profile?.full_name ?? 'Admin'}</Text>
          <Text style={styles.email}>{profile?.email ?? ''}</Text>
          <Text style={styles.role}>Administrator</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>Account</Text>
          <Divider style={styles.divider} />
          <Pressable style={styles.menuRow} onPress={() => router.push('/admin/profile-edit')}>
            <Ionicons name="create-outline" size={20} color={colors.primary} />
            <Text style={styles.menuText}>Edit Profile</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>
          <Pressable style={styles.menuRow} onPress={() => router.push('/change-password')}>
            <Ionicons name="lock-closed-outline" size={20} color={colors.primary} />
            <Text style={styles.menuText}>Change Password</Text>
            <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
          </Pressable>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>App Info</Text>
          <Divider style={styles.divider} />
          <View style={styles.infoRow}><Text style={styles.infoLabel}>App Name</Text><Text style={styles.infoValue}>WasteWise</Text></View>
          <View style={styles.infoRow}><Text style={styles.infoLabel}>Version</Text><Text style={styles.infoValue}>1.0.0</Text></View>
          <View style={styles.infoRow}><Text style={styles.infoLabel}>Role</Text><Text style={styles.infoValue}>Admin</Text></View>
          <View style={styles.infoRow}><Text style={styles.infoLabel}>Community</Text><Text style={styles.infoValue}>{profile?.community ?? '—'}</Text></View>
        </View>

        <Button mode="contained" onPress={handleLogout} buttonColor={colors.error} style={styles.logoutBtn} icon="logout">Sign Out</Button>
      </ScrollView>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.md, ...shadows.card },
  avatarCircle: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.tint, justifyContent: 'center', alignItems: 'center', alignSelf: 'center', marginBottom: spacing.sm },
  name: { fontFamily: fonts.title, fontSize: 20, color: colors.text, textAlign: 'center' },
  email: { fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary, textAlign: 'center' },
  role: { fontFamily: fonts.caption, fontSize: 12, color: colors.primary, textAlign: 'center', marginTop: 2 },
  sectionTitle: { fontFamily: fonts.subtitle, fontSize: 15, color: colors.text, marginBottom: spacing.sm },
  divider: { marginBottom: spacing.sm },
  menuRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 12, gap: 12 },
  menuText: { flex: 1, fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  infoRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 8 },
  infoLabel: { fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary },
  infoValue: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text },
  logoutBtn: { borderRadius: radii.md, marginTop: spacing.md },
});
