import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, KeyboardAvoidingView, Platform, Pressable } from 'react-native';
import { TextInput, Button, Snackbar, SegmentedButtons } from 'react-native-paper';
import { router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../../src/context/AuthContext';
import { COMMUNITIES } from '../../src/lib/utils';
import { colors, fonts, spacing, radii } from '../../constants/theme';
import { Menu } from 'react-native-paper';

export default function Register() {
  const { signUp } = useAuth();
  const insets = useSafeAreaInsets();
  const [form, setForm] = useState({ full_name: '', email: '', phone: '', password: '', confirmPw: '', address: '', community: 'Tarkwa', account_type: 'household' });
  const [showPw, setShowPw] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [success, setSuccess] = useState(false);
  const [menuVisible, setMenuVisible] = useState(false);

  const update = (k: string, v: string) => setForm(f => ({ ...f, [k]: v }));

  const phoneRegex = /^(\+233|0)[0-9]{9}$/;
  const isValid = form.full_name.length >= 2 && form.email.includes('@') && phoneRegex.test(form.phone) && form.password.length >= 8 && form.password === form.confirmPw && form.address.length > 0;

  const handleSubmit = async () => {
    if (!isValid) { setError('Please check all fields.'); return; }
    setLoading(true); setError('');
    const res = await signUp({ email: form.email, password: form.password, full_name: form.full_name, phone: form.phone, address: form.address, community: form.community, account_type: form.account_type });
    setLoading(false);
    if (res.error) { setError(res.error); return; }
    if (res.needsConfirmation) { setSuccess(true); return; }
  };

  if (success) {
    return (
      <View style={[styles.center, { paddingTop: insets.top }]}>
        <View style={styles.successCircle}><Text style={styles.successIcon}>✉</Text></View>
        <Text style={styles.successTitle}>Check your email</Text>
        <Text style={styles.successBody}>We sent a confirmation link to {form.email}</Text>
        <Button mode="contained" onPress={() => router.replace('/auth/login')} buttonColor={colors.primary} style={styles.btn}>Back to Login</Button>
      </View>
    );
  }

  return (
    <KeyboardAvoidingView style={styles.flex} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView style={styles.flex} contentContainerStyle={[styles.scroll, { paddingTop: insets.top }]} keyboardShouldPersistTaps="handled">
        <View style={styles.hero}>
          <Text style={styles.heroTitle}>Create Account</Text>
          <Text style={styles.heroSub}>Join WasteWise today</Text>
        </View>
        <View style={styles.form}>
          <TextInput label="Full name" value={form.full_name} onChangeText={v => update('full_name', v)} mode="outlined" outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
          <TextInput label="Email" value={form.email} onChangeText={v => update('email', v)} mode="outlined" autoCapitalize="none" keyboardType="email-address" outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
          <TextInput label="Phone (+233 or 0...)" value={form.phone} onChangeText={v => update('phone', v)} mode="outlined" keyboardType="phone-pad" outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
          <TextInput label="Password (min 8 chars)" value={form.password} onChangeText={v => update('password', v)} mode="outlined" secureTextEntry={!showPw} right={<TextInput.Icon icon={showPw ? 'eye-off' : 'eye'} onPress={() => setShowPw(!showPw)} />} outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
          <TextInput label="Confirm password" value={form.confirmPw} onChangeText={v => update('confirmPw', v)} mode="outlined" secureTextEntry outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
          <TextInput label="Residential address" value={form.address} onChangeText={v => update('address', v)} mode="outlined" outlineColor={colors.border} activeOutlineColor={colors.secondary} style={styles.input} outlineStyle={{ borderRadius: radii.md }} />
          <Menu visible={menuVisible} onDismiss={() => setMenuVisible(false)} anchor={<Pressable onPress={() => setMenuVisible(true)}><TextInput label="Community" value={form.community} mode="outlined" editable={false} right={<TextInput.Icon icon="chevron-down" />} outlineColor={colors.border} style={styles.input} outlineStyle={{ borderRadius: radii.md }} /></Pressable>}>
            {COMMUNITIES.map(c => <Menu.Item key={c} onPress={() => { update('community', c); setMenuVisible(false); }} title={c} />)}
          </Menu>
          <Text style={styles.label}>Account type</Text>
          <SegmentedButtons value={form.account_type} onValueChange={v => update('account_type', v)} buttons={[{ value: 'household', label: 'Household' }, { value: 'business', label: 'Business' }]} style={styles.seg} />
          {error ? <Text style={styles.error}>{error}</Text> : null}
          <Button mode="contained" onPress={handleSubmit} loading={loading} disabled={loading || !isValid} buttonColor={colors.primary} style={styles.btn} contentStyle={styles.btnContent}>Create Account</Button>
          <Pressable onPress={() => router.back()} style={styles.link}>
            <Text style={styles.linkText}>Already have an account? <Text style={styles.linkBold}>Log in</Text></Text>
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
  label: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.textSecondary, marginBottom: spacing.sm },
  seg: { marginBottom: spacing.md },
  error: { fontFamily: fonts.body, fontSize: 13, color: colors.error, marginBottom: spacing.sm },
  btn: { borderRadius: radii.md, marginTop: spacing.sm },
  btnContent: { height: 52 },
  link: { marginTop: spacing.lg, alignItems: 'center', marginBottom: spacing.xl },
  linkText: { fontFamily: fonts.body, fontSize: 15, color: colors.textSecondary },
  linkBold: { fontFamily: fonts.bodySemiBold, color: colors.primary },
  center: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: spacing.xl, backgroundColor: '#FFF' },
  successCircle: { width: 80, height: 80, borderRadius: 40, backgroundColor: colors.tint, justifyContent: 'center', alignItems: 'center', marginBottom: spacing.lg },
  successIcon: { fontSize: 36 },
  successTitle: { fontFamily: fonts.title, fontSize: 22, color: colors.text, marginBottom: spacing.sm },
  successBody: { fontFamily: fonts.body, fontSize: 15, color: colors.textSecondary, textAlign: 'center', marginBottom: spacing.xl },
});
