import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Button } from 'react-native-paper';
import { Stack, router } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Ionicons from '@react-native-vector-icons/ionicons';
import { useAuth } from '../src/context/AuthContext';
import { useNotifications } from '../src/context/NotificationsContext';
import { useFocusRefresh } from '../src/hooks/useFocusRefresh';
import { supabase } from '../src/lib/supabase';
import EmptyState from '../src/components/EmptyState';
import LoadingState from '../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../constants/theme';
import { relativeTime } from '../src/lib/utils';
import type { AppNotification, NotificationType } from '../src/types';
import type { ComponentProps } from 'react';

type IoniconsName = ComponentProps<typeof Ionicons>['name'];
const typeIcons: Record<NotificationType, IoniconsName> = { request: 'car', report: 'megaphone', payment: 'cash', announcement: 'volume-high' };

export default function NotificationsScreen() {
  const { session, role } = useAuth();
  const { refresh: refreshBadge } = useNotifications();
  const insets = useSafeAreaInsets();
  const uid = session?.user?.id;
  const [data, setData] = useState<AppNotification[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);

  const fetch_ = useCallback(async () => {
    if (!uid) return;
    const { data: d } = await supabase.from('notifications').select('*').eq('user_id', uid).order('created_at', { ascending: false }).limit(100);
    setData((d as AppNotification[] | null) ?? []); setLoading(false);
  }, [uid]);

  useFocusRefresh(fetch_);
  const onRefresh = useCallback(async () => { setRefreshing(true); await fetch_(); refreshBadge(); setRefreshing(false); }, [fetch_, refreshBadge]);

  const markAllRead = async () => {
    if (!uid) return;
    await supabase.from('notifications').update({ is_read: true }).eq('user_id', uid).eq('is_read', false);
    fetch_(); refreshBadge();
  };

  const tapNotif = async (n: AppNotification) => {
    if (!n.is_read) { await supabase.from('notifications').update({ is_read: true }).eq('id', n.id); refreshBadge(); }
    if (n.related_request_id) {
      if (role === 'collector') router.push(`/collector-screens/job/${n.related_request_id}`);
      else if (role === 'admin') router.push(`/admin/requests/${n.related_request_id}`);
      else router.push(`/resident-screens/request/${n.related_request_id}`);
    } else if (n.related_report_id) {
      if (role === 'collector') router.push(`/collector-screens/report/${n.related_report_id}`);
      else if (role === 'admin') router.push(`/admin/reports/${n.related_report_id}`);
      else router.push(`/resident-screens/report/${n.related_report_id}`);
    }
  };

  if (loading) return <><Stack.Screen options={{ title: 'Notifications', headerShown: true, headerTintColor: colors.primary }} /><LoadingState /></>;

  return (
    <>
      <Stack.Screen options={{ title: 'Notifications', headerShown: true, headerTintColor: colors.primary, headerRight: () => <Button onPress={markAllRead} textColor={colors.secondary}>Mark all read</Button> }} />
      {data.length === 0 ? <EmptyState icon="notifications-off" title="You're all caught up" description="No notifications yet." /> : (
        <FlashList
          data={data}
          keyExtractor={item => item?.id ?? ''}
          refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { onRefresh(); }} colors={[colors.primary]} />}
          renderItem={({ item }) => (
            <Pressable style={[styles.row, !item.is_read && styles.rowUnread]} onPress={() => tapNotif(item)}>
              <View style={[styles.iconCircle, { backgroundColor: colors.tint }]}>
                <Ionicons name={typeIcons[item.notification_type] ?? 'notifications'} size={20} color={colors.primary} />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={styles.title} numberOfLines={1}>{item.title}</Text>
                <Text style={styles.msg} numberOfLines={2}>{item.message}</Text>
                <Text style={styles.time}>{relativeTime(item.created_at)}</Text>
              </View>
              {!item.is_read && <View style={styles.dot} />}
            </Pressable>
          )}
        />
      )}
    </>
  );
}
const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  rowUnread: { backgroundColor: colors.tint },
  iconCircle: { width: 40, height: 40, borderRadius: 20, justifyContent: 'center', alignItems: 'center', marginRight: 12 },
  title: { fontFamily: fonts.bodyMedium, fontSize: 15, color: colors.text },
  msg: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, marginTop: 2 },
  time: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary, marginTop: 4 },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: colors.primary },
});
