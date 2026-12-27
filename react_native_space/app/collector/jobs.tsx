import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Chip } from 'react-native-paper';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialDesignIcons from '@react-native-vector-icons/material-design-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useFocusRefresh } from '../../src/hooks/useFocusRefresh';
import { supabase } from '../../src/lib/supabase';
import StatusBadge from '../../src/components/StatusBadge';
import EmptyState from '../../src/components/EmptyState';
import LoadingState from '../../src/components/LoadingState';
import ErrorState from '../../src/components/ErrorState';
import { getRequestContacts } from '../../src/lib/requestContacts';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';
import { getWasteCategoryInfo, getTimeSlotInfo, formatDate } from '../../src/lib/utils';
import type { WasteCollectionRequest } from '../../src/types';

const TABS = ['Pending', 'Active', 'Completed'] as const;

export default function CollectorJobs() {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const uid = session?.user?.id;
  const [data, setData] = useState<WasteCollectionRequest[]>([]);
  const [tab, setTab] = useState<typeof TABS[number]>('Pending');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetch_ = useCallback(async () => {
    if (!uid) return;
    setError('');
    try {
      const { data: d, error: requestError } = await supabase.from('waste_collection_requests')
        .select('*').eq('collector_id', uid).order('preferred_date');
      if (requestError) throw requestError;
      const requests = d ?? [];
      const contacts = await getRequestContacts(requests.map(request => request.id));
      setData(requests.map(request => ({ ...request, customer: contacts.get(request.id) ?? null })) as WasteCollectionRequest[]);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Could not load jobs.');
    } finally {
      setLoading(false);
    }
  }, [uid]);

  useFocusRefresh(fetch_);
  const onRefresh = useCallback(async () => { setRefreshing(true); await fetch_(); setRefreshing(false); }, [fetch_]);

  const filtered = data.filter(r => {
    if (tab === 'Pending') return r?.status === 'assigned';
    if (tab === 'Active') return ['on_the_way', 'in_progress', 'collected'].includes(r?.status ?? '');
    return r?.status === 'completed';
  });

  if (loading) return <LoadingState />;
  if (error) return <ErrorState message={error} onRetry={() => { void fetch_(); }} />;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <Text style={styles.title}>My Jobs</Text>
      <View style={styles.chips}>
        {TABS.map(t => <Chip key={t} selected={tab === t} onPress={() => setTab(t)} style={[styles.chip, tab === t && styles.chipActive]} textStyle={tab === t ? { color: '#FFF' } : undefined}>{t}</Chip>)}
      </View>
      {filtered.length === 0 ? <EmptyState icon="briefcase" title={`No ${tab.toLowerCase()} jobs`} description="" /> : (
        <FlashList data={filtered} keyExtractor={item => item?.id ?? ''}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { onRefresh(); }} colors={[colors.primary]} />}
          renderItem={({ item }) => {
            const cat = getWasteCategoryInfo(item?.waste_category ?? 'general');
            return (
              <Pressable style={styles.card} onPress={() => router.push(`/collector-screens/job/${item?.id}`)}>
                <View style={styles.cardRow}>
                  <View style={styles.catIcon}><MaterialDesignIcons name={cat.icon} size={22} color={colors.primary} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.ref}>{item?.request_reference}</Text>
                    <Text style={styles.customer}>{(item as any)?.customer?.full_name}</Text>
                    <Text style={styles.addr} numberOfLines={1}>{item?.address}</Text>
                    <Text style={styles.date}>{formatDate(item?.preferred_date)} • {getTimeSlotInfo(item?.preferred_time_slot ?? 'morning')?.label}</Text>
                  </View>
                  <StatusBadge status={item?.status ?? 'assigned'} />
                </View>
              </Pressable>
            );
          }}
        />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  title: { fontFamily: fonts.title, fontSize: 22, color: colors.text, paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  chips: { flexDirection: 'row', paddingHorizontal: spacing.md, marginBottom: spacing.sm, gap: spacing.xs },
  chip: { backgroundColor: colors.surface },
  chipActive: { backgroundColor: colors.primary },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginHorizontal: spacing.md, marginBottom: spacing.sm, ...shadows.card },
  cardRow: { flexDirection: 'row', alignItems: 'center' },
  catIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.tint, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  ref: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.textSecondary, letterSpacing: 0.5 },
  customer: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  addr: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
  date: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary, marginTop: 2 },
});
