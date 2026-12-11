import React, { useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { Button, Snackbar } from 'react-native-paper';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { supabase } from '../../../../src/lib/supabase';
import { colors, fonts, spacing, radii } from '../../../../constants/theme';
import { TIME_SLOTS } from '../../../../src/lib/utils';
import type { TimeSlot } from '../../../../src/types';

export default function Reschedule() {
  const { id = '' } = useLocalSearchParams();
  const [selectedDate, setSelectedDate] = useState('');
  const [slot, setSlot] = useState<TimeSlot | ''>('');
  const [loading, setLoading] = useState(false);
  const [snack, setSnack] = useState('');

  const dates: Date[] = [];
  for (let i = 1; i <= 30; i++) {
    const d = new Date(); d.setDate(d.getDate() + i);
    if (d.getDay() !== 0) dates.push(d);
  }

  const submit = async () => {
    if (!selectedDate || !slot) { setSnack('Select a date and slot.'); return; }
    setLoading(true);
    const { error } = await supabase.rpc('reschedule_request', { p_request_id: id, p_date: selectedDate, p_slot: slot });
    setLoading(false);
    if (error) { setSnack(error.message); return; }
    setSnack('Rescheduled!');
    setTimeout(() => router.back(), 1000);
  };

  return (
    <>
      <Stack.Screen options={{ title: 'Reschedule' }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md }}>
        <Text style={styles.label}>Select New Date</Text>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginBottom: 16 }}>
          {dates.map(d => {
            const ds = d.toISOString().split('T')[0] ?? '';
            const sel = ds === selectedDate;
            return (
              <Pressable key={ds} style={[styles.dayPill, sel && styles.dayPillActive]} onPress={() => setSelectedDate(ds)}>
                <Text style={[styles.dayName, sel && { color: '#FFF' }]}>{d.toLocaleDateString('en-GB', { weekday: 'short' })}</Text>
                <Text style={[styles.dayNum, sel && { color: '#FFF' }]}>{d.getDate()}</Text>
              </Pressable>
            );
          })}
        </ScrollView>
        <Text style={styles.label}>Select Time Slot</Text>
        <View style={styles.slotRow}>
          {TIME_SLOTS.map(s => (
            <Pressable key={s.key} style={[styles.slotChip, slot === s.key && styles.slotChipActive]} onPress={() => setSlot(s.key)}>
              <Text style={[styles.slotText, slot === s.key && { color: '#FFF' }]}>{s.label}</Text>
            </Pressable>
          ))}
        </View>
        <Button mode="contained" onPress={submit} loading={loading} disabled={loading} buttonColor={colors.primary} style={styles.btn} contentStyle={{ height: 52 }}>Confirm New Date</Button>
      </ScrollView>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={3000}>{snack}</Snackbar>
    </>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  label: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: 8 },
  dayPill: { width: 56, height: 68, borderRadius: radii.md, backgroundColor: colors.surface, justifyContent: 'center', alignItems: 'center', marginRight: 8, borderWidth: 1, borderColor: colors.border },
  dayPillActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  dayName: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary },
  dayNum: { fontFamily: fonts.subtitle, fontSize: 18, color: colors.text },
  slotRow: { flexDirection: 'row', gap: spacing.sm, marginBottom: spacing.lg },
  slotChip: { flex: 1, backgroundColor: colors.surface, borderRadius: radii.md, padding: spacing.sm, alignItems: 'center', borderWidth: 1, borderColor: colors.border },
  slotChipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  slotText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text },
  btn: { borderRadius: radii.md },
});
