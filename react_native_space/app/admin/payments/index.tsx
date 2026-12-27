import React, { useState, useCallback } from 'react';
import { View, Text, StyleSheet, Pressable, RefreshControl } from 'react-native';
import { FlashList } from '@shopify/flash-list';
import { Searchbar, Menu, Button, Dialog, Portal, TextInput as PaperInput, Snackbar } from 'react-native-paper';
import { Stack } from 'expo-router';
import { useFocusRefresh } from '../../../src/hooks/useFocusRefresh';
import { supabase } from '../../../src/lib/supabase';
import StatusBadge from '../../../src/components/StatusBadge';
import LoadingState from '../../../src/components/LoadingState';
import EmptyState from '../../../src/components/EmptyState';
import { colors, fonts, spacing, radii } from '../../../constants/theme';
import { formatDate, formatStatus } from '../../../src/lib/utils';
import type { Payment, PaymentStatus, PaymentMethod } from '../../../src/types';

const PAY_FILTERS: { label: string; value: PaymentStatus | 'all' }[] = [
  { label: 'All', value: 'all' },
  { label: 'Unpaid', value: 'unpaid' },
  { label: 'Pending', value: 'pending' },
  { label: 'Paid', value: 'paid' },
  { label: 'Failed', value: 'failed' },
  { label: 'Refunded', value: 'refunded' },
];

const PAY_METHODS: { label: string; value: PaymentMethod }[] = [
  { label: 'Mobile Money', value: 'mobile_money' },
  { label: 'Cash', value: 'cash' },
  { label: 'Card', value: 'card' },
];

