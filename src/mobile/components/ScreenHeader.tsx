import { useMemo } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { radiusTokens, spacingTokens, touchTarget } from '../theme/tokens';
import { typographyTokens } from '../theme/typography';
import { useTheme } from '../theme/useTheme';

type ScreenHeaderProps = {
  title: string;
  subtitle?: string;
  badge?: string;
  onBack?: () => void;
};

export function ScreenHeader({ title, subtitle, badge, onBack }: ScreenHeaderProps): JSX.Element {
  const { colors } = useTheme();

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        root: {
          gap: spacingTokens.xs,
          marginBottom: spacingTokens.xs,
        },
        topRow: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacingTokens.sm,
          marginBottom: spacingTokens.xs,
        },
        backButton: {
          width: touchTarget.minimum,
          height: touchTarget.minimum,
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          alignItems: 'center',
          justifyContent: 'center',
          backgroundColor: colors.card,
        },
        backButtonPressed: {
          opacity: 0.72,
        },
        badgePill: {
          alignSelf: 'flex-start',
          backgroundColor: colors.accentAlt,
          borderRadius: radiusTokens.pill,
          paddingHorizontal: spacingTokens.md,
          paddingVertical: spacingTokens.xs,
          maxWidth: '72%',
        },
        badgeText: {
          ...typographyTokens.label,
          color: colors.accent,
          fontSize: 12,
        },
        title: {
          ...typographyTokens.heading,
          color: colors.textPrimary,
        },
        subtitle: {
          ...typographyTokens.body,
          fontSize: 14,
          lineHeight: 20,
          color: colors.textMuted,
        },
      }),
    [colors],
  );

  return (
    <View style={dynamicStyles.root}>
      {onBack || badge ? (
        <View style={dynamicStyles.topRow}>
          {onBack ? (
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Go back"
              onPress={onBack}
              style={({ pressed }) => [dynamicStyles.backButton, pressed && dynamicStyles.backButtonPressed]}
            >
              <Ionicons name="chevron-back" size={22} color={colors.textPrimary} />
            </Pressable>
          ) : (
            <View />
          )}
          {badge ? (
            <View style={dynamicStyles.badgePill}>
              <Text numberOfLines={1} style={dynamicStyles.badgeText}>
                {badge}
              </Text>
            </View>
          ) : null}
        </View>
      ) : null}
      <Text accessibilityRole="header" style={dynamicStyles.title}>
        {title}
      </Text>
      {subtitle ? <Text style={dynamicStyles.subtitle}>{subtitle}</Text> : null}
    </View>
  );
}
