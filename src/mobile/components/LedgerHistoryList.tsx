import { useMemo } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import type { LedgerHistoryModel } from '../controllers/ledgerHistoryController';
import { radiusTokens, spacingTokens, touchTarget } from '../theme/tokens';
import { typographyTokens } from '../theme/typography';
import { useTheme } from '../theme/useTheme';
import { ParticipantAvatar } from './ParticipantAvatar';

function iconForTitle(title: string): string {
  const normalized = title.toLowerCase();
  if (normalized.includes('dinner') || normalized.includes('lunch') || normalized.includes('food') || normalized.includes('restaurant') || normalized.includes('breakfast') || normalized.includes('coffee')) {
    return '🍽️';
  }
  if (normalized.includes('grocer') || normalized.includes('market') || normalized.includes('snack')) {
    return '🛒';
  }
  if (normalized.includes('gas') || normalized.includes('fuel') || normalized.includes('petrol') || normalized.includes('taxi') || normalized.includes('cab')) {
    return '⛽';
  }
  if (normalized.includes('hotel') || normalized.includes('stay') || normalized.includes('airbnb')) {
    return '🏨';
  }
  return '🧾';
}

export function LedgerHistoryList(props: {
  model: LedgerHistoryModel;
  highlightedExpenseId?: string | null;
  onPressEntry: (expenseId: string) => void;
  onLongPressEntry: (expenseId: string) => void;
  onPressEntryActions: (expenseId: string) => void;
}): JSX.Element {
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const isTablet = width >= 840;

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        root: { gap: spacingTokens.sm },
        card: {
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          padding: spacingTokens.md,
          backgroundColor: colors.card,
          gap: spacingTokens.sm,
          minHeight: isTablet ? 100 : 'auto',
          justifyContent: isTablet ? 'space-between' : 'flex-start',
        },
        cardPressed: {
          opacity: 0.85,
        },
        highlightedCard: {
          borderColor: colors.accent,
          borderWidth: 2,
        },
        topRow: {
          flexDirection: 'row',
          alignItems: 'flex-start',
          gap: spacingTokens.md,
        },
        iconTile: {
          width: 48,
          height: 48,
          borderRadius: radiusTokens.sm,
          backgroundColor: colors.subtleSurface,
          borderWidth: 1,
          borderColor: colors.subtleBorder,
          alignItems: 'center',
          justifyContent: 'center',
        },
        iconText: { fontSize: 22 },
        mainColumn: { flex: 1, gap: 4 },
        titleRow: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'flex-start',
          gap: spacingTokens.sm,
        },
        title: {
          flex: 1,
          fontWeight: '600',
          color: colors.textPrimary,
          fontSize: 16,
          lineHeight: 22,
        },
        amount: {
          ...typographyTokens.money,
          color: colors.textPrimary,
          fontWeight: '700',
          fontSize: 17,
        },
        actionsButton: {
          width: touchTarget.minimum,
          height: touchTarget.minimum,
          borderRadius: radiusTokens.sm,
          alignItems: 'center',
          justifyContent: 'center',
          marginTop: -6,
          marginRight: -8,
        },
        meta: {
          color: colors.textMuted,
          fontSize: 13,
        },
        payerRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.xs,
          marginTop: 2,
        },
        payerName: {
          color: colors.textSecondary,
          fontSize: 13,
          fontWeight: '600',
        },
        divider: { height: 1, backgroundColor: colors.subtleBorder },
        bottomRow: {
          flexDirection: 'row',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: spacingTokens.md,
        },
        participantsRow: { flexDirection: 'row', alignItems: 'center', flex: 1 },
        avatarShift: { marginLeft: -8 },
        participantText: { marginLeft: spacingTokens.sm, color: colors.textMuted, fontSize: 13 },
        time: { color: colors.textMuted, fontSize: 12, textAlign: 'right' },
      }),
    [colors, isTablet],
  );

  return (
    <View style={dynamicStyles.root}>
      {props.model.entries.map((entry) => (
        <Pressable
          key={entry.expenseId}
          onPress={() => props.onPressEntry(entry.expenseId)}
          onLongPress={() => props.onLongPressEntry(entry.expenseId)}
          style={({ pressed }) => [
            dynamicStyles.card,
            props.highlightedExpenseId === entry.expenseId ? dynamicStyles.highlightedCard : null,
            pressed && dynamicStyles.cardPressed,
          ]}
        >
          <View style={dynamicStyles.topRow}>
            <View style={dynamicStyles.iconTile}>
              <Text style={dynamicStyles.iconText}>{iconForTitle(entry.title)}</Text>
            </View>
            <View style={dynamicStyles.mainColumn}>
              <Text numberOfLines={2} style={dynamicStyles.title}>
                {entry.title}
              </Text>
              <Text style={dynamicStyles.amount}>{entry.amountLabel}</Text>
              {entry.payerName ? (
                <View style={dynamicStyles.payerRow}>
                  <Text style={dynamicStyles.meta}>Paid by</Text>
                  <ParticipantAvatar name={entry.payerName} size="sm" />
                  <Text numberOfLines={1} style={dynamicStyles.payerName}>
                    {entry.payerName}
                  </Text>
                </View>
              ) : (
                <Text style={dynamicStyles.meta}>{entry.payerLabel}</Text>
              )}
            </View>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel={`Actions for ${entry.title}`}
              hitSlop={4}
              style={dynamicStyles.actionsButton}
              onPress={(event) => {
                event.stopPropagation();
                props.onPressEntryActions(entry.expenseId);
              }}
            >
              <Ionicons name="ellipsis-horizontal" size={20} color={colors.textMuted} />
            </Pressable>
          </View>
          <View style={dynamicStyles.divider} />
          <View style={dynamicStyles.bottomRow}>
            <View style={dynamicStyles.participantsRow}>
              {entry.participantPreviewNames.map((name, index) => (
                <View key={`${entry.expenseId}-icon-${index}`} style={index > 0 ? dynamicStyles.avatarShift : null}>
                  <ParticipantAvatar name={name} size="sm" />
                </View>
              ))}
              <Text style={dynamicStyles.participantText}>{entry.participantCountLabel}</Text>
            </View>
            <Text style={dynamicStyles.time}>{entry.createdAtLabel}</Text>
          </View>
        </Pressable>
      ))}
    </View>
  );
}
