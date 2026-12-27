import React, { useCallback, useEffect, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Share } from 'react-native';
import { Button, Snackbar } from 'react-native-paper';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../../src/context/AuthContext';
import { useFocusRefresh } from '../../../src/hooks/useFocusRefresh';
import { supabase } from '../../../src/lib/supabase';
import { getOnlinePayment, openMobileMoneyCheckout, type OnlinePayment } from '../../../src/lib/onlinePayments';
import StatusBadge from '../../../src/components/StatusBadge';
import LoadingState from '../../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import { formatDate } from '../../../src/lib/utils';
import type { Payment } from '../../../src/types';

const CHECK_EVERY_MS = 4000;
const MAX_CHECKS = 15;

export default function ReceiptScreen() {
  const { id: routeId } = useLocalSearchParams();
  const id = Array.isArray(routeId) ? routeId[0] ?? '' : routeId ?? '';
  const { profile } = useAuth();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const [online, setOnline] = useState<OnlinePayment | null>(null);
  const [checks, setChecks] = useState(0);
  const [paying, setPaying] = useState(false);
  const [snack, setSnack] = useState('');

  const load = useCallback(async () => {
    const { data } = await supabase.from('payments').select('*, request:waste_collection_requests(request_reference, waste_category, quantity)').eq('id', id).maybeSingle();
    setPayment(data as Payment | null);
    setLoading(false);
    return data as Payment | null;
  }, [id]);

  const showResult = useCallback(async (result: OnlinePayment) => {
    setOnline(result);
    if (result.status === 'paid') await load();
  }, [load]);

  const refresh = useCallback(async () => {
    const current = await load();
    if (!current || current.payment_status === 'paid' || current.payment_status === 'refunded') return;
    // The receipt stays usable if the payment service cannot be reached.
    await getOnlinePayment(id).then(showResult).catch(() => setOnline(null));
  }, [id, load, showResult]);
  useFocusRefresh(refresh);

  // Approving on the phone can take a moment, so keep checking for a minute.
  const waiting = online?.status === 'pending' && !paying;
  useEffect(() => {
    if (!waiting || checks >= MAX_CHECKS) return;
    const timer = setTimeout(() => {
      getOnlinePayment(id).then(showResult).catch(() => {}).finally(() => setChecks(count => count + 1));
    }, CHECK_EVERY_MS);
    return () => clearTimeout(timer);
  }, [waiting, checks, id, showResult]);

  const pay = async () => {
    setPaying(true);
    setChecks(0);
    try {
      const result = await openMobileMoneyCheckout(id);
      await showResult(result);
      if (result.status === 'paid') setSnack('Payment received. Thank you!');
      if (result.status === 'unpaid') setSnack('The payment was not completed.');
    } catch (error) {
      setSnack(error instanceof Error ? error.message : 'Could not start the payment. Please try again.');
    } finally {
      setPaying(false);
    }
  };

  if (loading) return <><Stack.Screen options={{ title: 'Receipt' }} /><LoadingState /></>;
  if (!payment) return <><Stack.Screen options={{ title: 'Receipt' }} /><Text style={{ padding: 24 }}>Not found</Text></>;
  const canPay = payment.payment_status !== 'paid' && payment.payment_status !== 'refunded';
  const shareReceipt = () => {
    Share.share({ message: `WasteWise Receipt\nRef: ${payment.transaction_reference ?? '—'}\nRequest: ${(payment as any)?.request?.request_reference ?? ''}\nAmount: GHS ${Number(payment.amount ?? 0).toFixed(2)}\nStatus: ${payment.payment_status}\nCustomer: ${profile?.full_name ?? ''}` });
  };
  return (
    <>
      <Stack.Screen options={{ title: 'Receipt' }} />
      <ScrollView style={styles.root} contentContainerStyle={{ padding: spacing.md }}>
        <View style={styles.receipt}>
          <Text style={styles.logo}>WasteWise</Text>
          <View style={styles.divider} />
          <Row label="Receipt No" value={payment.transaction_reference ?? '—'} />
          <Row label="Request" value={(payment as any)?.request?.request_reference ?? ''} />
          <Row label="Service" value={`${((payment as any)?.request?.waste_category ?? '').replace(/_/g, ' ')} × ${(payment as any)?.request?.quantity ?? 0} bags`} />
          <View style={styles.divider} />
          <Row label="Amount" value={`GHS ${Number(payment.amount ?? 0).toFixed(2)}`} bold />
          <Row label="Method" value={(payment.payment_method ?? '—').replace(/_/g, ' ')} />
          <Row label="Status" value="" />
          <StatusBadge status={payment.payment_status} />
          {payment.paid_at && <Row label="Paid" value={formatDate(payment.paid_at)} />}
          <View style={styles.divider} />
          <Row label="Customer" value={profile?.full_name ?? ''} />
          {payment.payment_status === 'unpaid' && <View style={styles.stamp}><Text style={styles.stampText}>UNPAID</Text></View>}
        </View>
        {canPay && online?.enabled && online.status === 'unpaid' && (
          <>
            <Button mode="contained" icon="cellphone" onPress={() => { void pay(); }} loading={paying} disabled={paying} buttonColor={colors.primary} style={styles.payBtn} contentStyle={{ height: 52 }}>Pay with Mobile Money</Button>
            <Text style={styles.payHint}>MTN MoMo, Telecel Cash and AT Money. You can also pay your collector in cash.</Text>
          </>
        )}
        {canPay && online?.status === 'pending' && (
          <View style={styles.pending}>
            <Text style={styles.pendingText}>Waiting for your Mobile Money payment. Approve the prompt on your phone.</Text>
            <Button onPress={() => { setChecks(0); void refresh(); }} textColor={colors.secondary}>Check again</Button>
          </View>
        )}
        <Button mode="outlined" icon="share" onPress={shareReceipt} textColor={colors.secondary} style={styles.shareBtn}>Share</Button>
      </ScrollView>
      <Snackbar visible={!!snack} onDismiss={() => setSnack('')} duration={4000}>{snack}</Snackbar>
    </>
  );
}

