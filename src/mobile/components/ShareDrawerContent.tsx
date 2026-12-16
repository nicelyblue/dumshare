import { useEffect, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { useRouter } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createShareMenuController } from '../controllers/shareMenuController';
import { createShareActionsController } from '../controllers/shareActionsController';
import { createLedgerAppService } from '../services/ledgerAppService';
import {
  getThemePreference,
  setThemePreference,
  subscribeThemePreference,
  type ThemePreference,
} from '../state/preferencesStore';
import { getActiveShareState, subscribeActiveShare } from '../state/activeShareStore';
import { markExpenseSaved, subscribeExpenseRefresh } from '../state/expenseRefreshStore';
import { radiusTokens, spacingTokens, touchTarget } from '../theme/tokens';
import { typographyTokens } from '../theme/typography';
import { useTheme } from '../theme/useTheme';
import { LongPressActionSheet, type ActionSheetOption } from './LongPressActionSheet';
import { AppIcon } from './AppIcon';
import { Button } from './Button';
import { ParticipantAvatar } from './ParticipantAvatar';
import { ThemedAlertDialog, type ThemedAlertButton } from './ThemedAlertDialog';
import { getDefaultParticipantIcon, getParticipantIconOptions } from '../utils/participantIcons';

const appService = createLedgerAppService();

const shareMenuController = createShareMenuController({
  listShares: async () => {
    const shares = await appService.listShares();
    return shares.map((share) => ({
      ledgerId: share.id,
      title: share.title,
      createdAt: share.organizerName,
    }));
  },
  deleteShare: (ledgerId: string) => appService.deleteShare(ledgerId),
  clearAllData: () => appService.clearAllShares(),
});

const shareActionsController = createShareActionsController({
  deleteShare: (ledgerId: string) => shareMenuController.deleteShare(ledgerId),
  makeActive: (ledgerId: string) => shareMenuController.switchActiveShare(ledgerId),
  editShare: async (ledgerId: string, nextTitle: string) => {
    await appService.editShare({ ledgerId, title: nextTitle });
    markExpenseSaved();
  },
});

export type ShareDrawerContentModel = {
  shares: Array<{
    ledgerId: string;
    title: string;
    createdAt: string;
    active: boolean;
    participantCount: number;
    expenseCount: number;
  }>;
  theme: ThemePreference;
  participants: Array<{ participantId: string; displayName: string; icon?: string | null; isOwner: boolean }>;
};

type ShareDrawerContentProps = {
  onClose?: () => void;
};

export async function buildShareDrawerContent(activeShareId: string | null): Promise<ShareDrawerContentModel> {
  const [shares, homeSnapshot] = await Promise.all([
    shareMenuController.loadShares(activeShareId),
    appService.loadHomeSnapshot({ selectedLedgerId: activeShareId }),
  ]);

  const shareStats = await Promise.all(
    shares.map(async (share) => {
      const [shareSnapshot, shareHistory] = await Promise.all([
        appService.loadHomeSnapshot({ selectedLedgerId: share.ledgerId }),
        appService.loadLedgerHistory({ selectedLedgerId: share.ledgerId }),
      ]);

      return {
        ledgerId: share.ledgerId,
        participantCount: shareSnapshot.participantCount,
        expenseCount: shareHistory.entries.length,
      };
    }),
  );

  const statsByLedgerId = new Map(shareStats.map((entry) => [entry.ledgerId, entry]));

  return {
    shares: shares.map((share) => {
      const stats = statsByLedgerId.get(share.ledgerId);
      return {
        ...share,
        participantCount: stats?.participantCount ?? 0,
        expenseCount: stats?.expenseCount ?? 0,
      };
    }),
    theme: getThemePreference(),
    participants: homeSnapshot.balanceSummary.participants.map((participant) => ({
      participantId: participant.participantId,
      displayName: participant.displayName,
      icon: participant.icon ?? null,
      isOwner: homeSnapshot.organizerParticipantId
        ? participant.participantId === homeSnapshot.organizerParticipantId
        : participant.displayName === homeSnapshot.organizerName,
    })),
  };
}

