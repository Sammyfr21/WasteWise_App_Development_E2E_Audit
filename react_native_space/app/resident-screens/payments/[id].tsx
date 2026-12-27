import React, { useCallback, useState } from 'react';
import { View, Text, StyleSheet, ScrollView, Share } from 'react-native';
import { Button } from 'react-native-paper';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useAuth } from '../../../src/context/AuthContext';
import { useFocusRefresh } from '../../../src/hooks/useFocusRefresh';
import { supabase } from '../../../src/lib/supabase';
import StatusBadge from '../../../src/components/StatusBadge';
import LoadingState from '../../../src/components/LoadingState';
import { colors, fonts, spacing, radii, shadows } from '../../../constants/theme';
import { formatDate } from '../../../src/lib/utils';
import type { Payment } from '../../../src/types';

export default function ReceiptScreen() {
  const { id = '' } = useLocalSearchParams();
  const { profile } = useAuth();
  const [payment, setPayment] = useState<Payment | null>(null);
  const [loading, setLoading] = useState(true);
  const load = useCallback(() => {
    supabase.from('payments').select('*, request:waste_collection_requests(request_reference, waste_category, quantity)').eq('id', id).single().then(({ data }) => { setPayment(data as any); setLoading(false); });
  }, [id]);
  useFocusRefresh(load);
  if (loading) return <><Stack.Screen options={{ title: 'Receipt' }} /><LoadingState /></>;
  if (!payment) return <><Stack.Screen options={{ title: 'Receipt' }} /><Text style={{ padding: 24 }}>Not found</Text></>;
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
        <Button mode="outlined" icon="share" onPress={shareReceipt} textColor={colors.secondary} style={styles.shareBtn}>Share</Button>
      </ScrollView>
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
  shareBtn: { marginTop: spacing.md, borderColor: colors.secondary, borderRadius: radii.md },
});
