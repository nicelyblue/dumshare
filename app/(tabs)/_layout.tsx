import { Tabs, useRouter } from 'expo-router';
import { Ionicons } from '@expo/vector-icons';
import { useEffect, useMemo, useState } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import ShareDrawerContent from '../../src/mobile/components/ShareDrawerContent';
import { createLedgerAppService } from '../../src/mobile/services/ledgerAppService';
import { getActiveShareState, initializeActiveShare, subscribeActiveShare } from '../../src/mobile/state/activeShareStore';
import { subscribeExpenseRefresh } from '../../src/mobile/state/expenseRefreshStore';
import { radiusTokens, shellLayoutTokens, spacingTokens, touchTarget } from '../../src/mobile/theme/tokens';
import { typographyTokens } from '../../src/mobile/theme/typography';
import { useTheme } from '../../src/mobile/theme/useTheme';
import { createNavigationTheme } from '../../src/mobile/theme/navigationTheme';

const appService = createLedgerAppService();

export default function TabsLayout(): JSX.Element {
  const router = useRouter();
  const [isDrawerOpen, setDrawerOpen] = useState(false);
  const [activeShareId, setActiveShareId] = useState<string | null>(getActiveShareState().activeShareId);
  const [activeShareTitle, setActiveShareTitle] = useState<string | null>(null);
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const tabBarBottomPadding = insets.bottom;
  const drawerWidth = Math.min(Math.max(width * 0.82, 300), 400);

  const { colors, isDark } = useTheme();
  const navTheme = useMemo(() => createNavigationTheme(colors, isDark), [colors, isDark]);

  useEffect(() => {
    void initializeActiveShare();
  }, []);

  useEffect(() => subscribeActiveShare((state) => setActiveShareId(state.activeShareId)), []);

  useEffect(() => {
    let cancelled = false;
    async function loadShareTitle(shareId: string | null): Promise<void> {
      if (!shareId) {
        if (!cancelled) {
          setActiveShareTitle(null);
        }
        return;
      }
      try {
        const snapshot = await appService.loadHomeSnapshot({ selectedLedgerId: shareId });
        if (!cancelled) {
          setActiveShareTitle(snapshot.hasLedger ? snapshot.title : null);
        }
      } catch {
        if (!cancelled) {
          setActiveShareTitle(null);
        }
      }
    }

    void loadShareTitle(activeShareId);
    const unsubscribeRefresh = subscribeExpenseRefresh(() => {
      void loadShareTitle(getActiveShareState().activeShareId);
    });
    return () => {
      cancelled = true;
      unsubscribeRefresh();
    };
  }, [activeShareId]);

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        headerShell: {
          backgroundColor: colors.card,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          paddingTop: insets.top,
        },
        headerRow: {
          minHeight: 56,
          paddingHorizontal: spacingTokens.md,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacingTokens.sm,
        },
        headerActionButton: {
          width: touchTarget.minimum,
          height: touchTarget.minimum,
          borderRadius: radiusTokens.md,
          alignItems: 'center',
          justifyContent: 'center',
        },
        headerActionPressed: {
          backgroundColor: colors.subtleSurface,
        },
        headerRightSpacer: {
          width: touchTarget.minimum,
          height: touchTarget.minimum,
        },
        headerCenter: {
          flex: 1,
          alignItems: 'center',
          justifyContent: 'center',
        },
        headerTitleText: {
          fontSize: 19,
          lineHeight: 24,
          fontWeight: '700',
          color: colors.textPrimary,
          textAlign: 'center',
        },
        headerSubtitleText: {
          fontSize: 12,
          lineHeight: 16,
          color: colors.textMuted,
          textAlign: 'center',
        },
        overlay: {
          flex: 1,
        },
        backdrop: {
          position: 'absolute',
          inset: 0,
          backgroundColor: colors.scrim,
        },
        drawer: {
          position: 'absolute',
          left: 0,
          top: 0,
          bottom: 0,
          width: drawerWidth,
          backgroundColor: colors.card,
          borderRightWidth: 1,
          borderRightColor: colors.border,
        },
        tabBarStyle: {
          backgroundColor: colors.card,
          borderTopColor: colors.border,
          borderTopWidth: 1,
          height: shellLayoutTokens.tabBarHeight + tabBarBottomPadding,
          paddingBottom: tabBarBottomPadding + 4,
          paddingTop: 6,
        },
      }),
    [colors, insets.top, tabBarBottomPadding, drawerWidth],
  );

  return (
    <>
      <Tabs
        screenOptions={{
          theme: navTheme,
          header: ({ options }) => {
            const title = typeof options.title === 'string' ? options.title : '';
            const isHomeTab = title === 'Dumshare';
            const showShareSubtitle = Boolean(activeShareTitle && !isHomeTab);
            return (
              <View style={dynamicStyles.headerShell}>
                <View style={dynamicStyles.headerRow}>
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Open share drawer"
                    onPress={() => setDrawerOpen((current) => !current)}
                    style={({ pressed }) => [
                      dynamicStyles.headerActionButton,
                      pressed && dynamicStyles.headerActionPressed,
                    ]}
                  >
                    <Ionicons name="menu-outline" size={24} color={colors.textPrimary} />
                  </Pressable>
                  <View style={dynamicStyles.headerCenter}>
                    <Text numberOfLines={1} style={dynamicStyles.headerTitleText}>
                      {title}
                    </Text>
                    {showShareSubtitle ? (
                      <Text numberOfLines={1} style={dynamicStyles.headerSubtitleText}>
                        {activeShareTitle}
                      </Text>
                    ) : null}
                  </View>
                  {activeShareId && !isHomeTab ? (
                    <Pressable
                      accessibilityRole="button"
                      accessibilityLabel="New expense"
                      onPress={() => router.push('/add-expense')}
                      style={({ pressed }) => [
                        dynamicStyles.headerActionButton,
                        pressed && dynamicStyles.headerActionPressed,
                      ]}
                    >
                      <Ionicons name="add" size={24} color={colors.accent} />
                    </Pressable>
                  ) : (
                    <View style={dynamicStyles.headerRightSpacer} />
                  )}
                </View>
              </View>
            );
          },
          tabBarStyle: dynamicStyles.tabBarStyle,
          tabBarIconStyle: {
            marginBottom: 2,
          },
          tabBarLabelStyle: {
            ...typographyTokens.label,
            fontSize: 11,
            lineHeight: 14,
          },
          tabBarActiveTintColor: colors.accent,
          tabBarInactiveTintColor: colors.textMuted,
        }}
      >
        <Tabs.Screen
          name="index"
          options={{
            title: 'Dumshare',
            tabBarLabel: 'Home',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'home' : 'home-outline'} size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="ledger"
          options={{
            title: 'Ledger',
            tabBarLabel: 'Ledger',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'receipt' : 'receipt-outline'} size={size} color={color} />
            ),
          }}
        />
        <Tabs.Screen
          name="settle-up"
          options={{
            title: 'Settle Up',
            tabBarLabel: 'Settle Up',
            tabBarIcon: ({ color, size, focused }) => (
              <Ionicons name={focused ? 'swap-horizontal' : 'swap-horizontal-outline'} size={size} color={color} />
            ),
          }}
        />
      </Tabs>
      <Modal
        transparent
        visible={isDrawerOpen}
        animationType="fade"
        onRequestClose={() => setDrawerOpen(false)}
      >
        <View style={dynamicStyles.overlay}>
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Close share drawer"
            style={dynamicStyles.backdrop}
            onPress={() => setDrawerOpen(false)}
          />
          <View accessibilityViewIsModal style={dynamicStyles.drawer}>
            <ShareDrawerContent onClose={() => setDrawerOpen(false)} />
          </View>
        </View>
      </Modal>
    </>
  );
}
