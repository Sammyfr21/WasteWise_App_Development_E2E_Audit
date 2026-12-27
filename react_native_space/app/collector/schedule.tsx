import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useFocusRefresh } from '../../src/hooks/useFocusRefresh';
import { supabase } from '../../src/lib/supabase';
import StatusBadge from '../../src/components/StatusBadge';
import EmptyState from '../../src/components/EmptyState';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';
import { formatDate, getTimeSlotInfo, getWasteCategoryInfo } from '../../src/lib/utils';
import type { WasteCollectionRequest } from '../../src/types';

export default function CollectorSchedule() {
  const { session } = useAuth();
  const insets = useSafeAreaInsets();
  const uid = session?.user?.id;
  const [jobs, setJobs] = useState<WasteCollectionRequest[]>([]);
  const load = useCallback(() => {
    if (!uid) return;
    supabase.from('waste_collection_requests').select('*').eq('collector_id', uid).not('status', 'in', '(completed,cancelled,rejected)').order('preferred_date').then(({ data }) => setJobs((data as any) ?? []));
  }, [uid]);
  useFocusRefresh(load);
  return (
    <ScrollView style={[styles.root, { paddingTop: insets.top }]} contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }}>
      <Text style={styles.title}>Schedule</Text>
      {jobs.length === 0 ? <EmptyState icon="calendar" title="No upcoming jobs" description="" /> : jobs.map(j => (
        <Pressable key={j.id} style={styles.card} onPress={() => router.push(`/collector-screens/job/${j.id}`)}>
          <View style={styles.row}>
            <View style={styles.dateBlock}>
              <Text style={styles.dateDay}>{new Date(j.preferred_date).getDate()}</Text>
              <Text style={styles.dateMonth}>{new Date(j.preferred_date).toLocaleDateString('en-GB', { month: 'short' })}</Text>
            </View>
            <View style={{ flex: 1, marginLeft: 12 }}>
              <Text style={styles.catName}>{getWasteCategoryInfo(j.waste_category)?.label}</Text>
              <Text style={styles.slotText}>{getTimeSlotInfo(j.preferred_time_slot)?.range}</Text>
            </View>
            <StatusBadge status={j.status} />
          </View>
        </Pressable>
      ))}
    </ScrollView>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  title: { fontFamily: fonts.title, fontSize: 22, color: colors.text, marginBottom: spacing.md },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.sm, ...shadows.card },
  row: { flexDirection: 'row', alignItems: 'center' },
  dateBlock: { width: 48, height: 52, backgroundColor: colors.tint, borderRadius: radii.sm, justifyContent: 'center', alignItems: 'center' },
  dateDay: { fontFamily: fonts.title, fontSize: 20, color: colors.primary },
  dateMonth: { fontFamily: fonts.caption, fontSize: 11, color: colors.primary },
  catName: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  slotText: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
});
