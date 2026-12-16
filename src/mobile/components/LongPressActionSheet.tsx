import { useMemo } from 'react';
import { Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radiusTokens, spacingTokens, touchTarget } from '../theme/tokens';
import { typographyTokens } from '../theme/typography';
import { Button } from './Button';
import { getResponsiveMaxWidth } from '../theme/layout';
import { useTheme } from '../theme/useTheme';

export type ActionSheetOption = {
  key: string;
  label: string;
  destructive?: boolean;
};

type LongPressActionSheetProps = {
  visible: boolean;
  options: ActionSheetOption[];
  title?: string;
  onSelect: (key: string) => void;
  onClose: () => void;
};

export function LongPressActionSheet({ visible, options, title, onSelect, onClose }: LongPressActionSheetProps): JSX.Element | null {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const maxWidth = getResponsiveMaxWidth(width);
  const styles = useMemo(
    () =>
      StyleSheet.create({
        backdrop: {
          flex: 1,
        },
        overlay: {
          flex: 1,
          justifyContent: 'flex-end',
          backgroundColor: colors.scrim,
        },
        sheet: {
          backgroundColor: colors.card,
          borderTopLeftRadius: radiusTokens.lg,
          borderTopRightRadius: radiusTokens.lg,
          borderTopWidth: 1,
          borderColor: colors.border,
          paddingHorizontal: spacingTokens.lg,
          paddingTop: spacingTokens.sm,
          gap: spacingTokens.xs,
        },
        handle: {
          width: 36,
          height: 4,
          borderRadius: radiusTokens.pill,
          backgroundColor: colors.border,
          alignSelf: 'center',
          marginBottom: spacingTokens.xs,
        },
        title: {
          ...typographyTokens.sectionLabel,
          color: colors.textMuted,
          marginBottom: spacingTokens.xs,
        },
        row: {
          minHeight: touchTarget.minimum + 4,
          paddingVertical: spacingTokens.sm,
          paddingHorizontal: spacingTokens.xs,
          justifyContent: 'center',
          borderBottomWidth: 1,
          borderBottomColor: colors.subtleBorder,
        },
        rowLast: {
          borderBottomWidth: 0,
        },
        rowPressed: {
          backgroundColor: colors.subtleSurface,
          borderRadius: radiusTokens.sm,
        },
        label: {
          color: colors.textPrimary,
          fontSize: 16,
          fontWeight: '600',
        },
        destructiveLabel: {
          color: colors.destructive,
        },
        cancelRow: {
          marginTop: spacingTokens.sm,
          paddingTop: spacingTokens.xs,
        },
      }),
    [colors],
  );

  if (!visible) {
    return null;
  }

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <View style={styles.overlay}>
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            { paddingBottom: insets.bottom + spacingTokens.md, width: '100%', maxWidth, alignSelf: 'center' },
          ]}
        >
          <View style={styles.handle} />
          {title ? <Text style={styles.title}>{title}</Text> : null}
          {options.map((option, index) => (
            <Pressable
              key={option.key}
              style={({ pressed }) => [
                styles.row,
                index === options.length - 1 && styles.rowLast,
                pressed && styles.rowPressed,
              ]}
              accessibilityRole="button"
              onPress={() => {
                onSelect(option.key);
                onClose();
              }}
            >
              <Text style={[styles.label, option.destructive ? styles.destructiveLabel : null]}>{option.label}</Text>
            </Pressable>
          ))}
          <View style={styles.cancelRow}>
            <Button variant="secondary" fullWidth onPress={onClose}>
              Cancel
            </Button>
          </View>
        </View>
      </View>
    </Modal>
  );
}
