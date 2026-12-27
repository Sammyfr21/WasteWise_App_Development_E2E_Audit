import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Linking, RefreshControl } from 'react-native';
import { Button, Snackbar, Dialog, Portal, TextInput as PaperInput } from 'react-native-paper';
import { Stack, useLocalSearchParams } from 'expo-router';
import Ionicons from '@react-native-vector-icons/ionicons';
import * as ImagePicker from 'expo-image-picker';
import { useFocusRefresh } from '../../../src/hooks/useFocusRefresh';
import { supabase } from '../../../src/lib/supabase';
import { uploadImageFromUri } from '../../../src/lib/storage';
import SignedPhoto from '../../../src/components/SignedPhoto';
import StatusBadge from '../../../src/components/StatusBadge';
import LoadingState from '../../../src/components/LoadingState';
import ErrorState from '../../../src/components/ErrorState';
import { getRequestContacts, type RequestContact } from '../../../src/lib/requestContacts';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import { formatStatus, formatDate, formatDateTime, getWasteCategoryInfo, getTimeSlotInfo, REQUEST_STEPS } from '../../../src/lib/utils';
import type { WasteCollectionRequest, StatusHistoryEntry } from '../../../src/types';

export default function JobDetail() {
  const { id: routeId } = useLocalSearchParams();
  const id = Array.isArray(routeId) ? routeId[0] ?? '' : routeId ?? '';
  const [req, setReq] = useState<WasteCollectionRequest | null>(null);
  const [customer, setCustomer] = useState<RequestContact | null>(null);
  const [history, setHistory] = useState<StatusHistoryEntry[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [acting, setActing] = useState(false);
  const [snack, setSnack] = useState('');
  const [noteDialog, setNoteDialog] = useState(false);
  const [noteText, setNoteText] = useState('');
  const [isProblem, setIsProblem] = useState(false);
  const [refreshing, setRefreshing] = useState(false);

  const fetchData = useCallback(async () => {
    if (!id) return;
    const { data, error: e } = await supabase.from('waste_collection_requests')
      .select('*').eq('id', id).single();
    if (e) { setError(e.message); setLoading(false); return; }
    setReq(data as WasteCollectionRequest);
    try {
      const contacts = await getRequestContacts([id]);
      setCustomer(contacts.get(id) ?? null);
    } catch (contactError) {
      setError(contactError instanceof Error ? contactError.message : 'Could not load customer contact details.');
      setLoading(false);
      return;
    }
    const { data: h } = await supabase.from('collection_status_history')
      .select('*, changed_by_profile:profiles!changed_by(full_name)').eq('request_id', id).order('created_at');
    setHistory((h as any) ?? []);
    setLoading(false);
  }, [id]);

  useFocusRefresh(fetchData);
  const onRefresh = useCallback(async () => { setRefreshing(true); await fetchData(); setRefreshing(false); }, [fetchData]);

  const doAction = async (action: string) => {
    if (acting) return;
    setActing(true);
    try {
      let photoPath: string | undefined;
      if (action === 'collected') {
        // iOS refuses to open the camera unless permission was requested first.
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          throw new Error('Camera access is needed for the proof photo. Allow it in your phone settings, then try again.');
        }
        const result = await ImagePicker.launchCameraAsync({ quality: 0.7 });
        if (result.canceled) return;
        const photoUri = result.assets?.[0]?.uri;
        if (!photoUri) throw new Error('A proof photo is required before marking this job collected.');

        const { data: userData, error: userError } = await supabase.auth.getUser();
        if (userError) throw userError;
        const uid = userData.user?.id;
        if (!uid) throw new Error('Your session has expired. Please sign in again.');
        photoPath = await uploadImageFromUri('collection-photos', `${uid}/${Date.now()}.jpg`, photoUri);
      }

      const { error: actionError } = await supabase.rpc('collector_update_status', {
        p_request_id: id,
        p_action: action,
        ...(photoPath ? { p_photo_path: photoPath } : {}),
      });
      if (actionError) throw actionError;
      setSnack('Status updated');
      await fetchData();
    } catch (error) {
      setSnack(error instanceof Error ? error.message : 'Could not update this job. Please try again.');
    } finally {
      setActing(false);
    }
  };

  const addNote = async () => {
    const trimmedNote = noteText.trim();
    if (!trimmedNote || acting) return;
    setActing(true);
    try {
      const { error } = await supabase.rpc('collector_add_note', {
        p_request_id: id,
        p_note: trimmedNote,
        p_is_problem: isProblem,
      });
      if (error) throw error;
      setNoteDialog(false);
      setNoteText('');
      setSnack(isProblem ? 'Problem reported' : 'Note added');
      await fetchData();
      setIsProblem(false);
    } catch (error) {
      setSnack(error instanceof Error ? error.message : 'Could not save your note. Please try again.');
    } finally {
      setActing(false);
    }
  };

  if (loading) return <><Stack.Screen options={{ title: 'Job' }} /><LoadingState /></>;
  if (error || !req) return <><Stack.Screen options={{ title: 'Job' }} /><ErrorState message={error} onRetry={fetchData} /></>;

  const cat = getWasteCategoryInfo(req.waste_category);
  const slotInfo = getTimeSlotInfo(req.preferred_time_slot);
  const accepted = !!req.accepted_at;

  let nextAction: { label: string; action: string } | null = null;
  if (req.status === 'assigned' && !accepted) nextAction = { label: 'Accept Job', action: 'accept' };
  else if (req.status === 'assigned' && accepted) nextAction = { label: 'Mark On the Way', action: 'on_the_way' };
  else if (req.status === 'on_the_way') nextAction = { label: 'Collection Started', action: 'start' };
  else if (req.status === 'in_progress') nextAction = { label: 'Mark Collected', action: 'collected' };
  else if (req.status === 'collected') nextAction = { label: 'Mark Completed', action: 'complete' };

  return (
    <>
      <Stack.Screen options={{ title: req.request_reference }} />
      <ScrollView style={styles.root} contentContainerStyle={{ paddingBottom: 100 }} refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { onRefresh(); }} colors={[colors.primary]} />}>
        {/* Customer */}
        <View style={styles.card}>
          <Text style={styles.sLabel}>Customer</Text>
          <View style={styles.custRow}>
            <View style={styles.custAvatar}><Text style={styles.custInit}>{customer?.full_name?.charAt(0)}</Text></View>
            <View style={{ flex: 1 }}>
              <Text style={styles.custName}>{customer?.full_name}</Text>
              <Text style={styles.custPhone}>{customer?.phone}</Text>
            </View>
            <Pressable onPress={() => customer?.phone && Linking.openURL(`tel:${customer.phone}`)} style={styles.callBtn}>
              <Ionicons name="call" size={20} color={colors.secondary} />
            </Pressable>
          </View>
        </View>

        {/* Waste info */}
        <View style={styles.card}>
          <View style={styles.row}><Text style={styles.sLabel}>{cat.label}</Text><StatusBadge status={req.status} /></View>
          <Text style={styles.detail}><Text style={styles.detailBold}>Bags: </Text>{req.quantity}</Text>
          <Text style={styles.detail}><Text style={styles.detailBold}>Address: </Text>{req.address}</Text>
          <Text style={styles.detail}><Text style={styles.detailBold}>Date: </Text>{formatDate(req.preferred_date)} • {slotInfo?.range}</Text>
          {req.waste_description ? <Text style={styles.detail}>{req.waste_description}</Text> : null}
          {req.additional_instructions ? <Text style={styles.detail}><Text style={styles.detailBold}>Instructions: </Text>{req.additional_instructions}</Text> : null}
        </View>

        {(req.photo_path || req.collection_photo_path) && (
          <View style={styles.photos}>
            <SignedPhoto bucket="request-photos" path={req.photo_path} label="Customer Photo" />
            <SignedPhoto bucket="collection-photos" path={req.collection_photo_path} label="Proof of Collection" />
          </View>
        )}

        {/* Navigate */}
        {req.latitude && req.longitude && (
          <Button mode="outlined" icon="navigation" onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${req.latitude},${req.longitude}`)} textColor={colors.secondary} style={[styles.navBtn, { marginHorizontal: spacing.md }]}>Navigate</Button>
        )}

        {/* Status history */}
        <View style={styles.card}>
          <Text style={styles.sLabel}>Status History</Text>
          {history.map(h => (
            <View key={h.id} style={styles.histRow}>
              <View style={styles.histDot} />
              <View style={{ flex: 1 }}>
                <Text style={styles.histStatus}>{formatStatus(h.status)}{h.is_problem ? ' ⚠️' : ''}</Text>
                {h.note && <Text style={styles.histNote}>{h.note}</Text>}
                <Text style={styles.histTime}>{h?.changed_by_profile?.full_name ?? 'System'} • {formatDateTime(h.created_at)}</Text>
              </View>
            </View>
          ))}
        </View>

        <View style={{ paddingHorizontal: spacing.md, gap: spacing.sm }}>
          <Button mode="outlined" onPress={() => { setIsProblem(false); setNoteDialog(true); }} textColor={colors.secondary} style={styles.secondaryBtn}>Add Note</Button>
          <Button mode="outlined" onPress={() => { setIsProblem(true); setNoteDialog(true); }} textColor={colors.warning} style={[styles.secondaryBtn, { borderColor: colors.warning }]}>Report Problem</Button>
        </View>
      </ScrollView>

      {/* Sticky action */}
      {nextAction && (
        <View style={styles.stickyBar}>
          <Button mode="contained" onPress={() => doAction(nextAction!.action)} loading={acting} disabled={acting} buttonColor={colors.primary} style={styles.actionBtn} contentStyle={{ height: 52 }}>{nextAction.label}</Button>
        </View>
      )}

      <Portal>
        <Dialog visible={noteDialog} onDismiss={() => setNoteDialog(false)}>
          <Dialog.Title>{isProblem ? 'Report Problem' : 'Add Note'}</Dialog.Title>
          <Dialog.Content>
            <PaperInput label="Note" value={noteText} onChangeText={setNoteText} mode="outlined" multiline outlineColor={colors.border} outlineStyle={{ borderRadius: radii.md }} />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setNoteDialog(false)}>Cancel</Button>
            <Button onPress={addNote} loading={acting} disabled={acting || !noteText.trim()} textColor={isProblem ? colors.warning : colors.primary}>Submit</Button>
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
  sLabel: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: spacing.sm },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  custRow: { flexDirection: 'row', alignItems: 'center' },
  custAvatar: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.accent, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  custInit: { fontFamily: fonts.title, fontSize: 18, color: '#FFF' },
  custName: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  custPhone: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
  callBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: colors.tint, justifyContent: 'center', alignItems: 'center' },
  detail: { fontFamily: fonts.body, fontSize: 14, color: colors.text, marginBottom: 4 },
  detailBold: { fontFamily: fonts.bodyMedium },
  navBtn: { borderColor: colors.secondary, borderRadius: radii.md, marginTop: spacing.md },
  histRow: { flexDirection: 'row', alignItems: 'flex-start', marginBottom: 10 },
  histDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary, marginTop: 6, marginRight: 12 },
  histStatus: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text },
  histNote: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
  histTime: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary },
  secondaryBtn: { borderColor: colors.secondary, borderRadius: radii.md },
  stickyBar: { position: 'absolute', bottom: 0, left: 0, right: 0, backgroundColor: colors.surface, padding: spacing.md, borderTopWidth: 1, borderTopColor: colors.border },
  actionBtn: { borderRadius: radii.md },
});
