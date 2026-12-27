import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Searchbar, Menu, Button } from 'react-native-paper';
import { Stack, router } from 'expo-router';
import { useFocusRefresh } from '../../../src/hooks/useFocusRefresh';
import { supabase } from '../../../src/lib/supabase';
import StatusBadge from '../../../src/components/StatusBadge';
import LoadingState from '../../../src/components/LoadingState';
import EmptyState from '../../../src/components/EmptyState';
import { colors, fonts, spacing, radii } from '../../../constants/theme';
import { formatDate, getReportCategoryInfo } from '../../../src/lib/utils';
import type { EnvironmentalReport, ReportStatus } from '../../../src/types';

const FILTERS: { label: string; value: ReportStatus | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'Submitted', value: 'submitted' },
  { label: 'Under Review', value: 'under_review' },
  { label: 'Assigned', value: 'assigned' },
  { label: 'In Progress', value: 'in_progress' },
  { label: 'Resolved', value: 'resolved' },
  { label: 'Rejected', value: 'rejected' },
];

export default function AdminReportsIndex() {
  const [data, setData] = useState<EnvironmentalReport[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<ReportStatus | 'all'>('all');
  const [menuVisible, setMenuVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetch_ = useCallback(async () => {
    let q = supabase.from('environmental_reports')
      .select('*, reporter:profiles!user_id(full_name, phone), assignee:profiles!assigned_to(full_name)')
      .order('created_at', { ascending: false }).limit(100);
    if (filter !== 'all') q = q.eq('status', filter);
    if (search) q = q.ilike('report_reference', `%${search}%`);
    const { data: d } = await q;
    setData((d as any) ?? []);
    setLoading(false);
  }, [search, filter]);

  useFocusRefresh(fetch_);

  if (loading) return <><Stack.Screen options={{ title: 'Reports' }} /><LoadingState /></>;

  return (
    <>
      <Stack.Screen options={{ title: 'Environmental Reports' }} />
      <View style={styles.root}>
        <View style={styles.filterRow}>
          <Searchbar placeholder="Search reference" value={search} onChangeText={setSearch} onSubmitEditing={() => { setLoading(true); fetch_(); }} style={styles.search} />
          <Menu visible={menuVisible} onDismiss={() => setMenuVisible(false)} anchor={<Button mode="outlined" onPress={() => setMenuVisible(true)} style={styles.filterBtn} textColor={colors.primary} compact>{FILTERS.find(f => f.value === filter)?.label ?? 'All'}</Button>}>
            {FILTERS.map(f => <Menu.Item key={f.value} title={f.label} onPress={() => { setFilter(f.value); setMenuVisible(false); setLoading(true); }} />)}
          </Menu>
        </View>
        {(data?.length ?? 0) === 0 ? (
          <EmptyState icon="megaphone" title="No Reports" description="No environmental reports found for the selected filter." />
        ) : (
          <FlashList data={data} keyExtractor={(item: any) => item?.id ?? ''}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetch_().then(() => setRefreshing(false)); }} colors={[colors.primary]} />}
            renderItem={({ item }: { item: any }) => (
              <Pressable style={styles.row} onPress={() => router.push(`/admin/reports/${item?.id}`)}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ref}>{item?.report_reference}</Text>
                  <Text style={styles.sub}>{getReportCategoryInfo(item?.category)?.label} • {item?.community}</Text>
                  <Text style={styles.date}>{item?.reporter?.full_name} • {formatDate(item?.created_at)}</Text>
                  {item?.assignee?.full_name ? <Text style={styles.date}>Assigned to: {item.assignee.full_name}</Text> : null}
                </View>
                <StatusBadge status={item?.status ?? 'submitted'} />
              </Pressable>
            )} />
        )}
      </View>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  filterRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.sm, gap: spacing.sm },
  search: { flex: 1, backgroundColor: colors.surface, borderRadius: radii.md },
  filterBtn: { borderRadius: radii.md, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  ref: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.text, letterSpacing: 0.5 },
  sub: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary },
  date: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary, marginTop: 2 },
});
