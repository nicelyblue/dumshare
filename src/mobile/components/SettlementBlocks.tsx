import { useMemo } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { StyleSheet, Text, View } from 'react-native';
import { radiusTokens, spacingTokens } from '../theme/tokens';
import { typographyTokens } from '../theme/typography';
import { useTheme } from '../theme/useTheme';
import { ParticipantAvatar } from './ParticipantAvatar';

export function SettlementRow({ fromLabel, toLabel, amount }: { fromLabel: string; toLabel: string; amount: string }): JSX.Element {
  const { colors } = useTheme();

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        row: {
          padding: spacingTokens.md,
          borderRadius: radiusTokens.md,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.card,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacingTokens.md,
        },
        routeRow: {
          flex: 1,
          flexDirection: 'row',
          alignItems: 'center',
          flexWrap: 'wrap',
          gap: spacingTokens.xs,
        },
        personChip: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.xs,
        },
        routeName: {
          fontSize: 15,
          color: colors.textPrimary,
          fontWeight: '600',
        },
        amount: {
          ...typographyTokens.money,
          color: colors.accent,
          fontSize: 18,
          fontWeight: '700',
          textAlign: 'right',
        },
      }),
    [colors],
  );

  return (
    <View style={dynamicStyles.row}>
      <View style={dynamicStyles.routeRow}>
        <View style={dynamicStyles.personChip}>
          <ParticipantAvatar name={fromLabel} size="sm" />
          <Text style={dynamicStyles.routeName}>{fromLabel}</Text>
        </View>
        <Ionicons name="arrow-forward" size={16} color={colors.textMuted} />
        <View style={dynamicStyles.personChip}>
          <ParticipantAvatar name={toLabel} size="sm" />
          <Text style={dynamicStyles.routeName}>{toLabel}</Text>
        </View>
      </View>
      <Text style={dynamicStyles.amount}>{amount}</Text>
    </View>
  );
}

export function SettlementEmptyState({ title = 'No transfers needed' }: { title?: string } = {}): JSX.Element {
  const { colors } = useTheme();

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        emptyState: {
          borderRadius: radiusTokens.md,
          padding: spacingTokens.lg,
          backgroundColor: colors.card,
          borderWidth: 1,
          borderColor: colors.border,
          gap: spacingTokens.xs,
        },
        headerRow: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.sm,
        },
        emptyHeading: {
          fontSize: 16,
          fontWeight: '700',
          color: colors.textPrimary,
        },
        emptyBody: {
          fontSize: 14,
          lineHeight: 20,
          color: colors.textMuted,
        },
      }),
    [colors],
  );

  return (
    <View style={dynamicStyles.emptyState}>
      <View style={dynamicStyles.headerRow}>
        <Ionicons name="checkmark-circle-outline" size={20} color={colors.success} />
        <Text style={dynamicStyles.emptyHeading}>{title}</Text>
      </View>
      <Text style={dynamicStyles.emptyBody}>Everyone is currently balanced for the selected currency.</Text>
    </View>
  );
}
