import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@react-native-vector-icons/ionicons';
import MaterialDesignIcons from '@react-native-vector-icons/material-design-icons';
import { router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useNotifications } from '../../src/context/NotificationsContext';
import { useFocusRefresh } from '../../src/hooks/useFocusRefresh';
import { supabase } from '../../src/lib/supabase';
import StatusBadge from '../../src/components/StatusBadge';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';
import { getGreeting, getTipOfDay, getWasteCategoryInfo, getTimeSlotInfo, formatDate } from '../../src/lib/utils';
import type { WasteCollectionRequest, Payment } from '../../src/types';

export default function ResidentHome() {
  const { profile, session } = useAuth();
  const { unreadCount } = useNotifications();
  const insets = useSafeAreaInsets();
  const [requests, setRequests] = useState<WasteCollectionRequest[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [outstanding, setOutstanding] = useState(0);
  const uid = session?.user?.id;

  const fetchData = useCallback(async () => {
    if (!uid) return;
    const { data } = await supabase.from('waste_collection_requests').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(50);
    setRequests((data as WasteCollectionRequest[] | null) ?? []);
    const { data: pData } = await supabase.from('payments').select('amount').eq('user_id', uid).eq('payment_status', 'unpaid');
    const total = (pData ?? []).reduce((s: number, p: any) => s + Number(p?.amount ?? 0), 0);
    setOutstanding(total);
  }, [uid]);

  useFocusRefresh(fetchData);

  const onRefresh = useCallback(async () => { setRefreshing(true); await fetchData(); setRefreshing(false); }, [fetchData]);

  const activeReq = requests.find(r => !['completed', 'cancelled', 'rejected'].includes(r?.status ?? ''));
  const pendingCount = requests.filter(r => ['pending', 'approved', 'assigned', 'on_the_way', 'in_progress'].includes(r?.status ?? '')).length;
  const completedCount = requests.filter(r => ['collected', 'completed'].includes(r?.status ?? '')).length;
  const upcoming = requests.find(r => ['pending', 'approved', 'assigned'].includes(r?.status ?? '') && r?.preferred_date);

  const quickActions = [
    { icon: 'trash-bin' as const, label: 'Request\nCollection', onPress: () => router.push('/resident-screens/request/new') },
    { icon: 'megaphone' as const, label: 'Report\nProblem', onPress: () => router.navigate('/resident/report') },
    { icon: 'leaf' as const, label: 'Find\nRecycling', onPress: () => router.navigate('/resident/recycling') },
    { icon: 'document-text' as const, label: 'Track\nRequest', onPress: () => router.navigate('/resident/requests') },
  ];

  return (
    <ScrollView style={styles.root} contentContainerStyle={{ paddingBottom: 32 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { onRefresh(); }} colors={[colors.primary]} />}>
      {/* Hero */}
      <View style={[styles.hero, { paddingTop: insets.top + 16 }]}>
        <View style={styles.heroRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.greeting}>{getGreeting()}, {profile?.full_name?.split(' ')?.[0] ?? 'there'}</Text>
            <View style={styles.chipRow}>
              <Ionicons name="location" size={14} color="rgba(255,255,255,0.8)" />
              <Text style={styles.chipText}>{profile?.community ?? 'Community'}</Text>
            </View>
          </View>
          <Pressable onPress={() => router.push('/notifications')} style={styles.bell} accessibilityLabel="Notifications">
            <Ionicons name="notifications" size={24} color="#FFF" />
            {unreadCount > 0 && <View style={styles.badge}><Text style={styles.badgeText}>{unreadCount > 9 ? '9+' : unreadCount}</Text></View>}
          </Pressable>
        </View>
      </View>

      {/* Focal Card */}
      <View style={styles.content}>
        <Pressable style={[styles.card, styles.focalCard]} onPress={() => activeReq ? router.push(`/resident-screens/request/${activeReq.id}`) : router.push('/resident-screens/request/new')}>
          {activeReq ? (
            <>
              <Text style={styles.focalLabel}>Active Request</Text>
              <Text style={styles.focalRef}>{activeReq.request_reference}</Text>
              <View style={styles.focalRow}>
                <Text style={styles.focalCat}>{getWasteCategoryInfo(activeReq.waste_category)?.label}</Text>
                <StatusBadge status={activeReq.status} />
              </View>
              <Text style={styles.focalDate}>{formatDate(activeReq.preferred_date)} • {getTimeSlotInfo(activeReq.preferred_time_slot)?.label}</Text>
            </>
          ) : (
            <>
              <Text style={styles.focalLabel}>No pickups booked</Text>
              <Text style={styles.focalSub}>Book a collection in under a minute</Text>
              <View style={styles.focalBtn}><Text style={styles.focalBtnText}>Request Collection</Text></View>
            </>
          )}
        </Pressable>

        {/* Stats */}
        <View style={styles.statsRow}>
          <View style={[styles.card, styles.statCard]}>
            <Text style={styles.statNum}>{pendingCount}</Text>
            <Text style={styles.statLabel}>Pending</Text>
          </View>
          <View style={[styles.card, styles.statCard]}>
            <Text style={styles.statNum}>{completedCount}</Text>
            <Text style={styles.statLabel}>Completed</Text>
          </View>
        </View>

        {/* Quick Actions */}
        <View style={styles.quickGrid}>
          {quickActions.map((a, i) => (
            <Pressable key={i} style={styles.quickTile} onPress={a.onPress}>
              <View style={styles.quickIcon}><Ionicons name={a.icon} size={24} color={colors.primary} /></View>
              <Text style={styles.quickLabel}>{a.label}</Text>
            </Pressable>
          ))}
        </View>

        {/* Upcoming */}
        {upcoming && (
          <View style={[styles.card, { marginBottom: spacing.md }]}>
            <Text style={styles.sectionTitle}>Upcoming Collection</Text>
            <View style={styles.upcomingRow}>
              <View style={styles.dateBlock}>
                <Text style={styles.dateDay}>{new Date(upcoming.preferred_date).getDate()}</Text>
                <Text style={styles.dateMonth}>{new Date(upcoming.preferred_date).toLocaleDateString('en-GB', { month: 'short' })}</Text>
              </View>
              <View style={{ flex: 1, marginLeft: 12 }}>
                <Text style={styles.upcomingSlot}>{getTimeSlotInfo(upcoming.preferred_time_slot)?.range}</Text>
                <Text style={styles.upcomingAddr} numberOfLines={1}>{upcoming.address}</Text>
              </View>
            </View>
          </View>
        )}

        {/* Tip */}
        <View style={[styles.card, { backgroundColor: colors.limeTint, marginBottom: spacing.md }]}>
          <View style={{ flexDirection: 'row', alignItems: 'center', marginBottom: 8 }}>
            <Ionicons name="bulb" size={20} color={colors.secondary} />
            <Text style={[styles.sectionTitle, { marginLeft: 8, marginBottom: 0 }]}>Tip of the Day</Text>
          </View>
          <Text style={styles.tipText}>{getTipOfDay()}</Text>
          <Pressable onPress={() => router.push('/resident-screens/education/')}><Text style={styles.learnMore}>Learn more</Text></Pressable>
        </View>

        {/* More */}
        <Pressable style={[styles.card, styles.listRow]} onPress={() => router.push('/resident-screens/payments/')}>
          <View style={styles.listIcon}><Ionicons name="cash" size={20} color={colors.primary} /></View>
          <Text style={styles.listLabel}>Payments</Text>
          {outstanding > 0 && <Text style={styles.listValue}>GHS {outstanding.toFixed(2)}</Text>}
          <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
        </Pressable>
        <Pressable style={[styles.card, styles.listRow]} onPress={() => router.push('/resident-screens/education/')}>
          <View style={styles.listIcon}><Ionicons name="book" size={20} color={colors.primary} /></View>
          <Text style={styles.listLabel}>Recycling Guide</Text>
          <Ionicons name="chevron-forward" size={20} color={colors.textSecondary} />
        </Pressable>
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  hero: { backgroundColor: colors.primary, paddingHorizontal: spacing.lg, paddingBottom: 48, borderBottomLeftRadius: radii.xl, borderBottomRightRadius: radii.xl },
  heroRow: { flexDirection: 'row', alignItems: 'center' },
  greeting: { fontFamily: fonts.title, fontSize: 22, color: '#FFF' },
  chipRow: { flexDirection: 'row', alignItems: 'center', marginTop: 4 },
  chipText: { fontFamily: fonts.body, fontSize: 13, color: 'rgba(255,255,255,0.8)', marginLeft: 4 },
  bell: { width: 44, height: 44, justifyContent: 'center', alignItems: 'center' },
  badge: { position: 'absolute', top: 2, right: 2, backgroundColor: colors.error, borderRadius: 10, minWidth: 18, height: 18, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 4 },
  badgeText: { fontFamily: fonts.caption, fontSize: 10, color: '#FFF' },
  content: { paddingHorizontal: spacing.md, marginTop: -24 },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, ...shadows.card, marginBottom: spacing.sm },
  focalCard: { marginBottom: spacing.md },
  focalLabel: { fontFamily: fonts.caption, fontSize: 12, color: colors.textSecondary, marginBottom: 4 },
  focalRef: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.text, letterSpacing: 0.5, marginBottom: 8 },
  focalRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 8 },
  focalCat: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  focalDate: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
  focalSub: { fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary, marginBottom: 12 },
  focalBtn: { backgroundColor: colors.primary, borderRadius: radii.md, paddingVertical: 12, alignItems: 'center' },
  focalBtnText: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: '#FFF' },
  statsRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.md },
  statCard: { flex: 1, alignItems: 'center', paddingVertical: spacing.md },
  statNum: { fontFamily: fonts.display, fontSize: 28, color: colors.primary },
  statLabel: { fontFamily: fonts.caption, fontSize: 12, color: colors.textSecondary },
  quickGrid: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  quickTile: { width: '48%' as any, backgroundColor: colors.tint, borderRadius: radii.lg, padding: spacing.md, alignItems: 'center', flexGrow: 1 },
  quickIcon: { width: 44, height: 44, borderRadius: 22, backgroundColor: '#FFF', justifyContent: 'center', alignItems: 'center', marginBottom: 8 },
  quickLabel: { fontFamily: fonts.caption, fontSize: 12, color: colors.primary, textAlign: 'center' },
  sectionTitle: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: 8 },
  upcomingRow: { flexDirection: 'row', alignItems: 'center' },
  dateBlock: { width: 48, height: 52, backgroundColor: colors.tint, borderRadius: radii.sm, justifyContent: 'center', alignItems: 'center' },
  dateDay: { fontFamily: fonts.title, fontSize: 20, color: colors.primary },
  dateMonth: { fontFamily: fonts.caption, fontSize: 11, color: colors.primary },
  upcomingSlot: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text },
  upcomingAddr: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
  tipText: { fontFamily: fonts.body, fontSize: 14, color: colors.text, marginBottom: 8 },
  learnMore: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.secondary },
  listRow: { flexDirection: 'row', alignItems: 'center', paddingVertical: 14, paddingHorizontal: spacing.md },
  listIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.tint, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  listLabel: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text, flex: 1 },
  listValue: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.error, marginRight: 8 },
});
