import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Animated,
  Easing,
  Keyboard,
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  useWindowDimensions,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { loadExpenseFormModel, submitExpenseForm } from '../src/mobile/controllers/expenseFormController';
import { consumePendingExpenseDraft } from '../src/mobile/state/expenseDraftStore';
import { getActiveShareState, initializeActiveShare } from '../src/mobile/state/activeShareStore';
import { createLedgerAppService } from '../src/mobile/services/ledgerAppService';
import { radiusTokens, spacingTokens, touchTarget } from '../src/mobile/theme/tokens';
import { typographyTokens } from '../src/mobile/theme/typography';
import { useTheme } from '../src/mobile/theme/useTheme';
import { CURRENCY_OPTIONS, DEFAULT_CURRENCY_CODE, fuzzyCurrencySearch } from '../src/domain/currency/catalog';
import { FormNumberInput, FormSelectButton, FormTextInput } from '../src/mobile/components/FormFields';
import { Button } from '../src/mobile/components/Button';
import { BottomActionBar, ScreenScroll } from '../src/mobile/components/AppScaffold';
import { getResponsiveMaxWidth, layoutTokens } from '../src/mobile/theme/layout';
import { ScreenHeader } from '../src/mobile/components/ScreenHeader';
import { SelectionRow } from '../src/mobile/components/SelectionRow';
import { ChoiceChip } from '../src/mobile/components/ChoiceChip';
import { ParticipantAvatar } from '../src/mobile/components/ParticipantAvatar';
import { CurrencyPickerSheet } from '../src/mobile/components/CurrencyPickerSheet';
import { ThemedAlertDialog, type ThemedAlertButton } from '../src/mobile/components/ThemedAlertDialog';
import {
  autoBalanceExactValues,
  autoBalancePercentValues,
  parseNonNegativeScaledInt,
  updateExactValueWithAutoBalance,
  updatePercentValueWithAutoBalance,
} from '../src/mobile/utils/splitAutoBalance';

type PickerMode = 'none' | 'currency' | 'paidBy' | 'splitBetween';
type SplitMethod = 'equal' | 'exact' | 'percent';
type SplitMode = SplitMethod;

export function formatLocalExpenseDate(date = new Date()): string {
  const year = date.getFullYear();
  const month = `${date.getMonth() + 1}`.padStart(2, '0');
  const day = `${date.getDate()}`.padStart(2, '0');
  return `${year}-${month}-${day}`;
}

export function isValidExpenseDate(value: string): boolean {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!match) {
    return false;
  }
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  const date = new Date(year, month - 1, day);
  return date.getFullYear() === year && date.getMonth() === month - 1 && date.getDate() === day;
}

export function allocatePercentageSplitMinor(
  totalMinor: number,
  participantIds: string[],
  percentValues: Record<string, string>,
): Record<string, number> {
  const rows = participantIds.map((participantId, order) => {
    const percentageBps = parseNonNegativeScaledInt(percentValues[participantId], 100);
    const numerator = totalMinor * percentageBps;
    return {
      participantId,
      order,
      owedAmountMinor: Math.floor(numerator / 10000),
      remainder: numerator % 10000,
    };
  });
  let remainderMinor = totalMinor - rows.reduce((sum, row) => sum + row.owedAmountMinor, 0);
  const rankedRows = rows.slice().sort((left, right) => right.remainder - left.remainder || left.order - right.order);
  for (let index = 0; remainderMinor > 0 && rankedRows.length > 0; index += 1) {
    rankedRows[index % rankedRows.length].owedAmountMinor += 1;
    remainderMinor -= 1;
  }
  return Object.fromEntries(rows.map((row) => [row.participantId, row.owedAmountMinor]));
}

function derivePercentValues(
  totalMinor: number,
  participantIds: string[],
  exactAmountsMinor: Record<string, number>,
): Record<string, string> {
  if (totalMinor <= 0) {
    return {};
  }
  const rows = participantIds.map((participantId, order) => {
    const rawBps = ((exactAmountsMinor[participantId] ?? 0) * 10000) / totalMinor;
    return { participantId, order, bps: Math.floor(rawBps), remainder: rawBps - Math.floor(rawBps) };
  });
  let remainderBps = 10000 - rows.reduce((sum, row) => sum + row.bps, 0);
  const rankedRows = rows.slice().sort((left, right) => right.remainder - left.remainder || left.order - right.order);
  for (let index = 0; remainderBps > 0 && rankedRows.length > 0; index += 1) {
    rankedRows[index % rankedRows.length].bps += 1;
    remainderBps -= 1;
  }
  return Object.fromEntries(rows.map((row) => [row.participantId, `${row.bps / 100}`]));
}

