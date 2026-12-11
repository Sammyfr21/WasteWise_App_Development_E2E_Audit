import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Image } from 'react-native';
import { Button, Snackbar, Dialog, Portal, TextInput as PaperInput, Menu } from 'react-native-paper';
import { Stack, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../../src/lib/supabase';
import StatusBadge from '../../../src/components/StatusBadge';
import LoadingState from '../../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import { formatDateTime, getReportCategoryInfo, formatStatus } from '../../../src/lib/utils';
import type { EnvironmentalReport, StatusHistoryEntry, ReportStatus } from '../../../src/types';

const STATUS_ACTIONS: { from: ReportStatus[]; to: ReportStatus; label: string }[] = [
  { from: ['submitted'], to: 'under_review', label: 'Start Review' },
  { from: ['submitted', 'under_review'], to: 'assigned', label: 'Assign Personnel' },
  { from: ['assigned'], to: 'in_progress', label: 'Mark In Progress' },
  { from: ['in_progress', 'assigned'], to: 'resolved', label: 'Mark Resolved' },
  { from: ['submitted', 'under_review'], to: 'rejected', label: 'Reject' },
];

export default function AdminReportDetail() {
  const { id = '' } = useLocalSearchParams();
  const [report, setReport] = useState<any>(null);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [snack, setSnack] = useState('');
  const [dialog, setDialog] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [collectors, setCollectors] = useState<any[]>([]);
  const [selectedCollector, setSelectedCollector] = useState('');
  const [collectorMenu, setCollectorMenu] = useState(false);
  const [acting, setActing] = useState(false);
  const [photoUrl, setPhotoUrl] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    const { data } = await supabase.from('environmental_reports')
      .select('*, reporter:profiles!user_id(full_name, phone, email), assignee:profiles!assigned_to(full_name, phone)')
      .eq('id', id).single();
    setReport(data);
    if (data?.photo_path) {
      const { data: url } = await supabase.storage.from('report-photos').createSignedUrl(data.photo_path, 3600);
      setPhotoUrl(url?.signedUrl ?? null);
    }
    const { data: h } = await supabase.from('report_status_history')
      .select('*, changed_by_profile:profiles!changed_by(full_name)').eq('report_id', id).order('created_at');
    setHistory((h as any) ?? []);
    const { data: c } = await supabase.from('profiles').select('id, full_name').eq('role', 'collector').eq('is_active', true);
    setCollectors(c ?? []);
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  const updateStatus = async (newStatus: ReportStatus) => {
    setActing(true);
    const updates: any = { status: newStatus, updated_at: new Date().toISOString() };
    if (newStatus === 'assigned' && selectedCollector) updates.assigned_to = selectedCollector;
    if (newStatus === 'resolved') { updates.resolution_notes = note; updates.resolved_at = new Date().toISOString(); }
    const { error } = await supabase.from('environmental_reports').update(updates).eq('id', id);
    // The reports_status_change database trigger writes report_status_history
    // and sends notifications. Do not insert a second history row here.
    setActing(false);
    if (error) { setSnack(error.message); return; }
    setDialog(null); setNote(''); setSnack('Status updated'); fetchData();
  };

  if (loading) return <><Stack.Screen options={{ title: 'Report' }} /><LoadingState /></>;
  if (!report) return <><Stack.Screen options={{ title: 'Report' }} /><Text style={{ padding: 24 }}>Not found</Text></>;

  const actions = STATUS_ACTIONS.filter(a => a.from.includes(report?.status));

  return (
    <>
      <Stack.Screen options={{ title: report?.report_reference ?? 'Report' }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }}>
        <View style={styles.card}>
          <View style={styles.row}><Text style={styles.ref}>{report?.report_reference}</Text><StatusBadge status={report?.status ?? 'submitted'} /></View>
          <Text style={styles.detail}>Category: {getReportCategoryInfo(report?.category)?.label}</Text>
          <Text style={styles.detail}>Reporter: {report?.reporter?.full_name} ({report?.reporter?.phone})</Text>
          <Text style={styles.detail}>Location: {report?.address}, {report?.community}</Text>
          {report?.latitude ? <Text style={styles.detail}>GPS: {Number(report.latitude).toFixed(5)}, {Number(report.longitude).toFixed(5)}</Text> : null}
          <Text style={styles.detail}>Observed: {formatDateTime(report?.observed_at)}</Text>
          <Text style={styles.detail}>Submitted: {formatDateTime(report?.created_at)}</Text>
          {report?.assignee?.full_name ? <Text style={styles.detail}>Assigned to: {report.assignee.full_name} ({report.assignee.phone})</Text> : null}
          {report?.resolution_notes ? <Text style={styles.detail}>Resolution: {report.resolution_notes}</Text> : null}
        </View>

        <Text style={styles.sectionLabel}>Description</Text>
        <View style={styles.card}><Text style={styles.desc}>{report?.description ?? '—'}</Text></View>

        {photoUrl ? (
          <>
            <Text style={styles.sectionLabel}>Photo</Text>
            <Image source={{ uri: photoUrl }} style={styles.photo} resizeMode="cover" />
          </>
        ) : null}

        {actions.length > 0 ? (
          <>
            <Text style={styles.sectionLabel}>Actions</Text>
            <View style={styles.actionsRow}>
              {actions.map(a => (
                <Button key={a.to} mode={a.to === 'rejected' ? 'outlined' : 'contained'} onPress={() => setDialog(a.to)}
                  buttonColor={a.to === 'rejected' ? undefined : colors.primary}
                  textColor={a.to === 'rejected' ? colors.error : '#FFF'}
                  style={styles.actionBtn} loading={acting} disabled={acting}>{a.label}</Button>
              ))}
            </View>
          </>
        ) : null}

        <Text style={styles.sectionLabel}>Status History</Text>
        {(history?.length ?? 0) === 0 ? <Text style={styles.detail}>No history yet</Text> : null}
        {history.map(h => (
          <View key={h?.id} style={styles.historyRow}>
            <View style={styles.historyDot} />
            <View style={{ flex: 1 }}>
              <Text style={styles.historyStatus}>{formatStatus(h?.status)}</Text>
              {h?.note ? <Text style={styles.historyNote}>{h.note}</Text> : null}
              <Text style={styles.historyTime}>{h?.changed_by_profile?.full_name ?? 'System'} • {formatDateTime(h?.created_at)}</Text>
            </View>
          </View>
        ))}
      </ScrollView>

      <Portal>
        <Dialog visible={dialog === 'assigned'} onDismiss={() => setDialog(null)}>
          <Dialog.Title>Assign Personnel</Dialog.Title>
          <Dialog.Content>
            <Menu visible={collectorMenu} onDismiss={() => setCollectorMenu(false)}
              anchor={<Button mode="outlined" onPress={() => setCollectorMenu(true)}>{collectors.find(c => c?.id === selectedCollector)?.full_name ?? 'Select collector'}</Button>}>
              {collectors.map(c => <Menu.Item key={c?.id} title={c?.full_name} onPress={() => { setSelectedCollector(c?.id); setCollectorMenu(false); }} />)}
            </Menu>
            <PaperInput label="Note (optional)" value={note} onChangeText={setNote} style={{ marginTop: 12 }} mode="outlined" />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDialog(null)}>Cancel</Button>
            <Button onPress={() => updateStatus('assigned')} loading={acting} disabled={!selectedCollector || acting}>Assign</Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={dialog === 'resolved'} onDismiss={() => setDialog(null)}>
          <Dialog.Title>Mark Resolved</Dialog.Title>
          <Dialog.Content>
            <PaperInput label="Resolution notes" value={note} onChangeText={setNote} multiline numberOfLines={3} mode="outlined" />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDialog(null)}>Cancel</Button>
            <Button onPress={() => updateStatus('resolved')} loading={acting} disabled={!note.trim() || acting}>Resolve</Button>
          </Dialog.Actions>
        </Dialog>

        <Dialog visible={dialog === 'rejected'} onDismiss={() => setDialog(null)}>
          <Dialog.Title>Reject Report</Dialog.Title>
          <Dialog.Content>
            <PaperInput label="Reason" value={note} onChangeText={setNote} multiline numberOfLines={3} mode="outlined" />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDialog(null)}>Cancel</Button>
            <Button onPress={() => updateStatus('rejected')} loading={acting} disabled={!note.trim() || acting} textColor={colors.error}>Reject</Button>
          </Dialog.Actions>
        </Dialog>

        {['under_review', 'in_progress'].includes(dialog ?? '') ? (
          <Dialog visible onDismiss={() => setDialog(null)}>
            <Dialog.Title>{formatStatus(dialog ?? '')}</Dialog.Title>
            <Dialog.Content>
              <PaperInput label="Note (optional)" value={note} onChangeText={setNote} mode="outlined" />
            </Dialog.Content>
            <Dialog.Actions>
              <Button onPress={() => setDialog(null)}>Cancel</Button>
              <Button onPress={() => updateStatus(dialog as ReportStatus)} loading={acting} disabled={acting}>Confirm</Button>
            </Dialog.Actions>
          </Dialog>
        ) : null}
      </Portal>

      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={3000}>{snack}</Snackbar>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.md, ...shadows.card },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: spacing.sm },
  ref: { fontFamily: fonts.title, fontSize: 18, color: colors.primary },
  detail: { fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary, marginBottom: 4 },
  desc: { fontFamily: fonts.body, fontSize: 14, color: colors.text, lineHeight: 22 },
  sectionLabel: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: spacing.sm, marginTop: spacing.sm },
  photo: { width: '100%', height: 240, borderRadius: radii.lg, backgroundColor: colors.skeleton, marginBottom: spacing.md },
  actionsRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.sm, marginBottom: spacing.md },
  actionBtn: { borderRadius: radii.md },
  historyRow: { flexDirection: 'row', alignItems: 'flex-start', paddingVertical: 8, borderBottomWidth: 1, borderBottomColor: colors.border },
  historyDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginRight: 12, marginTop: 5 },
  historyStatus: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.text },
  historyNote: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary },
  historyTime: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary },
});
