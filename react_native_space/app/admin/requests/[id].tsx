import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Button, Snackbar, Dialog, Portal, TextInput as PaperInput } from 'react-native-paper';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useFocusRefresh } from '../../../src/hooks/useFocusRefresh';
import { supabase } from '../../../src/lib/supabase';
import SignedPhoto from '../../../src/components/SignedPhoto';
import StatusBadge from '../../../src/components/StatusBadge';
import LoadingState from '../../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import { formatStatus, formatDate, formatDateTime, getWasteCategoryInfo, getTimeSlotInfo } from '../../../src/lib/utils';
import type { WasteCollectionRequest, StatusHistoryEntry, Profile } from '../../../src/types';

export default function AdminRequestDetail() {
  const { id = '' } = useLocalSearchParams();
  const [req, setReq] = useState<any>(null);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [snack, setSnack] = useState('');
  const [dialog, setDialog] = useState<string | null>(null);
  const [inputVal, setInputVal] = useState('');
  const [collectors, setCollectors] = useState<any[]>([]);
  const [acting, setActing] = useState(false);

  const fetchData = useCallback(async () => {
    const { data } = await supabase.from('waste_collection_requests')
      .select('*, customer:profiles!user_id(full_name, phone, email), collector_profile:profiles!collector_id(full_name, phone), payment:payments(id, amount, payment_status), feedback(rating, comment)').eq('id', id).single();
    setReq(data);
    const { data: h } = await supabase.from('collection_status_history').select('*, changed_by_profile:profiles!changed_by(full_name)').eq('request_id', id).order('created_at');
    setHistory((h as any) ?? []);
    setLoading(false);
  }, [id]);

  useFocusRefresh(fetchData);

  const fetchCollectors = async () => {
    const { data } = await supabase.from('profiles').select('id, full_name').eq('role', 'collector').eq('is_active', true);
    setCollectors(data ?? []);
  };

  const doRpc = async (rpc: string, params: any) => {
    setActing(true);
    const { error } = await supabase.rpc(rpc, params);
    setActing(false);
    if (error) { setSnack(error.message); return; }
    setDialog(null); setInputVal(''); setSnack('Done'); fetchData();
  };

  if (loading) return <><Stack.Screen options={{ title: 'Request' }} /><LoadingState /></>;
  if (!req) return <><Stack.Screen options={{ title: 'Request' }} /><Text style={{ padding: 24 }}>Not found</Text></>;

  return (
    <>
      <Stack.Screen options={{ title: req.request_reference }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }}>
        <View style={styles.card}>
          <View style={styles.row}><Text style={styles.ref}>{req.request_reference}</Text><StatusBadge status={req.status} /></View>
          <Text style={styles.detail}>Customer: {req.customer?.full_name} ({req.customer?.phone})</Text>
          <Text style={styles.detail}>Category: {getWasteCategoryInfo(req.waste_category)?.label}</Text>
          <Text style={styles.detail}>Bags: {req.quantity}</Text>
          <Text style={styles.detail}>Address: {req.address}</Text>
          <Text style={styles.detail}>Date: {formatDate(req.preferred_date)} • {getTimeSlotInfo(req.preferred_time_slot)?.range}</Text>
          {req.collector_profile && <Text style={styles.detail}>Collector: {req.collector_profile.full_name}</Text>}
          {req.payment && <Text style={styles.detail}>Payment: GHS {Number(req.payment?.amount ?? 0).toFixed(2)} ({req.payment?.payment_status})</Text>}
        </View>

        <SignedPhoto bucket="request-photos" path={req.photo_path} label="Request Photo" />
        <SignedPhoto bucket="collection-photos" path={req.collection_photo_path} label="Proof of Collection" />

        <View style={styles.card}>
          <Text style={styles.sLabel}>History</Text>
          {history.map(h => (
            <View key={h.id} style={styles.histRow}>
              <View style={styles.histDot} />
              <View style={{ flex: 1 }}>
                <Text style={styles.histStatus}>{formatStatus(h.status)}</Text>
                {h.note && <Text style={styles.histNote}>{h.note}</Text>}
                <Text style={styles.histTime}>{h?.changed_by_profile?.full_name ?? 'System'} • {formatDateTime(h.created_at)}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={styles.actions}>
          {req.status === 'pending' && <>
            <Button mode="contained" onPress={() => setDialog('approve')} buttonColor={colors.primary} style={styles.btn}>Approve</Button>
            <Button mode="outlined" onPress={() => setDialog('reject')} textColor={colors.error} style={[styles.btn, { borderColor: colors.error }]}>Reject</Button>
          </>}
          {['approved', 'assigned'].includes(req.status) && <Button mode="contained" onPress={() => { setDialog('assign'); fetchCollectors(); }} buttonColor={colors.secondary} style={styles.btn}>Assign Collector</Button>}
          {!['completed', 'cancelled', 'rejected'].includes(req.status) && <Button mode="outlined" onPress={() => setDialog('cancel')} textColor={colors.error} style={[styles.btn, { borderColor: colors.error }]}>Cancel</Button>}
        </View>
      </ScrollView>

      <Portal>
        <Dialog visible={dialog === 'approve'} onDismiss={() => setDialog(null)}>
          <Dialog.Title>Approve Request</Dialog.Title>
          <Dialog.Content><PaperInput label="Estimated time (optional)" value={inputVal} onChangeText={setInputVal} mode="outlined" outlineColor={colors.border} outlineStyle={{ borderRadius: radii.md }} /></Dialog.Content>
          <Dialog.Actions><Button onPress={() => setDialog(null)}>Cancel</Button><Button onPress={() => doRpc('admin_approve_request', { p_request_id: id, p_estimated_time: inputVal || null })} loading={acting}>Approve</Button></Dialog.Actions>
        </Dialog>
        <Dialog visible={dialog === 'reject'} onDismiss={() => setDialog(null)}>
          <Dialog.Title>Reject Request</Dialog.Title>
          <Dialog.Content><PaperInput label="Reason (required)" value={inputVal} onChangeText={setInputVal} mode="outlined" outlineColor={colors.border} outlineStyle={{ borderRadius: radii.md }} /></Dialog.Content>
          <Dialog.Actions><Button onPress={() => setDialog(null)}>Cancel</Button><Button onPress={() => { if (!inputVal.trim()) { setSnack('Reason required'); return; } doRpc('admin_reject_request', { p_request_id: id, p_reason: inputVal }); }} loading={acting} textColor={colors.error}>Reject</Button></Dialog.Actions>
        </Dialog>
        <Dialog visible={dialog === 'assign'} onDismiss={() => setDialog(null)}>
          <Dialog.Title>Assign Collector</Dialog.Title>
          <Dialog.Content>
            {collectors.map(c => <Button key={c.id} onPress={() => doRpc('admin_assign_collector', { p_request_id: id, p_collector_id: c.id })}>{c.full_name}</Button>)}
          </Dialog.Content>
          <Dialog.Actions><Button onPress={() => setDialog(null)}>Cancel</Button></Dialog.Actions>
        </Dialog>
        <Dialog visible={dialog === 'cancel'} onDismiss={() => setDialog(null)}>
          <Dialog.Title>Cancel Request?</Dialog.Title>
          <Dialog.Content><PaperInput label="Reason" value={inputVal} onChangeText={setInputVal} mode="outlined" outlineColor={colors.border} outlineStyle={{ borderRadius: radii.md }} /></Dialog.Content>
          <Dialog.Actions><Button onPress={() => setDialog(null)}>No</Button><Button onPress={() => doRpc('cancel_request', { p_request_id: id, p_reason: inputVal || null })} loading={acting} textColor={colors.error}>Cancel</Button></Dialog.Actions>
        </Dialog>
      </Portal>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={3000}>{snack}</Snackbar>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.md, ...shadows.card },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 },
  ref: { fontFamily: fonts.bodySemiBold, fontSize: 18, color: colors.text, letterSpacing: 0.5 },
  detail: { fontFamily: fonts.body, fontSize: 14, color: colors.text, marginBottom: 4 },
  sLabel: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: spacing.sm },
  histRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  histDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 6, marginRight: 12 },
  histStatus: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text },
  histNote: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
  histTime: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary },
  actions: { gap: spacing.sm },
  btn: { borderRadius: radii.md },
});
