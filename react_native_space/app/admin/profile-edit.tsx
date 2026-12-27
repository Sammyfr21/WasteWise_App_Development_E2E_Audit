import React, { useState } from 'react';
import { View, StyleSheet, ScrollView } from 'react-native';
import { TextInput as PaperInput, Button, Snackbar } from 'react-native-paper';
import { Stack, router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { supabase } from '../../src/lib/supabase';
import { PHONE_ERROR, isValidPhone, normalizePhone } from '../../src/lib/utils';
import { colors, fonts, spacing, radii } from '../../constants/theme';

export default function AdminProfileEdit() {
  const { profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [phone, setPhone] = useState(profile?.phone ?? '');
  const [address, setAddress] = useState(profile?.address ?? '');
  const [saving, setSaving] = useState(false);
  const [snack, setSnack] = useState('');

  const save = async () => {
    if (!fullName.trim()) { setSnack('Name is required'); return; }
    if (phone.trim() && !isValidPhone(phone)) { setSnack(PHONE_ERROR); return; }
    setSaving(true);
    const { error } = await supabase.from('profiles').update({
      full_name: fullName.trim(), phone: normalizePhone(phone), address: address.trim(),
      updated_at: new Date().toISOString(),
    }).eq('id', profile?.id);
    setSaving(false);
    if (error) { setSnack(error.message); return; }
    await refreshProfile?.();
    setSnack('Profile updated');
    setTimeout(() => router.back(), 800);
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Edit Profile' }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }}>
        <PaperInput label="Full Name" value={fullName} onChangeText={setFullName} mode="outlined" style={styles.input} />
        <PaperInput label="Phone" value={phone} onChangeText={setPhone} mode="outlined" keyboardType="phone-pad" style={styles.input} />
        <PaperInput label="Address" value={address} onChangeText={setAddress} mode="outlined" style={styles.input} />
        <PaperInput label="Email" value={profile?.email ?? ''} mode="outlined" disabled style={styles.input} />
        <PaperInput label="Community" value={profile?.community ?? ''} mode="outlined" disabled style={styles.input} />

        <Button mode="contained" onPress={save} loading={saving} disabled={saving} buttonColor={colors.primary} style={styles.saveBtn}>Save Changes</Button>
      </ScrollView>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={3000}>{snack}</Snackbar>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  input: { marginBottom: spacing.sm, backgroundColor: colors.surface },
  saveBtn: { borderRadius: radii.md, marginTop: spacing.lg },
});
