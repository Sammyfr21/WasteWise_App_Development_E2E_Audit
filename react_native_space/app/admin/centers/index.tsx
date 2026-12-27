import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, RefreshControl, Alert, Platform } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Button, Snackbar } from 'react-native-paper';
import { Stack, router } from 'expo-router';
import Ionicons from '@react-native-vector-icons/ionicons';
import { useFocusRefresh } from '../../../src/hooks/useFocusRefresh';
import { supabase } from '../../../src/lib/supabase';
import LoadingState from '../../../src/components/LoadingState';
import EmptyState from '../../../src/components/EmptyState';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import type { RecyclingCenter } from '../../../src/types';

export default function AdminCentersIndex() {
  const [data, setData] = useState<RecyclingCenter[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [snack, setSnack] = useState('');

  const fetch_ = useCallback(async () => {
    const { data: d } = await supabase.from('recycling_centers').select('*').order('name');
    setData((d as any) ?? []); setLoading(false);
  }, []);

  useFocusRefresh(fetch_);

  const handleDelete = (center: RecyclingCenter) => {
    const doDelete = async () => {
      const { error } = await supabase.from('recycling_centers').delete().eq('id', center?.id);
      if (error) { setSnack(error.message); return; }
      setSnack('Center deleted'); fetch_();
    };
    if (Platform.OS === 'web') {
      if (window.confirm(`Delete "${center?.name}"?`)) doDelete();
    } else {
      Alert.alert('Delete Center', `Delete "${center?.name}"?`, [{ text: 'Cancel' }, { text: 'Delete', style: 'destructive', onPress: doDelete }]);
    }
  };

  if (loading) return <><Stack.Screen options={{ title: 'Centers' }} /><LoadingState /></>;

  return (
    <>
      <Stack.Screen options={{ title: 'Recycling Centers' }} />
      <View style={styles.root}>
        <View style={styles.header}>
          <Text style={styles.count}>{data?.length ?? 0} center{(data?.length ?? 0) !== 1 ? 's' : ''}</Text>
          <Button mode="contained" onPress={() => router.push('/admin/centers/edit')} buttonColor={colors.primary} style={styles.addBtn} icon="plus">Add Center</Button>
        </View>
        {(data?.length ?? 0) === 0 ? (
          <EmptyState icon="leaf" title="No Centers" description="Add recycling centers for residents to find." buttonLabel="Add Center" onPress={() => router.push('/admin/centers/edit')} />
        ) : (
          <FlashList data={data} keyExtractor={(item: any) => item?.id ?? ''}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetch_().then(() => setRefreshing(false)); }} colors={[colors.primary]} />}
            renderItem={({ item }: { item: any }) => (
              <View style={styles.card}>
                <View style={styles.cardHeader}>
                  <Ionicons name="leaf" size={20} color={colors.primary} />
                  <Text style={styles.name}>{item?.name}</Text>
                </View>
                <Text style={styles.detail}>{item?.address}, {item?.community}</Text>
                <Text style={styles.detail}>Materials: {(item?.accepted_materials ?? []).join(', ')}</Text>
                {item?.phone ? <Text style={styles.detail}>Phone: {item.phone}</Text> : null}
                <View style={styles.cardActions}>
                  <Button mode="outlined" onPress={() => router.push(`/admin/centers/edit?id=${item?.id}`)} compact textColor={colors.primary} style={styles.actionBtn}>Edit</Button>
                  <Button mode="outlined" onPress={() => handleDelete(item)} compact textColor={colors.error} style={styles.actionBtn}>Delete</Button>
                </View>
              </View>
            )} />
        )}
      </View>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={3000}>{snack}</Snackbar>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', padding: spacing.md },
  count: { fontFamily: fonts.subtitle, fontSize: 16, color: colors.textSecondary },
  addBtn: { borderRadius: radii.md },
  card: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.md, margin: spacing.sm, marginHorizontal: spacing.md, ...shadows.card },
  cardHeader: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: spacing.xs },
  name: { fontFamily: fonts.bodySemiBold, fontSize: 16, color: colors.text, flex: 1 },
  detail: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginBottom: 2 },
  cardActions: { flexDirection: 'row', gap: spacing.sm, marginTop: spacing.sm },
  actionBtn: { borderRadius: radii.sm, borderColor: colors.border },
});
