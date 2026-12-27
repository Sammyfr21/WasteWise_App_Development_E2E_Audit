import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl } from 'react-native';
import { Button } from 'react-native-paper';
import { Stack, router } from 'expo-router';
import Ionicons from '@react-native-vector-icons/ionicons';
import { useFocusRefresh } from '../../src/hooks/useFocusRefresh';
import { supabase } from '../../src/lib/supabase';
import LoadingState from '../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';
import { formatStatus, relativeTime } from '../../src/lib/utils';

export default function AdminDashboard() {
  const [overview, setOverview] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetch_ = useCallback(async () => {
    const { data } = await supabase.rpc('admin_overview');
    setOverview(data); setLoading(false);
  }, []);

  useFocusRefresh(fetch_);
  const onRefresh = useCallback(async () => { setRefreshing(true); await fetch_(); setRefreshing(false); }, [fetch_]);

  if (loading) return <><Stack.Screen options={{ title: 'Dashboard' }} /><LoadingState /></>;

  const stats = [
    { label: 'Users', value: overview?.total_users ?? 0 },
    { label: 'Collectors', value: overview?.total_collectors ?? 0 },
    { label: 'Requests', value: overview?.total_requests ?? 0 },
    { label: 'Pending', value: overview?.pending ?? 0 },
    { label: 'Active', value: overview?.active ?? 0 },
    { label: 'Completed', value: overview?.completed ?? 0 },
    { label: 'Reports', value: overview?.reports ?? 0 },
    { label: 'Paid (GHS)', value: Number(overview?.total_paid ?? 0).toFixed(0) },
    { label: 'Outstanding', value: Number(overview?.outstanding ?? 0).toFixed(0) },
  ];

  return (
    <>
      <Stack.Screen options={{ title: 'Dashboard' }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { onRefresh(); }} colors={[colors.primary]} />}>
        <View style={styles.grid}>
          {stats.map(s => (
            <View key={s.label} style={styles.statCard}>
              <Text style={styles.statNum}>{s.value}</Text>
              <Text style={styles.statLabel}>{s.label}</Text>
            </View>
          ))}
        </View>

        <View style={styles.quickRow}>
          <Button mode="contained" onPress={() => router.push('/admin/requests')} buttonColor={colors.primary} style={styles.qBtn}>Pending Requests</Button>
          <Button mode="outlined" onPress={() => router.push('/admin/reports')} textColor={colors.secondary} style={styles.qBtn}>New Reports</Button>
          <Button mode="outlined" onPress={() => router.push('/admin/announcements')} textColor={colors.secondary} style={styles.qBtn}>Announcement</Button>
        </View>

        <Text style={styles.sLabel}>Recent Activity</Text>
        {(overview?.recent_activity ?? []).map((a: any, i: number) => (
          <Pressable key={i} style={styles.actRow} onPress={() => {
            if (a?.kind === 'request') router.push(`/admin/requests/${a.id}`);
            else router.push(`/admin/reports/${a.id}`);
          }}>
            <View style={styles.actDot} />
            <View style={{ flex: 1 }}>
              <Text style={styles.actRef}>{a?.reference} — {formatStatus(a?.status)}</Text>
              <Text style={styles.actTime}>{a?.actor_name} • {relativeTime(a?.created_at)}</Text>
            </View>
          </Pressable>
        ))}
      </ScrollView>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  grid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  statCard: { minWidth: 100, flex: 1, backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, alignItems: 'center', ...shadows.card },
  statNum: { fontFamily: fonts.title, fontSize: 24, color: colors.primary },
  statLabel: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary },
  quickRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  qBtn: { borderRadius: radii.md, flex: 1, minWidth: 120 },
  sLabel: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: spacing.sm },
  actRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 10, borderBottomWidth: 1, borderBottomColor: colors.border },
  actDot: { width: 6, height: 6, borderRadius: 3, backgroundColor: colors.primary, marginRight: 12 },
  actRef: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text },
  actTime: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary },
});
