import React, { useEffect, useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, RefreshControl } from 'react-native';
import { TextInput as PaperInput, Button, Snackbar, Chip } from 'react-native-paper';
import { Stack } from 'expo-router';
import { supabase } from '../../src/lib/supabase';
import LoadingState from '../../src/components/LoadingState';
import EmptyState from '../../src/components/EmptyState';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';
import { relativeTime } from '../../src/lib/utils';
import type { UserRole } from '../../src/types';

const AUDIENCES: { label: string; value: string }[] = [
  { label: 'All Users', value: 'all' },
  { label: 'Residents', value: 'resident' },
  { label: 'Collectors', value: 'collector' },
  { label: 'Admins', value: 'admin' },
];

export default function AdminAnnouncements() {
  const [title, setTitle] = useState('');
  const [message, setMessage] = useState('');
  const [audience, setAudience] = useState('all');
  const [sending, setSending] = useState(false);
  const [snack, setSnack] = useState('');
  const [history, setHistory] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetchHistory = useCallback(async () => {
    const { data } = await supabase.from('notifications')
      .select('*').eq('notification_type', 'announcement').order('created_at', { ascending: false }).limit(50);
    // Deduplicate by title+created_at (announcements are inserted per user)
    const seen = new Set<string>();
    const unique: any[] = [];
    (data ?? []).forEach((n: any) => {
      const key = `${n?.title}|${n?.created_at}`;
      if (!seen.has(key)) { seen.add(key); unique.push(n); }
    });
    setHistory(unique); setLoading(false);
  }, []);

  useEffect(() => { fetchHistory(); }, [fetchHistory]);

  const send = async () => {
    if (!title.trim() || !message.trim()) { setSnack('Title and message are required'); return; }
    setSending(true);
    // Get target users
    let q = supabase.from('profiles').select('id').eq('is_active', true);
    if (audience !== 'all') q = q.eq('role', audience);
    const { data: users } = await q;
    const recipients = users ?? [];
    if (recipients.length === 0) { setSending(false); setSnack('No recipients found'); return; }

    const notifications = recipients.map((u: any) => ({
      user_id: u?.id, title: title.trim(), message: message.trim(),
      notification_type: 'announcement' as const, is_read: false,
    }));
    const { error } = await supabase.from('notifications').insert(notifications);
    setSending(false);
    if (error) { setSnack(error.message); return; }
    setSnack(`Announcement sent to ${recipients.length} user(s)`);
    setTitle(''); setMessage(''); fetchHistory();
  };

  if (loading) return <><Stack.Screen options={{ title: 'Announcements' }} /><LoadingState /></>;

  return (
    <>
      <Stack.Screen options={{ title: 'Announcements' }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchHistory().then(() => setRefreshing(false)); }} colors={[colors.primary]} />}>

        <View style={styles.composeCard}>
          <Text style={styles.composeTitle}>New Announcement</Text>
          <PaperInput label="Title" value={title} onChangeText={setTitle} mode="outlined" style={styles.input} />
          <PaperInput label="Message" value={message} onChangeText={setMessage} mode="outlined" multiline numberOfLines={4} style={styles.input} />
          <Text style={styles.label}>Target Audience</Text>
          <View style={styles.chipRow}>
            {AUDIENCES.map(a => <Chip key={a.value} selected={audience === a.value} onPress={() => setAudience(a.value)} style={styles.chip}>{a.label}</Chip>)}
          </View>
          <Button mode="contained" onPress={send} loading={sending} disabled={sending || !title.trim() || !message.trim()}
            buttonColor={colors.primary} style={styles.sendBtn} icon="send">Send Announcement</Button>
        </View>

        <Text style={styles.sectionLabel}>Previous Announcements</Text>
        {(history?.length ?? 0) === 0 ? (
          <EmptyState icon="volume-high" title="No Announcements" description="Compose your first announcement above." />
        ) : (
          history.map((n, i) => (
            <View key={i} style={styles.historyCard}>
              <Text style={styles.historyTitle}>{n?.title}</Text>
              <Text style={styles.historyMsg}>{n?.message}</Text>
              <Text style={styles.historyTime}>{relativeTime(n?.created_at)}</Text>
            </View>
          ))
        )}
      </ScrollView>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  composeCard: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.lg, ...shadows.card },
  composeTitle: { fontFamily: fonts.title, fontSize: 18, color: colors.primary, marginBottom: spacing.md },
  input: { marginBottom: spacing.sm, backgroundColor: colors.surface },
  label: { fontFamily: fonts.subtitle, fontSize: 13, color: colors.textSecondary, marginBottom: spacing.xs },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: spacing.xs, marginBottom: spacing.md },
  chip: { marginBottom: 4 },
  sendBtn: { borderRadius: radii.md, marginTop: spacing.sm },
  sectionLabel: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: spacing.sm },
  historyCard: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.sm, ...shadows.card },
  historyTitle: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: colors.text },
  historyMsg: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginVertical: 4 },
  historyTime: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary },
});
