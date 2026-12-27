import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Chip, FAB } from 'react-native-paper';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import MaterialDesignIcons from '@react-native-vector-icons/material-design-icons';
import { useAuth } from '../../src/context/AuthContext';
import { useFocusRefresh } from '../../src/hooks/useFocusRefresh';
import { supabase } from '../../src/lib/supabase';
import StatusBadge from '../../src/components/StatusBadge';
import EmptyState from '../../src/components/EmptyState';
import LoadingState from '../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';
import { getWasteCategoryInfo, getTimeSlotInfo, formatDate } from '../../src/lib/utils';
import type { WasteCollectionRequest } from '../../src/types';

const FILTERS = ['All', 'Active', 'Completed', 'Cancelled'] as const;

export default function Requests() {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const [data, setData] = useState<WasteCollectionRequest[]>([]);
  const [filter, setFilter] = useState<typeof FILTERS[number]>('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetch_ = useCallback(async () => {
    const uid = session?.user?.id;
    if (!uid) return;
    const { data: d } = await supabase.from('waste_collection_requests').select('*').eq('user_id', uid).order('created_at', { ascending: false });
    setData((d as WasteCollectionRequest[] | null) ?? []);
    setLoading(false);
  }, [session?.user?.id]);

  useFocusRefresh(fetch_);

  const onRefresh = useCallback(async () => { setRefreshing(true); await fetch_(); setRefreshing(false); }, [fetch_]);

  const filtered = data.filter(r => {
    if (filter === 'Active') return !['completed', 'cancelled', 'rejected'].includes(r?.status ?? '');
    if (filter === 'Completed') return r?.status === 'completed' || r?.status === 'collected';
    if (filter === 'Cancelled') return r?.status === 'cancelled' || r?.status === 'rejected';
    return true;
  });

  if (loading) return <LoadingState />;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <View style={styles.header}>
        <Text style={styles.title}>My Requests</Text>
      </View>
      <View style={styles.chips}>
        {FILTERS.map(f => <Chip key={f} selected={filter === f} onPress={() => setFilter(f)} style={[styles.chip, filter === f && styles.chipActive]} textStyle={filter === f ? styles.chipTextActive : undefined}>{f}</Chip>)}
      </View>
      {filtered.length === 0 ? (
        <EmptyState icon="document-text" title="No requests yet" description="Request a waste collection to get started." buttonLabel="Request Collection" onPress={() => router.push('/resident-screens/request/new')} />
      ) : (
        <FlashList
          data={filtered}
          keyExtractor={item => item?.id ?? ''}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { onRefresh(); }} colors={[colors.primary]} />}
          renderItem={({ item }) => {
            const cat = getWasteCategoryInfo(item?.waste_category ?? 'general');
            return (
              <Pressable style={[styles.card]} onPress={() => router.push(`/resident-screens/request/${item?.id}`)}>
                <View style={styles.cardRow}>
                  <View style={styles.catIcon}><MaterialDesignIcons name={cat.icon} size={22} color={colors.primary} /></View>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.ref}>{item?.request_reference}</Text>
                    <Text style={styles.catName}>{cat.label}</Text>
                    <Text style={styles.addr} numberOfLines={1}>{item?.address}</Text>
                    <Text style={styles.date}>{formatDate(item?.preferred_date)} • {getTimeSlotInfo(item?.preferred_time_slot ?? 'morning')?.label}</Text>
                  </View>
                  <StatusBadge status={item?.status ?? 'pending'} />
                </View>
              </Pressable>
            );
          }}
        />
      )}
      <FAB icon="plus" style={[styles.fab, { bottom: 16 }]} onPress={() => router.push('/resident-screens/request/new')} color="#FFF" customSize={56} />
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: spacing.md, paddingVertical: spacing.sm },
  title: { fontFamily: fonts.title, fontSize: 22, color: colors.text },
  chips: { flexDirection: 'row', paddingHorizontal: spacing.md, marginBottom: spacing.sm, gap: spacing.xs },
  chip: { backgroundColor: colors.surface },
  chipActive: { backgroundColor: colors.primary },
  chipTextActive: { color: '#FFF' },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginHorizontal: spacing.md, marginBottom: spacing.sm, ...shadows.card },
  cardRow: { flexDirection: 'row', alignItems: 'center' },
  catIcon: { width: 40, height: 40, borderRadius: 20, backgroundColor: colors.tint, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  ref: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.textSecondary, letterSpacing: 0.5 },
  catName: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  addr: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
  date: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary, marginTop: 2 },
  fab: { position: 'absolute', right: 16, backgroundColor: colors.primary, borderRadius: 28 },
});
