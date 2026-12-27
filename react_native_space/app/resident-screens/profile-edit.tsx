import React, { useState } from 'react';
import { View, StyleSheet, ScrollView, Pressable } from 'react-native';
import { TextInput, Button, Snackbar, Menu } from 'react-native-paper';
import { Stack, router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { supabase } from '../../src/lib/supabase';
import { COMMUNITIES, PHONE_ERROR, isValidPhone, normalizePhone } from '../../src/lib/utils';
import { colors, radii, spacing } from '../../constants/theme';

export default function ProfileEdit() {
  const { profile, refreshProfile } = useAuth();
  const [form, setForm] = useState({ full_name: profile?.full_name ?? '', phone: profile?.phone ?? '', address: profile?.address ?? '', community: profile?.community ?? 'Tarkwa' });
  const [loading, setLoading] = useState(false);
  const [snack, setSnack] = useState('');
  const [menuVisible, setMenuVisible] = useState(false);
  const update = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));
  const save = async () => {
    if (!form.full_name.trim()) { setSnack('Name is required.'); return; }
    if (!isValidPhone(form.phone)) { setSnack(PHONE_ERROR); return; }
    setLoading(true);
    const { error } = await supabase.from('profiles').update({ full_name: form.full_name.trim(), phone: normalizePhone(form.phone), address: form.address, community: form.community }).eq('id', profile?.id ?? '');
    setLoading(false);
    if (error) { setSnack(error.message); return; }
    await refreshProfile();
    setSnack('Profile updated'); setTimeout(() => router.back(), 1000);
  };
  return (
    <>
      <Stack.Screen options={{ title: 'Edit Profile' }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md }}>
        <TextInput label="Full name" value={form.full_name} onChangeText={v => update('full_name', v)} mode="outlined" outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
        <TextInput label="Phone" value={form.phone} onChangeText={v => update('phone', v)} mode="outlined" keyboardType="phone-pad" outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
        <TextInput label="Address" value={form.address} onChangeText={v => update('address', v)} mode="outlined" outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
        <Menu visible={menuVisible} onDismiss={() => setMenuVisible(false)} anchor={<Pressable onPress={() => setMenuVisible(true)}><TextInput label="Community" value={form.community} mode="outlined" editable={false} right={<TextInput.Icon icon="chevron-down" />} outlineColor={colors.border} style={styles.input} outlineStyle={{ borderRadius: radii.md }} /></Pressable>}>
          {COMMUNITIES.map(c => <Menu.Item key={c} onPress={() => { update('community', c); setMenuVisible(false); }} title={c} />)}
        </Menu>
        <Button mode="contained" onPress={save} loading={loading} disabled={loading} buttonColor={colors.primary} style={styles.btn} contentStyle={{ height: 52 }}>Save</Button>
      </ScrollView>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={2000}>{snack}</Snackbar>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  input: { marginBottom: spacing.md, backgroundColor: '#FFF' },
  btn: { borderRadius: radii.md, marginTop: spacing.sm },
});
