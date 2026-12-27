import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Linking } from 'react-native';
import { Button, Snackbar, TextInput } from 'react-native-paper';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useFocusRefresh } from '../../../src/hooks/useFocusRefresh';
import { supabase } from '../../../src/lib/supabase';
import SignedPhoto from '../../../src/components/SignedPhoto';
import StatusBadge from '../../../src/components/StatusBadge';
import LoadingState from '../../../src/components/LoadingState';
import ErrorState from '../../../src/components/ErrorState';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import { formatDateTime, getReportCategoryInfo } from '../../../src/lib/utils';
import type { EnvironmentalReport } from '../../../src/types';

export default function CollectorReportDetail() {
  const { id } = useLocalSearchParams<{ id: string }>();
  const [report, setReport] = useState<EnvironmentalReport | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [notes, setNotes] = useState('');
  const [acting, setActing] = useState(false);
  const [snack, setSnack] = useState('');

  const fetchReport = useCallback(async () => {
    const { data, error: e } = await supabase.from('environmental_reports').select('*').eq('id', id).maybeSingle();
    setError(e?.message ?? (data ? '' : 'This report is no longer assigned to you.'));
    setReport(data as EnvironmentalReport | null);
    setLoading(false);
  }, [id]);

  useFocusRefresh(fetchReport);

  const updateStatus = async (status: 'in_progress' | 'resolved') => {
    setActing(true);
    const { error: e } = await supabase.rpc('collector_update_report', {
      p_report_id: id, p_status: status, p_notes: notes.trim() || null,
    });
    setActing(false);
    if (e) { setSnack(e.message); return; }
    setNotes('');
    setSnack(status === 'resolved' ? 'Report resolved' : 'Work started');
    void fetchReport();
  };

  if (loading) return <><Stack.Screen options={{ title: 'Report' }} /><LoadingState /></>;
  if (error || !report) return <><Stack.Screen options={{ title: 'Report' }} /><ErrorState message={error} onRetry={() => { void fetchReport(); }} /></>;

  const destination = report.latitude != null && report.longitude != null
    ? `${report.latitude},${report.longitude}`
    : encodeURIComponent(`${report.address}, ${report.community}, Ghana`);

  return (
    <>
      <Stack.Screen options={{ title: report.report_reference }} />
      <ScrollView style={styles.root} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled">
        <View style={styles.card}>
          <View style={styles.row}>
            <Text style={styles.title}>{getReportCategoryInfo(report.category).label}</Text>
            <StatusBadge status={report.status} />
          </View>
          <Text style={styles.text}>{report.description}</Text>
          <Text style={styles.meta}>Address: {report.address}, {report.community}</Text>
          <Text style={styles.meta}>Observed: {formatDateTime(report.observed_at)}</Text>
          {report.resolution_notes ? <Text style={styles.meta}>Notes: {report.resolution_notes}</Text> : null}
        </View>

        <SignedPhoto bucket="report-photos" path={report.photo_path} label="Photo" />

        <Button mode="outlined" icon="navigation" onPress={() => { void Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${destination}`); }} textColor={colors.secondary} style={styles.btn}>Navigate</Button>

        {report.status === 'assigned' && (
          <Button mode="contained" onPress={() => { void updateStatus('in_progress'); }} loading={acting} disabled={acting} buttonColor={colors.primary} style={styles.btn} contentStyle={styles.btnContent}>Start Work</Button>
        )}
        {report.status === 'in_progress' && (
          <View style={styles.card}>
            <TextInput label="How was it resolved?" value={notes} onChangeText={setNotes} mode="outlined" multiline numberOfLines={3} outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
            <Button mode="contained" onPress={() => { void updateStatus('resolved'); }} loading={acting} disabled={acting || !notes.trim()} buttonColor={colors.primary} style={styles.btn} contentStyle={styles.btnContent}>Mark Resolved</Button>
          </View>
        )}
      </ScrollView>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={3000}>{snack}</Snackbar>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  content: { padding: spacing.md, paddingBottom: 48 },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.md, ...shadows.card },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  title: { fontFamily: fonts.subtitle, fontSize: 17, color: colors.text, flex: 1 },
  text: { fontFamily: fonts.body, fontSize: 14, color: colors.text, marginBottom: spacing.sm },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginBottom: 2 },
  input: { backgroundColor: '#FFF', marginBottom: spacing.md },
  btn: { borderColor: colors.secondary, borderRadius: radii.md, marginBottom: spacing.md },
  btnContent: { height: 52 },
});