function Row({ label, value, bold }: { label: string; value: string; bold?: boolean }) {
  return <View style={rStyles.row}><Text style={rStyles.label}>{label}</Text><Text style={[rStyles.value, bold && { fontFamily: fonts.subtitle, fontSize: 18 }]}>{value}</Text></View>;
}
const rStyles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 4 },
  label: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary },
  value: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text },
});
const styles = StyleSheet.create({
  root: { flex: 1, backgroundColor: colors.background },
  receipt: { backgroundColor: colors.surface, borderRadius: radii.lg, padding: spacing.lg, ...shadows.card },
  logo: { fontFamily: fonts.display, fontSize: 24, color: colors.primary, textAlign: 'center', marginBottom: 8 },
  divider: { borderBottomWidth: 1, borderStyle: 'dashed', borderBottomColor: colors.border, marginVertical: 12 },
  stamp: { marginTop: 16, alignSelf: 'center', borderWidth: 2, borderColor: colors.error, borderRadius: 8, paddingHorizontal: 24, paddingVertical: 8, transform: [{ rotate: '-15deg' }] },
  stampText: { fontFamily: fonts.display, fontSize: 20, color: colors.error },
  payBtn: { marginTop: spacing.lg, borderRadius: radii.md },
  payHint: { fontFamily: fonts.body, fontSize: 13, color: colors.textSecondary, textAlign: 'center', marginTop: spacing.sm },
  pending: { marginTop: spacing.lg, padding: spacing.md, borderRadius: radii.lg, backgroundColor: colors.limeTint, alignItems: 'center' },
  pendingText: { fontFamily: fonts.bodyMedium, fontSize: 14, color: colors.text, textAlign: 'center' },
  shareBtn: { marginTop: spacing.md, borderColor: colors.secondary, borderRadius: radii.md },
});
