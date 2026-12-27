import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useFocusRefresh } from '../../../src/hooks/useFocusRefresh';
import { supabase } from '../../../src/lib/supabase';
import SignedPhoto from '../../../src/components/SignedPhoto';
import StatusBadge from '../../../src/components/StatusBadge';
import LoadingState from '../../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import { formatDate, formatDateTime, getReportCategoryInfo } from '../../../src/lib/utils';
import type { EnvironmentalReport, StatusHistoryEntry } from '../../../src/types';

export default function ReportDetail() {
  const { id = '' } = useLocalSearchParams();
  const [report, setReport] = useState<EnvironmentalReport | null>(null);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const load = useCallback(() => {
    if (!id) return;
    supabase.from('environmental_reports').select('*').eq('id', id).single().then(({ data }) => { setReport(data as any); });
    supabase.from('report_status_history').select('*, changed_by_profile:profiles!changed_by(full_name)').eq('report_id', id).order('created_at').then(({ data }) => { setHistory((data as any) ?? []); setLoading(false); });
  }, [id]);
  useFocusRefresh(load);
  if (loading) return <><Stack.Screen options={{ title: 'Report' }} /><LoadingState /></>;
  if (!report) return <><Stack.Screen options={{ title: 'Report' }} /><Text>Not found</Text></>;
  const cat = getReportCategoryInfo(report.category);
  return (
    <>
      <Stack.Screen options={{ title: report.report_reference }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }}>
        <View style={styles.card}>
          <Text style={styles.ref}>{report.report_reference}</Text>
          <View style={styles.row}><Text style={styles.catName}>{cat?.label}</Text><StatusBadge status={report.status} /></View>
          <Text style={styles.detail}>{report.description}</Text>
          <Text style={styles.meta}>Address: {report.address}</Text>
          <Text style={styles.meta}>Observed: {formatDateTime(report.observed_at)}</Text>
        </View>
        <SignedPhoto bucket="report-photos" path={report.photo_path} label="Photo" />
        {report.resolution_notes && <View style={styles.card}><Text style={styles.sLabel}>Resolution</Text><Text style={styles.detail}>{report.resolution_notes}</Text></View>}
        <View style={styles.card}>
          <Text style={styles.sLabel}>Status History</Text>
          {history.map(h => (
            <View key={h.id} style={styles.histRow}>
              <View style={styles.histDot} />
              <View style={{ flex: 1 }}>
                <Text style={styles.histStatus}>{h.status?.replace(/_/g, ' ')}</Text>
                {h.note && <Text style={styles.histNote}>{h.note}</Text>}
                <Text style={styles.histTime}>{formatDateTime(h.created_at)}</Text>
              </View>
            </View>
          ))}
        </View>
      </ScrollView>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.md, ...shadows.card },
  ref: { fontFamily: fonts.bodySemiBold, fontSize: 18, color: colors.text, letterSpacing: 0.5, marginBottom: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  catName: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  detail: { fontFamily: fonts.body, fontSize: 14, color: colors.text, marginBottom: 4 },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginBottom: 2 },
  sLabel: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: spacing.sm },
  histRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  histDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 6, marginRight: 12 },
  histStatus: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text, textTransform: 'capitalize' },
  histNote: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
  histTime: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary },
});