export default function AddExpenseScreen(): JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const maxWidth = getResponsiveMaxWidth(width);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [defaultShareCurrency, setDefaultShareCurrency] = useState(DEFAULT_CURRENCY_CODE);
  const [currency, setCurrency] = useState(DEFAULT_CURRENCY_CODE);
  const [expenseDate, setExpenseDate] = useState(formatLocalExpenseDate());
  const [splitMode, setSplitMode] = useState<SplitMode>('equal');
  const [exactValues, setExactValues] = useState<Record<string, string>>({});
  const [percentValues, setPercentValues] = useState<Record<string, string>>({});
  const [editingExpenseId, setEditingExpenseId] = useState<string | null>(null);
  const [editingLedgerId, setEditingLedgerId] = useState<string | null>(null);
  const [shareTitle, setShareTitle] = useState('');
  const [participants, setParticipants] = useState<Array<{ participantId: string; displayName: string; icon?: string | null }>>([]);
  const [payerParticipantId, setPayerParticipantId] = useState<string>('');
  const [splitParticipantIds, setSplitParticipantIds] = useState<string[]>([]);
  const [pickerMode, setPickerMode] = useState<PickerMode>('none');
  const [searchQuery, setSearchQuery] = useState('');
  const [splitConfigVisible, setSplitConfigVisible] = useState(false);
  const [configMethod, setConfigMethod] = useState<SplitMethod>('exact');
  const [configParticipantIds, setConfigParticipantIds] = useState<string[]>([]);
  const [configExactValues, setConfigExactValues] = useState<Record<string, string>>({});
  const [configPercentValues, setConfigPercentValues] = useState<Record<string, string>>({});
  const [pinnedExactIds, setPinnedExactIds] = useState<Set<string>>(() => new Set());
  const [pinnedPercentIds, setPinnedPercentIds] = useState<Set<string>>(() => new Set());
  const [isSaving, setIsSaving] = useState(false);
  const [alertDialog, setAlertDialog] = useState<{ title: string; message: string; buttons: ThemedAlertButton[] } | null>(null);

  const modalScaleAnim = useRef(new Animated.Value(0.96)).current;
  const modalOpacityAnim = useRef(new Animated.Value(0)).current;

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        screen: {
          flex: 1,
          backgroundColor: colors.appBackground,
        },
        formCard: {
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          padding: spacingTokens.lg,
          gap: spacingTokens.md,
        },
        row: {
          flexDirection: 'row',
          gap: spacingTokens.md,
          flexWrap: 'wrap',
        },
        halfField: {
          flex: 1,
          minWidth: 140,
        },
        avatarShift: {
          marginLeft: -8,
        },
        avatarStack: {
          flexDirection: 'row',
          alignItems: 'center',
        },
        plusBadge: {
          marginLeft: 6,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.pill,
          paddingHorizontal: 6,
          paddingVertical: 2,
          backgroundColor: colors.subtleSurface,
        },
        plusBadgeText: {
          fontSize: 11,
          fontWeight: '600',
          color: colors.textMuted,
        },
        sheetOverlay: {
          flex: 1,
          justifyContent: 'flex-end',
          backgroundColor: colors.scrim,
        },
        modalBackdrop: {
          flex: 1,
        },
        sheetCard: {
          backgroundColor: colors.card,
          borderTopLeftRadius: radiusTokens.lg,
          borderTopRightRadius: radiusTokens.lg,
          borderTopWidth: 1,
          borderColor: colors.border,
          paddingHorizontal: spacingTokens.lg,
          paddingTop: spacingTokens.sm,
          gap: spacingTokens.sm,
          maxHeight: '78%',
        },
        handle: {
          width: 36,
          height: 4,
          borderRadius: radiusTokens.pill,
          backgroundColor: colors.border,
          alignSelf: 'center',
          marginBottom: spacingTokens.xs,
        },
        sheetHeaderRow: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        },
        modalTitle: {
          fontSize: 17,
          fontWeight: '700',
          color: colors.textPrimary,
        },
        sheetCloseButton: {
          width: touchTarget.minimum,
          height: touchTarget.minimum,
          borderRadius: radiusTokens.sm,
          alignItems: 'center',
          justifyContent: 'center',
        },
        modalList: {
          height: 300,
          flexShrink: 1,
        },
        modalListContent: {
          paddingBottom: spacingTokens.sm,
        },
        modalRow: {
          minHeight: touchTarget.minimum + 4,
          borderBottomWidth: 1,
          borderBottomColor: colors.subtleBorder,
          paddingVertical: spacingTokens.sm,
          paddingHorizontal: spacingTokens.xs,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
        },
        modalRowPressed: {
          backgroundColor: colors.subtleSurface,
          borderRadius: radiusTokens.sm,
        },
        modalParticipantLabel: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.sm,
          flex: 1,
        },
        modalRowTitle: {
          fontSize: 15,
          fontWeight: '600',
          color: colors.textPrimary,
        },
        splitOverlay: {
          flex: 1,
          backgroundColor: colors.appBackground,
        },
        splitPanel: {
          flex: 1,
          backgroundColor: colors.appBackground,
        },
        splitTopBar: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginBottom: spacingTokens.sm,
        },
        splitTitle: {
          ...typographyTokens.heading,
          fontSize: 22,
          color: colors.textPrimary,
        },
        splitSubtitle: {
          fontSize: 13,
          color: colors.textMuted,
          marginBottom: spacingTokens.md,
        },
        splitCloseButton: {
          width: touchTarget.minimum,
          height: touchTarget.minimum,
          borderRadius: radiusTokens.md,
          borderWidth: 1,
          borderColor: colors.border,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.card,
        },
        pressed: {
          opacity: 0.72,
        },
        totalCard: {
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          backgroundColor: colors.card,
          paddingHorizontal: spacingTokens.md,
          paddingVertical: spacingTokens.md,
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: spacingTokens.md,
        },
        totalLabel: {
          ...typographyTokens.sectionLabel,
          fontSize: 11,
          color: colors.textMuted,
        },
        totalValue: {
          ...typographyTokens.money,
          fontSize: 20,
          fontWeight: '700',
          color: colors.textPrimary,
        },
        splitSectionTitle: {
          ...typographyTokens.sectionLabel,
          color: colors.textMuted,
          marginBottom: spacingTokens.xs,
        },
        methodRow: {
          gap: spacingTokens.sm,
          paddingVertical: 2,
          alignItems: 'center',
        },
        methodScroll: {
          maxHeight: 46,
          marginBottom: spacingTokens.md,
        },
        participantHeader: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          marginBottom: spacingTokens.xs,
        },
        participantHeaderActions: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.md,
        },
        selectAllText: {
          fontSize: 13,
          fontWeight: '600',
          color: colors.accent,
        },
        resetSplitText: {
          fontSize: 13,
          fontWeight: '600',
          color: colors.textMuted,
        },
        participantList: {
          flex: 1,
        },
        participantListContent: {
          gap: spacingTokens.sm,
          paddingBottom: spacingTokens.sm,
        },
        participantCard: {
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          backgroundColor: colors.card,
          minHeight: 60,
          paddingHorizontal: spacingTokens.sm,
          paddingVertical: spacingTokens.sm,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.sm,
        },
        participantCardActive: {
          borderColor: colors.accent,
        },
        checkbox: {
          width: touchTarget.minimum - 4,
          height: touchTarget.minimum - 4,
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: radiusTokens.sm,
        },
        participantBody: {
          flex: 1,
          gap: 4,
        },
        participantName: {
          fontWeight: '600',
          fontSize: 15,
          color: colors.textPrimary,
        },
        participantInputRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.xs,
        },
        participantInput: {
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.sm,
          backgroundColor: colors.inputBackground,
          color: colors.textPrimary,
          paddingHorizontal: spacingTokens.sm,
          paddingVertical: 4,
          minHeight: 34,
          maxWidth: 100,
          fontSize: 14,
          ...typographyTokens.money,
        },
        participantInputDisabled: {
          opacity: 0.45,
        },
        autoBadge: {
          paddingHorizontal: 6,
          paddingVertical: 2,
          borderRadius: radiusTokens.pill,
          backgroundColor: colors.subtleSurface,
          borderWidth: 1,
          borderColor: colors.subtleBorder,
        },
        autoBadgeText: {
          fontSize: 11,
          fontWeight: '600',
          color: colors.textMuted,
        },
        shareBlock: {
          alignItems: 'flex-end',
          minWidth: 56,
        },
        shareLabel: {
          fontSize: 11,
          color: colors.textMuted,
        },
        shareValue: {
          ...typographyTokens.money,
          fontWeight: '700',
          fontSize: 14,
          color: colors.textPrimary,
        },
        balanceCard: {
          borderRadius: radiusTokens.md,
          backgroundColor: colors.card,
          paddingHorizontal: spacingTokens.md,
          paddingVertical: spacingTokens.sm,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.sm,
          marginTop: spacingTokens.sm,
          marginBottom: spacingTokens.md,
          borderWidth: 1,
        },
        balanceCardSuccess: {
          borderColor: colors.success,
        },
        balanceCardWarning: {
          borderColor: colors.destructive,
        },
        balanceCheck: {
          width: 24,
          height: 24,
          borderRadius: 12,
          alignItems: 'center',
          justifyContent: 'center',
          flexShrink: 0,
        },
        balanceCheckSuccess: {
          backgroundColor: colors.success,
        },
        balanceCheckWarning: {
          backgroundColor: colors.destructive,
        },
        balanceTitle: {
          fontWeight: '700',
          fontSize: 14,
          color: colors.textPrimary,
        },
        balanceMeta: {
          ...typographyTokens.money,
          fontSize: 12,
          color: colors.textMuted,
          marginTop: 2,
        },
        splitActions: {
          gap: spacingTokens.sm,
        },
      }),
    [colors],
  );

  useEffect(() => {
    const pending = consumePendingExpenseDraft();
    const service = createLedgerAppService();
    let cancelled = false;

    void (async () => {
      try {
        const selectedLedgerId = pending?.selectedLedgerId ?? getActiveShareState().activeShareId ?? (await initializeActiveShare());
        const [snapshot, model, details] = await Promise.all([
          service.loadHomeSnapshot({ selectedLedgerId }),
          pending ? loadExpenseFormModel({ selectedLedgerId, editExpenseId: pending.expenseId }) : Promise.resolve(null),
          pending ? service.loadLedgerExpenseDetails({ selectedLedgerId, expenseId: pending.expenseId }) : Promise.resolve(null),
        ]);

        if (cancelled) {
          return;
        }
        setShareTitle(snapshot.title);
        const shareCurrency = snapshot.defaultCurrency || DEFAULT_CURRENCY_CODE;
        setDefaultShareCurrency(shareCurrency);

        const nextParticipants = snapshot.balanceSummary.participants.map((participant) => ({
          participantId: participant.participantId,
          displayName: participant.displayName,
          icon: participant.icon ?? null,
        }));
        setParticipants(nextParticipants);
        if (!pending || !model) {
          setCurrency(shareCurrency);
          setSplitParticipantIds(nextParticipants.map((participant) => participant.participantId));
          setPayerParticipantId(nextParticipants[0]?.participantId ?? '');
          return;
        }
        setEditingExpenseId(pending.expenseId);
        setEditingLedgerId(selectedLedgerId ?? null);
        setDescription(model.defaults.description);
        setAmount(model.defaults.totalAmountInput);
        setCurrency(model.defaults.currency);
        setExpenseDate(model.defaults.expenseDate);
        setSplitMode(details?.splitMode === 'percentage' ? 'percent' : model.defaults.splitMode);
        setPayerParticipantId(model.defaults.payerParticipantId);
        setSplitParticipantIds(model.defaults.splitParticipantIds);
        setExactValues(
          Object.fromEntries(
            Object.entries(model.defaults.splitExactAmountsMinor).map(([participantId, owedAmountMinor]) => [
              participantId,
              (owedAmountMinor / 100).toFixed(2),
            ]),
          ),
        );
        if (details?.splitMode === 'percentage') {
          setPercentValues(
            derivePercentValues(details.totalAmountMinor, model.defaults.splitParticipantIds, model.defaults.splitExactAmountsMinor),
          );
        }
      } catch (caught) {
        if (!cancelled) {
          setAlertDialog({
            title: 'Load expense',
            message: caught instanceof Error ? caught.message : 'Unable to load expense.',
            buttons: [{ label: 'OK' }],
          });
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    if (splitConfigVisible) {
      Animated.parallel([
        Animated.timing(modalScaleAnim, {
          toValue: 1,
          duration: 220,
          easing: Easing.out(Easing.cubic),
          useNativeDriver: true,
        }),
        Animated.timing(modalOpacityAnim, {
          toValue: 1,
          duration: 180,
          easing: Easing.linear,
          useNativeDriver: true,
        }),
      ]).start();
    } else {
      modalScaleAnim.setValue(0.96);
      modalOpacityAnim.setValue(0);
    }
  }, [splitConfigVisible, modalScaleAnim, modalOpacityAnim]);

  const filteredCurrencies = useMemo(() => fuzzyCurrencySearch(CURRENCY_OPTIONS, searchQuery), [searchQuery]);
  const filteredParticipants = useMemo(() => {
    const query = searchQuery.trim().toLowerCase();
    if (!query) {
      return participants;
    }
    return participants.filter((participant) => participant.displayName.toLowerCase().includes(query));
  }, [participants, searchQuery]);

  const payerParticipant = participants.find((participant) => participant.participantId === payerParticipantId);
  const payerName = payerParticipant?.displayName ?? 'You';
  const splitLabel =
    splitParticipantIds.length === 0
      ? 'No participants selected'
      : `${splitParticipantIds.length} participant${splitParticipantIds.length === 1 ? '' : 's'}`;
  const splitParticipants = participants.filter((participant) => splitParticipantIds.includes(participant.participantId));
  const splitPreviewParticipants = splitParticipants.slice(0, 3);
  const splitOverflowCount = Math.max(0, splitParticipants.length - splitPreviewParticipants.length);
  const parsedAmount = Number.parseFloat(amount || '0');
  const splitSummarySubtitle =
    splitMode === 'equal'
      ? splitParticipantIds.length > 0 && parsedAmount > 0
        ? `${formatAmountWithCurrency(parsedAmount / splitParticipantIds.length)} per person`
        : 'Set amount to preview per-person share'
      : splitMode === 'exact'
        ? `Custom amounts across ${splitParticipantIds.length} ${splitParticipantIds.length === 1 ? 'person' : 'people'}`
        : `Custom percentages across ${splitParticipantIds.length} ${splitParticipantIds.length === 1 ? 'person' : 'people'}`;
  const expenseDateError =
    expenseDate.length > 0 && !isValidExpenseDate(expenseDate) ? 'Use a valid date in YYYY-MM-DD format.' : undefined;

  function formatAmountWithCurrency(value: number): string {
    return `${value.toFixed(2)} ${currency}`;
  }

  const handleSearchQueryChange = useCallback((text: string): void => {
    setSearchQuery(text);
  }, []);

  function closePicker(): void {
    setPickerMode('none');
    setSearchQuery('');
  }

  function openPicker(mode: Exclude<PickerMode, 'none'>): void {
    Keyboard.dismiss();
    setTimeout(() => {
      setPickerMode(mode);
      setSearchQuery('');
    }, 80);
  }

  function toggleSplitParticipant(participantId: string): void {
    setSplitParticipantIds((prev) => {
      if (prev.includes(participantId)) {
        return prev.filter((id) => id !== participantId);
      }
      return [...prev, participantId];
    });
  }

  function buildSubmittedSplitAmountsMinor(): Record<string, number> {
    const ids = splitParticipantIds;
    const totalMinor = parseNonNegativeScaledInt(amount, 100);
    if (ids.length === 0 || totalMinor <= 0) {
      return {};
    }
    if (splitMode === 'percent') {
      return allocatePercentageSplitMinor(totalMinor, ids, percentValues);
    }
    const allocations = Object.fromEntries(
      ids.map((id) => [id, parseNonNegativeScaledInt(exactValues[id], 100)]),
    );
    const differenceMinor = totalMinor - Object.values(allocations).reduce((sum, value) => sum + value, 0);
    if (Math.abs(differenceMinor) <= 1) {
      allocations[ids[0]] += differenceMinor;
    }
    return allocations;
  }

  function openSplitConfig(): void {
    const ids = splitParticipantIds;
    const totalMinor = parseNonNegativeScaledInt(amount, 100);
    const emptyPinned = new Set<string>();
    const defaultExact = autoBalanceExactValues({
      totalMinor,
      participantIds: ids,
      values: {},
      pinnedIds: emptyPinned,
    });
    const defaultPercent = autoBalancePercentValues({
      participantIds: ids,
      values: {},
      pinnedIds: emptyPinned,
    });
    const nextExact: Record<string, string> = {};
    const nextPercent: Record<string, string> = {};
    ids.forEach((id) => {
      nextExact[id] = exactValues[id] ?? defaultExact[id] ?? '0.00';
      nextPercent[id] = percentValues[id] ?? defaultPercent[id] ?? '0';
    });
    setConfigMethod(splitMode === 'percent' ? 'percent' : 'exact');
    setConfigParticipantIds(ids);
    setConfigExactValues(nextExact);
    setConfigPercentValues(nextPercent);
    setPinnedExactIds(new Set());
    setPinnedPercentIds(new Set());
    setSplitConfigVisible(true);
  }

  function updateConfigParticipants(nextIds: string[]): void {
    const selectedSet = new Set(nextIds);
    const totalMinor = parseNonNegativeScaledInt(amount, 100);
    const nextPinnedExact = new Set([...pinnedExactIds].filter((id) => selectedSet.has(id)));
    const nextPinnedPercent = new Set([...pinnedPercentIds].filter((id) => selectedSet.has(id)));

    const clearedExact: Record<string, string> = { ...configExactValues };
    const clearedPercent: Record<string, string> = { ...configPercentValues };
    participants.forEach((participant) => {
      if (!selectedSet.has(participant.participantId)) {
        clearedExact[participant.participantId] = '0.00';
        clearedPercent[participant.participantId] = '0';
      }
    });

    setConfigParticipantIds(nextIds);
    setPinnedExactIds(nextPinnedExact);
    setPinnedPercentIds(nextPinnedPercent);
    setConfigExactValues(
      autoBalanceExactValues({
        totalMinor,
        participantIds: nextIds,
        values: clearedExact,
        pinnedIds: nextPinnedExact,
      }),
    );
    setConfigPercentValues(
      autoBalancePercentValues({
        participantIds: nextIds,
        values: clearedPercent,
        pinnedIds: nextPinnedPercent,
      }),
    );
  }

  function handleConfigExactChange(participantId: string, value: string): void {
    const totalMinor = parseNonNegativeScaledInt(amount, 100);
    const result = updateExactValueWithAutoBalance({
      totalMinor,
      participantIds: configParticipantIds,
      values: configExactValues,
      pinnedIds: pinnedExactIds,
      editedParticipantId: participantId,
      rawValue: value,
    });
    setConfigExactValues(result.values);
    setPinnedExactIds(result.pinnedIds);
  }

  function handleConfigPercentChange(participantId: string, value: string): void {
    const result = updatePercentValueWithAutoBalance({
      participantIds: configParticipantIds,
      values: configPercentValues,
      pinnedIds: pinnedPercentIds,
      editedParticipantId: participantId,
      rawValue: value,
    });
    setConfigPercentValues(result.values);
    setPinnedPercentIds(result.pinnedIds);
  }

  function handleResetActiveSplitMethod(): void {
    const emptyPinned = new Set<string>();
    if (configMethod === 'exact') {
      setPinnedExactIds(emptyPinned);
      setConfigExactValues(
        autoBalanceExactValues({
          totalMinor: parseNonNegativeScaledInt(amount, 100),
          participantIds: configParticipantIds,
          values: configExactValues,
          pinnedIds: emptyPinned,
        }),
      );
    } else if (configMethod === 'percent') {
      setPinnedPercentIds(emptyPinned);
      setConfigPercentValues(
        autoBalancePercentValues({
          participantIds: configParticipantIds,
          values: configPercentValues,
          pinnedIds: emptyPinned,
        }),
      );
    }
  }

  function confirmSplitConfig(): void {
    const ids = configParticipantIds;
    setSplitParticipantIds(ids);
    if (configMethod === 'equal') {
      setSplitMode('equal');
      setExactValues({});
      setPercentValues({});
    } else if (configMethod === 'exact') {
      setSplitMode('exact');
      setExactValues(configExactValues);
    } else {
      setSplitMode('percent');
      setPercentValues(configPercentValues);
    }
    setSplitConfigVisible(false);
  }

  function resetExpenseForm(): void {
    setDescription('');
    setAmount('');
    setCurrency(defaultShareCurrency);
    setExpenseDate(formatLocalExpenseDate());
    setSplitMode('equal');
    setExactValues({});
    setPercentValues({});
    setEditingExpenseId(null);
    setEditingLedgerId(null);
    setPickerMode('none');
    setSearchQuery('');
    setSplitConfigVisible(false);
    setConfigMethod('exact');
    setConfigExactValues({});
    setConfigPercentValues({});
    setPinnedExactIds(new Set());
    setPinnedPercentIds(new Set());
    setSplitParticipantIds(participants.map((participant) => participant.participantId));
    setPayerParticipantId(participants[0]?.participantId ?? '');
  }

  async function onSaveExpensePress(): Promise<void> {
    if (isSaving) {
      return;
    }
    if (splitParticipantIds.length === 0) {
      setAlertDialog({ title: 'Save expense', message: 'Select at least one split participant.', buttons: [{ label: 'OK' }] });
      return;
    }
    if (!isValidExpenseDate(expenseDate)) {
      setAlertDialog({ title: 'Save expense', message: 'Enter a valid expense date in YYYY-MM-DD format.', buttons: [{ label: 'OK' }] });
      return;
    }
    const splitExactAmountsMinor = splitMode === 'equal' ? {} : buildSubmittedSplitAmountsMinor();
    const totalAmountMinor = parseNonNegativeScaledInt(amount, 100);
    if (
      splitMode !== 'equal' &&
      Object.values(splitExactAmountsMinor).reduce((sum, value) => sum + value, 0) !== totalAmountMinor
    ) {
      setAlertDialog({ title: 'Save expense', message: 'The assigned split must match the expense total.', buttons: [{ label: 'OK' }] });
      return;
    }
    try {
      setIsSaving(true);
      const result = await submitExpenseForm({
        selectedLedgerId: editingLedgerId ?? getActiveShareState().activeShareId,
        editExpenseId: editingExpenseId,
        description,
        totalAmountInput: amount,
        currency,
        expenseDate,
        payerParticipantId: payerParticipantId || participants[0]?.participantId || '',
        splitMode: splitMode === 'equal' ? 'equal' : 'exact',
        splitParticipantIds,
        splitExactAmountsMinor,
      });
      const wasEditing = editingExpenseId !== null;
      resetExpenseForm();
      if (router.canGoBack()) {
        router.back();
        return;
      }
      router.replace(
        wasEditing
          ? { pathname: '/(tabs)/ledger', params: { expenseId: result.expenseId } }
          : { pathname: '/(tabs)', params: { refreshToken: `${Date.now()}` } },
      );
    } catch (caught) {
      setAlertDialog({
        title: 'Save expense',
        message: caught instanceof Error ? caught.message : 'Unable to save expense.',
        buttons: [{ label: 'OK' }],
      });
    } finally {
      setIsSaving(false);
    }
  }

  const configuredTotalMinor = parseNonNegativeScaledInt(amount, 100);
  const configuredExactMinor = configParticipantIds.reduce(
    (sum, id) => sum + parseNonNegativeScaledInt(configExactValues[id], 100),
    0,
  );
  const configuredPercentBps = configParticipantIds.reduce(
    (sum, id) => sum + parseNonNegativeScaledInt(configPercentValues[id], 100),
    0,
  );
  const configuredAssignedAmount =
    configParticipantIds.length === 0 || configuredTotalMinor <= 0
      ? 0
      : configMethod === 'equal'
        ? configuredTotalMinor / 100
        : configMethod === 'exact'
          ? configuredExactMinor / 100
          : (configuredTotalMinor * configuredPercentBps) / 1000000;
  const canConfirmSplit =
    configParticipantIds.length > 0 &&
    (configMethod === 'equal' ||
      (configuredTotalMinor > 0 &&
        (configMethod === 'exact'
          ? Math.abs(configuredExactMinor - configuredTotalMinor) <= 1
          : Math.abs(configuredPercentBps - 10000) <= 1)));

  const allConfigSelected = participants.length > 0 && configParticipantIds.length === participants.length;
  const activePinnedIds = configMethod === 'exact' ? pinnedExactIds : pinnedPercentIds;
  const hasActivePinned = configMethod !== 'equal' && activePinnedIds.size > 0;

  return (
    <View style={dynamicStyles.screen}>
      <ScreenScroll topInsetOffset={spacingTokens.lg} bottomInsetOffset={layoutTokens.formBottomBarReserve}>
        <ScreenHeader
          title={editingExpenseId ? 'Edit Expense' : 'Add Expense'}
          subtitle={editingExpenseId ? 'Update this expense for the share' : 'Track a new expense for this share'}
          badge={shareTitle || 'Untitled Share'}
          onBack={() => router.back()}
        />

        <View style={dynamicStyles.formCard}>
          <FormTextInput
            label="Expense Name"
            value={description}
            onChangeText={setDescription}
            placeholder="e.g., Dinner, Gas, Hotel"
            autoCorrect={false}
          />

          <View style={dynamicStyles.row}>
            <View style={dynamicStyles.halfField}>
              <FormNumberInput label="Amount" value={amount} onChangeText={setAmount} placeholder="0.00" />
            </View>
            <View style={dynamicStyles.halfField}>
              <FormSelectButton
                label="Currency"
                value={currency}
                accessibilityLabel={`Currency ${currency}`}
                onPress={() => openPicker('currency')}
              />
            </View>
          </View>

          <FormTextInput
            label="Expense Date"
            value={expenseDate}
            onChangeText={setExpenseDate}
            placeholder="YYYY-MM-DD"
            autoCapitalize="none"
            autoCorrect={false}
            error={expenseDateError}
          />
        </View>

        <View style={dynamicStyles.formCard}>
          <SelectionRow
            label="Paid By"
            title={payerName}
            onPress={() => openPicker('paidBy')}
            leading={<ParticipantAvatar name={payerName} icon={payerParticipant?.icon} />}
          />

          <SelectionRow
            label="Split Between"
            title={splitLabel}
            onPress={() => openPicker('splitBetween')}
            leading={
              <View style={dynamicStyles.avatarStack}>
                {splitPreviewParticipants.map((participant, index) => (
                  <View key={participant.participantId} style={index > 0 ? dynamicStyles.avatarShift : null}>
                    <ParticipantAvatar name={participant.displayName} icon={participant.icon} size="sm" />
                  </View>
                ))}
                {splitOverflowCount > 0 ? (
                  <View style={dynamicStyles.plusBadge}>
                    <Text style={dynamicStyles.plusBadgeText}>{`+${splitOverflowCount}`}</Text>
                  </View>
                ) : null}
              </View>
            }
          />

          <SelectionRow
            label="Split Type"
            title={splitMode === 'equal' ? 'Split Equally' : splitMode === 'exact' ? 'Split by Exact Amounts' : 'Split by Percentage'}
            subtitle={splitSummarySubtitle}
            onPress={openSplitConfig}
          />
        </View>
      </ScreenScroll>

      <BottomActionBar>
        <Button fullWidth loading={isSaving} onPress={() => void onSaveExpensePress()}>
          {editingExpenseId ? 'Update Expense' : 'Save Expense'}
        </Button>
      </BottomActionBar>

      <CurrencyPickerSheet
        visible={pickerMode === 'currency'}
        query={searchQuery}
        options={filteredCurrencies}
        selectedCode={currency}
        maxWidth={maxWidth}
        onQueryChange={handleSearchQueryChange}
        onSelect={(code) => {
          setCurrency(code);
          closePicker();
        }}
        onClose={closePicker}
      />

      <Modal transparent visible={pickerMode === 'paidBy' || pickerMode === 'splitBetween'} animationType="fade" onRequestClose={closePicker}>
        <KeyboardAvoidingView
          style={dynamicStyles.sheetOverlay}
          behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
          keyboardVerticalOffset={insets.bottom}
        >
          <Pressable style={dynamicStyles.modalBackdrop} onPress={closePicker} />
          <View
            style={[
              dynamicStyles.sheetCard,
              { paddingBottom: insets.bottom + spacingTokens.md, width: '100%', maxWidth, alignSelf: 'center' },
            ]}
          >
            <View style={dynamicStyles.handle} />
            <View style={dynamicStyles.sheetHeaderRow}>
              <Text style={dynamicStyles.modalTitle}>{pickerMode === 'paidBy' ? 'Select Payer' : 'Split Between'}</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close picker"
                onPress={closePicker}
                style={dynamicStyles.sheetCloseButton}
              >
                <Ionicons name="close" size={22} color={colors.textMuted} />
              </Pressable>
            </View>
            <FormTextInput value={searchQuery} onChangeText={handleSearchQueryChange} placeholder="Search participants" />
            <ScrollView
              style={dynamicStyles.modalList}
              contentContainerStyle={dynamicStyles.modalListContent}
              keyboardShouldPersistTaps="handled"
            >
              {pickerMode === 'paidBy'
                ? filteredParticipants.map((participant) => {
                    const isSelected = participant.participantId === payerParticipantId;
                    return (
                      <Pressable
                        key={participant.participantId}
                        style={({ pressed }) => [dynamicStyles.modalRow, pressed && dynamicStyles.modalRowPressed]}
                        accessibilityRole="button"
                        accessibilityState={{ selected: isSelected }}
                        onPress={() => {
                          setPayerParticipantId(participant.participantId);
                          closePicker();
                        }}
                      >
                        <View style={dynamicStyles.modalParticipantLabel}>
                          <ParticipantAvatar name={participant.displayName} icon={participant.icon} size="sm" />
                          <Text style={dynamicStyles.modalRowTitle}>{participant.displayName}</Text>
                        </View>
                        {isSelected ? <Ionicons name="checkmark" size={20} color={colors.accent} /> : null}
                      </Pressable>
                    );
                  })
                : null}
              {pickerMode === 'splitBetween'
                ? filteredParticipants.map((participant) => {
                    const selected = splitParticipantIds.includes(participant.participantId);
                    return (
                      <Pressable
                        key={participant.participantId}
                        style={({ pressed }) => [dynamicStyles.modalRow, pressed && dynamicStyles.modalRowPressed]}
                        accessibilityRole="button"
                        accessibilityState={{ checked: selected }}
                        accessibilityLabel={`${selected ? 'Remove' : 'Add'} ${participant.displayName} ${selected ? 'from' : 'to'} split`}
                        onPress={() => toggleSplitParticipant(participant.participantId)}
                      >
                        <View style={dynamicStyles.modalParticipantLabel}>
                          <ParticipantAvatar name={participant.displayName} icon={participant.icon} size="sm" />
                          <Text style={dynamicStyles.modalRowTitle}>{participant.displayName}</Text>
                        </View>
                        <Ionicons
                          name={selected ? 'checkbox' : 'square-outline'}
                          size={22}
                          color={selected ? colors.accent : colors.textMuted}
                        />
                      </Pressable>
                    );
                  })
                : null}
            </ScrollView>
            {pickerMode === 'splitBetween' ? (
              <Button fullWidth onPress={closePicker}>
                Done
              </Button>
            ) : null}
          </View>
        </KeyboardAvoidingView>
      </Modal>

      <Modal transparent visible={splitConfigVisible} animationType="none" onRequestClose={() => setSplitConfigVisible(false)}>
        <Animated.View style={[dynamicStyles.splitOverlay, { opacity: modalOpacityAnim }]}>
          <Animated.View
            style={[
              dynamicStyles.splitPanel,
              {
                paddingTop: insets.top + spacingTokens.md,
                paddingBottom: insets.bottom + spacingTokens.md,
                paddingHorizontal: spacingTokens.lg,
                maxWidth,
                alignSelf: 'center',
                width: '100%',
                transform: [{ scale: modalScaleAnim }],
              },
            ]}
          >
            <View style={dynamicStyles.splitTopBar}>
              <Text style={dynamicStyles.splitTitle}>Configure Split</Text>
              <Pressable
                accessibilityRole="button"
                accessibilityLabel="Close split editor"
                onPress={() => setSplitConfigVisible(false)}
                style={({ pressed }) => [dynamicStyles.splitCloseButton, pressed && dynamicStyles.pressed]}
              >
                <Ionicons name="close" size={22} color={colors.textPrimary} />
              </Pressable>
            </View>
            <Text style={dynamicStyles.splitSubtitle}>Choose how this expense is divided across participants</Text>

            <View style={dynamicStyles.totalCard}>
              <Text style={dynamicStyles.totalLabel}>TOTAL AMOUNT</Text>
              <Text style={dynamicStyles.totalValue}>{formatAmountWithCurrency(Number.parseFloat(amount || '0') || 0)}</Text>
            </View>

            <Text style={dynamicStyles.splitSectionTitle}>Split Method</Text>
            <ScrollView
              horizontal
              showsHorizontalScrollIndicator={false}
              style={dynamicStyles.methodScroll}
              contentContainerStyle={dynamicStyles.methodRow}
            >
              {(['equal', 'exact', 'percent'] as const).map((method) => (
                <ChoiceChip
                  key={method}
                  active={configMethod === method}
                  onPress={() => setConfigMethod(method)}
                  label={method === 'equal' ? 'Equal' : method === 'exact' ? 'Exact Amount' : 'Percentage'}
                />
              ))}
            </ScrollView>

            <View style={dynamicStyles.participantHeader}>
              <Text style={dynamicStyles.splitSectionTitle}>Participants ({participants.length})</Text>
              <View style={dynamicStyles.participantHeaderActions}>
                {hasActivePinned ? (
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel="Reset split values"
                    onPress={handleResetActiveSplitMethod}
                    style={({ pressed }) => pressed && dynamicStyles.pressed}
                  >
                    <Text style={dynamicStyles.resetSplitText}>Reset</Text>
                  </Pressable>
                ) : null}
                <Pressable
                  accessibilityRole="button"
                  accessibilityLabel={allConfigSelected ? 'Clear all participants' : 'Select all participants'}
                  onPress={() =>
                    updateConfigParticipants(allConfigSelected ? [] : participants.map((participant) => participant.participantId))
                  }
                  style={({ pressed }) => pressed && dynamicStyles.pressed}
                >
                  <Text style={dynamicStyles.selectAllText}>{allConfigSelected ? 'Clear All' : 'Select All'}</Text>
                </Pressable>
              </View>
            </View>

            <ScrollView style={dynamicStyles.participantList} contentContainerStyle={dynamicStyles.participantListContent}>
              {participants.map((participant) => {
                const selected = configParticipantIds.includes(participant.participantId);
                const numericTotal = configuredTotalMinor / 100;
                const equalAmount =
                  configParticipantIds.length > 0 && selected
                    ? (numericTotal / configParticipantIds.length).toFixed(2)
                    : '0.00';
                const exactMinorForParticipant = parseNonNegativeScaledInt(configExactValues[participant.participantId], 100);
                const percentBpsForParticipant = parseNonNegativeScaledInt(configPercentValues[participant.participantId], 100);
                const sharePercent =
                  !selected
                    ? 0
                    : configMethod === 'equal'
                      ? configParticipantIds.length > 0
                        ? 100 / configParticipantIds.length
                        : 0
                      : configMethod === 'exact'
                        ? configuredTotalMinor > 0
                          ? (exactMinorForParticipant / configuredTotalMinor) * 100
                          : 0
                        : percentBpsForParticipant / 100;
                const isAutoBalanced =
                  selected &&
                  configMethod !== 'equal' &&
                  hasActivePinned &&
                  !activePinnedIds.has(participant.participantId);

                return (
                  <View
                    key={participant.participantId}
                    style={[dynamicStyles.participantCard, selected ? dynamicStyles.participantCardActive : null]}
                  >
                    <Pressable
                      style={({ pressed }) => [dynamicStyles.checkbox, pressed && dynamicStyles.pressed]}
                      accessibilityRole="button"
                      accessibilityLabel={`${selected ? 'Remove' : 'Add'} ${participant.displayName} ${selected ? 'from' : 'to'} split`}
                      accessibilityState={{ checked: selected }}
                      onPress={() =>
                        updateConfigParticipants(
                          selected
                            ? configParticipantIds.filter((id) => id !== participant.participantId)
                            : [...configParticipantIds, participant.participantId],
                        )
                      }
                    >
                      <Ionicons
                        name={selected ? 'checkbox' : 'square-outline'}
                        size={22}
                        color={selected ? colors.accent : colors.textMuted}
                      />
                    </Pressable>
                    <ParticipantAvatar name={participant.displayName} icon={participant.icon} size="sm" />
                    <View style={dynamicStyles.participantBody}>
                      <Text style={dynamicStyles.participantName}>{participant.displayName}</Text>
                      {configMethod === 'equal' ? (
                        <Text style={dynamicStyles.shareLabel}>
                          {selected ? formatAmountWithCurrency(Number.parseFloat(equalAmount)) : 'Excluded'}
                        </Text>
                      ) : configMethod === 'exact' ? (
                        <View style={dynamicStyles.participantInputRow}>
                          <TextInput
                            accessibilityLabel={`${participant.displayName} exact amount`}
                            editable={selected}
                            style={[dynamicStyles.participantInput, !selected && dynamicStyles.participantInputDisabled]}
                            value={selected ? (configExactValues[participant.participantId] ?? equalAmount) : '0.00'}
                            onChangeText={(value) => handleConfigExactChange(participant.participantId, value)}
                            keyboardType="decimal-pad"
                            placeholderTextColor={colors.textMuted}
                          />
                          {isAutoBalanced ? (
                            <View style={dynamicStyles.autoBadge}>
                              <Text style={dynamicStyles.autoBadgeText}>Auto</Text>
                            </View>
                          ) : null}
                        </View>
                      ) : (
                        <View style={dynamicStyles.participantInputRow}>
                          <TextInput
                            accessibilityLabel={`${participant.displayName} percentage`}
                            editable={selected}
                            style={[dynamicStyles.participantInput, !selected && dynamicStyles.participantInputDisabled]}
                            value={selected ? (configPercentValues[participant.participantId] ?? '0') : '0'}
                            onChangeText={(value) => handleConfigPercentChange(participant.participantId, value)}
                            keyboardType="decimal-pad"
                            placeholderTextColor={colors.textMuted}
                          />
                          {isAutoBalanced ? (
                            <View style={dynamicStyles.autoBadge}>
                              <Text style={dynamicStyles.autoBadgeText}>Auto</Text>
                            </View>
                          ) : null}
                        </View>
                      )}
                    </View>
                    <View style={dynamicStyles.shareBlock}>
                      <Text style={dynamicStyles.shareLabel}>Share</Text>
                      <Text style={dynamicStyles.shareValue}>
                        {Number.isFinite(sharePercent) ? `${sharePercent.toFixed(0)}%` : '0%'}
                      </Text>
                    </View>
                  </View>
                );
              })}
            </ScrollView>

            <View
              style={[
                dynamicStyles.balanceCard,
                canConfirmSplit ? dynamicStyles.balanceCardSuccess : dynamicStyles.balanceCardWarning,
              ]}
            >
              <View
                style={[
                  dynamicStyles.balanceCheck,
                  canConfirmSplit ? dynamicStyles.balanceCheckSuccess : dynamicStyles.balanceCheckWarning,
                ]}
              >
                <Ionicons name={canConfirmSplit ? 'checkmark' : 'alert-circle'} size={14} color={colors.card} />
              </View>
              <View>
                <Text style={dynamicStyles.balanceTitle}>Split is {canConfirmSplit ? 'balanced' : 'not balanced'}</Text>
                <Text style={dynamicStyles.balanceMeta}>
                  Total assigned: {formatAmountWithCurrency(configuredAssignedAmount)} /{' '}
                  {formatAmountWithCurrency(Number.parseFloat(amount || '0') || 0)}
                </Text>
              </View>
            </View>

            <View style={dynamicStyles.splitActions}>
              <Button fullWidth disabled={!canConfirmSplit} onPress={confirmSplitConfig}>
                Confirm Split
              </Button>
              <Button variant="secondary" fullWidth onPress={() => setSplitConfigVisible(false)}>
                Cancel
              </Button>
            </View>
          </Animated.View>
        </Animated.View>
      </Modal>

      <ThemedAlertDialog
        visible={alertDialog !== null}
        title={alertDialog?.title ?? ''}
        message={alertDialog?.message ?? ''}
        buttons={alertDialog?.buttons ?? [{ label: 'OK' }]}
        onClose={() => setAlertDialog(null)}
      />
    </View>
  );
}
