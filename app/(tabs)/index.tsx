import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { loadHomeSnapshotModel, type HomeSnapshotModel } from '../../src/mobile/controllers/homeSnapshotController';
import { getActiveShareState, initializeActiveShare, subscribeActiveShare } from '../../src/mobile/state/activeShareStore';
import { subscribeExpenseRefresh } from '../../src/mobile/state/expenseRefreshStore';
import { radiusTokens, spacingTokens, touchTarget } from '../../src/mobile/theme/tokens';
import { typographyTokens } from '../../src/mobile/theme/typography';
import { getResponsiveMaxWidth } from '../../src/mobile/theme/layout';
import { useTheme } from '../../src/mobile/theme/useTheme';
import { EmptyStateBlock } from '../../src/mobile/components/AppScaffold';
import { AppIcon } from '../../src/mobile/components/AppIcon';
import { Button } from '../../src/mobile/components/Button';
import { ParticipantAvatar } from '../../src/mobile/components/ParticipantAvatar';

export default function HomeScreen(): JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const maxWidth = getResponsiveMaxWidth(width);
  const isWide = width >= 840;
  const isVeryWide = width >= 1200;
  const statCardWidth = isVeryWide ? '31.5%' : isWide ? '32%' : '48%';
  const params = useLocalSearchParams<{ refreshToken?: string }>();
  const [activeShareId, setActiveShareId] = useState<string | null>(getActiveShareState().activeShareId);
  const [model, setModel] = useState<HomeSnapshotModel>({
    shareTitle: null,
    latestActivityLabel: 'No activity',
    participantCount: 0,
    expenseCount: 0,
    totalAmountLabel: '0.00',
    currencyTotals: [],
    participantRows: [],
    latestExpenseCard: null,
  });
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const requestVersion = useRef(0);

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        screen: {
          flex: 1,
          backgroundColor: colors.appBackground,
        },
        content: {
          padding: spacingTokens.lg,
          gap: spacingTokens.lg,
        },
        heroCard: {
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          padding: spacingTokens.lg,
          gap: spacingTokens.md,
        },
        heroTop: {
          gap: spacingTokens.xs,
        },
        eyebrow: {
          ...typographyTokens.sectionLabel,
          fontSize: 11,
          color: colors.accent,
        },
        shareTitle: {
          ...typographyTokens.heading,
          color: colors.textPrimary,
        },
        shareMetaRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.md,
          marginTop: 2,
        },
        shareMetaItem: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
        },
        shareMetaText: {
          fontSize: 13,
          color: colors.textMuted,
        },
        helper: {
          color: colors.textMuted,
          fontSize: 14,
          lineHeight: 20,
        },
        section: {
          gap: spacingTokens.sm,
        },
        sectionLabel: {
          ...typographyTokens.sectionLabel,
          color: colors.textMuted,
        },
        stack: {
          gap: spacingTokens.sm,
        },
        balanceCard: {
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          paddingHorizontal: spacingTokens.md,
          paddingVertical: spacingTokens.md,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: spacingTokens.md,
        },
        balanceNameColumn: {
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.sm,
        },
        balanceTextWrap: {
          flex: 1,
          gap: 2,
        },
        balanceName: {
          color: colors.textPrimary,
          fontSize: 16,
          fontWeight: '600',
        },
        balanceStatus: {
          color: colors.textMuted,
          fontSize: 12,
        },
        balanceAmount: {
          ...typographyTokens.money,
          color: colors.textPrimary,
          fontSize: 16,
          fontWeight: '700',
          textAlign: 'right',
        },
        balanceAmountPositive: {
          color: colors.success,
        },
        balanceAmountNegative: {
          color: colors.destructive,
        },
        balanceAmountSettled: {
          color: colors.textMuted,
        },
        balanceAmountStack: {
          alignItems: 'flex-end',
          gap: 2,
        },
        latestExpenseCard: {
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          padding: spacingTokens.md,
          gap: spacingTokens.sm,
        },
        latestExpenseCardPressed: {
          opacity: 0.85,
        },
        latestTopRow: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: spacingTokens.md,
        },
        latestMainBlock: {
          flex: 1,
          gap: 4,
        },
        latestTitle: {
          color: colors.textPrimary,
          fontSize: 16,
          fontWeight: '600',
        },
        latestMetaLead: {
          color: colors.textSecondary,
          fontSize: 14,
        },
        latestMetaRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 5,
        },
        latestMeta: {
          color: colors.textMuted,
          fontSize: 13,
        },
        latestAmount: {
          ...typographyTokens.money,
          color: colors.textPrimary,
          fontSize: 20,
          fontWeight: '700',
        },
        latestBottomRow: {
          paddingTop: spacingTokens.sm,
          borderTopWidth: 1,
          borderTopColor: colors.subtleBorder,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
        },
        viewDetailsButton: {
          minHeight: touchTarget.minimum - 8,
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          paddingHorizontal: spacingTokens.xs,
        },
        viewDetailsText: {
          color: colors.accent,
          fontSize: 13,
          fontWeight: '600',
        },
        statsRow: {
          flexDirection: 'row',
          flexWrap: 'wrap',
          gap: spacingTokens.sm,
          justifyContent: 'flex-start',
        },
        statCard: {
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          padding: spacingTokens.md,
          gap: spacingTokens.xs,
          minHeight: 88,
          justifyContent: 'center',
        },
        statValue: {
          ...typographyTokens.money,
          color: colors.textPrimary,
          fontSize: 20,
          fontWeight: '700',
        },
        statLabel: {
          color: colors.textMuted,
          fontSize: 13,
          fontWeight: '500',
        },
        emptyWrap: {
          alignItems: 'center',
          gap: spacingTokens.lg,
          marginVertical: spacingTokens.xl,
          paddingHorizontal: spacingTokens.md,
        },
        emptyCopy: {
          alignItems: 'center',
          gap: spacingTokens.xs,
          maxWidth: 340,
        },
        emptySubtitle: {
          color: colors.textMuted,
          fontSize: 14,
          lineHeight: 20,
          textAlign: 'center',
        },
        emptyActionWrap: {
          width: '100%',
          maxWidth: 280,
        },
        errorCard: {
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.destructive,
          borderRadius: radiusTokens.md,
          padding: spacingTokens.md,
          gap: spacingTokens.sm,
        },
        errorText: {
          color: colors.destructive,
          fontSize: 14,
        },
      }),
    [colors],
  );

  useEffect(() => subscribeActiveShare((state) => setActiveShareId(state.activeShareId)), []);
  useEffect(
    () =>
      subscribeExpenseRefresh(() => {
        void reload(getActiveShareState().activeShareId);
      }),
    [],
  );

  async function reload(nextShareId: string | null): Promise<void> {
    requestVersion.current += 1;
    const version = requestVersion.current;

    setIsLoading(true);
    try {
      const resolvedShareId = nextShareId ?? (await initializeActiveShare());
      if (version !== requestVersion.current) {
        return;
      }

      if (!resolvedShareId) {
        setModel({
          shareTitle: null,
          latestActivityLabel: 'No activity',
          participantCount: 0,
          expenseCount: 0,
          totalAmountLabel: '0.00',
          currencyTotals: [],
          participantRows: [],
          latestExpenseCard: null,
        });
        setError(null);
        return;
      }

      const nextModel = await loadHomeSnapshotModel({ selectedLedgerId: resolvedShareId });
      if (version !== requestVersion.current) {
        return;
      }
      setModel(nextModel);
      setError(null);
    } catch {
      if (version !== requestVersion.current) {
        return;
      }
      setError('Could not load share snapshot. Pull to refresh or switch share from the menu.');
    } finally {
      if (version === requestVersion.current) {
        setIsLoading(false);
      }
    }
  }

  useEffect(() => {
    void reload(activeShareId);
  }, [activeShareId]);

  useFocusEffect(
    useCallback(() => {
      void reload(getActiveShareState().activeShareId);
      return undefined;
    }, []),
  );

  useEffect(() => {
    if (!params.refreshToken) {
      return;
    }
    void reload(getActiveShareState().activeShareId);
  }, [params.refreshToken]);

  function rowStatus(statusLabel: HomeSnapshotModel['participantRows'][number]['statusLabel']): string {
    if (statusLabel === 'mixed') {
      return 'Mixed by currency';
    }
    if (statusLabel === 'owes') {
      return 'Owes the group';
    }
    if (statusLabel === 'is owed') {
      return 'Is owed by the group';
    }
    return 'All settled up';
  }

  function balanceColorStyle(label: string) {
    if (label.startsWith('-')) {
      return dynamicStyles.balanceAmountNegative;
    }
    if (label.startsWith('+0.00') || label === '0.00') {
      return dynamicStyles.balanceAmountSettled;
    }
    if (label.startsWith('+')) {
      return dynamicStyles.balanceAmountPositive;
    }
    return null;
  }

  return (
    <ScrollView
      style={dynamicStyles.screen}
      contentContainerStyle={[
        dynamicStyles.content,
        { paddingBottom: insets.bottom + spacingTokens.xl, maxWidth, alignSelf: 'center', width: '100%' },
      ]}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={() => {
            if (refreshing) {
              return;
            }
            setRefreshing(true);
            void reload(activeShareId).finally(() => setRefreshing(false));
          }}
        />
      }
    >
      {isLoading ? (
        <View accessibilityLiveRegion="polite" style={dynamicStyles.section}>
          <Text style={dynamicStyles.helper}>Loading share details...</Text>
        </View>
      ) : null}

      {error ? (
        <View accessibilityLiveRegion="polite" style={dynamicStyles.errorCard}>
          <Text style={dynamicStyles.errorText}>{error}</Text>
          <Button variant="secondary" onPress={() => void reload(activeShareId)}>
            Try Again
          </Button>
        </View>
      ) : null}

      {!isLoading && model.shareTitle ? (
        <View style={dynamicStyles.heroCard}>
          <View style={dynamicStyles.heroTop}>
            <Text style={dynamicStyles.eyebrow}>ACTIVE SHARE</Text>
            <Text style={dynamicStyles.shareTitle}>{model.shareTitle}</Text>
            <View style={dynamicStyles.shareMetaRow}>
              <View style={dynamicStyles.shareMetaItem}>
                <Ionicons name="people-outline" size={14} color={colors.textMuted} />
                <Text style={dynamicStyles.shareMetaText}>
                  {model.participantCount} {model.participantCount === 1 ? 'person' : 'people'}
                </Text>
              </View>
              <View style={dynamicStyles.shareMetaItem}>
                <Ionicons name="receipt-outline" size={14} color={colors.textMuted} />
                <Text style={dynamicStyles.shareMetaText}>
                  {model.expenseCount} {model.expenseCount === 1 ? 'expense' : 'expenses'}
                </Text>
              </View>
            </View>
          </View>
          <Button
            fullWidth
            leftIcon={<Ionicons name="add-circle-outline" size={19} color={colors.accentForeground} />}
            onPress={() => router.push('/add-expense')}
          >
            Add Expense
          </Button>
        </View>
      ) : null}

      {!isLoading && !model.shareTitle ? (
        <View style={dynamicStyles.emptyWrap}>
          <AppIcon size={80} />
          <View style={dynamicStyles.emptyCopy}>
            <Text style={dynamicStyles.shareTitle}>Welcome to Dumshare</Text>
            <Text style={dynamicStyles.emptySubtitle}>
              Create a share to track group expenses and keep every balance clear.
            </Text>
          </View>
          <View style={dynamicStyles.emptyActionWrap}>
            <Button fullWidth onPress={() => router.push('/(setup)/create-share')}>
              Create a Share
            </Button>
          </View>
        </View>
      ) : null}

      {!isLoading && model.expenseCount === 0 && model.shareTitle ? (
        <EmptyStateBlock
          title="No expenses yet"
          message="Add the first expense above to start tracking who owes what and how each cost is split."
        />
      ) : null}

      {!isLoading && model.participantRows.length > 0 ? (
        <View style={dynamicStyles.section}>
          <Text style={dynamicStyles.sectionLabel}>Current Status</Text>
          <View style={dynamicStyles.stack}>
            {model.participantRows.map((row) => (
              <View key={row.participantId ?? `${row.participantName}-${row.netAmountLabel}`} style={dynamicStyles.balanceCard}>
                <View style={dynamicStyles.balanceNameColumn}>
                  <ParticipantAvatar name={row.participantName} icon={row.icon} size="md" />
                  <View style={dynamicStyles.balanceTextWrap}>
                    <Text numberOfLines={2} style={dynamicStyles.balanceName}>
                      {row.participantName}
                    </Text>
                    <Text style={dynamicStyles.balanceStatus}>{rowStatus(row.statusLabel)}</Text>
                  </View>
                </View>
                <View style={dynamicStyles.balanceAmountStack}>
                  {row.balanceLabels.map((label) => (
                    <Text key={`${row.participantName}-${label}`} style={[dynamicStyles.balanceAmount, balanceColorStyle(label)]}>
                      {label}
                    </Text>
                  ))}
                </View>
              </View>
            ))}
          </View>
        </View>
      ) : null}

      {!isLoading && model.shareTitle ? (
        <>
          {model.latestExpenseCard ? (
            <View style={dynamicStyles.section}>
              <Text style={dynamicStyles.sectionLabel}>Last Entered Expense</Text>
              <Pressable
                accessibilityRole="button"
                style={({ pressed }) => [
                  dynamicStyles.latestExpenseCard,
                  pressed && dynamicStyles.latestExpenseCardPressed,
                ]}
                onPress={() =>
                  router.push({
                    pathname: '/(tabs)/ledger',
                    params: { expenseId: model.latestExpenseCard?.expenseId },
                  })
                }
              >
                <View style={dynamicStyles.latestTopRow}>
                  <View style={dynamicStyles.latestMainBlock}>
                    <Text style={dynamicStyles.latestTitle}>{model.latestExpenseCard.title}</Text>
                    <Text style={dynamicStyles.latestMetaLead}>{model.latestExpenseCard.payerLabel}</Text>
                  </View>
                  <Text style={dynamicStyles.latestAmount}>{model.latestExpenseCard.amountLabel}</Text>
                </View>
                <View style={dynamicStyles.latestBottomRow}>
                  <View style={dynamicStyles.latestMetaRow}>
                    <Ionicons name="time-outline" size={14} color={colors.textMuted} />
                    <Text style={dynamicStyles.latestMeta}>{model.latestExpenseCard.timestampLabel}</Text>
                  </View>
                  <View style={dynamicStyles.viewDetailsButton}>
                    <Text style={dynamicStyles.viewDetailsText}>View Details</Text>
                    <Ionicons name="chevron-forward" size={14} color={colors.accent} />
                  </View>
                </View>
              </Pressable>
            </View>
          ) : null}

          <View style={dynamicStyles.section}>
            <Text style={dynamicStyles.sectionLabel}>Summary</Text>
            <View style={dynamicStyles.statsRow}>
              <View style={[dynamicStyles.statCard, { width: statCardWidth }]}>
                <Text style={dynamicStyles.statValue}>{model.expenseCount}</Text>
                <Text style={dynamicStyles.statLabel}>Total Expenses</Text>
              </View>
              {model.currencyTotals.length > 0 ? (
                model.currencyTotals.map((currencyTotal) => (
                  <View key={currencyTotal.currency || 'base'} style={[dynamicStyles.statCard, { width: statCardWidth }]}>
                    <Text style={dynamicStyles.statValue}>{currencyTotal.totalAmountLabel}</Text>
                    <Text style={dynamicStyles.statLabel}>
                      {currencyTotal.currency ? `Total ${currencyTotal.currency}` : 'Total Amount'}
                    </Text>
                  </View>
                ))
              ) : (
                <View style={[dynamicStyles.statCard, { width: statCardWidth }]}>
                  <Text style={dynamicStyles.statValue}>{model.totalAmountLabel}</Text>
                  <Text style={dynamicStyles.statLabel}>Total Amount</Text>
                </View>
              )}
            </View>
          </View>
        </>
      ) : null}
    </ScrollView>
  );
}
