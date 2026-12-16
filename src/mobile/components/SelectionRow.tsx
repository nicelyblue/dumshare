import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { radiusTokens, spacingTokens, touchTarget } from '../theme/tokens';
import { typographyTokens } from '../theme/typography';
import { useTheme } from '../theme/useTheme';

type SelectionRowProps = {
  label: string;
  title: string;
  subtitle?: string;
  onPress: () => void;
  leading?: ReactNode;
};

export function SelectionRow({ label, title, subtitle, onPress, leading }: SelectionRowProps): JSX.Element {
  const { colors } = useTheme();

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        root: {
          gap: spacingTokens.xs,
        },
        label: {
          ...typographyTokens.label,
          color: colors.textSecondary,
        },
        row: {
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.md,
          backgroundColor: colors.card,
          minHeight: Math.max(56, touchTarget.minimum),
          paddingHorizontal: spacingTokens.md,
          paddingVertical: spacingTokens.sm,
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.sm,
        },
        rowPressed: {
          opacity: 0.78,
        },
        leading: {
          flexDirection: 'row',
          alignItems: 'center',
        },
        content: {
          flex: 1,
          gap: 2,
        },
        title: {
          fontSize: 15,
          lineHeight: 20,
          fontWeight: '600',
          color: colors.textPrimary,
        },
        subtitle: {
          fontSize: 12,
          lineHeight: 16,
          color: colors.textMuted,
        },
      }),
    [colors],
  );

  return (
    <View style={dynamicStyles.root}>
      <Text style={dynamicStyles.label}>{label}</Text>
      <Pressable
        style={({ pressed }) => [dynamicStyles.row, pressed && dynamicStyles.rowPressed]}
        accessibilityRole="button"
        onPress={onPress}
      >
        {leading ? <View style={dynamicStyles.leading}>{leading}</View> : null}
        <View style={dynamicStyles.content}>
          <Text style={dynamicStyles.title}>{title}</Text>
          {subtitle ? <Text style={dynamicStyles.subtitle}>{subtitle}</Text> : null}
        </View>
        <Ionicons name="chevron-forward" size={18} color={colors.textMuted} />
      </Pressable>
    </View>
  );
}
