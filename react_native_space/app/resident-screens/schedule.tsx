import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable } from 'react-native';
import { Stack, router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useFocusRefresh } from '../../src/hooks/useFocusRefresh';
import { supabase } from '../../src/lib/supabase';
import StatusBadge from '../../src/components/StatusBadge';
import EmptyState from '../../src/components/EmptyState';
import LoadingState from '../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';
import { formatDate, getTimeSlotInfo, getWasteCategoryInfo } from '../../src/lib/utils';
import type { WasteCollectionRequest } from '../../src/types';

export default function Schedule() {
  const { session } = useAuth();
  const [requests, setRequests] = useState<WasteCollectionRequest[]>([]);
  const [loading, setLoading] = useState(true);
  const uid = session?.user?.id;
  const load = useCallback(() => {
    if (!uid) return;
    supabase.from('waste_collection_requests').select('*').eq('user_id', uid).not('status', 'in', '(cancelled,rejected,completed)').order('preferred_date').then(({ data }) => {
      setRequests((data as WasteCollectionRequest[] | null) ?? []); setLoading(false);
    });
  }, [uid]);
  useFocusRefresh(load);
  if (loading) return <><Stack.Screen options={{ title: 'Schedule' }} /><LoadingState /></>;
  return (
    <>
      <Stack.Screen options={{ title: 'Collection Schedule' }} />
      {requests.length === 0 ? <EmptyState icon="calendar" title="Nothing scheduled" description="Book a collection to see it here." buttonLabel="Request Collection" onPress={() => router.push('/resident-screens/request/new')} /> : (
        <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md, paddingBottom: 48 }}>
          <Text style={styles.heading}>Upcoming</Text>
          {requests.map(r => (
            <Pressable key={r.id} style={styles.card} onPress={() => router.push(`/resident-screens/request/${r.id}`)}>
              <View style={styles.row}>
                <View style={styles.dateBlock}>
                  <Text style={styles.dateDay}>{new Date(r.preferred_date).getDate()}</Text>
                  <Text style={styles.dateMonth}>{new Date(r.preferred_date).toLocaleDateString('en-GB', { month: 'short' })}</Text>
                </View>
                <View style={{ flex: 1, marginLeft: 12 }}>
                  <Text style={styles.catName}>{getWasteCategoryInfo(r.waste_category)?.label}</Text>
                  <Text style={styles.slotText}>{getTimeSlotInfo(r.preferred_time_slot)?.range}</Text>
                </View>
                <StatusBadge status={r.status} />
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  heading: { fontFamily: fonts.title, fontSize: 18, color: colors.text, marginBottom: spacing.sm },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.sm, ...shadows.card },
  row: { flexDirection: 'row', alignItems: 'center' },
  dateBlock: { width: 48, height: 52, backgroundColor: colors.tint, borderRadius: radii.sm, justifyContent: 'center', alignItems: 'center' },
  dateDay: { fontFamily: fonts.title, fontSize: 20, color: colors.primary },
  dateMonth: { fontFamily: fonts.caption, fontSize: 11, color: colors.primary },
  catName: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  slotText: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
});
