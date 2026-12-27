import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@react-native-vector-icons/ionicons';
import { router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useNotifications } from '../../src/context/NotificationsContext';
import { useFocusRefresh } from '../../src/hooks/useFocusRefresh';
import { supabase } from '../../src/lib/supabase';
import StatusBadge from '../../src/components/StatusBadge';
import ErrorState from '../../src/components/ErrorState';
import { getRequestContacts } from '../../src/lib/requestContacts';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';
import { getGreeting, getWasteCategoryInfo, getTimeSlotInfo, formatDate } from '../../src/lib/utils';
import type { WasteCollectionRequest } from '../../src/types';

export default function CollectorHome() {
  const { profile, session } = useAuth();
  const { unreadCount } = useNotifications();
  const insets = useSafeAreaInsets();
  const uid = session?.user?.id;
  const [stats, setStats] = useState<any>(null);
  const [jobs, setJobs] = useState<WasteCollectionRequest[]>([]);
  const [loadError, setLoadError] = useState('');
  const [refreshing, setRefreshing] = useState(false);

  const fetch_ = useCallback(async () => {
    if (!uid) return;
    setLoadError('');
    try {
      const { data: s, error: statsError } = await supabase.rpc('collector_stats');
      if (statsError) throw statsError;
      setStats(s);
      const { data: j, error: jobsError } = await supabase.from('waste_collection_requests')
        .select('*').eq('collector_id', uid).not('status', 'in', '(completed,cancelled,rejected)').order('preferred_date').limit(5);
      if (jobsError) throw jobsError;
      const requests = j ?? [];
      const contacts = await getRequestContacts(requests.map(request => request.id));
      setJobs(requests.map(request => ({ ...request, customer: contacts.get(request.id) ?? null })) as WasteCollectionRequest[]);
    } catch (error) {
      setLoadError(error instanceof Error ? error.message : 'Could not load your jobs.');
    }
  }, [uid]);

  useFocusRefresh(fetch_);
  const onRefresh = useCallback(async () => { setRefreshing(true); await fetch_(); setRefreshing(false); }, [fetch_]);

  const nextJob = jobs?.[0];

  if (loadError) return <ErrorState message={loadError} onRetry={() => { void fetch_(); }} />;

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ paddingBottom: 32 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { onRefresh(); }} colors={[colors.primary]} />}>
      <View style={[styles.hero, { paddingTop: insets.top + 16 }]}>
        <View style={styles.heroRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>{getGreeting()}, {profile?.full_name?.split(' ')?.[0] ?? 'Collector'}</Text>
            <Text style={styles.date}>{new Date().toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' })}</Text>
          </View>
          <Pressable onPress={() => router.push('/notifications')} style={styles.bell}>
            <Ionicons name="notifications" size={24} color="#FFF" />
            {unreadCount > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{unreadCount}</Text></View>}
          </Pressable>
        </View>
      </View>

      <View style={styles.content}>
        {/* Progress */}
        <View style={[styles.card, { alignItems: 'center' }]}>
          <Text style={styles.progressLabel}>Today's Collections</Text>
          <Text style={styles.progressNum}>{stats?.completed_today ?? 0} <Text style={styles.progressOf}>of {stats?.assigned_today ?? 0}</Text></Text>
        </View>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={[styles.card, styles.stat]}><Text style={styles.statNum}>{stats?.assigned_today ?? 0}</Text><Text style={styles.statLabel}>Assigned</Text></View>
          <View style={[styles.card, styles.stat]}><Text style={styles.statNum}>{stats?.pending ?? 0}</Text><Text style={styles.statLabel}>Pending</Text></View>
          <View style={[styles.card, styles.stat]}><Text style={styles.statNum}>{stats?.completed_today ?? 0}</Text><Text style={styles.statLabel}>Completed</Text></View>
        </View>

        <View style={[styles.card, { marginBottom: spacing.md }]}>
          <Text style={styles.sLabel}>Total Completed</Text>
          <Text style={styles.totalNum}>{stats?.total_completed ?? 0}</Text>
        </View>

        {/* Next job */}
        {nextJob && (
          <Pressable style={[styles.card, { marginBottom: spacing.md }]} onPress={() => router.push(`/collector-screens/job/${nextJob.id}`)}>
            <Text style={styles.sLabel}>Next Job</Text>
            <Text style={styles.jobRef}>{nextJob.request_reference}</Text>
            <Text style={styles.jobCustomer}>{(nextJob as any)?.customer?.full_name}</Text>
            <Text style={styles.jobAddr} numberOfLines={1}>{nextJob.address}</Text>
            <View style={styles.jobRow}>
              <Text style={styles.jobSlot}>{formatDate(nextJob.preferred_date)} • {getTimeSlotInfo(nextJob.preferred_time_slot)?.label}</Text>
              <StatusBadge status={nextJob.status} />
            </View>
          </Pressable>
        )}

        {jobs.length > 1 && <Text style={styles.sLabel}>Upcoming</Text>}
        {jobs.slice(1).map(j => (
          <Pressable key={j.id} style={[styles.card, { marginBottom: spacing.sm }]} onPress={() => router.push(`/collector-screens/job/${j.id}`)}>
            <View style={styles.jobRow}>
              <Text style={styles.jobRef}>{j.request_reference}</Text>
              <StatusBadge status={j.status} />
            </View>
            <Text style={styles.jobAddr} numberOfLines={1}>{j.address}</Text>
          </Pressable>
        ))}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  hero: { backgroundColor: colors.primary, paddingHorizontal: spacing.lg, paddingBottom: 32, borderBottomLeftRadius: radii.xl, borderBottomRightRadius: radii.xl },
  heroRow: { flexDirection: 'row', alignItems: 'center' },
  greeting: { fontFamily: fonts.title, fontSize: 22, color: '#FFF' },
  date: { fontFamily: fonts.body, fontSize: 13, color: 'rgba(255,255,255,0.8)', marginTop: 2 },
  bell: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  badge: { position: 'absolute', top: 2, right: 2, backgroundColor: colors.error, borderRadius: 10, minWidth: 18, height: 18, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  badgeText: { fontFamily: fonts.caption, fontSize: 10, color: '#FFF' },
  content: { padding: spacing.md, marginTop: -16 },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, ...shadows.card, marginBottom: spacing.sm },
  progressLabel: { fontFamily: fonts.caption, fontSize: 13, color: colors.textSecondary },
  progressNum: { fontFamily: fonts.display, fontSize: 36, color: colors.primary },
  progressOf: { fontFamily: fonts.body, fontSize: 16, color: colors.textSecondary },
  statsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  stat: { flex: 1, alignItems: 'center', paddingVertical: spacing.md },
  statNum: { fontFamily: fonts.title, fontSize: 24, color: colors.primary },
  statLabel: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary },
  sLabel: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: spacing.sm },
  totalNum: { fontFamily: fonts.display, fontSize: 28, color: colors.text },
  jobRef: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.text, letterSpacing: 0.5 },
  jobCustomer: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text, marginTop: 4 },
  jobAddr: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  jobRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 8 },
  jobSlot: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
});