function getThemeLabel(theme: ThemePreference): string {
  if (theme === 'light') {
    return 'Light';
  }
  if (theme === 'dark') {
    return 'Dark';
  }
  return 'System';
}

export function getShareLongPressOptions(ledgerId: string, activeShareId: string | null): ActionSheetOption[] {
  return shareActionsController.getActions({ ledgerId, activeShareId }).map((action) => ({
    key: action,
    label:
      action === 'make-active'
        ? 'Make active'
        : action === 'edit'
          ? 'Edit share'
          : 'Delete share permanently',
    destructive: action === 'delete',
  }));
}

function getParticipantLongPressOptions(isOwner: boolean): ActionSheetOption[] {
  return [
    { key: 'pick-icon', label: 'Pick icon' },
    { key: 'rename', label: 'Rename participant' },
    ...(isOwner ? [] : [{ key: 'remove', label: 'Remove participant', destructive: true }]),
  ];
}

function buildParticipantIconOptions(displayName: string): ActionSheetOption[] {
  return getParticipantIconOptions(displayName).map((icon) => ({ key: icon, label: `${icon}  ${displayName}` }));
}

export default function ShareDrawerContent({ onClose }: ShareDrawerContentProps): JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();
  const [activeShareId, setActiveShareId] = useState<string | null>(getActiveShareState().activeShareId);
  const [theme, setTheme] = useState<ThemePreference>(getThemePreference());
  const [shares, setShares] = useState<ShareDrawerContentModel['shares']>([]);
  const [participants, setParticipants] = useState<ShareDrawerContentModel['participants']>([]);
  const [editingParticipantId, setEditingParticipantId] = useState<string | null>(null);
  const [editingParticipantName, setEditingParticipantName] = useState('');
  const [selectedShareId, setSelectedShareId] = useState<string | null>(null);
  const [selectedParticipantId, setSelectedParticipantId] = useState<string | null>(null);
  const [iconPickerParticipantId, setIconPickerParticipantId] = useState<string | null>(null);
  const [themePickerOpen, setThemePickerOpen] = useState(false);
  const [editingShareId, setEditingShareId] = useState<string | null>(null);
  const [editingShareTitle, setEditingShareTitle] = useState('');
  const [alertDialog, setAlertDialog] = useState<{ title: string; message: string; buttons: ThemedAlertButton[] } | null>(null);

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        drawerRoot: {
          flex: 1,
          backgroundColor: colors.card,
        },
        topBar: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          paddingTop: insets.top + spacingTokens.md,
          paddingBottom: spacingTokens.md,
          paddingHorizontal: spacingTokens.lg,
          borderBottomWidth: 1,
          borderBottomColor: colors.subtleBorder,
        },
        brandRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.sm,
        },
        brandTitle: {
          fontSize: 20,
          fontWeight: '700',
          color: colors.textPrimary,
        },
        closeIconButton: {
          width: touchTarget.minimum,
          height: touchTarget.minimum,
          borderRadius: radiusTokens.md,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.appBackground,
          alignItems: 'center',
          justifyContent: 'center',
        },
        pressed: {
          opacity: 0.72,
        },
        scrollContent: {
          paddingHorizontal: spacingTokens.lg,
          paddingTop: spacingTokens.lg,
          paddingBottom: insets.bottom + spacingTokens.xl,
          gap: spacingTokens.lg,
        },
        section: {
          gap: spacingTokens.sm,
        },
        sectionHeaderRow: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacingTokens.sm,
        },
        sectionTitle: {
          ...typographyTokens.sectionLabel,
          color: colors.textMuted,
        },
        sectionAddButton: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: 4,
          paddingHorizontal: spacingTokens.sm,
          minHeight: 32,
          borderRadius: radiusTokens.pill,
          backgroundColor: colors.accentAlt,
        },
        sectionAddButtonText: {
          color: colors.accent,
          fontSize: 12,
          fontWeight: '700',
        },
        sectionDivider: {
          height: 1,
          backgroundColor: colors.subtleBorder,
        },
        list: {
          gap: spacingTokens.sm,
        },
        shareRow: {
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          paddingHorizontal: spacingTokens.md,
          paddingVertical: spacingTokens.sm,
          backgroundColor: colors.appBackground,
        },
        shareRowActive: {
          borderColor: colors.accent,
          backgroundColor: colors.accentAlt,
        },
        rowWithAction: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacingTokens.sm,
        },
        rowMain: {
          flex: 1,
          gap: 3,
        },
        rowMenuButton: {
          width: 36,
          height: 36,
          borderRadius: radiusTokens.sm,
          alignItems: 'center',
          justifyContent: 'center',
        },
        shareTitleRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.xs,
        },
        shareTitle: {
          color: colors.textPrimary,
          fontWeight: '600',
          fontSize: 15,
          flexShrink: 1,
        },
        activeBadge: {
          backgroundColor: colors.accent,
          borderRadius: radiusTokens.pill,
          paddingHorizontal: 7,
          paddingVertical: 2,
        },
        activeBadgeText: {
          color: colors.accentForeground,
          fontSize: 10,
          fontWeight: '700',
          textTransform: 'uppercase',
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
          gap: 4,
        },
        shareMeta: {
          color: colors.textMuted,
          fontSize: 12,
        },
        participantRow: {
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          paddingHorizontal: spacingTokens.md,
          paddingVertical: spacingTokens.sm,
          backgroundColor: colors.appBackground,
        },
        participantIdentityRow: {
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.sm,
        },
        ownerPill: {
          backgroundColor: colors.groupedSurface,
          borderRadius: radiusTokens.pill,
          paddingHorizontal: 8,
          paddingVertical: 2,
        },
        ownerPillText: {
          color: colors.textMuted,
          fontSize: 11,
          fontWeight: '600',
        },
        inlineEditBlock: {
          gap: spacingTokens.sm,
          paddingVertical: spacingTokens.xs,
        },
        inlineInput: {
          borderWidth: 1,
          borderColor: colors.accent,
          borderRadius: radiusTokens.sm,
          paddingHorizontal: spacingTokens.sm,
          paddingVertical: spacingTokens.sm,
          color: colors.textPrimary,
          backgroundColor: colors.card,
          fontSize: 15,
        },
        inlineActions: {
          flexDirection: 'row',
          gap: spacingTokens.sm,
        },
        inlineActionSlot: {
          flex: 1,
        },
        settingRow: {
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          backgroundColor: colors.appBackground,
          minHeight: touchTarget.minimum + 4,
          paddingHorizontal: spacingTokens.md,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacingTokens.sm,
        },
        settingLeft: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.sm,
        },
        settingTitle: {
          color: colors.textPrimary,
          fontSize: 15,
          fontWeight: '600',
        },
        destructiveRow: {
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          backgroundColor: colors.appBackground,
          minHeight: touchTarget.minimum + 4,
          paddingHorizontal: spacingTokens.md,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.sm,
        },
        destructiveText: {
          color: colors.destructive,
          fontSize: 15,
          fontWeight: '600',
        },
        helper: {
          color: colors.textMuted,
          fontSize: 13,
        },
      }),
    [colors, insets.top, insets.bottom],
  );

  const longPressOptions = useMemo(
    () => (selectedShareId ? getShareLongPressOptions(selectedShareId, activeShareId) : []),
    [selectedShareId, activeShareId],
  );

  const participantLongPressOptions = useMemo(() => {
    if (!selectedParticipantId) {
      return [];
    }
    const participant = participants.find((entry) => entry.participantId === selectedParticipantId);
    if (!participant) {
      return [];
    }
    return getParticipantLongPressOptions(participant.isOwner);
  }, [selectedParticipantId, participants]);

  const participantIconOptions = useMemo(() => {
    if (!iconPickerParticipantId) {
      return [];
    }
    const participant = participants.find((entry) => entry.participantId === iconPickerParticipantId);
    if (!participant) {
      return [];
    }
    return buildParticipantIconOptions(participant.displayName);
  }, [iconPickerParticipantId, participants]);

  const themeOptions = useMemo<ActionSheetOption[]>(
    () => [
      { key: 'light', label: theme === 'light' ? 'Light (current)' : 'Light' },
      { key: 'dark', label: theme === 'dark' ? 'Dark (current)' : 'Dark' },
      { key: 'system', label: theme === 'system' ? 'System (current)' : 'System' },
    ],
    [theme],
  );

  useEffect(() => subscribeThemePreference(setTheme), []);
  useEffect(() => subscribeActiveShare((state) => setActiveShareId(state.activeShareId)), []);

  async function reloadModel(targetShareId = getActiveShareState().activeShareId): Promise<void> {
    const model = await buildShareDrawerContent(targetShareId);
    setShares(model.shares);
    setTheme(model.theme);
    setParticipants(model.participants);
  }

  useEffect(() => {
    void reloadModel(activeShareId);
  }, [activeShareId]);

  useEffect(
    () =>
      subscribeExpenseRefresh(() => {
        void reloadModel(getActiveShareState().activeShareId);
      }),
    [],
  );

  function startParticipantEdit(participantId: string, currentName: string): void {
    setEditingParticipantId(participantId);
    setEditingParticipantName(currentName);
  }

  async function saveParticipantEdit(participantId: string): Promise<void> {
    const trimmed = editingParticipantName.trim();
    if (!trimmed) {
      setAlertDialog({ title: 'Rename participant', message: 'Participant name is required.', buttons: [{ label: 'OK' }] });
      return;
    }

    try {
      await appService.renameParticipant({
        participantId,
        displayName: trimmed,
        selectedLedgerId: activeShareId,
      });
      setEditingParticipantId(null);
      setEditingParticipantName('');
      markExpenseSaved();
      await reloadModel();
    } catch (caught) {
      setAlertDialog({
        title: 'Rename participant',
        message: caught instanceof Error ? caught.message : 'Unable to rename participant.',
        buttons: [{ label: 'OK' }],
      });
    }
  }

  function confirmRemoveParticipant(participantId: string, displayName: string): void {
    setAlertDialog({
      title: 'Remove participant',
      message: `Remove ${displayName} from this share?`,
      buttons: [
        { label: 'Cancel' },
        {
          label: 'Remove',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await appService.removeParticipant({ participantId, selectedLedgerId: activeShareId });
                if (editingParticipantId === participantId) {
                  setEditingParticipantId(null);
                  setEditingParticipantName('');
                }
                markExpenseSaved();
                await reloadModel();
              } catch (caught) {
                setAlertDialog({
                  title: 'Remove participant',
                  message: caught instanceof Error ? caught.message : 'Unable to remove participant.',
                  buttons: [{ label: 'OK' }],
                });
              }
            })();
          },
        },
      ],
    });
  }

  function runParticipantAction(action: string): void {
    if (!selectedParticipantId) {
      return;
    }

    const participant = participants.find((entry) => entry.participantId === selectedParticipantId);
    if (!participant) {
      return;
    }

    if (action === 'rename') {
      startParticipantEdit(participant.participantId, participant.displayName);
      setSelectedParticipantId(null);
      return;
    }

    if (action === 'pick-icon') {
      setIconPickerParticipantId(participant.participantId);
      setSelectedParticipantId(null);
      return;
    }

    confirmRemoveParticipant(participant.participantId, participant.displayName);
    setSelectedParticipantId(null);
  }

  async function applyParticipantIcon(icon: string): Promise<void> {
    if (!iconPickerParticipantId) {
      return;
    }
    const targetId = iconPickerParticipantId;
    setIconPickerParticipantId(null);
    try {
      await appService.setParticipantIcon({
        participantId: targetId,
        icon,
        selectedLedgerId: activeShareId,
      });
      markExpenseSaved();
      await reloadModel();
    } catch {
      // Ignore icon update error if share changed
    }
  }

  async function runShareAction(action: string): Promise<void> {
    if (!selectedShareId) {
      return;
    }

    const targetShareId = selectedShareId;

    if (action === 'edit') {
      const share = shares.find((entry) => entry.ledgerId === targetShareId);
      setEditingShareId(targetShareId);
      setEditingShareTitle(share?.title ?? '');
      setSelectedShareId(null);
      return;
    }

    if (action === 'make-active') {
      await shareActionsController.runAction('make-active', targetShareId);
      onClose?.();
      return;
    }

    setAlertDialog({
      title: 'Delete share',
      message: 'Delete this share permanently?',
      buttons: [
        { label: 'Cancel' },
        {
          label: 'Delete',
          style: 'destructive',
          onPress: async () => {
            await shareActionsController.runAction('delete', targetShareId);
            await reloadModel();
          },
        },
      ],
    });
  }

  async function saveShareEdit(ledgerId: string): Promise<void> {
    try {
      await shareActionsController.runAction('edit', ledgerId, editingShareTitle);
      setEditingShareId(null);
      setEditingShareTitle('');
      await reloadModel();
    } catch (caught) {
      setAlertDialog({
        title: 'Edit share',
        message: caught instanceof Error ? caught.message : 'Unable to edit share',
        buttons: [{ label: 'OK' }],
      });
    }
  }

  function onResetPress(): void {
    setAlertDialog({
      title: 'Delete all local app data?',
      message: 'This erases all shares and expenses on this device.',
      buttons: [
        { label: 'Cancel' },
        {
          label: 'Delete all',
          style: 'destructive',
          onPress: async () => {
            await shareMenuController.resetAllData('CONFIRM_DELETE_ALL');
            await reloadModel(null);
            onClose?.();
          },
        },
      ],
    });
  }

  const activeShare = shares.find((share) => share.active) ?? null;
  const orderedShares = activeShare ? [activeShare, ...shares.filter((share) => !share.active)] : shares;

  return (
    <>
      <View style={dynamicStyles.drawerRoot}>
        <View style={dynamicStyles.topBar}>
          <View style={dynamicStyles.brandRow}>
            <AppIcon size={34} />
            <Text style={dynamicStyles.brandTitle}>Dumshare</Text>
          </View>
          <Pressable
            onPress={onClose}
            style={({ pressed }) => [dynamicStyles.closeIconButton, pressed && dynamicStyles.pressed]}
            accessibilityRole="button"
            accessibilityLabel="Close menu"
          >
            <Ionicons name="close" size={20} color={colors.textPrimary} />
          </Pressable>
        </View>

        <ScrollView contentContainerStyle={dynamicStyles.scrollContent} showsVerticalScrollIndicator={false}>
          <View style={dynamicStyles.section}>
            <View style={dynamicStyles.sectionHeaderRow}>
              <Text style={dynamicStyles.sectionTitle} numberOfLines={1}>
                Your Shares
              </Text>
              <Pressable
                style={({ pressed }) => [dynamicStyles.sectionAddButton, pressed && dynamicStyles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Add share"
                onPress={() => {
                  router.push('/(setup)/create-share');
                  onClose?.();
                }}
              >
                <Ionicons name="add" size={16} color={colors.accent} />
                <Text style={dynamicStyles.sectionAddButtonText}>New</Text>
              </Pressable>
            </View>

            <View style={dynamicStyles.list}>
              {orderedShares.length > 0 ? (
                orderedShares.map((share) => (
                  <Pressable
                    key={share.ledgerId}
                    onPress={() => {
                      if (!share.active) {
                        void shareMenuController.switchActiveShare(share.ledgerId);
                      }
                      onClose?.();
                    }}
                    onLongPress={() => setSelectedShareId(share.ledgerId)}
                    style={[dynamicStyles.shareRow, share.active ? dynamicStyles.shareRowActive : null]}
                    accessibilityRole="button"
                  >
                    {editingShareId === share.ledgerId ? (
                      <View style={dynamicStyles.inlineEditBlock}>
                        <TextInput
                          value={editingShareTitle}
                          onChangeText={setEditingShareTitle}
                          style={dynamicStyles.inlineInput}
                          autoFocus
                          accessibilityLabel="Share title"
                        />
                        <View style={dynamicStyles.inlineActions}>
                          <View style={dynamicStyles.inlineActionSlot}>
                            <Button size="compact" fullWidth onPress={() => void saveShareEdit(share.ledgerId)}>
                              Save
                            </Button>
                          </View>
                          <View style={dynamicStyles.inlineActionSlot}>
                            <Button
                              variant="secondary"
                              size="compact"
                              fullWidth
                              onPress={() => {
                                setEditingShareId(null);
                                setEditingShareTitle('');
                              }}
                            >
                              Cancel
                            </Button>
                          </View>
                        </View>
                      </View>
                    ) : (
                      <View style={dynamicStyles.rowWithAction}>
                        <View style={dynamicStyles.rowMain}>
                          <View style={dynamicStyles.shareTitleRow}>
                            <Text numberOfLines={1} style={dynamicStyles.shareTitle}>
                              {share.title}
                            </Text>
                            {share.active ? (
                              <View style={dynamicStyles.activeBadge}>
                                <Text style={dynamicStyles.activeBadgeText}>Active</Text>
                              </View>
                            ) : null}
                          </View>
                          <View style={dynamicStyles.shareMetaRow}>
                            <View style={dynamicStyles.shareMetaItem}>
                              <Ionicons name="people-outline" size={13} color={colors.textMuted} />
                              <Text style={dynamicStyles.shareMeta}>{share.participantCount} people</Text>
                            </View>
                            <View style={dynamicStyles.shareMetaItem}>
                              <Ionicons name="receipt-outline" size={13} color={colors.textMuted} />
                              <Text style={dynamicStyles.shareMeta}>{share.expenseCount} expenses</Text>
                            </View>
                          </View>
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Actions for ${share.title}`}
                          style={({ pressed }) => [dynamicStyles.rowMenuButton, pressed && dynamicStyles.pressed]}
                          onPress={(event) => {
                            event.stopPropagation();
                            setSelectedShareId(share.ledgerId);
                          }}
                        >
                          <Ionicons name="ellipsis-horizontal" size={18} color={colors.textMuted} />
                        </Pressable>
                      </View>
                    )}
                  </Pressable>
                ))
              ) : (
                <View style={dynamicStyles.list}>
                  <Text style={dynamicStyles.helper}>No shares yet.</Text>
                  <Button
                    fullWidth
                    onPress={() => {
                      router.push('/(setup)/create-share');
                      onClose?.();
                    }}
                  >
                    Create your first share
                  </Button>
                </View>
              )}
            </View>
          </View>

          <View style={dynamicStyles.sectionDivider} />

          <View style={dynamicStyles.section}>
            <View style={dynamicStyles.sectionHeaderRow}>
              <Text style={dynamicStyles.sectionTitle} numberOfLines={1}>
                Participants
              </Text>
              <Pressable
                style={({ pressed }) => [dynamicStyles.sectionAddButton, pressed && dynamicStyles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Add participant"
                onPress={() => {
                  if (!activeShare) {
                    setAlertDialog({ title: 'Add participant', message: 'Create or select a share first.', buttons: [{ label: 'OK' }] });
                    return;
                  }
                  router.push({
                    pathname: '/(setup)/participants',
                    params: {
                      ledgerId: activeShare.ledgerId,
                      ownerName: activeShare.createdAt,
                    },
                  });
                  onClose?.();
                }}
              >
                <Ionicons name="person-add-outline" size={14} color={colors.accent} />
                <Text style={dynamicStyles.sectionAddButtonText}>Add</Text>
              </Pressable>
            </View>

            <View style={dynamicStyles.list}>
              {participants.length > 0 ? (
                participants.map((participant) => (
                  <View key={participant.participantId} style={dynamicStyles.participantRow}>
                    {editingParticipantId === participant.participantId ? (
                      <View style={dynamicStyles.inlineEditBlock}>
                        <TextInput
                          value={editingParticipantName}
                          onChangeText={setEditingParticipantName}
                          style={dynamicStyles.inlineInput}
                          autoFocus
                          accessibilityLabel="Participant name"
                        />
                        <View style={dynamicStyles.inlineActions}>
                          <View style={dynamicStyles.inlineActionSlot}>
                            <Button size="compact" fullWidth onPress={() => void saveParticipantEdit(participant.participantId)}>
                              Save
                            </Button>
                          </View>
                          <View style={dynamicStyles.inlineActionSlot}>
                            <Button
                              variant="secondary"
                              size="compact"
                              fullWidth
                              onPress={() => {
                                setEditingParticipantId(null);
                                setEditingParticipantName('');
                              }}
                            >
                              Cancel
                            </Button>
                          </View>
                        </View>
                      </View>
                    ) : (
                      <Pressable
                        onLongPress={() => setSelectedParticipantId(participant.participantId)}
                        style={dynamicStyles.rowWithAction}
                        accessibilityRole="button"
                      >
                        <View style={dynamicStyles.participantIdentityRow}>
                          <ParticipantAvatar
                            name={participant.displayName}
                            icon={participant.icon ?? getDefaultParticipantIcon(participant.displayName)}
                            size="md"
                          />
                          <Text numberOfLines={1} style={dynamicStyles.shareTitle}>
                            {participant.displayName}
                          </Text>
                          {participant.isOwner ? (
                            <View style={dynamicStyles.ownerPill}>
                              <Text style={dynamicStyles.ownerPillText}>Owner</Text>
                            </View>
                          ) : null}
                        </View>
                        <Pressable
                          accessibilityRole="button"
                          accessibilityLabel={`Actions for ${participant.displayName}`}
                          style={({ pressed }) => [dynamicStyles.rowMenuButton, pressed && dynamicStyles.pressed]}
                          onPress={() => setSelectedParticipantId(participant.participantId)}
                        >
                          <Ionicons name="ellipsis-horizontal" size={18} color={colors.textMuted} />
                        </Pressable>
                      </Pressable>
                    )}
                  </View>
                ))
              ) : (
                <Text style={dynamicStyles.helper}>No participants yet.</Text>
              )}
            </View>
          </View>

          <View style={dynamicStyles.sectionDivider} />

          <View style={dynamicStyles.section}>
            <Text style={dynamicStyles.sectionTitle}>Settings</Text>
            <View style={dynamicStyles.list}>
              <Pressable
                style={({ pressed }) => [dynamicStyles.settingRow, pressed && dynamicStyles.pressed]}
                accessibilityRole="button"
                accessibilityLabel={`Pick Theme (${getThemeLabel(theme)})`}
                onPress={() => setThemePickerOpen(true)}
              >
                <View style={dynamicStyles.settingLeft}>
                  <Ionicons name="color-palette-outline" size={18} color={colors.textSecondary} />
                  <Text style={dynamicStyles.settingTitle}>Pick Theme ({getThemeLabel(theme)})</Text>
                </View>
                <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
              </Pressable>

              <Pressable
                onPress={onResetPress}
                style={({ pressed }) => [dynamicStyles.destructiveRow, pressed && dynamicStyles.pressed]}
                accessibilityRole="button"
                accessibilityLabel="Delete All Local Data"
              >
                <Ionicons name="trash-outline" size={18} color={colors.destructive} />
                <Text style={dynamicStyles.destructiveText}>Delete All Local Data</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </View>

      <LongPressActionSheet
        visible={selectedShareId !== null}
        title="Share actions"
        options={longPressOptions}
        onSelect={(key) => {
          void runShareAction(key);
        }}
        onClose={() => setSelectedShareId(null)}
      />
      <LongPressActionSheet
        visible={selectedParticipantId !== null}
        title="Participant actions"
        options={participantLongPressOptions}
        onSelect={(key) => {
          runParticipantAction(key);
        }}
        onClose={() => setSelectedParticipantId(null)}
      />
      <LongPressActionSheet
        visible={iconPickerParticipantId !== null}
        title="Pick participant icon"
        options={participantIconOptions}
        onSelect={(key) => {
          void applyParticipantIcon(key);
        }}
        onClose={() => setIconPickerParticipantId(null)}
      />
      <LongPressActionSheet
        visible={themePickerOpen}
        title="Pick theme"
        options={themeOptions}
        onSelect={(key) => {
          if (key === 'light' || key === 'dark' || key === 'system') {
            setTheme(setThemePreference(key));
          }
          setThemePickerOpen(false);
        }}
        onClose={() => setThemePickerOpen(false)}
      />
      <ThemedAlertDialog
        visible={alertDialog !== null}
        title={alertDialog?.title ?? ''}
        message={alertDialog?.message ?? ''}
        buttons={alertDialog?.buttons ?? [{ label: 'OK' }]}
        onClose={() => setAlertDialog(null)}
      />
    </>
  );
}
