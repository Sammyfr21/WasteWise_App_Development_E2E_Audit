import React, { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import { supabase } from '../lib/supabase';
import { useAuth } from './AuthContext';

interface NotifState { unreadCount: number; refresh: () => Promise<void>; }

const NotificationsContext = createContext<NotifState>({ unreadCount: 0, refresh: async () => {} });

export function NotificationsProvider({ children }: { children: ReactNode }) {
  const { session } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const uid = session?.user?.id;

  const refresh = useCallback(async () => {
    if (!uid) { setUnreadCount(0); return; }
    try {
      const { count } = await supabase.from('notifications').select('id', { count: 'exact', head: true }).eq('user_id', uid).eq('is_read', false);
      setUnreadCount(count ?? 0);
    } catch { /* ignore */ }
  }, [uid]);

  useEffect(() => {
    if (!uid) return;
    refresh();
    const channel = supabase.channel(`notif-${uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'notifications', filter: `user_id=eq.${uid}` }, () => { refresh(); })
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [uid, refresh]);

  return <NotificationsContext.Provider value={{ unreadCount, refresh }}>{children}</NotificationsContext.Provider>;
}

export const useNotifications = () => useContext(NotificationsContext);
