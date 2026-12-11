import React, { useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { TextInput, Button, Snackbar } from 'react-native-paper';
import { Stack, router } from 'expo-router';
import { supabase } from '../src/lib/supabase';
import { colors, fonts, spacing, radii } from '../constants/theme';

export default function ChangePassword() {
  const [pw, setPw] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [snack, setSnack] = useState('');
  const submit = async () => {
    if (pw.length < 8) { setSnack('Min 8 characters.'); return; }
    if (pw !== confirm) { setSnack('Passwords do not match.'); return; }
    setLoading(true);
    const { error } = await supabase.auth.updateUser({ password: pw });
    setLoading(false);
    if (error) { setSnack(error.message); return; }
    setSnack('Password updated!'); setTimeout(() => router.back(), 1500);
  };
  return (
    <>
      <Stack.Screen options={{ title: 'Change Password', headerShown: true, headerTintColor: colors.primary }} />
      <View style={styles.root}>
        <TextInput label="New password" value={pw} onChangeText={setPw} mode="outlined" secureTextEntry outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
        <TextInput label="Confirm password" value={confirm} onChangeText={setConfirm} mode="outlined" secureTextEntry outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
        <Button mode="contained" onPress={submit} loading={loading} disabled={loading} buttonColor={colors.primary} style={styles.btn} contentStyle={{ height: 52 }}>Update Password</Button>
      </View>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={2000}>{snack}</Snackbar>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background, padding: spacing.lg },
  input: { marginBottom: spacing.md, backgroundColor: '#FFF' },
  btn: { borderRadius: radii.md },
});
