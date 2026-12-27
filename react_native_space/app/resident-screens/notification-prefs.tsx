import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView } from 'react-native';
import { Switch, Button, Snackbar } from 'react-native-paper';
import { Stack } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { supabase } from '../../src/lib/supabase';
import { colors, fonts, spacing, radii } from '../../constants/theme';

export default function NotificationPrefs() {
  const { profile, refreshProfile } = useAuth();
  const prefs = profile?.notification_prefs ?? { request: true, report: true, payment: true };
  const [request, setRequest] = useState(prefs.request !== false);
  const [report, setReport] = useState(prefs.report !== false);
  const [payment, setPayment] = useState(prefs.payment !== false);
  const [loading, setLoading] = useState(false);
  const [snack, setSnack] = useState('');
  const save = async () => {
    setLoading(true);
    const { error } = await supabase.from('profiles').update({ notification_prefs: { request, report, payment } }).eq('id', profile?.id ?? '');
    if (!error) await refreshProfile();
    setLoading(false);
    if (error) { setSnack(error.message); return; }
    setSnack('Preferences saved');
  };
  return (
    <>
      <Stack.Screen options={{ title: 'Notification Preferences' }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md }}>
        <Row label="Request updates" value={request} onChange={setRequest} />
        <Row label="Report updates" value={report} onChange={setReport} />
        <Row label="Payment reminders" value={payment} onChange={setPayment} />
        <Text style={styles.note}>Announcements are always delivered.</Text>
        <Button mode="contained" onPress={save} loading={loading} buttonColor={colors.primary} style={styles.btn} contentStyle={{ height: 52 }}>Save</Button>
      </ScrollView>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={2000}>{snack}</Snackbar>
    </>
  );
}

function Row({ label, value, onChange }: { label: string; value: boolean; onChange: (v: boolean) => void }) {
  return <View style={rs.row}><Text style={rs.label}>{label}</Text><Switch value={value} onValueChange={onChange} color={colors.primary} /></View>;
}
const rs = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingVertical: 14, borderBottomWidth: 1, borderBottomColor: colors.border },
  label: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
});
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  note: { fontFamily: fonts.caption, fontSize: 12, color: colors.textSecondary, marginTop: spacing.md },
  btn: { borderRadius: radii.md, marginTop: spacing.lg },
});
