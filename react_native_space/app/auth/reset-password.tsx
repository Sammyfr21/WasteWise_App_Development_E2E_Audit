import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet } from 'react-native';
import { TextInput, Button, Snackbar } from 'react-native-paper';
import { router } from 'expo-router';
import { useLinkingURL } from 'expo-linking';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../../src/lib/supabase';
import { openRecoverySession } from '../../src/lib/recovery';
import LoadingState from '../../src/components/LoadingState';
import { colors, fonts, spacing, radii } from '../../constants/theme';

export default function ResetPassword() {
  const insets = useSafeAreaInsets();
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [done, setDone] = useState(false);
  const [checking, setChecking] = useState(true);
  const [linkError, setLinkError] = useState<string | null>(null);
  const url = useLinkingURL();

  useEffect(() => {
    let active = true;
    setChecking(true);
    openRecoverySession(url).then(message => {
      if (!active) return;
      setLinkError(message);
      setChecking(false);
    });
    return () => { active = false; };
  }, [url]);

  const handleReset = async () => {
    if (password.length < 8) { setError('Password must be at least 8 characters.'); return; }
    if (password !== confirm) { setError('Passwords do not match.'); return; }
    setLoading(true); setError('');
    const { error: e } = await supabase.auth.updateUser({ password });
    setLoading(false);
    if (e) { setError(e.message); return; }
    setDone(true);
    await supabase.auth.signOut();
    setTimeout(() => router.replace('/auth/login'), 2000);
  };

  if (checking) return <LoadingState />;
  if (linkError) {
    return (
      <View style={[styles.container, { paddingTop: insets.top + 60 }]}>
        <Text style={styles.title}>Reset Password</Text>
        <Text style={styles.error}>{linkError}</Text>
        <Button mode="contained" onPress={() => router.replace('/auth/forgot-password')} buttonColor={colors.primary} style={styles.btn} contentStyle={styles.btnContent}>Request New Link</Button>
      </View>
    );
  }

  return (
    <View style={[styles.container, { paddingTop: insets.top + 60 }]}>
      <Text style={styles.title}>Reset Password</Text>
      <TextInput label="New password" value={password} onChangeText={setPassword} mode="outlined" secureTextEntry outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
      <TextInput label="Confirm password" value={confirm} onChangeText={setConfirm} mode="outlined" secureTextEntry outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
      {error ? <Text style={styles.error}>{error}</Text> : null}
      <Button mode="contained" onPress={handleReset} loading={loading} disabled={loading || done} buttonColor={colors.primary} style={styles.btn} contentStyle={styles.btnContent}>Update Password</Button>
      <Snackbar visible={done} onDismiss={() => {}} duration={2000}>Password updated! Redirecting to login...</Snackbar>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, padding: spacing.lg, backgroundColor: '#FFF' },
  title: { fontFamily: fonts.title, fontSize: 22, color: colors.text, marginBottom: spacing.lg },
  input: { marginBottom: spacing.md, backgroundColor: '#FFF' },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.error, marginBottom: spacing.sm },
  btn: { borderRadius: radii.md },
  btnContent: { height: 52 },
});
