import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Linking, RefreshControl } from 'react-native';
import { Button, Snackbar, Dialog, Portal, TextInput as PaperInput } from 'react-native-paper';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import Ionicons from '@react-native-vector-icons/ionicons';
import { useAuth } from '../../../../src/context/AuthContext';
import { useFocusRefresh } from '../../../../src/hooks/useFocusRefresh';
import { supabase } from '../../../../src/lib/supabase';
import SignedPhoto from '../../../../src/components/SignedPhoto';
import StatusBadge from '../../../../src/components/StatusBadge';
import LoadingState from '../../../../src/components/LoadingState';
import ErrorState from '../../../../src/components/ErrorState';
import { getRequestContacts, type RequestContact } from '../../../../src/lib/requestContacts';
import { colors, fonts, spacing, radii, shadows } from '../../../../constants/theme';
import { REQUEST_STEPS, formatStatus, formatDate, formatDateTime, getWasteCategoryInfo, getTimeSlotInfo } from '../../../../src/lib/utils';
import type { WasteCollectionRequest, StatusHistoryEntry } from '../../../../src/types';

export default function RequestDetail() {
  const { id: routeId } = useLocalSearchParams();
  const id = Array.isArray(routeId) ? routeId[0] ?? '' : routeId ?? '';
  const { session } = useAuth();
  const [req, setReq] = useState<WasteCollectionRequest | null>(null);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [cancelDialog, setCancelDialog] = useState(false);
  const [cancelReason, setCancelReason] = useState('');
  const [cancelling, setCancelling] = useState(false);
  const [snack, setSnack] = useState('');
  const [refreshing, setRefreshing] = useState(false);
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState('');
  const [submittingFeedback, setSubmittingFeedback] = useState(false);

  const fetchData = useCallback(async () => {
    if (!id) return;
    const { data, error: e } = await supabase.from('waste_collection_requests')
      .select('*, payment:payments(id, amount, payment_status), feedback(rating, comment)')
      .eq('id', id).single();
    if (e) { setError(e.message); setLoading(false); return; }
    let contacts = new Map<string, RequestContact>();
    try {
      if (data.collector_id) contacts = await getRequestContacts([id]);
    } catch (contactError) {
      setError(contactError instanceof Error ? contactError.message : 'Could not load collector contact details.');
      setLoading(false);
      return;
    }
    setReq({
      ...data,
      collector: contacts.get(id) ?? null,
    } as WasteCollectionRequest);
    const { data: h } = await supabase.from('collection_status_history')
      .select('*, changed_by_profile:profiles!changed_by(full_name)').eq('request_id', id).order('created_at');
    setHistory((h as StatusHistoryEntry[] | null) ?? []);
    setLoading(false);
  }, [id]);

  useFocusRefresh(fetchData);

  const onRefresh = useCallback(async () => { setRefreshing(true); await fetchData(); setRefreshing(false); }, [fetchData]);

  const handleCancel = async () => {
    setCancelling(true);
    const { error: e } = await supabase.rpc('cancel_request', { p_request_id: id, p_reason: cancelReason || null });
    setCancelling(false);
    if (e) { setSnack(e.message); return; }
    setCancelDialog(false);
    setSnack('Request cancelled');
    fetchData();
  };

  const submitFeedback = async () => {
    if (rating < 1) return;
    setSubmittingFeedback(true);
    const { error: e } = await supabase.from('feedback').insert({ user_id: session?.user?.id, request_id: id, rating, comment: comment || null });
    setSubmittingFeedback(false);
    if (e) { setSnack(e.message); return; }
    setSnack('Thank you for your feedback!');
    fetchData();
  };

  if (loading) return <><Stack.Screen options={{ title: 'Request' }} /><LoadingState /></>;
  if (error || !req) return <><Stack.Screen options={{ title: 'Request' }} /><ErrorState message={error} onRetry={fetchData} /></>;

  const cat = getWasteCategoryInfo(req.waste_category);
  const slotInfo = getTimeSlotInfo(req.preferred_time_slot);
  const isCancelled = req.status === 'cancelled' || req.status === 'rejected';
  const canCancel = ['pending', 'approved'].includes(req.status);
  const canReschedule = ['pending', 'approved', 'assigned'].includes(req.status);
  const feedbackGiven = Array.isArray(req.feedback) ? (req.feedback as any[]).length > 0 : !!req.feedback;
  const stepIdx = REQUEST_STEPS.indexOf(req.status as any);

  return (
    <>
      <Stack.Screen options={{ title: req.request_reference }} />
      <ScrollView style={styles.root} contentContainerStyle={{ paddingBottom: 48 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { onRefresh(); }} colors={[colors.primary]} />}>
        {/* Header card */}
        <View style={styles.card}>
          <Text style={styles.ref}>{req.request_reference}</Text>
          <View style={styles.row}><StatusBadge status={req.status} /></View>
          <Text style={styles.meta}>{cat.label} • {formatDate(req.created_at)}</Text>
        </View>

        {/* Stepper */}
        {!isCancelled ? (
          <View style={styles.card}>
            <Text style={styles.sLabel}>Progress</Text>
            {REQUEST_STEPS.map((s, i) => (
              <View key={s} style={styles.stepRow}>
                <View style={[styles.stepCircle, i < stepIdx ? styles.stepDone : i === stepIdx ? styles.stepCurrent : styles.stepFuture]}>
                  {i < stepIdx ? <Ionicons name="checkmark" size={14} color="#FFF" /> : i === stepIdx ? <View style={styles.stepPulse} /> : null}
                </View>
                {i < REQUEST_STEPS.length - 1 && <View style={[styles.stepLine, i < stepIdx ? styles.stepLineDone : {}]} />}
                <Text style={[styles.stepLabel, i <= stepIdx ? { color: colors.text } : { color: colors.textSecondary }]}>{formatStatus(s)}</Text>
              </View>
            ))}
          </View>
        ) : (
          <View style={[styles.card, { backgroundColor: isCancelled && req.status === 'rejected' ? '#FFEBEE' : '#F5F5F5' }]}>
            <Text style={styles.cancelTitle}>{req.status === 'rejected' ? 'Rejected' : 'Cancelled'}</Text>
            {req.rejection_reason && <Text style={styles.cancelReason}>{req.rejection_reason}</Text>}
            {req.cancellation_reason && <Text style={styles.cancelReason}>{req.cancellation_reason}</Text>}
          </View>
        )}

        {/* Details */}
        <View style={styles.card}>
          <Text style={styles.sLabel}>Details</Text>
          <Text style={styles.detail}><Text style={styles.detailLabel}>Address: </Text>{req.address}</Text>
          <Text style={styles.detail}><Text style={styles.detailLabel}>Date: </Text>{formatDate(req.preferred_date)}</Text>
          <Text style={styles.detail}><Text style={styles.detailLabel}>Time: </Text>{slotInfo?.range}</Text>
          <Text style={styles.detail}><Text style={styles.detailLabel}>Quantity: </Text>{req.quantity} bag{req.quantity > 1 ? 's' : ''}</Text>
          {req.waste_description ? <Text style={styles.detail}><Text style={styles.detailLabel}>Description: </Text>{req.waste_description}</Text> : null}
          {req.additional_instructions ? <Text style={styles.detail}><Text style={styles.detailLabel}>Instructions: </Text>{req.additional_instructions}</Text> : null}
        </View>

        {(req.photo_path || req.collection_photo_path) && (
          <View style={styles.photos}>
            <SignedPhoto bucket="request-photos" path={req.photo_path} label="Your Photo" />
            <SignedPhoto bucket="collection-photos" path={req.collection_photo_path} label="Proof of Collection" />
          </View>
        )}

        {/* Collector */}
        {req.collector && (
          <View style={styles.card}>
            <Text style={styles.sLabel}>Collector</Text>
            <View style={styles.collectorRow}>
              <View style={styles.collectorAvatar}><Text style={styles.collectorInit}>{req.collector.full_name?.charAt(0)}</Text></View>
              <View style={{ flex: 1 }}>
                <Text style={styles.collectorName}>{req.collector.full_name}</Text>
                <Text style={styles.collectorPhone}>{req.collector.phone}</Text>
              </View>
              <Pressable onPress={() => Linking.openURL(`tel:${req.collector?.phone}`)} style={styles.callBtn}>
                <Ionicons name="call" size={20} color={colors.secondary} />
              </Pressable>
            </View>
          </View>
        )}

        {/* Payment */}
        {req.payment && (
          <Pressable style={styles.card} onPress={() => router.push(`/resident-screens/payments/${(req.payment as any)?.id}`)}>
            <View style={styles.row}>
              <Text style={styles.sLabel}>Payment</Text>
              <StatusBadge status={(req.payment as any)?.payment_status ?? 'unpaid'} />
            </View>
            <Text style={styles.payAmount}>GHS {Number((req.payment as any)?.amount ?? 0).toFixed(2)}</Text>
          </Pressable>
        )}

        {/* Status history */}
        <View style={styles.card}>
          <Text style={styles.sLabel}>Status History</Text>
          {history.map(h => (
            <View key={h.id} style={styles.historyRow}>
              <View style={styles.historyDot} />
              <View style={{ flex: 1 }}>
                <Text style={styles.historyStatus}>{formatStatus(h.status)}</Text>
                {h.note ? <Text style={styles.historyNote}>{h.note}</Text> : null}
                <Text style={styles.historyTime}>{h?.changed_by_profile?.full_name ?? 'System'} • {formatDateTime(h.created_at)}</Text>
              </View>
            </View>
          ))}
        </View>

        {/* Feedback */}
        {req.status === 'completed' && !feedbackGiven && (
          <View style={styles.card}>
            <Text style={styles.sLabel}>Rate your experience</Text>
            <View style={styles.starsRow}>
              {[1,2,3,4,5].map(s => <Pressable key={s} onPress={() => setRating(s)}><Ionicons name={s <= rating ? 'star' : 'star-outline'} size={32} color={colors.accent} /></Pressable>)}
            </View>
            <PaperInput label="Comment (optional)" value={comment} onChangeText={setComment} mode="outlined" outlineColor={colors.border} style={{ marginBottom: 8, backgroundColor: '#FFF' }} outlineStyle={{ borderRadius: radii.md }} />
            <Button mode="contained" onPress={submitFeedback} loading={submittingFeedback} disabled={rating < 1} buttonColor={colors.primary}>Submit</Button>
          </View>
        )}

        {/* Actions */}
        {!isCancelled && (
          <View style={styles.actions}>
            {canReschedule && <Button mode="outlined" onPress={() => router.push(`/resident-screens/request/${id}/reschedule`)} textColor={colors.secondary} style={styles.actionBtn}>Reschedule</Button>}
            {canCancel && <Button mode="outlined" onPress={() => setCancelDialog(true)} textColor={colors.error} style={[styles.actionBtn, { borderColor: colors.error }]}>Cancel Request</Button>}
          </View>
        )}
      </ScrollView>

      <Portal>
        <Dialog visible={cancelDialog} onDismiss={() => setCancelDialog(false)}>
          <Dialog.Title>Cancel Request?</Dialog.Title>
          <Dialog.Content>
            <PaperInput label="Reason (optional)" value={cancelReason} onChangeText={setCancelReason} mode="outlined" outlineColor={colors.border} outlineStyle={{ borderRadius: radii.md }} />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setCancelDialog(false)}>No</Button>
            <Button onPress={handleCancel} loading={cancelling} textColor={colors.error}>Yes, Cancel</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={3000}>{snack}</Snackbar>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginHorizontal: spacing.md, marginTop: spacing.md, ...shadows.card },
  photos: { marginHorizontal: spacing.md, marginTop: spacing.md, marginBottom: -spacing.md },
  ref: { fontFamily: fonts.bodySemiBold, fontSize: 18, color: colors.text, letterSpacing: 0.5, marginBottom: 4 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  meta: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginTop: 4 },
  sLabel: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: spacing.sm },
  stepRow: { flexDirection: 'row', alignItems: 'center', marginBottom: 4 },
  stepCircle: { width: 28, height: 28, borderRadius: 14, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  stepDone: { backgroundColor: colors.primary },
  stepCurrent: { borderWidth: 2, borderColor: colors.accent },
  stepPulse: { width: 12, height: 12, borderRadius: 6, backgroundColor: colors.accent },
  stepFuture: { backgroundColor: '#E0E0E0' },
  stepLine: { position: 'absolute', left: 13, top: 28, width: 2, height: 8, backgroundColor: '#E0E0E0' },
  stepLineDone: { backgroundColor: colors.primary },
  stepLabel: { fontFamily: fonts.body, fontSize: 14 },
  cancelTitle: { fontFamily: fonts.title, fontSize: 18, color: colors.error, marginBottom: 4 },
  cancelReason: { fontFamily: fonts.body, fontSize: 14, color: colors.text },
  detail: { fontFamily: fonts.body, fontSize: 14, color: colors.text, marginBottom: 4 },
  detailLabel: { fontFamily: fonts.bodyMedium },
  collectorRow: { flexDirection: 'row', alignItems: 'center' },
  collectorAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  collectorInit: { fontFamily: fonts.title, fontSize: 18, color: '#FFF' },
  collectorName: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  collectorPhone: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
  callBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.tint, justifyContent: 'center', alignItems: 'center' },
  payAmount: { fontFamily: fonts.subtitle, fontSize: 18, color: colors.text },
  historyRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 12 },
  historyDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 6, marginRight: 12 },
  historyStatus: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text },
  historyNote: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
  historyTime: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary },
  starsRow: { flexDirection: 'row', gap: 8, marginBottom: 12 },
  actions: { padding: spacing.md, gap: spacing.sm },
  actionBtn: { borderRadius: radii.md },
});
