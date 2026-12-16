import type { PropsWithChildren, ReactElement } from 'react';
import { useEffect } from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';
import { bootstrapDummyData } from '../actions/bootstrapDummyData';
import { initializeActiveShare } from '../state/activeShareStore';
import { ThemeProvider } from '../theme/ThemeProvider';
import { initializePreferences } from '../state/preferencesStore';

export function AppProviders({ children }: PropsWithChildren): ReactElement {
  useEffect(() => {
    void initializePreferences();
    void bootstrapDummyData().then(() => initializeActiveShare());
  }, []);

  return (
    <SafeAreaProvider>
      <ThemeProvider>{children}</ThemeProvider>
    </SafeAreaProvider>
  );
}
