import { useCallback } from 'react';
import { useFocusEffect } from 'expo-router';

/** Load data when a screen opens, and again each time the user comes back to it. */
export function useFocusRefresh(refresh: () => unknown) {
  useFocusEffect(useCallback(() => { void refresh(); }, [refresh]));
}
