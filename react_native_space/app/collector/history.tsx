import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useFocusRefresh } from '../../src/hooks/useFocusRefresh';
import { supabase } from '../../src/lib/supabase';
import EmptyState from '../../src/components/EmptyState';
import ErrorState from '../../src/components/ErrorState';
import { getRequestContacts } from '../../src/lib/requestContacts';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';
import { formatDate, getWasteCategoryInfo } from '../../src/lib/utils';
import type { WasteCollectionRequest } from '../../src/types';

export default function CollectorHistory() {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const uid = session?.user?.id;
  const [data, setData] = useState<WasteCollectionRequest[]>([]);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetch_ = useCallback(async () => {
    if (!uid) return;
    setError('');
    try {
      const { data: d, error: requestError } = await supabase.from('waste_collection_requests')
        .select('*').eq('collector_id', uid).eq('status', 'completed').order('completed_at', { ascending: false });
      if (requestError) throw requestError;
      const requests = d ?? [];
      const contacts = await getRequestContacts(requests.map(request => request.id));
      setData(requests.map(request => ({ ...request, customer: contacts.get(request.id) ?? null })) as WasteCollectionRequest[]);
    } catch (fetchError) {
      setError(fetchError instanceof Error ? fetchError.message : 'Could not load collection history.');
    }
  }, [uid]);

  useFocusRefresh(fetch_);

  if (error) return <ErrorState message={error} onRetry={() => { void fetch_(); }} />;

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
