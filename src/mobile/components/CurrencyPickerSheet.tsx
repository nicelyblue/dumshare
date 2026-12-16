import { useMemo } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { KeyboardAvoidingView, Modal, Platform, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radiusTokens, spacingTokens, touchTarget } from '../theme/tokens';
import { typographyTokens } from '../theme/typography';
import { FormTextInput } from './FormFields';
import { useTheme } from '../theme/useTheme';

export type CurrencyOption = {
  code: string;
  label: string;
};

type CurrencyPickerSheetProps = {
  visible: boolean;
  query: string;
  options: CurrencyOption[];
  selectedCode?: string;
  maxWidth: number;
  onQueryChange: (value: string) => void;
  onSelect: (code: string) => void;
  onClose: () => void;
};

export function CurrencyPickerSheet({
  visible,
  query,
  options,
  selectedCode,
  maxWidth,
  onQueryChange,
  onSelect,
  onClose,
}: CurrencyPickerSheetProps): JSX.Element | null {
  const insets = useSafeAreaInsets();
  const { colors } = useTheme();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        overlay: {
          flex: 1,
          justifyContent: 'flex-end',
          backgroundColor: colors.scrim,
        },
        backdrop: {
          flex: 1,
        },
        sheet: {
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
        headerRow: {
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacingTokens.sm,
        },
        title: {
          ...typographyTokens.body,
          fontSize: 17,
          fontWeight: '700',
          color: colors.textPrimary,
        },
        closeButton: {
          width: touchTarget.minimum,
          height: touchTarget.minimum,
          borderRadius: radiusTokens.sm,
          alignItems: 'center',
          justifyContent: 'center',
        },
        list: {
          height: 320,
          flexShrink: 1,
        },
        listContent: {
          paddingBottom: spacingTokens.sm,
        },
        row: {
          minHeight: touchTarget.minimum,
          borderBottomWidth: 1,
          borderBottomColor: colors.subtleBorder,
          paddingVertical: spacingTokens.sm,
          paddingHorizontal: spacingTokens.xs,
          flexDirection: 'row',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: spacingTokens.sm,
        },
        rowPressed: {
          backgroundColor: colors.subtleSurface,
          borderRadius: radiusTokens.sm,
        },
        rowMain: {
          flexDirection: 'row',
          alignItems: 'center',
          gap: spacingTokens.sm,
          flex: 1,
        },
        rowTitle: {
          fontSize: 15,
          color: colors.textPrimary,
          fontWeight: '700',
          minWidth: 44,
        },
        rowSubtitle: {
          ...typographyTokens.label,
          fontWeight: '400',
          color: colors.textMuted,
          flex: 1,
        },
        selectedPill: {
          backgroundColor: colors.accentAlt,
          borderRadius: radiusTokens.pill,
          paddingHorizontal: spacingTokens.sm,
          paddingVertical: 3,
        },
        selectedPillText: {
          color: colors.accent,
          fontSize: 11,
          fontWeight: '700',
          textTransform: 'uppercase',
        },
        emptyText: {
          color: colors.textMuted,
          fontSize: 14,
          textAlign: 'center',
          paddingVertical: spacingTokens.xl,
        },
      }),
    [colors],
  );

  if (!visible) {
    return null;
  }

  return (
    <Modal transparent visible={visible} animationType="fade" onRequestClose={onClose}>
      <KeyboardAvoidingView
        style={styles.overlay}
        behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
        keyboardVerticalOffset={insets.bottom}
      >
        <Pressable style={styles.backdrop} onPress={onClose} />
        <View
          style={[
            styles.sheet,
            {
              paddingBottom: insets.bottom + spacingTokens.md,
              width: '100%',
              maxWidth,
              alignSelf: 'center',
            },
          ]}
        >
          <View style={styles.handle} />
          <View style={styles.headerRow}>
            <Text style={styles.title}>Select Currency</Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Close currency picker"
              onPress={onClose}
              style={styles.closeButton}
            >
              <Ionicons name="close" size={22} color={colors.textMuted} />
            </Pressable>
          </View>
          <FormTextInput
            value={query}
            onChangeText={onQueryChange}
            placeholder="Search code or name"
            autoCapitalize="none"
            autoCorrect={false}
          />
          <ScrollView style={styles.list} contentContainerStyle={styles.listContent} keyboardShouldPersistTaps="handled">
            {options.length === 0 ? (
              <Text style={styles.emptyText}>No matching currencies found.</Text>
            ) : (
              options.map((option) => {
                const selected = selectedCode === option.code;
                return (
                  <Pressable
                    key={option.code}
                    style={({ pressed }) => [styles.row, pressed && styles.rowPressed]}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    onPress={() => onSelect(option.code)}
                  >
                    <View style={styles.rowMain}>
                      <Text style={styles.rowTitle}>{option.code}</Text>
                      <Text numberOfLines={1} style={styles.rowSubtitle}>
                        {option.label}
                      </Text>
                    </View>
                    {selected ? (
                      <View style={styles.selectedPill}>
                        <Text style={styles.selectedPillText}>Selected</Text>
                      </View>
                    ) : null}
                  </Pressable>
                );
              })
            )}
          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
}
