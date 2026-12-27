import React, { useCallback, useState } from 'react';
import { Text, StyleSheet, ScrollView, Pressable, RefreshControl, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useFocusRefresh } from '../../src/hooks/useFocusRefresh';
import { supabase } from '../../src/lib/supabase';
import StatusBadge from '../../src/components/StatusBadge';
import EmptyState from '../../src/components/EmptyState';
import ErrorState from '../../src/components/ErrorState';
import LoadingState from '../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';
import { formatDate, getReportCategoryInfo } from '../../src/lib/utils';
import type { EnvironmentalReport } from '../../src/types';

export default function CollectorReports() {
  const { session } = useAuth();
  const uid = session?.user?.id;
  const [reports, setReports] = useState<EnvironmentalReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState('');

  const fetchReports = useCallback(async () => {
    if (!uid) return;
    const { data, error: e } = await supabase.from('environmental_reports')
      .select('*').eq('assigned_to', uid).order('created_at', { ascending: false });
    setError(e?.message ?? '');
    if (!e) setReports((data as EnvironmentalReport[] | null) ?? []);
    setLoading(false);
  }, [uid]);

  useFocusRefresh(fetchReports);
  const onRefresh = async () => { setRefreshing(true); await fetchReports(); setRefreshing(false); };

  const header = <Stack.Screen options={{ title: 'Assigned Reports' }} />;
  if (loading) return <>{header}<LoadingState /></>;
  if (error) return <>{header}<ErrorState message={error} onRetry={() => { void fetchReports(); }} /></>;

  return (
    <>
      {header}
      <ScrollView style={styles.root} contentContainerStyle={styles.content} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { void onRefresh(); }} colors={[colors.primary]} />}>
        {reports.length === 0 ? <EmptyState icon="megaphone" title="No assigned reports" description="Reports assigned to you will appear here." /> : reports.map(r => (
          <Pressable key={r.id} style={styles.card} onPress={() => router.push(`/collector-screens/report/${r.id}`)}>
            <View style={{ flex: 1 }}>
              <Text style={styles.ref}>{r.report_reference}</Text>
              <Text style={styles.category}>{getReportCategoryInfo(r.category).label}</Text>
              <Text style={styles.meta} numberOfLines={1}>{r.address}, {r.community}</Text>
              <Text style={styles.meta}>{formatDate(r.created_at)}</Text>
            </View>
            <StatusBadge status={r.status} />
          </Pressable>
        ))}
      </ScrollView>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { flexGrow: 1, padding: spacing.md, paddingBottom: 48 },
  card: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.sm, ...shadows.card },
  ref: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.textSecondary, letterSpacing: 0.5 },
  category: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginTop: 2 },
});
