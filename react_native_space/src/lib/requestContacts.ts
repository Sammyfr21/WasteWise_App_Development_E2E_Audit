import { supabase } from './supabase';

export interface RequestContact {
  full_name: string;
  phone: string;
  avatar_url: string | null;
}

export async function getRequestContacts(requestIds: string[]): Promise<Map<string, RequestContact>> {
  if (requestIds.length === 0) return new Map();
  const { data, error } = await supabase.rpc('get_request_contacts', {
    p_request_ids: requestIds,
  });
  if (error) throw error;

  return new Map<string, RequestContact>(
    (data ?? []).map((contact: { request_id: string; full_name: string; phone: string; avatar_url: string | null }): [string, RequestContact] => [
      contact.request_id,
      {
        full_name: contact.full_name,
        phone: contact.phone,
        avatar_url: contact.avatar_url,
      },
    ]),
  );
}
