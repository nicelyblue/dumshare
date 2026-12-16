import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Modal, Pressable, RefreshControl, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import {
  deleteExpenseById,
  loadLedgerHistoryModel,
  loadLedgerExpenseDetailsModel,
  type LedgerHistoryModel,
  type LedgerExpenseDetailsModel,
} from '../../src/mobile/controllers/ledgerHistoryController';
import { LedgerHistoryList } from '../../src/mobile/components/LedgerHistoryList';
import { LedgerEntryDetailModal } from '../../src/mobile/components/LedgerEntryDetailModal';
import { getActiveShareState, initializeActiveShare, subscribeActiveShare } from '../../src/mobile/state/activeShareStore';
import { subscribeExpenseRefresh } from '../../src/mobile/state/expenseRefreshStore';
import { LongPressActionSheet } from '../../src/mobile/components/LongPressActionSheet';
import { setPendingExpenseDraft } from '../../src/mobile/state/expenseDraftStore';
import { router, useLocalSearchParams } from 'expo-router';
import { radiusTokens, spacingTokens } from '../../src/mobile/theme/tokens';
import { typographyTokens } from '../../src/mobile/theme/typography';
import { useTheme } from '../../src/mobile/theme/useTheme';
import { EmptyStateBlock } from '../../src/mobile/components/AppScaffold';
import { getResponsiveMaxWidth } from '../../src/mobile/theme/layout';
import { Button } from '../../src/mobile/components/Button';

