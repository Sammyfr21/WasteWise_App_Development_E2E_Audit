import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { supabase } from '../../src/lib/supabase';
import EmptyState from '../../src/components/EmptyState';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';
import { formatDate, getWasteCategoryInfo } from '../../src/lib/utils';
import type { WasteCollectionRequest } from '../../src/types';

export default function CollectorHistory() {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const uid = session?.user?.id;
  const [data, setData] = useState<WasteCollectionRequest[]>([]);
  const [refreshing, setRefreshing] = useState(false);

  const fetch_ = useCallback(async () => {
    if (!uid) return;
    const { data: d } = await supabase.from('waste_collection_requests').select('*, customer:profiles!user_id(full_name)').eq('collector_id', uid).eq('status', 'completed').order('completed_at', { ascending: false });
    setData((d as any) ?? []);
  }, [uid]);

  useEffect(() => { fetch_(); }, [fetch_]);

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <Text style={styles.title}>History</Text>
      <Text style={styles.count}>{data.length} collections</Text>
      {data.length === 0 ? <EmptyState icon="time" title="No completed jobs" description="" /> : (
        <FlashList data={data} keyExtractor={item => item?.id ?? ''}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetch_().then(() => setRefreshing(false)); }} colors={[colors.primary]} />}
          renderItem={({ item }) => (
            <Pressable style={styles.card} onPress={() => router.push(`/collector-screens/job/${item?.id}`)}>
              <Text style={styles.ref}>{item?.request_reference}</Text>
              <Text style={styles.customer}>{(item as any)?.customer?.full_name}</Text>
              <Text style={styles.date}>{formatDate(item?.completed_at ?? item?.updated_at)}</Text>
            </Pressable>
          )}
        />
      )}
    </View>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  title: { fontFamily: fonts.title, fontSize: 22, color: colors.text, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  count: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, paddingHorizontal: spacing.md, marginBottom: spacing.sm },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginHorizontal: spacing.md, marginBottom: spacing.sm, ...shadows.card },
  ref: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.text, letterSpacing: 0.5 },
  customer: { fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary, marginTop: 2 },
  date: { fontFamily: fonts.caption, fontSize: 12, color: colors.textSecondary, marginTop: 4 },
});