export default function AdminPaymentsIndex() {
  const [data, setData] = useState<Payment[]>([]);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState<PaymentStatus | 'all'>('all');
  const [menuVisible, setMenuVisible] = useState(false);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [snack, setSnack] = useState('');
  const [dialog, setDialog] = useState<Payment | null>(null);
  const [method, setMethod] = useState<PaymentMethod>('mobile_money');
  const [txRef, setTxRef] = useState('');
  const [acting, setActing] = useState(false);
  const [methodMenu, setMethodMenu] = useState(false);

  const fetch_ = useCallback(async () => {
    let q = supabase.from('payments')
      .select('*, request:waste_collection_requests(request_reference, waste_category, quantity), customer:profiles!user_id(full_name, email, phone)')
      .order('created_at', { ascending: false }).limit(100);
    if (filter !== 'all') q = q.eq('payment_status', filter);
    if (search) q = q.ilike('transaction_reference', `%${search}%`);
    const { data: d } = await q;
    setData((d as any) ?? []); setLoading(false);
  }, [search, filter]);

  useFocusRefresh(fetch_);

  const recordPayment = async () => {
    if (!dialog?.id) return;
    setActing(true);
    if (method === 'mobile_money' && !txRef.trim()) {
      setActing(false);
      setSnack('Transaction reference is required for Mobile Money.');
      return;
    }
    const { error } = await supabase.rpc('admin_record_payment', {
      p_payment_id: dialog.id,
      p_method: method,
      p_reference: txRef.trim() || null,
    });
    setActing(false);
    if (error) { setSnack(error.message); return; }
    setDialog(null); setTxRef(''); setSnack('Payment recorded'); fetch_();
  };

  if (loading) return <><Stack.Screen options={{ title: 'Payments' }} /><LoadingState /></>;

  return (
    <>
      <Stack.Screen options={{ title: 'Payments' }} />
      <View style={styles.root}>
        <View style={styles.filterRow}>
          <Searchbar placeholder="Search tx ref" value={search} onChangeText={setSearch} onSubmitEditing={() => { setLoading(true); fetch_(); }} style={styles.search} />
          <Menu visible={menuVisible} onDismiss={() => setMenuVisible(false)} anchor={<Button mode="outlined" onPress={() => setMenuVisible(true)} style={styles.filterBtn} textColor={colors.primary} compact>{PAY_FILTERS.find(f => f.value === filter)?.label ?? 'All'}</Button>}>
            {PAY_FILTERS.map(f => <Menu.Item key={f.value} title={f.label} onPress={() => { setFilter(f.value); setMenuVisible(false); setLoading(true); }} />)}
          </Menu>
        </View>
        {(data?.length ?? 0) === 0 ? (
          <EmptyState icon="cash" title="No Payments" description="No payment records found for the selected filter." />
        ) : (
          <FlashList data={data} keyExtractor={(item: any) => item?.id ?? ''}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetch_().then(() => setRefreshing(false)); }} colors={[colors.primary]} />}
            renderItem={({ item }: { item: any }) => (
              <Pressable style={styles.row} onPress={item?.payment_status === 'unpaid' || item?.payment_status === 'pending' ? () => setDialog(item) : undefined}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.ref}>GHS {Number(item?.amount ?? 0).toFixed(2)}</Text>
                  <Text style={styles.sub}>{item?.customer?.full_name} • {item?.request?.request_reference}</Text>
                  <Text style={styles.date}>{item?.payment_method ? formatStatus(item.payment_method) : 'No method'} • {formatDate(item?.created_at)}</Text>
                  {item?.transaction_reference ? <Text style={styles.date}>Ref: {item.transaction_reference}</Text> : null}
                </View>
                <StatusBadge status={item?.payment_status ?? 'unpaid'} />
              </Pressable>
            )} />
        )}
      </View>

      <Portal>
        <Dialog visible={!!dialog} onDismiss={() => setDialog(null)}>
          <Dialog.Title>Record Payment</Dialog.Title>
          <Dialog.Content>
            <Text style={styles.dialogInfo}>Amount: GHS {Number(dialog?.amount ?? 0).toFixed(2)}</Text>
            <Text style={styles.dialogInfo}>Customer: {dialog?.customer?.full_name}</Text>
            <Text style={[styles.label, { marginTop: 12 }]}>Payment Method</Text>
            <Menu visible={methodMenu} onDismiss={() => setMethodMenu(false)}
              anchor={<Button mode="outlined" onPress={() => setMethodMenu(true)}>{PAY_METHODS.find(m => m.value === method)?.label ?? 'Select'}</Button>}>
              {PAY_METHODS.map(m => <Menu.Item key={m.value} title={m.label} onPress={() => { setMethod(m.value); setMethodMenu(false); }} />)}
            </Menu>
            <PaperInput label="Transaction Reference" value={txRef} onChangeText={setTxRef} mode="outlined" style={{ marginTop: 12 }} />
          </Dialog.Content>
          <Dialog.Actions>
            <Button onPress={() => setDialog(null)}>Cancel</Button>
            <Button onPress={recordPayment} loading={acting} disabled={acting}>Record</Button>
          </Dialog.Actions>
        </Dialog>
      </Portal>

      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={3000}>{snack}</Snackbar>
    </>
  );
}
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  filterRow: { flexDirection: 'row', alignItems: 'center', padding: spacing.sm, gap: spacing.sm },
  search: { flex: 1, backgroundColor: colors.surface, borderRadius: radii.md },
  filterBtn: { borderRadius: radii.md, borderColor: colors.border },
  row: { flexDirection: 'row', alignItems: 'center', padding: spacing.md, borderBottomWidth: 1, borderBottomColor: colors.border, backgroundColor: colors.surface },
  ref: { fontFamily: fonts.bodySemiBold, fontSize: 15, color: colors.text },
  sub: { fontFamily: fonts.body, fontSize: 12, color: colors.textSecondary },
  date: { fontFamily: fonts.caption, fontSize: 11, color: colors.textSecondary, marginTop: 2 },
  dialogInfo: { fontFamily: fonts.body, fontSize: 14, color: colors.text, marginBottom: 4 },
  label: { fontFamily: fonts.subtitle, fontSize: 13, color: colors.textSecondary },
});
