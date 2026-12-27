import React, { useState } from 'react';
import { View, Text, StyleSheet, KeyboardAvoidingView, Platform } from 'react-native';
import { TextInput, Button } from 'react-native-paper';
import { router } from 'expo-router';
import * as Linking from 'expo-linking';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { supabase } from '../../src/lib/supabase';
import { colors, fonts, spacing, radii } from '../../constants/theme';

export default function ForgotPassword() {
  const insets = useSafeAreaInsets();
  const [email, setEmail] = useState('');
  const [loading, setLoading] = useState(false);
  const [sent, setSent] = useState(false);
  const [error, setError] = useState('');

  const handleSend = async () => {
    if (!email.includes('@')) { setError('Enter a valid email.'); return; }
    setLoading(true); setError('');
    const redirectTo = Linking.createURL('/auth/reset-password');
    const { error: e } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo });
    setLoading(false);
    if (e) { setError(e.message); return; }
    setSent(true);
  };

  if (sent) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <Text style={styles.title}>Check your email</Text>
        <Text style={styles.body}>We sent a password reset link to {email}</Text>
        <Button mode="contained" onPress={() => router.replace('/auth/login')} buttonColor={colors.primary} style={styles.btn}>Back to Login</Button>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <View style={[styles.container, { paddingTop: insets.top + 60 }]}>
        <Text style={styles.title}>Forgot Password</Text>
        <Text style={styles.body}>Enter your email and we'll send a reset link.</Text>
        <TextInput label="Email" value={email} onChangeText={setEmail} mode="outlined" autoCapitalize="none" keyboardType="email-address" outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <Button mode="contained" onPress={handleSend} loading={loading} disabled={loading} buttonColor={colors.primary} style={styles.btn} contentStyle={styles.btnContent}>Send Reset Link</Button>
        <Button onPress={() => router.back()} textColor={colors.textSecondary}>Back to Login</Button>
      </View>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#FFF' },
  container: { flex: 1, padding: spacing.lg },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl, backgroundColor: '#FFF' },
  title: { fontFamily: fonts.title, fontSize: 22, color: colors.text, marginBottom: spacing.sm },
  body: { fontFamily: fonts.body, fontSize: 15, color: colors.textSecondary, marginBottom: spacing.lg },
  input: { marginBottom: spacing.md, backgroundColor: '#FFF' },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.error, marginBottom: spacing.sm },
  btn: { borderRadius: radii.md, marginBottom: spacing.md },
  btnContent: { height: 52 },
});
