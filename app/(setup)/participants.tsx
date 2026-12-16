import { createLedgerAppService } from '../../src/mobile/services/ledgerAppService';
import { createSetupController } from '../../src/mobile/controllers/setupController';
import { markExpenseSaved } from '../../src/mobile/state/expenseRefreshStore';
import { useLocalSearchParams, useRouter } from 'expo-router';
import { useEffect, useMemo, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radiusTokens, spacingTokens, touchTarget } from '../../src/mobile/theme/tokens';
import { typographyTokens } from '../../src/mobile/theme/typography';
import { FormTextInput } from '../../src/mobile/components/FormFields';
import { Button } from '../../src/mobile/components/Button';
import { BottomActionBar, ScreenScroll } from '../../src/mobile/components/AppScaffold';
import { layoutTokens } from '../../src/mobile/theme/layout';
import { ScreenHeader } from '../../src/mobile/components/ScreenHeader';
import { ParticipantAvatar } from '../../src/mobile/components/ParticipantAvatar';
import { useTheme } from '../../src/mobile/theme/useTheme';

const controller = createSetupController(createLedgerAppService());
const appService = createLedgerAppService();

export function addParticipantDraft(displayName: string): string[] {
  controller.addParticipantDraft(displayName);
  return controller.getParticipantDrafts();
}

function removeParticipantDraftAt(index: number): string[] {
  return controller.removeParticipantDraftAt(index);
}

function clearDrafts(): void {
  while (controller.getParticipantDrafts().length > 0) {
    controller.removeParticipantDraftAt(0);
  }
}

