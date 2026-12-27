import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl } from 'react-native';
import { Chip } from 'react-native-paper';
import { Stack, router } from 'expo-router';
import { useAuth } from '../../../src/context/AuthContext';
import { useFocusRefresh } from '../../../src/hooks/useFocusRefresh';
import { supabase } from '../../../src/lib/supabase';
import StatusBadge from '../../../src/components/StatusBadge';
import EmptyState from '../../../src/components/EmptyState';
import LoadingState from '../../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import { formatDate } from '../../../src/lib/utils';
import type { Payment } from '../../../src/types';

const FILTERS = ['All', 'Unpaid', 'Pending', 'Paid', 'Failed', 'Refunded'] as const;

export default function PaymentsScreen() {
  const { session } = useAuth();
  const uid = session?.user?.id;
  const [payments, setPayments] = useState<Payment[]>([]);
  const [filter, setFilter] = useState<typeof FILTERS[number]>('All');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetch_ = useCallback(async () => {
    if (!uid) return;
    const { data } = await supabase.from('payments').select('*, request:waste_collection_requests(request_reference, waste_category, quantity)').eq('user_id', uid).order('created_at', { ascending: false });
    setPayments((data as any) ?? []); setLoading(false);
  }, [uid]);

  useFocusRefresh(fetch_);
  const onRefresh = useCallback(async () => { setRefreshing(true); await fetch_(); setRefreshing(false); }, [fetch_]);

  const filtered = payments.filter(p => filter === 'All' || p?.payment_status === filter.toLowerCase());
  const outstanding = payments.filter(p => p?.payment_status === 'unpaid').reduce((s, p) => s + Number(p?.amount ?? 0), 0);
  const unpaidCount = payments.filter(p => p?.payment_status === 'unpaid').length;

  if (loading) return <><Stack.Screen options={{ title: 'Payments' }} /><LoadingState /></>;

  return (
    <>
      <Stack.Screen options={{ title: 'Payments' }} />
      <ScrollView style={styles.root} contentContainerStyle={{ paddingBottom: 48 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { onRefresh(); }} colors={[colors.primary]} />}>
        <View style={styles.heroBand}>
          <Text style={styles.heroLabel}>Outstanding Balance</Text>
          <Text style={styles.heroAmount}>GHS {outstanding.toFixed(2)}</Text>
          <Text style={styles.heroSub}>{unpaidCount} unpaid charge{unpaidCount !== 1 ? 's' : ''}</Text>
        </View>
        <View style={[styles.infoBanner, { margin: spacing.md }]}>
          <Text style={styles.infoText}>Tap a charge to see how you can pay it. If you pay your collector in cash, your record updates once WasteWise confirms it.</Text>
        </View>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ maxHeight: 44, marginBottom: 8 }} contentContainerStyle={{ paddingHorizontal: spacing.md, gap: spacing.xs }}>
          {FILTERS.map(f => <Chip key={f} selected={filter === f} onPress={() => setFilter(f)} style={[styles.chip, filter === f && styles.chipActive]} textStyle={filter === f ? { color: '#FFF' } : undefined}>{f}</Chip>)}
        </ScrollView>
        {filtered.length === 0 ? <EmptyState icon="cash" title="No charges yet" description="Charges appear when a request is approved." /> : (
          <View style={{ padding: spacing.md }}>
            {filtered.map(p => (
              <Pressable key={p.id} style={styles.card} onPress={() => router.push(`/resident-screens/payments/${p.id}`)}>
                <View style={styles.cardRow}>
                  <View style={{ flex: 1 }}>
                    <Text style={styles.ref}>{(p as any)?.request?.request_reference ?? '—'}</Text>
                    <Text style={styles.desc}>{(p as any)?.request?.waste_category?.replace(/_/g, ' ')} • {(p as any)?.request?.quantity} bag{(p as any)?.request?.quantity > 1 ? 's' : ''}</Text>
                    <Text style={styles.date}>{formatDate(p.created_at)}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.amount}>GHS {Number(p?.amount ?? 0).toFixed(2)}</Text>
                    <StatusBadge status={p.payment_status} />
                  </View>
                </View>
              </Pressable>
            ))}
          </View>
        )}
      </ScrollView>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  heroBand: { backgroundColor: colors.primary, padding: spacing.lg, borderBottomLeftRadius: radii.xl, borderBottomRightRadius: radii.xl, alignItems: 'center' },
  heroLabel: { fontFamily: fonts.caption, fontSize: 13, color: 'rgba(255,255,255,0.8)' },
  heroAmount: { fontFamily: fonts.display, fontSize: 32, color: '#FFF', marginVertical: 4 },
  heroSub: { fontFamily: fonts.body, fontSize: 13, color: 'rgba(255,255,255,0.8)' },
  infoBanner: { backgroundColor: colors.limeTint, borderRadius: radii.lg, padding: spacing.md },
  infoText: { fontFamily: fonts.body, fontSize: 13, color: colors.text },
  chip: { backgroundColor: colors.surface },
  chipActive: { backgroundColor: colors.primary },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.sm, ...shadows.card },
  cardRow: { flexDirection: 'row' },
  ref: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.text, letterSpacing: 0.5 },
  desc: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, textTransform: 'capitalize' },
  date: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  amount: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: 4 },
});
