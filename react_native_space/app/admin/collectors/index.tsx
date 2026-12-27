import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Stack, router } from 'expo-router';
import { useFocusRefresh } from '../../../src/hooks/useFocusRefresh';
import { supabase } from '../../../src/lib/supabase';
import LoadingState from '../../../src/components/LoadingState';
import { colors, fonts, spacing, radii } from '../../../constants/theme';

export default function CollectorsIndex() {
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const fetch_ = useCallback(async () => {
    const { data: d } = await supabase.rpc('admin_collector_stats');
    setData(d ?? []); setLoading(false);
  }, []);
  useFocusRefresh(fetch_);
  if (loading) return <><Stack.Screen options={{ title: 'Collectors' }} /><LoadingState /></>;
  return (
    <>
      <Stack.Screen options={{ title: 'Collectors' }} />
      <FlashList data={data} keyExtractor={(item: any) => item?.collector_id ?? ''}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetch_().then(() => setRefreshing(false)); }} colors={[colors.primary]} />}
        renderItem={({ item }: { item: any }) => (
          <Pressable style={styles.row} onPress={() => router.push(`/admin/collectors/${item?.collector_id}`)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.name}>{item?.full_name}</Text>
              <Text style={styles.sub}>Open: {item?.open_jobs} | Total: {item?.completed_total} | Month: {item?.completed_month} | Rating: {item?.avg_rating?.toFixed?.(1) ?? '—'}</Text>
            </View>
            <Text style={[styles.status, { color: item?.is_active ? colors.primary : colors.error }]}>{item?.is_active ? 'Active' : 'Inactive'}</Text>
          </Pressable>
        )} />
    </>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  name: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  sub: { fontFamily: fonts.caption, fontSize: 12, color: colors.textSecondary },
  status: { fontFamily: fonts.bodySemiBold, fontSize: 13 },
});
