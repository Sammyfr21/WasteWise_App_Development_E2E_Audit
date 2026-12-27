import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, ScrollView, Pressable, RefreshControl, Linking, Platform } from 'react-native';
import { Chip, Searchbar, SegmentedButtons } from 'react-native-paper';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@react-native-vector-icons/ionicons';
import { router } from 'expo-router';
import { useAuth } from '../../src/context/AuthContext';
import { useFocusRefresh } from '../../src/hooks/useFocusRefresh';
import { supabase } from '../../src/lib/supabase';
import EmptyState from '../../src/components/EmptyState';
import LoadingState from '../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../constants/theme';
import type { RecyclingCenter } from '../../src/types';

const MATERIALS = ['plastic', 'paper', 'metal', 'glass', 'organic', 'e_waste'];

export default function RecyclingTab() {
  const insets = useSafeAreaInsets();
  const [centers, setCenters] = useState<RecyclingCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [selMats, setSelMats] = useState<string[]>([]);
  const [view, setView] = useState('list');

  const fetchCenters = useCallback(async () => {
    const { data } = await supabase.from('recycling_centers').select('*');
    setCenters((data as RecyclingCenter[] | null) ?? []);
    setLoading(false);
  }, []);

  useFocusRefresh(fetchCenters);

  const toggleMat = (m: string) => setSelMats(prev => prev.includes(m) ? prev.filter(x => x !== m) : [...prev, m]);

  const filtered = centers.filter(c => {
    if (search && !c?.name?.toLowerCase()?.includes(search.toLowerCase())) return false;
    if (selMats.length > 0 && !selMats.some(m => c?.accepted_materials?.includes(m))) return false;
    return true;
  });

  if (loading) return <LoadingState />;

  return (
    <View style={[styles.root, { paddingTop: insets.top }]}>
      <Text style={styles.headerTitle}>Recycling Centers</Text>
      <View style={styles.searchRow}>
        <Searchbar placeholder="Search centers" value={search} onChangeText={setSearch} style={styles.search} inputStyle={{ fontFamily: fonts.body }} />
      </View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.matScroll} contentContainerStyle={{ paddingHorizontal: spacing.md, gap: spacing.xs }}>
        {MATERIALS.map(m => <Chip key={m} selected={selMats.includes(m)} onPress={() => toggleMat(m)} style={[styles.matChip, selMats.includes(m) && styles.matChipActive]} textStyle={selMats.includes(m) ? { color: '#FFF' } : undefined}>{m.replace('_', '-')}</Chip>)}
      </ScrollView>

      <Pressable style={[styles.banner, { margin: spacing.md }]} onPress={() => router.push('/resident-screens/education/')}>
        <Ionicons name="book" size={20} color={colors.secondary} />
        <Text style={styles.bannerText}>Learn how to sort your waste</Text>
        <Ionicons name="chevron-forward" size={18} color={colors.textSecondary} />
      </Pressable>

      {filtered.length === 0 ? (
        <EmptyState icon="leaf" title="No centers found" description="Try adjusting your filters." />
      ) : (
        <ScrollView contentContainerStyle={{ padding: spacing.md, paddingBottom: 32 }}>
          {filtered.map(c => (
            <Pressable key={c.id} style={styles.card} onPress={() => router.push(`/resident-screens/center/${c.id}`)}>
              <Text style={styles.cName}>{c.name}</Text>
              <Text style={styles.cAddr}>{c.address}</Text>
              <View style={styles.matRow}>
                {(c?.accepted_materials ?? []).map(m => <View key={m} style={styles.matTag}><Text style={styles.matTagText}>{m}</Text></View>)}
              </View>
              {c?.phone && <Text style={styles.cPhone}>{c.phone}</Text>}
              <View style={styles.cActions}>
                <Pressable onPress={() => Linking.openURL(`https://www.google.com/maps/dir/?api=1&destination=${c.latitude},${c.longitude}`)} style={styles.cBtn}>
                  <Ionicons name="navigate" size={16} color={colors.secondary} /><Text style={styles.cBtnText}>Directions</Text>
                </Pressable>
                {c?.phone && <Pressable onPress={() => Linking.openURL(`tel:${c.phone}`)} style={styles.cBtn}>
                  <Ionicons name="call" size={16} color={colors.secondary} /><Text style={styles.cBtnText}>Call</Text>
                </Pressable>}
              </View>
            </Pressable>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  headerTitle: { fontFamily: fonts.title, fontSize: 22, color: colors.text, paddingHorizontal: spacing.md, paddingTop: spacing.sm },
  searchRow: { paddingHorizontal: spacing.md, marginVertical: spacing.sm },
  search: { backgroundColor: colors.surface, borderRadius: radii.md },
  matScroll: { maxHeight: 44 },
  matChip: { backgroundColor: colors.surface },
  matChipActive: { backgroundColor: colors.primary },
  banner: { flexDirection: 'row', alignItems: 'center', backgroundColor: colors.limeTint, borderRadius: radii.lg, padding: spacing.md, gap: spacing.sm },
  bannerText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.secondary, flex: 1 },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, marginBottom: spacing.sm, ...shadows.card },
  cName: { fontFamily: fonts.subtitle, fontSize: 17, color: colors.text, marginBottom: 4 },
  cAddr: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginBottom: 8 },
  matRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 4, marginBottom: 8 },
  matTag: { backgroundColor: colors.tint, borderRadius: radii.full, paddingHorizontal: 8, paddingVertical: 2 },
  matTagText: { fontFamily: fonts.caption, fontSize: 11, color: colors.primary },
  cPhone: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginBottom: 8 },
  cActions: { flexDirection: 'row', gap: spacing.md },
  cBtn: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  cBtnText: { fontFamily: fonts.bodySemiBold, fontSize: 13, color: colors.secondary },
});
