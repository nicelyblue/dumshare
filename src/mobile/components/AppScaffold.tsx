import type { ReactNode } from 'react';
import { useMemo } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { radiusTokens, spacingTokens } from '../theme/tokens';
import { getResponsiveMaxWidth, layoutTokens } from '../theme/layout';
import { useTheme } from '../theme/useTheme';

type ScreenScrollProps = {
  children: ReactNode;
  bottomInsetOffset?: number;
  topInsetOffset?: number;
};

export function ScreenScroll({ children, bottomInsetOffset = spacingTokens.xl, topInsetOffset = 0 }: ScreenScrollProps): JSX.Element {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const maxWidth = getResponsiveMaxWidth(width);

  const dynamicScreenStyles = useMemo(() => ({
    screen: {
      flex: 1,
      backgroundColor: colors.appBackground,
    },
  }), [colors]);

  return (
    <ScrollView
      style={dynamicScreenStyles.screen}
      contentContainerStyle={[
        styles.scrollContent,
        {
          maxWidth,
          width: '100%',
          alignSelf: 'center',
          paddingTop: insets.top + topInsetOffset,
          paddingBottom: insets.bottom + bottomInsetOffset,
        },
      ]}
      keyboardShouldPersistTaps="handled"
    >
      {children}
    </ScrollView>
  );
}

type BottomActionBarProps = {
  children: ReactNode;
};

export function BottomActionBar({ children }: BottomActionBarProps): JSX.Element {
  const { colors } = useTheme();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const maxWidth = getResponsiveMaxWidth(width);

  const dynamicBottomBarStyles = useMemo(() => ({
    keyboardAvoiding: {
      position: 'absolute' as const,
      left: 0,
      right: 0,
      bottom: 0,
    },
    bottomBar: {
      position: 'absolute' as const,
      left: 0,
      right: 0,
      bottom: 0,
      paddingHorizontal: layoutTokens.screenPadding,
      paddingTop: spacingTokens.sm,
      borderTopWidth: 1,
      borderTopColor: colors.subtleBorder,
      backgroundColor: colors.card,
      alignItems: 'center' as const,
      paddingBottom: insets.bottom + spacingTokens.md,
    },
  }), [colors, insets]);

  return (
    <KeyboardAvoidingView
      behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
      keyboardVerticalOffset={insets.bottom}
      pointerEvents="box-none"
      style={dynamicBottomBarStyles.keyboardAvoiding}
    >
      <View style={dynamicBottomBarStyles.bottomBar}>
        <View style={{ width: '100%', maxWidth }}>{children}</View>
      </View>
    </KeyboardAvoidingView>
  );
}

type AppCardProps = {
  children: ReactNode;
};

export function AppCard({ children }: AppCardProps): JSX.Element {
  const { colors } = useTheme();
  
  const dynamicCardStyles = useMemo(() => ({
    standard: {
      backgroundColor: colors.card,
      borderRadius: radiusTokens.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacingTokens.lg,
    },
  }), [colors]);

  return <View style={dynamicCardStyles.standard}>{children}</View>;
}

type EmptyStateBlockProps = {
  title: string;
  message: string;
  action?: ReactNode;
};

export function EmptyStateBlock({ title, message, action }: EmptyStateBlockProps): JSX.Element {
  const { colors } = useTheme();

  const dynamicEmptyCardStyles = useMemo(() => ({
    grouped: {
      backgroundColor: colors.card,
      borderRadius: radiusTokens.md,
      borderWidth: 1,
      borderColor: colors.border,
      padding: spacingTokens.lg,
      gap: spacingTokens.sm,
    },
    title: {
      fontSize: 17,
      lineHeight: 23,
      fontWeight: '700' as const,
      color: colors.textPrimary,
    },
    message: {
      fontSize: 14,
      lineHeight: 20,
      color: colors.textMuted,
    },
    actionWrap: {
      marginTop: spacingTokens.xs,
    },
  }), [colors]);

  return (
    <View style={dynamicEmptyCardStyles.grouped}>
      <Text style={dynamicEmptyCardStyles.title}>{title}</Text>
      <Text style={dynamicEmptyCardStyles.message}>{message}</Text>
      {action ? <View style={dynamicEmptyCardStyles.actionWrap}>{action}</View> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  scrollContent: {
    paddingHorizontal: layoutTokens.screenPadding,
    gap: spacingTokens.md,
  },
});