export default function ParticipantsScreen(): JSX.Element {
  const router = useRouter();
  const { colors } = useTheme();
  const params = useLocalSearchParams<{ ledgerId?: string; ownerName?: string }>();
  const ownerName = (params.ownerName ?? '').trim();
  const selectedLedgerId = (params.ledgerId ?? '').trim();
  const [draftName, setDraftName] = useState('');
  const [participantDrafts, setParticipantDrafts] = useState<string[]>([]);
  const [existingParticipants, setExistingParticipants] = useState<
    Array<{ participantId: string; displayName: string; icon?: string | null; isOwner: boolean }>
  >([]);
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const styles = useMemo(
    () =>
      StyleSheet.create({
        root: {
          flex: 1,
          backgroundColor: colors.appBackground,
        },
        addCard: {
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          padding: spacingTokens.md,
          gap: spacingTokens.sm,
        },
        addRow: {
          flexDirection: 'row',
          gap: spacingTokens.sm,
          alignItems: 'center',
        },
        inputWrap: {
          flex: 1,
        },
        addButton: {
          minWidth: 84,
        },
        sectionHeaderRow: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          marginTop: spacingTokens.xs,
        },
        sectionLabel: {
          ...typographyTokens.sectionLabel,
          color: colors.textMuted,
        },
        totalInline: {
          color: colors.textMuted,
          fontSize: 13,
          fontWeight: '600',
        },
        list: {
          gap: spacingTokens.sm,
        },
        participantCard: {
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          backgroundColor: colors.card,
          paddingHorizontal: spacingTokens.md,
          paddingVertical: spacingTokens.sm,
          minHeight: 60,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.sm,
        },
        participantTextWrap: {
          flex: 1,
          gap: 2,
        },
        participantName: {
          color: colors.textPrimary,
          fontSize: 16,
          fontWeight: '600',
        },
        participantHint: {
          color: colors.textMuted,
          fontSize: 12,
        },
        ownerBadge: {
          backgroundColor: colors.accentAlt,
          borderRadius: radiusTokens.pill,
          paddingHorizontal: spacingTokens.sm,
          paddingVertical: 3,
        },
        ownerBadgeText: {
          color: colors.accent,
          fontSize: 11,
          fontWeight: '700',
          textTransform: 'uppercase',
        },
        removeButton: {
          width: touchTarget.minimum,
          height: touchTarget.minimum,
          borderRadius: radiusTokens.sm,
          alignItems: 'center',
          justifyContent: 'center',
        },
        error: {
          color: colors.destructive,
          fontSize: 14,
        },
      }),
    [colors],
  );

  const totalParticipants =
    (existingParticipants.length > 0 ? existingParticipants.length : ownerName ? 1 : 0) + participantDrafts.length;

  useEffect(() => {
    clearDrafts();
    setParticipantDrafts([]);
    return () => {
      clearDrafts();
    };
  }, [selectedLedgerId]);

  useEffect(() => {
    if (!selectedLedgerId) {
      setExistingParticipants([]);
      return;
    }

    let cancelled = false;
    void (async () => {
      try {
        const snapshot = await appService.loadHomeSnapshot({ selectedLedgerId });
        if (cancelled) {
          return;
        }
        const owner = snapshot.organizerName.trim().toLowerCase();
        setExistingParticipants(
          snapshot.balanceSummary.participants.map((participant) => ({
            participantId: participant.participantId,
            displayName: participant.displayName,
            icon: participant.icon ?? null,
            isOwner: snapshot.organizerParticipantId
              ? participant.participantId === snapshot.organizerParticipantId
              : participant.displayName.trim().toLowerCase() === owner,
          })),
        );
      } catch {
        if (!cancelled) {
          setExistingParticipants([]);
        }
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [selectedLedgerId]);

  function onAddPress(): void {
    try {
      setError(null);
      const updatedDrafts = addParticipantDraft(draftName);
      setParticipantDrafts(updatedDrafts);
      setDraftName('');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to add participant');
    }
  }

  function onRemoveDraftPress(index: number): void {
    setError(null);
    setParticipantDrafts(removeParticipantDraftAt(index));
  }

  async function onContinuePress(): Promise<void> {
    if (isSubmitting) {
      return;
    }
    try {
      setIsSubmitting(true);
      setError(null);
      if (draftName.trim().length > 0) {
        addParticipantDraft(draftName);
        setDraftName('');
      }
      await controller.commitParticipantDrafts(selectedLedgerId);
      markExpenseSaved();
      router.replace('/(tabs)');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to continue');
    } finally {
      setIsSubmitting(false);
    }
  }

  async function onRemoveExistingParticipantPress(participantId: string): Promise<void> {
    try {
      setError(null);
      await appService.removeParticipant({ participantId, selectedLedgerId });
      markExpenseSaved();
      const snapshot = await appService.loadHomeSnapshot({ selectedLedgerId });
      const owner = snapshot.organizerName.trim().toLowerCase();
      setExistingParticipants(
        snapshot.balanceSummary.participants.map((participant) => ({
          participantId: participant.participantId,
          displayName: participant.displayName,
          icon: participant.icon ?? null,
          isOwner: snapshot.organizerParticipantId
            ? participant.participantId === snapshot.organizerParticipantId
            : participant.displayName.trim().toLowerCase() === owner,
        })),
      );
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to remove participant');
    }
  }

  return (
    <View style={styles.root}>
      <ScreenScroll topInsetOffset={spacingTokens.lg} bottomInsetOffset={layoutTokens.formBottomBarReserve}>
        <ScreenHeader
          title="Add Participants"
          subtitle="Add everyone splitting expenses in this share"
          onBack={() => router.replace('/(tabs)')}
        />

        <View style={styles.addCard}>
          <View style={styles.addRow}>
            <View style={styles.inputWrap}>
              <FormTextInput
                accessibilityLabel="Participant name"
                placeholder="Enter participant name"
                value={draftName}
                onChangeText={setDraftName}
                returnKeyType="done"
                onSubmitEditing={onAddPress}
              />
            </View>
            <Button onPress={onAddPress} style={styles.addButton}>
              Add
            </Button>
          </View>
          {error ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {error}
            </Text>
          ) : null}
        </View>

        <View style={styles.sectionHeaderRow}>
          <Text style={styles.sectionLabel}>People in Share</Text>
          <Text style={styles.totalInline}>Total: {totalParticipants}</Text>
        </View>

        <View style={styles.list}>
          {existingParticipants.length > 0 ? (
            existingParticipants.map((participant) => (
              <View key={participant.participantId} style={styles.participantCard}>
                <ParticipantAvatar name={participant.displayName} icon={participant.icon} size="md" />
                <View style={styles.participantTextWrap}>
                  <Text style={styles.participantName}>{participant.displayName}</Text>
                  {participant.isOwner ? <Text style={styles.participantHint}>Share organizer</Text> : null}
                </View>
                {participant.isOwner ? (
                  <View style={styles.ownerBadge}>
                    <Text style={styles.ownerBadgeText}>Owner</Text>
                  </View>
                ) : (
                  <Pressable
                    onPress={() => void onRemoveExistingParticipantPress(participant.participantId)}
                    hitSlop={8}
                    accessibilityRole="button"
                    accessibilityLabel={`Remove ${participant.displayName}`}
                    style={styles.removeButton}
                  >
                    <Ionicons name="close" size={20} color={colors.destructive} />
                  </Pressable>
                )}
              </View>
            ))
          ) : ownerName ? (
            <View style={styles.participantCard}>
              <ParticipantAvatar name={ownerName} size="md" />
              <View style={styles.participantTextWrap}>
                <Text style={styles.participantName}>{ownerName}</Text>
                <Text style={styles.participantHint}>Share organizer</Text>
              </View>
              <View style={styles.ownerBadge}>
                <Text style={styles.ownerBadgeText}>Owner</Text>
              </View>
            </View>
          ) : null}

          {participantDrafts.map((participant, index) => (
            <View key={`${participant}-${index}`} style={styles.participantCard}>
              <ParticipantAvatar name={participant} size="md" />
              <View style={styles.participantTextWrap}>
                <Text style={styles.participantName}>{participant}</Text>
                <Text style={styles.participantHint}>Ready to add</Text>
              </View>
              <Pressable
                onPress={() => onRemoveDraftPress(index)}
                accessibilityRole="button"
                accessibilityLabel={`Remove ${participant}`}
                style={styles.removeButton}
              >
                <Ionicons name="close" size={20} color={colors.destructive} />
              </Pressable>
            </View>
          ))}
        </View>
      </ScreenScroll>

      <BottomActionBar>
        <Button fullWidth loading={isSubmitting} onPress={() => void onContinuePress()}>
          Done
        </Button>
      </BottomActionBar>
    </View>
  );
}
