import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Searchbar } from 'react-native-paper';
import { Stack, router } from 'expo-router';
import { useFocusRefresh } from '../../../src/hooks/useFocusRefresh';
import { supabase } from '../../../src/lib/supabase';
import StatusBadge from '../../../src/components/StatusBadge';
import LoadingState from '../../../src/components/LoadingState';
import { colors, fonts, spacing, radii } from '../../../constants/theme';
import { formatDate, getWasteCategoryInfo } from '../../../src/lib/utils';
import type { WasteCollectionRequest } from '../../../src/types';

export default function AdminRequestsIndex() {
  const [data, setData] = useState<WasteCollectionRequest[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetch_ = useCallback(async () => {
    let q = supabase.from('waste_collection_requests').select('*, customer:profiles!user_id(full_name), collector_profile:profiles!collector_id(full_name)').order('created_at', { ascending: false }).limit(100);
    if (search) q = q.ilike('request_reference', `%${search}%`);
    const { data: d } = await q;
    setData((d as any) ?? []); setLoading(false);
  }, [search]);

  useFocusRefresh(fetch_);

  if (loading) return <><Stack.Screen options={{ title: 'Requests' }} /><LoadingState /></>;

  return (
    <>
      <Stack.Screen options={{ title: 'Collection Requests' }} />
      <View style={styles.root}>
        <Searchbar placeholder="Search by reference" value={search} onChangeText={setSearch} onSubmitEditing={() => { setLoading(true); fetch_(); }} style={styles.search} />
        <FlashList data={data} keyExtractor={(item: any) => item?.id ?? ''}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetch_().then(() => setRefreshing(false)); }} colors={[colors.primary]} />}
          renderItem={({ item }: { item: any }) => (
            <Pressable style={styles.row} onPress={() => router.push(`/admin/requests/${item?.id}`)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.ref}>{item?.request_reference}</Text>
                <Text style={styles.sub}>{item?.customer?.full_name} • {getWasteCategoryInfo(item?.waste_category)?.label} • {item?.community}</Text>
                <Text style={styles.date}>{formatDate(item?.preferred_date)} • {item?.collector_profile?.full_name ?? 'Unassigned'}</Text>
              </View>
              <StatusBadge status={item?.status ?? 'pending'} />
            </Pressable>
          )} />
      </View>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  search: { margin: spacing.md, backgroundColor: colors.surface, borderRadius: radii.md },
  row: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  ref: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.text, letterSpacing: 0.5 },
  sub: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary },
  date: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary, marginTop: 2 },
});
