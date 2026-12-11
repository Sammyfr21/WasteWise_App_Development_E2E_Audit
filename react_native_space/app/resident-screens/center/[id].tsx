import React, { useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, Linking } from 'react-native';
import { Button } from 'react-native-paper';
import { Stack, useLocalSearchParams } from 'expo-router';
import Ionicons from '@react-native-vector-icons/ionicons';
import { supabase } from '../../../src/lib/supabase';
import LoadingState from '../../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import type { RecyclingCenter } from '../../../src/types';

const DAYS = ['mon', 'tue', 'wed', 'thu', 'fri', 'sat', 'sun'];
const DAY_LABELS: Record<string, string> = { mon: 'Monday', tue: 'Tuesday', wed: 'Wednesday', thu: 'Thursday', fri: 'Friday', sat: 'Saturday', sun: 'Sunday' };

export default function CenterDetail() {
  const { id = '' } = useLocalSearchParams();
  const [center, setCenter] = useState<RecyclingCenter | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    supabase.from('recycling_centers').select('*').eq('id', id).single().then(({ data }) => { setCenter(data as any); setLoading(false); });
  }, [id]);
  if (loading) return <><Stack.Screen options={{ title: 'Center' }} /><LoadingState /></>;
  if (!center) return <><Stack.Screen options={{ title: 'Center' }} /><Text>Not found</Text></>;
  const hours = (center?.opening_hours ?? {}) as Record<string, { open: string; close: string } | null>;
  return (
    <>
      <Stack.Screen options={{ title: center.name }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }}>
        <View style={styles.card}>
          <Text style={styles.name}>{center.name}</Text>
          <Text style={styles.addr}>{center.address}, {center.community}</Text>
          <View style={styles.matRow}>
            {(center.accepted_materials ?? []).map(m => <View key={m} style={styles.matTag}><Text style={styles.matText}>{m}</Text></View>)}
          </View>
        </View>
        <View style={styles.card}>
          <Text style={styles.sLabel}>Opening Hours</Text>
          {DAYS.map(d => (
            <View key={d} style={styles.hourRow}>
              <Text style={styles.dayLabel}>{DAY_LABELS[d]}</Text>
              <Text style={styles.hourText}>{hours[d] ? `${hours[d]?.open} – ${hours[d]?.close}` : 'Closed'}</Text>
            </View>
          ))}
        </View>
        {center.phone && <View style={styles.card}><Text style={styles.sLabel}>Phone</Text><Text style={styles.detail}>{center.phone}</Text></View>}
        {center.description && <View style={styles.card}><Text style={styles.sLabel}>About</Text><Text style={styles.detail}>{center.description}</Text></View>}
        <View style={styles.actions}>
          <Button mode="contained" icon="navigation" onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${center.latitude},${center.longitude}`)} buttonColor={colors.primary} style={styles.btn}>Directions</Button>
          {center.phone && <Button mode="outlined" icon="phone" onPress={() => Linking.openURL(`tel:${center.phone}`)} textColor={colors.secondary} style={styles.btn}>Call</Button>}
        </View>
      </ScrollView>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.md, ...shadows.card },
  name: { fontFamily: fonts.title, fontSize: 20, color: colors.text, marginBottom: 4 },
  addr: { fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary, marginBottom: 8 },
  matRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4 },
  matTag: { backgroundColor: colors.tint, borderRadius: radii.full, paddingHorizontal: 8, paddingVertical: 2 },
  matText: { fontFamily: fonts.caption, fontSize: 11, color: colors.primary },
  sLabel: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.text, marginBottom: spacing.sm },
  hourRow: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4, borderBottomWidth: 1, borderBottomColor: colors.border },
  dayLabel: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text },
  hourText: { fontFamily: fonts.body, fontSize: 14, color: colors.textSecondary },
  detail: { fontFamily: fonts.body, fontSize: 14, color: colors.text },
  actions: { gap: spacing.sm },
  btn: { borderRadius: radii.md },
});
