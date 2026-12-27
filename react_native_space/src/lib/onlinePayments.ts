import { Platform } from 'react-native';
import * as Linking from 'expo-linking';
import * as WebBrowser from 'expo-web-browser';
import { FunctionsHttpError } from '@supabase/supabase-js';
import { supabase } from './supabase';

export interface OnlinePayment {
  /** False until the Paystack key is set on the server. */
  enabled: boolean;
  status: 'paid' | 'pending' | 'unpaid';
  url?: string;
}

async function callPayments(body: Record<string, string>): Promise<OnlinePayment> {
  const { data, error } = await supabase.functions.invoke<OnlinePayment>('paystack-payment', { body });
  if (error instanceof FunctionsHttpError) {
    const details = await error.context.json().catch(() => null) as { error?: string } | null;
    throw new Error(details?.error ?? 'Mobile Money is temporarily unavailable. Please try again.');
  }
  if (error || !data) throw new Error('Could not reach the payment service. Check your connection and try again.');
  return data;
}

export const getOnlinePayment = (paymentId: string) => callPayments({ action: 'status', payment_id: paymentId });

/** Open the Paystack page. Resolves when the customer comes back to the app. */
export async function openMobileMoneyCheckout(paymentId: string): Promise<OnlinePayment> {
  const returnTo = Linking.createURL(`/resident-screens/payments/${paymentId}`);
  const result = await callPayments({ action: 'start', payment_id: paymentId, return_to: returnTo });
  if (!result.url) return result;
  if (Platform.OS === 'web') {
    // Paystack sends the browser back to this page, which checks the status.
    window.location.assign(result.url);
    return { ...result, status: 'pending' };
  }
  await WebBrowser.openAuthSessionAsync(result.url, returnTo);
  return getOnlinePayment(paymentId);
}
