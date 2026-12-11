import React, { createContext, useContext, useEffect, useState, useCallback, type ReactNode } from 'react';
import AsyncStorage from '@react-native-async-storage/async-storage';

interface OnboardingState { isOnboarded: boolean; isLoading: boolean; complete: () => Promise<void>; }

const OnboardingContext = createContext<OnboardingState>({ isOnboarded: false, isLoading: true, complete: async () => {} });

const KEY = 'ww_onboarded';

export function OnboardingProvider({ children }: { children: ReactNode }) {
  const [isOnboarded, setIsOnboarded] = useState(false);
  const [isLoading, setIsLoading] = useState(true);

  useEffect(() => {
    AsyncStorage.getItem(KEY).then(v => { setIsOnboarded(v === 'true'); setIsLoading(false); }).catch(() => setIsLoading(false));
  }, []);

  const complete = useCallback(async () => {
    await AsyncStorage.setItem(KEY, 'true');
    setIsOnboarded(true);
  }, []);

  return <OnboardingContext.Provider value={{ isOnboarded, isLoading, complete }}>{children}</OnboardingContext.Provider>;
}

export const useOnboarding = () => useContext(OnboardingContext);
