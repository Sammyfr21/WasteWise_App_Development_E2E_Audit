import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Pressable } from 'react-native';
import { TextInput, Button, Snackbar } from 'react-native-paper';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import { colors, fonts, spacing, radii } from '../../constants/theme';

export default function Login() {
  const { signIn } = useAuth();
  const insets = useSafeAreaInsets();
  const [identifier, setIdentifier] = useState('');
  const [password, setPassword] = useState('');
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    if (!identifier.trim() || !password) { setError('Please fill in all fields.'); return; }
    setLoading(true); setError('');
    const err = await signIn(identifier.trim(), password);
    setLoading(false);
    if (err) setError(err);
  };

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView style={styles.flex} contentContainerStyle={[styles.scroll, { paddingTop: insets.top }]} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Welcome back</Text>
          <Text style={styles.heroSub}>Sign in to WasteWise</Text>
        </View>
        <View style={styles.form}>
          <TextInput label="Email or phone number" value={identifier} onChangeText={setIdentifier} mode="outlined" outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} autoCapitalize="none" keyboardType="email-address" outlineStyle={{ borderRadius: radii.md }} />
          <TextInput label="Password" value={password} onChangeText={setPassword} mode="outlined" secureTextEntry={!showPw} outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} right={<TextInput.Icon icon={showPw ? 'eye-off' : 'eye'} onPress={() => setShowPw(!showPw)} />} outlineStyle={{ borderRadius: radii.md }} />
          <Pressable onPress={() => router.push('/auth/forgot-password')}><Text style={styles.forgot}>Forgot password?</Text></Pressable>
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button mode="contained" onPress={handleLogin} loading={loading} disabled={loading} buttonColor={colors.primary} style={styles.btn} contentStyle={styles.btnContent}>Log In</Button>
          <Pressable onPress={() => router.push('/auth/register')} style={styles.link}>
            <Text style={styles.linkText}>New to WasteWise? <Text style={styles.linkBold}>Create account</Text></Text>
          </Pressable>
        </View>
      </ScrollView>
      <Snackbar visible={!!error} onDismiss={() => setError('')} duration={3000}>{error}</Snackbar>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  flex: { flex: 1, backgroundColor: '#FFF' },
  scroll: { flexGrow: 1 },
  hero: { backgroundColor: colors.primary, paddingHorizontal: spacing.lg, paddingTop: 60, paddingBottom: 48, borderBottomLeftRadius: radii.xl, borderBottomRightRadius: radii.xl },
  heroTitle: { fontFamily: fonts.display, fontSize: 28, color: '#FFF', marginBottom: 4 },
  heroSub: { fontFamily: fonts.body, fontSize: 15, color: 'rgba(255,255,255,0.8)' },
  form: { padding: spacing.lg, marginTop: -16 },
  input: { marginBottom: spacing.md, backgroundColor: '#FFF' },
  forgot: { fontFamily: fonts.bodySemiBold, fontSize: 14, color: colors.secondary, textAlign: 'right', marginBottom: spacing.md },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.error, marginBottom: spacing.sm },
  btn: { borderRadius: radii.md, marginTop: spacing.sm },
  btnContent: { height: 52 },
  link: { marginTop: spacing.lg, alignItems: 'center' },
  linkText: { fontFamily: fonts.body, fontSize: 15, color: colors.textSecondary },
  linkBold: { fontFamily: fonts.bodySemiBold, color: colors.primary },
});
