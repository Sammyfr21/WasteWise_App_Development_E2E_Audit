import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Button, Snackbar } from 'react-native-paper';
import { Stack, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../../src/lib/supabase';
import LoadingState from '../../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import type { Profile } from '../../../src/types';

export default function CollectorDetail() {
  const { id = '' } = useLocalSearchParams();
  const [user, setUser] = useState<Profile | null>(null);
  const [loading, setLoading] = useState(true);
  const [snack, setSnack] = useState('');
  useEffect(() => { supabase.from('profiles').select('*').eq('id', id).single().then(({ data }) => { setUser(data as any); setLoading(false); }); }, [id]);
  if (loading) return <><Stack.Screen options={{ title: 'Collector' }} /><LoadingState /></>;
  if (!user) return <><Stack.Screen options={{ title: 'Collector' }} /><Text style={{ padding: 24 }}>Not found</Text></>;
  const toggleActive = async () => {
    const { error } = await supabase.rpc('admin_set_active', { p_user_id: id, p_active: !user.is_active });
    if (error) { setSnack(error.message); return; }
    setSnack(user.is_active ? 'Deactivated' : 'Activated');
    supabase.from('profiles').select('*').eq('id', id).single().then(({ data }) => setUser(data as any));
  };
  return (
    <>
      <Stack.Screen options={{ title: user.full_name }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md }}>
        <View style={styles.card}>
          <Text style={styles.label}>Name</Text><Text style={styles.value}>{user.full_name}</Text>
          <Text style={styles.label}>Phone</Text><Text style={styles.value}>{user.phone}</Text>
          <Text style={styles.label}>Email</Text><Text style={styles.value}>{user.email}</Text>
          <Text style={styles.label}>Community</Text><Text style={styles.value}>{user.community}</Text>
          <Text style={styles.label}>Status</Text><Text style={styles.value}>{user.is_active ? 'Active' : 'Inactive'}</Text>
        </View>
        <Button mode={user.is_active ? 'outlined' : 'contained'} onPress={toggleActive} textColor={user.is_active ? colors.error : '#FFF'} buttonColor={user.is_active ? undefined : colors.primary} style={styles.btn}>{user.is_active ? 'Deactivate' : 'Activate'}</Button>
      </ScrollView>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={2000}>{snack}</Snackbar>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, ...shadows.card, marginBottom: spacing.md },
  label: { fontFamily: fonts.caption, fontSize: 12, color: colors.textSecondary, marginTop: 8 },
  value: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  btn: { borderRadius: radii.md, borderColor: colors.error },
});
