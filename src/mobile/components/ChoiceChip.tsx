import { useMemo } from 'react';
import { Pressable, StyleSheet, Text } from 'react-native';
import { radiusTokens, spacingTokens, touchTarget } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

type ChoiceChipProps = {
  label: string;
  active?: boolean;
  onPress: () => void;
};

export function ChoiceChip({ label, active, onPress }: ChoiceChipProps): JSX.Element {
  const { colors } = useTheme();
  const styles = useMemo(
    () =>
      StyleSheet.create({
        chip: {
          borderWidth: 1,
          borderColor: colors.border,
          borderRadius: radiusTokens.pill,
          backgroundColor: colors.card,
          paddingHorizontal: spacingTokens.lg,
          minHeight: touchTarget.minimum - 4,
          alignItems: 'center',
          justifyContent: 'center',
          alignSelf: 'flex-start',
        },
        chipActive: {
          backgroundColor: colors.accent,
          borderColor: colors.accent,
        },
        chipPressed: {
          opacity: 0.78,
        },
        text: {
          color: colors.textPrimary,
          fontSize: 14,
          fontWeight: '600',
        },
        textActive: {
          color: colors.accentForeground,
        },
      }),
    [colors],
  );

  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ selected: Boolean(active) }}
      style={({ pressed }) => [styles.chip, active ? styles.chipActive : null, pressed ? styles.chipPressed : null]}
      onPress={onPress}
    >
      <Text style={[styles.text, active ? styles.textActive : null]}>{label}</Text>
    </Pressable>
  );
}
