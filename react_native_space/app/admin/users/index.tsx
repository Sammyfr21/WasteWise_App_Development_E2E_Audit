import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Searchbar, Chip } from 'react-native-paper';
import { Stack, router } from 'expo-router';
import { useFocusRefresh } from '../../../src/hooks/useFocusRefresh';
import { supabase } from '../../../src/lib/supabase';
import StatusBadge from '../../../src/components/StatusBadge';
import LoadingState from '../../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import type { Profile } from '../../../src/types';

export default function UsersIndex() {
  const [users, setUsers] = useState<Profile[]>([]);
  const [search, setSearch] = useState('');
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetch_ = useCallback(async () => {
    let q = supabase.from('profiles').select('*').order('created_at', { ascending: false }).limit(100);
    if (search) q = q.or(`full_name.ilike.%${search}%,email.ilike.%${search}%,phone.ilike.%${search}%`);
    const { data } = await q;
    setUsers((data as Profile[] | null) ?? []); setLoading(false);
  }, [search]);

  useFocusRefresh(fetch_);
  const onRefresh = useCallback(async () => { setRefreshing(true); await fetch_(); setRefreshing(false); }, [fetch_]);

  if (loading) return <><Stack.Screen options={{ title: 'Users' }} /><LoadingState /></>;

  return (
    <>
      <Stack.Screen options={{ title: 'Users' }} />
      <View style={styles.root}>
        <Searchbar placeholder="Search users" value={search} onChangeText={setSearch} onSubmitEditing={() => { setLoading(true); fetch_(); }} style={styles.search} />
        <FlashList data={users} keyExtractor={item => item?.id ?? ''}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { onRefresh(); }} colors={[colors.primary]} />}
          renderItem={({ item }) => (
            <Pressable style={styles.row} onPress={() => router.push(`/admin/users/${item?.id}`)}>
              <View style={{ flex: 1 }}>
                <Text style={styles.name}>{item?.full_name}</Text>
                <Text style={styles.email}>{item?.email} • {item?.community}</Text>
              </View>
              <Chip style={styles.roleChip}>{item?.role}</Chip>
              <StatusBadge status={item?.is_active ? 'active' : 'suspended'} />
            </Pressable>
          )} />
      </View>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  search: { margin: spacing.md, backgroundColor: colors.surface, borderRadius: radii.md },
  row: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  name: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  email: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary },
  roleChip: { marginRight: 8 },
});