export default function LedgerScreen(): JSX.Element {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const maxWidth = getResponsiveMaxWidth(width);
  const params = useLocalSearchParams<{ expenseId?: string }>();
  const [activeShareId, setActiveShareId] = useState<string | null>(getActiveShareState().activeShareId);
  const [model, setModel] = useState<LedgerHistoryModel>({
    summary: {
      currencyTotals: [],
    },
    entries: [],
  });
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedExpenseId, setSelectedExpenseId] = useState<string | null>(null);
  const [actionSheetVisible, setActionSheetVisible] = useState(false);
  const [deleteConfirmVisible, setDeleteConfirmVisible] = useState(false);
  const [detailModalVisible, setDetailModalVisible] = useState(false);
  const [detailModel, setDetailModel] = useState<LedgerExpenseDetailsModel | null>(null);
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
        errorCard: {
          backgroundColor: colors.card,
          borderRadius: radiusTokens.md,
          borderWidth: 1,
          borderColor: colors.destructive,
          padding: spacingTokens.md,
          gap: spacingTokens.sm,
        },
        error: {
          color: colors.destructive,
          fontSize: 14,
        },
        summaryCard: {
          borderRadius: radiusTokens.md,
          borderWidth: 1,
          borderColor: colors.border,
          padding: spacingTokens.lg,
          backgroundColor: colors.card,
          gap: spacingTokens.md,
        },
        summaryHeaderRow: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacingTokens.sm,
        },
        summaryLabel: {
          ...typographyTokens.sectionLabel,
          color: colors.textMuted,
        },
        countPill: {
          backgroundColor: colors.accentAlt,
          borderRadius: radiusTokens.pill,
          paddingHorizontal: spacingTokens.sm,
          paddingVertical: 3,
        },
        countPillText: {
          color: colors.accent,
          fontSize: 12,
          fontWeight: '700',
        },
        summaryTotalsList: {
          gap: spacingTokens.xs,
        },
        summaryTotalRow: {
          flexDirection: 'row',
          alignItems: 'baseline',
          justifyContent: 'space-between',
          gap: spacingTokens.sm,
        },
        summaryCurrencyLabel: {
          color: colors.textMuted,
          fontSize: 13,
          fontWeight: '700',
          letterSpacing: 0.5,
        },
        summaryValue: {
          ...typographyTokens.money,
          color: colors.textPrimary,
          fontSize: 26,
          fontWeight: '700',
        },
        section: {
          gap: spacingTokens.sm,
        },
        sectionLabel: {
          ...typographyTokens.sectionLabel,
          color: colors.textMuted,
        },
        helper: {
          color: colors.textMuted,
          fontSize: 14,
        },
        modalOverlay: {
          flex: 1,
          justifyContent: 'flex-end',
          backgroundColor: colors.scrim,
        },
        modalBackdrop: {
          flex: 1,
        },
        confirmSheet: {
          backgroundColor: colors.card,
          borderTopLeftRadius: radiusTokens.lg,
          borderTopRightRadius: radiusTokens.lg,
          borderTopWidth: 1,
          borderColor: colors.border,
          paddingHorizontal: spacingTokens.lg,
          paddingTop: spacingTokens.md,
          gap: spacingTokens.sm,
        },
        handle: {
          width: 36,
          height: 4,
          borderRadius: radiusTokens.pill,
          backgroundColor: colors.border,
          alignSelf: 'center',
          marginBottom: spacingTokens.xs,
        },
        confirmTitle: {
          color: colors.textPrimary,
          fontSize: 18,
          fontWeight: '700',
        },
        confirmBody: {
          color: colors.textMuted,
          fontSize: 14,
          lineHeight: 20,
          marginBottom: spacingTokens.xs,
        },
      }),
    [colors],
  );

  const openEntryDetail = useCallback(
    (expenseId: string) => {
      void loadLedgerExpenseDetailsModel({
        expenseId,
        selectedLedgerId: getActiveShareState().activeShareId,
      }).then((nextDetail) => {
        setDetailModel(nextDetail);
        setDetailModalVisible(true);
      });
    },
    [],
  );

  const openEntryActions = useCallback((expenseId: string) => {
    setSelectedExpenseId(expenseId);
    setActionSheetVisible(true);
  }, []);

  const editExpenseById = useCallback((expenseId: string) => {
    setDetailModalVisible(false);
    setPendingExpenseDraft({ expenseId, selectedLedgerId: getActiveShareState().activeShareId });
    router.push('/add-expense');
  }, []);

  const promptDeleteExpense = useCallback((expenseId: string) => {
    setDetailModalVisible(false);
    setSelectedExpenseId(expenseId);
    setDeleteConfirmVisible(true);
  }, []);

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

    try {
      setIsLoading(true);
      const resolvedShareId = nextShareId ?? (await initializeActiveShare());
      if (version !== requestVersion.current) {
        return;
      }

      if (!resolvedShareId) {
        setModel({ summary: { currencyTotals: [] }, entries: [] });
        setError(null);
        return;
      }

      const nextModel = await loadLedgerHistoryModel({ selectedLedgerId: resolvedShareId });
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
      {error ? (
        <View style={dynamicStyles.errorCard}>
          <Text style={dynamicStyles.error}>{error}</Text>
          <Button variant="secondary" onPress={() => void reload(activeShareId)}>
            Retry
          </Button>
        </View>
      ) : null}

      {!isLoading && !activeShareId ? (
        <EmptyStateBlock
          title="No active share"
          message="Create or select a share to track and review your expenses."
          action={
            <Button fullWidth onPress={() => router.push('/(setup)/create-share')}>
              Create a Share
            </Button>
          }
        />
      ) : (
        <>
          <View style={dynamicStyles.summaryCard}>
            <View style={dynamicStyles.summaryHeaderRow}>
              <Text style={dynamicStyles.summaryLabel}>Total Expenses</Text>
              <View style={dynamicStyles.countPill}>
                <Text style={dynamicStyles.countPillText}>
                  {model.entries.length} {model.entries.length === 1 ? 'item' : 'items'}
                </Text>
              </View>
            </View>
            {model.summary.currencyTotals.length === 0 ? (
              <Text style={dynamicStyles.summaryValue}>0.00</Text>
            ) : (
              <View style={dynamicStyles.summaryTotalsList}>
                {model.summary.currencyTotals.map((total) => (
                  <View key={total.currency || 'base'} style={dynamicStyles.summaryTotalRow}>
                    <Text style={dynamicStyles.summaryCurrencyLabel}>{total.currency || 'BASE'}</Text>
                    <Text style={dynamicStyles.summaryValue}>{total.totalLabel}</Text>
                  </View>
                ))}
              </View>
            )}
          </View>

          {isLoading ? (
            <Text style={dynamicStyles.helper}>Loading expenses…</Text>
          ) : !error && model.entries.length === 0 ? (
            <EmptyStateBlock
              title="No expenses yet"
              message="Add the first expense to see who owes what and how the split works."
              action={
                <Button fullWidth onPress={() => router.push('/add-expense')}>
                  Add Expense
                </Button>
              }
            />
          ) : !error ? (
            <View style={dynamicStyles.section}>
              <Text style={dynamicStyles.sectionLabel}>Expense History</Text>
              <LedgerHistoryList
                model={model}
                highlightedExpenseId={params.expenseId ?? null}
                onPressEntry={openEntryDetail}
                onLongPressEntry={openEntryActions}
                onPressEntryActions={openEntryActions}
              />
            </View>
          ) : null}
        </>
      )}

      <LongPressActionSheet
        visible={actionSheetVisible}
        onClose={() => setActionSheetVisible(false)}
        title="Expense actions"
        options={[
          { key: 'edit', label: 'Edit' },
          { key: 'delete', label: 'Delete', destructive: true },
        ]}
        onSelect={(key) => {
          if (!selectedExpenseId) {
            return;
          }

          if (key === 'edit') {
            editExpenseById(selectedExpenseId);
            return;
          }

          setDeleteConfirmVisible(true);
        }}
      />

      {deleteConfirmVisible ? (
        <Modal transparent visible={deleteConfirmVisible} animationType="fade" onRequestClose={() => setDeleteConfirmVisible(false)}>
          <View style={dynamicStyles.modalOverlay}>
            <Pressable style={dynamicStyles.modalBackdrop} onPress={() => setDeleteConfirmVisible(false)} />
            <View
              style={[
                dynamicStyles.confirmSheet,
                { width: '100%', maxWidth, alignSelf: 'center', paddingBottom: insets.bottom + spacingTokens.md },
              ]}
            >
              <View style={dynamicStyles.handle} />
              <Text style={dynamicStyles.confirmTitle}>Delete expense?</Text>
              <Text style={dynamicStyles.confirmBody}>This removes the expense and updates everyone’s balances.</Text>
              <Button
                variant="destructive"
                fullWidth
                onPress={() => {
                  if (!selectedExpenseId) {
                    setDeleteConfirmVisible(false);
                    return;
                  }
                  setDeleteConfirmVisible(false);
                  void deleteExpenseById({ expenseId: selectedExpenseId, selectedLedgerId: activeShareId }).then(() =>
                    reload(activeShareId),
                  );
                }}
              >
                Delete
              </Button>
              <Button variant="secondary" fullWidth onPress={() => setDeleteConfirmVisible(false)}>
                Cancel
              </Button>
            </View>
          </View>
        </Modal>
      ) : null}

      {detailModalVisible && detailModel ? (
        <LedgerEntryDetailModal
          visible={detailModalVisible}
          model={detailModel}
          onClose={() => setDetailModalVisible(false)}
          onEdit={editExpenseById}
          onDelete={promptDeleteExpense}
        />
      ) : null}
    </ScrollView>
  );
}
