import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Button, Snackbar, Dialog, Portal } from 'react-native-paper';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useFocusRefresh } from '../../../src/hooks/useFocusRefresh';
import { supabase } from '../../../src/lib/supabase';
import LoadingState from '../../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import type { Profile } from '../../../src/types';

export default function UserDetail() {
  const { id = '' } = useLocalSearchParams();
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [snack, setSnack] = useState('');
  const [confirmDialog, setConfirmDialog] = useState<'suspend' | 'activate' | 'collector' | null>(null);
  const [acting, setActing] = useState(false);

  const fetch_ = useCallback(async () => {
    const { data } = await supabase.from('profiles').select('*').eq('id', id).single();
    setUser(data as any); setLoading(false);
  }, [id]);
  useFocusRefresh(fetch_);

  const handleAction = async () => {
    setActing(true);
    const { error } = confirmDialog === 'collector'
      ? await supabase.rpc('admin_set_role', { p_user_id: id, p_role: 'collector' })
      : await supabase.rpc('admin_set_active', { p_user_id: id, p_active: confirmDialog === 'activate' });
    setActing(false); setConfirmDialog(null);
    if (error) { setSnack(error.message); return; }
    setSnack('Done'); fetch_();
  };

  if (loading) return <><Stack.Screen options={{ title: 'User' }} /><LoadingState /></>;
  if (!user) return <><Stack.Screen options={{ title: 'User' }} /><Text style={{ padding: 24 }}>Not found</Text></>;

  return (
    <>
      <Stack.Screen options={{ title: user.full_name }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md }}>
        <View style={styles.card}>
          <Text style={styles.label}>Name</Text><Text style={styles.value}>{user.full_name}</Text>
          <Text style={styles.label}>Email</Text><Text style={styles.value}>{user.email}</Text>
          <Text style={styles.label}>Phone</Text><Text style={styles.value}>{user.phone}</Text>
          <Text style={styles.label}>Community</Text><Text style={styles.value}>{user.community}</Text>
          <Text style={styles.label}>Role</Text><Text style={styles.value}>{user.role}</Text>
          <Text style={styles.label}>Status</Text><Text style={styles.value}>{user.is_active ? 'Active' : 'Suspended'}</Text>
        </View>
        <View style={styles.actions}>
          {user.is_active ? <Button mode="outlined" onPress={() => setConfirmDialog('suspend')} textColor={colors.error} style={styles.btn}>Suspend</Button>
            : <Button mode="contained" onPress={() => setConfirmDialog('activate')} buttonColor={colors.primary} style={styles.btn}>Activate</Button>}
          {user.role === 'resident' && <Button mode="outlined" onPress={() => setConfirmDialog('collector')} textColor={colors.secondary} style={styles.btn}>Make Collector</Button>}
        </View>
      </ScrollView>
      <Portal>
        <Dialog visible={!!confirmDialog} onDismiss={() => setConfirmDialog(null)}>
          <Dialog.Title>Confirm</Dialog.Title>
          <Dialog.Content><Text>Are you sure?</Text></Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setConfirmDialog(null)}>Cancel</Button>
            <Button onPress={handleAction} loading={acting} disabled={acting}>Confirm</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={2000}>{snack}</Snackbar>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, ...shadows.card },
  label: { fontFamily: fonts.caption, fontSize: 12, color: colors.textSecondary, marginTop: 8 },
  value: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  actions: { marginTop: spacing.md, gap: spacing.sm },
  btn: { borderRadius: radii.md },
});
