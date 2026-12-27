import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl, useWindowDimensions } from 'react-native';
import { Stack } from 'expo-router';
import { BarChart, PieChart, LineChart } from 'react-native-chart-kit';
import { useFocusRefresh } from '../../src/hooks/useFocusRefresh';
import { supabase } from '../../src/lib/supabase';
import LoadingState from '../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';
import { formatStatus } from '../../src/lib/utils';

const CHART_CONFIG = {
  backgroundColor: '#FFF',
  backgroundGradientFrom: '#FFF',
  backgroundGradientTo: '#FFF',
  decimalPlaces: 0,
  color: (opacity = 1) => `rgba(27,94,32,${opacity})`,
  labelColor: () => colors.textSecondary,
  propsForLabels: { fontFamily: fonts.caption, fontSize: 10 },
  barPercentage: 0.6,
};

const PIE_COLORS = ['#1B5E20', '#2E7D32', '#43A047', '#66BB6A', '#81C784', '#A5D6A7', '#C8E6C9', '#E8F5E9'];

export default function AdminAnalytics() {
  const { width } = useWindowDimensions();
  const chartWidth = Math.min(width - 48, 600);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [monthlyData, setMonthlyData] = useState<any>(null);
  const [categoryData, setCategoryData] = useState<any[]>([]);
  const [trendData, setTrendData] = useState<any>(null);
  const [collectorPerf, setCollectorPerf] = useState<any[]>([]);

  const fetch_ = useCallback(async () => {
    // Monthly requests (last 6 months)
    const sixMonthsAgo = new Date();
    sixMonthsAgo.setMonth(sixMonthsAgo.getMonth() - 6);
    const { data: requests } = await supabase.from('waste_collection_requests')
      .select('id, created_at, waste_category, status, collector_id').gte('created_at', sixMonthsAgo.toISOString());
    const allReqs = requests ?? [];

    // Monthly bar chart
    const months: Record<string, number> = {};
    const completionByMonth: Record<string, { total: number; completed: number }> = {};
    allReqs.forEach((r: any) => {
      const m = new Date(r?.created_at).toLocaleDateString('en-GB', { month: 'short' });
      months[m] = (months[m] ?? 0) + 1;
      if (!completionByMonth[m]) completionByMonth[m] = { total: 0, completed: 0 };
      completionByMonth[m].total++;
      if (r?.status === 'completed') completionByMonth[m].completed++;
    });
    const mLabels = Object.keys(months);
    setMonthlyData({ labels: mLabels.length ? mLabels : ['—'], datasets: [{ data: mLabels.length ? mLabels.map(l => months[l] ?? 0) : [0] }] });

    // Completion trend line
    const tLabels = Object.keys(completionByMonth);
    const tValues = tLabels.map(l => {
      const d = completionByMonth[l];
      return d?.total ? Math.round((d.completed / d.total) * 100) : 0;
    });
    setTrendData({ labels: tLabels.length ? tLabels : ['—'], datasets: [{ data: tValues.length ? tValues : [0] }] });

    // Category pie
    const catCount: Record<string, number> = {};
    allReqs.forEach((r: any) => { const c = r?.waste_category ?? 'general'; catCount[c] = (catCount[c] ?? 0) + 1; });
    const pie = Object.entries(catCount).map(([k, v], i) => ({
      name: formatStatus(k), population: v, color: PIE_COLORS[i % PIE_COLORS.length] ?? '#CCC', legendFontColor: colors.textSecondary, legendFontSize: 11,
    }));
    setCategoryData(pie.length ? pie : [{ name: 'No data', population: 1, color: '#EEE', legendFontColor: '#999', legendFontSize: 11 }]);

    // Collector performance
    const { data: colProfiles } = await supabase.from('profiles').select('id, full_name').eq('role', 'collector').eq('is_active', true);
    const perfMap: Record<string, { name: string; assigned: number; completed: number }> = {};
    (colProfiles ?? []).forEach((c: any) => { perfMap[c?.id] = { name: c?.full_name, assigned: 0, completed: 0 }; });
    allReqs.forEach((r: any) => {
      if (r?.collector_id && perfMap[r.collector_id]) {
        perfMap[r.collector_id].assigned++;
        if (r.status === 'completed') perfMap[r.collector_id].completed++;
      }
    });
    setCollectorPerf(Object.values(perfMap).sort((a, b) => b.completed - a.completed));
    setLoading(false);
  }, []);

  useFocusRefresh(fetch_);

  if (loading) return <><Stack.Screen options={{ title: 'Analytics' }} /><LoadingState /></>;

  return (
    <>
      <Stack.Screen options={{ title: 'Analytics' }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetch_().then(() => setRefreshing(false)); }} colors={[colors.primary]} />}>

        <Text style={styles.sectionLabel}>Requests by Month</Text>
        <View style={styles.chartCard}>
          {monthlyData ? <BarChart data={monthlyData} width={chartWidth} height={220} chartConfig={CHART_CONFIG} style={styles.chart} yAxisLabel="" yAxisSuffix="" /> : null}
        </View>

        <Text style={styles.sectionLabel}>Waste by Category</Text>
        <View style={styles.chartCard}>
          {categoryData?.length ? <PieChart data={categoryData} width={chartWidth} height={220} chartConfig={CHART_CONFIG} accessor="population" backgroundColor="transparent" paddingLeft="15" /> : null}
        </View>

        <Text style={styles.sectionLabel}>Completion Rate Trend (%)</Text>
        <View style={styles.chartCard}>
          {trendData ? <LineChart data={trendData} width={chartWidth} height={220} chartConfig={CHART_CONFIG} style={styles.chart} yAxisLabel="" yAxisSuffix="%" bezier /> : null}
        </View>

        <Text style={styles.sectionLabel}>Collector Performance</Text>
        <View style={styles.tableCard}>
          <View style={styles.tableHeader}>
            <Text style={[styles.th, { flex: 2 }]}>Collector</Text>
            <Text style={styles.th}>Assigned</Text>
            <Text style={styles.th}>Completed</Text>
            <Text style={styles.th}>Rate</Text>
          </View>
          {(collectorPerf?.length ?? 0) === 0 ? <Text style={styles.emptyRow}>No collector data yet</Text> : null}
          {collectorPerf.map((c, i) => (
            <View key={i} style={styles.tableRow}>
              <Text style={[styles.td, { flex: 2 }]}>{c?.name}</Text>
              <Text style={styles.td}>{c?.assigned}</Text>
              <Text style={styles.td}>{c?.completed}</Text>
              <Text style={styles.td}>{c?.assigned ? Math.round((c.completed / c.assigned) * 100) : 0}%</Text>
            </View>
          ))}
        </View>
      </ScrollView>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  sectionLabel: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: spacing.sm, marginTop: spacing.md },
  chartCard: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.sm, marginBottom: spacing.md, ...shadows.card, overflow: 'hidden' },
  chart: { borderRadius: radii.md },
  tableCard: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.md, ...shadows.card },
  tableHeader: { flexDirection: 'row', borderBottomWidth: 2, borderBottomColor: colors.border, paddingBottom: 8, marginBottom: 4 },
  th: { flex: 1, fontFamily: fonts.bodySemiBold, fontSize: 12, color: colors.textSecondary, textAlign: 'center' },
  tableRow: { flexDirection: 'row', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  td: { flex: 1, fontFamily: fonts.body, fontSize: 13, color: colors.text, textAlign: 'center' },
  emptyRow: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, padding: 12, textAlign: 'center' },
});
