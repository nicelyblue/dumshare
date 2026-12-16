import { useMemo } from 'react';
import { Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import type { LedgerExpenseDetailsModel } from '../controllers/ledgerHistoryController';
import { radiusTokens, spacingTokens, touchTarget } from '../theme/tokens';
import { typographyTokens } from '../theme/typography';
import { getResponsiveMaxWidth } from '../theme/layout';
import { ParticipantAvatar } from './ParticipantAvatar';
import { Button } from './Button';
import { useTheme } from '../theme/useTheme';

type Props = {
  visible: boolean;
  model: LedgerExpenseDetailsModel | null;
  onClose: () => void;
  onEdit?: (expenseId: string) => void;
  onDelete?: (expenseId: string) => void;
};

export function LedgerEntryDetailModal({ visible, model, onClose, onEdit, onDelete }: Props): JSX.Element {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const maxWidth = getResponsiveMaxWidth(width);
  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          flex: 1,
          backgroundColor: colors.appBackground,
          alignItems: 'center',
        },
        headerWrap: {
          width: '100%',
          backgroundColor: colors.card,
          borderBottomWidth: 1,
          borderBottomColor: colors.border,
          alignItems: 'center',
        },
        header: {
          width: '100%',
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingHorizontal: spacingTokens.lg,
          paddingVertical: spacingTokens.sm,
        },
        backButton: {
          width: touchTarget.minimum,
          height: touchTarget.minimum,
          borderRadius: radiusTokens.md,
          justifyContent: 'center',
          alignItems: 'center',
        },
        headerTitle: {
          fontSize: 17,
          fontWeight: '700',
          color: colors.textPrimary,
        },
        scrollView: {
          flex: 1,
          width: '100%',
        },
        scrollContent: {
          paddingHorizontal: spacingTokens.lg,
          paddingVertical: spacingTokens.lg,
          gap: spacingTokens.md,
          paddingBottom: spacingTokens.xl,
        },
        titleCard: {
          backgroundColor: colors.card,
          borderRadius: radiusTokens.md,
          borderWidth: 1,
          borderColor: colors.border,
          padding: spacingTokens.lg,
          gap: spacingTokens.xs,
        },
        expenseTitle: {
          ...typographyTokens.heading,
          color: colors.textPrimary,
        },
        amountValue: {
          ...typographyTokens.display,
          ...typographyTokens.money,
          color: colors.accent,
        },
        timestampText: {
          fontSize: 13,
          color: colors.textMuted,
          marginTop: spacingTokens.xs,
        },
        card: {
          backgroundColor: colors.card,
          borderRadius: radiusTokens.md,
          borderWidth: 1,
          borderColor: colors.border,
          overflow: 'hidden',
        },
        cardRow: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingHorizontal: spacingTokens.md,
          paddingVertical: spacingTokens.md,
        },
        cardDivider: {
          height: 1,
          backgroundColor: colors.subtleBorder,
        },
        label: {
          ...typographyTokens.sectionLabel,
          fontSize: 12,
          color: colors.textMuted,
        },
        value: {
          ...typographyTokens.money,
          fontSize: 14,
          fontWeight: '600',
          color: colors.textPrimary,
          textAlign: 'right',
          flex: 1,
          marginLeft: spacingTokens.md,
        },
        participantValueRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.sm,
          marginLeft: spacingTokens.md,
          justifyContent: 'flex-end',
        },
        participantValueText: {
          fontSize: 14,
          fontWeight: '600',
          color: colors.textPrimary,
          textAlign: 'right',
        },
        participantsCard: {
          backgroundColor: colors.card,
          borderRadius: radiusTokens.md,
          borderWidth: 1,
          borderColor: colors.border,
          paddingHorizontal: spacingTokens.md,
          paddingVertical: spacingTokens.md,
          gap: spacingTokens.sm,
        },
        participantsList: {
          borderRadius: radiusTokens.sm,
          overflow: 'hidden',
        },
        participantRow: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          paddingVertical: spacingTokens.sm,
        },
        participantRowBorder: {
          borderBottomWidth: 1,
          borderBottomColor: colors.subtleBorder,
        },
        participantName: {
          fontSize: 15,
          fontWeight: '600',
          color: colors.textPrimary,
        },
        participantNameRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.sm,
          flex: 1,
        },
        participantAmount: {
          ...typographyTokens.money,
          fontSize: 14,
          fontWeight: '700',
          color: colors.textPrimary,
          marginLeft: spacingTokens.md,
        },
        footerWrap: {
          width: '100%',
          backgroundColor: colors.card,
          borderTopWidth: 1,
          borderTopColor: colors.border,
          alignItems: 'center',
          paddingHorizontal: spacingTokens.lg,
          paddingTop: spacingTokens.md,
        },
        footerActions: {
          width: '100%',
          flexDirection: 'row',
          gap: spacingTokens.sm,
        },
        footerButtonSlot: {
          flex: 1,
        },
      }),
    [colors],
  );

  if (!model) {
    return <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose} />;
  }

  return (
    <Modal visible={visible} transparent animationType="slide" onRequestClose={onClose}>
      <View style={styles.container}>
        <View style={[styles.headerWrap, { paddingTop: insets.top }]}>
          <View style={[styles.header, { maxWidth }]}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close expense details"
              style={styles.backButton}
              onPress={onClose}
              hitSlop={8}
            >
              <Ionicons name="chevron-back" size={24} color={colors.textPrimary} />
            </Pressable>
            <Text style={styles.headerTitle}>Expense Details</Text>
            <View style={styles.backButton} />
          </View>
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={[
            styles.scrollContent,
            { paddingBottom: insets.bottom + spacingTokens.xl, maxWidth, alignSelf: 'center', width: '100%' },
          ]}
        >
          <View style={styles.titleCard}>
            <Text style={styles.expenseTitle}>{model.title}</Text>
            <Text style={styles.amountValue}>{model.totalAmountLabel}</Text>
            <Text style={styles.timestampText}>{model.timestampLabel}</Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardRow}>
              <Text style={styles.label}>Paid By</Text>
              <View style={styles.participantValueRow}>
                <ParticipantAvatar name={model.paidByLabel} size="sm" />
                <Text style={styles.participantValueText}>{model.paidByLabel}</Text>
              </View>
            </View>
            <View style={styles.cardDivider} />
            <View style={styles.cardRow}>
              <Text style={styles.label}>Amount Paid</Text>
              <Text style={styles.value}>{model.paidAmountLabel}</Text>
            </View>
            <View style={styles.cardDivider} />
            <View style={styles.cardRow}>
              <Text style={styles.label}>Split Method</Text>
              <Text style={styles.value}>{model.splitTitleLabel}</Text>
            </View>
            <View style={styles.cardDivider} />
            <View style={styles.cardRow}>
              <Text style={styles.label}>Share</Text>
              <Text style={styles.value}>{model.splitAmountLabel}</Text>
            </View>
          </View>

          <View style={styles.participantsCard}>
            <Text style={styles.label}>Participants ({model.participants.length})</Text>
            <View style={styles.participantsList}>
              {model.participants.map((participant, index) => (
                <View
                  key={participant.participantId}
                  style={[styles.participantRow, index < model.participants.length - 1 ? styles.participantRowBorder : null]}
                >
                  <View style={styles.participantNameRow}>
                    <ParticipantAvatar name={participant.displayName} size="sm" />
                    <Text style={styles.participantName}>{participant.displayName}</Text>
                  </View>
                  <Text style={styles.participantAmount}>{participant.amountLabel}</Text>
                </View>
              ))}
            </View>
          </View>
        </ScrollView>

        {onEdit || onDelete ? (
          <View style={[styles.footerWrap, { paddingBottom: insets.bottom + spacingTokens.md }]}>
            <View style={[styles.footerActions, { maxWidth }]}>
              {onEdit ? (
                <View style={styles.footerButtonSlot}>
                  <Button
                    variant="secondary"
                    fullWidth
                    leftIcon={<Ionicons name="create-outline" size={18} color={colors.textPrimary} />}
                    onPress={() => onEdit(model.expenseId)}
                  >
                    Edit
                  </Button>
                </View>
              ) : null}
              {onDelete ? (
                <View style={styles.footerButtonSlot}>
                  <Button
                    variant="destructive"
                    fullWidth
                    leftIcon={<Ionicons name="trash-outline" size={18} color={colors.destructiveForeground} />}
                    onPress={() => onDelete(model.expenseId)}
                  >
                    Delete
                  </Button>
                </View>
              ) : null}
            </View>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}
