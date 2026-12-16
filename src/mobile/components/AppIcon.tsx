import { useMemo } from 'react';
import { Image, StyleSheet, View } from 'react-native';
import { useTheme } from '../theme/useTheme';

type AppIconProps = {
  size?: number;
};

export function AppIcon({ size = 64 }: AppIconProps): JSX.Element {
  const { colors, isDark } = useTheme();

  const styles = useMemo(
    () =>
      StyleSheet.create({
        container: {
          width: size,
          height: size,
          borderRadius: Math.round(size * 0.24),
          backgroundColor: isDark ? colors.accentAlt : colors.primary,
          borderWidth: isDark ? 1 : 0,
          borderColor: colors.border,
          alignItems: 'center',
          justifyContent: 'center',
          overflow: 'hidden',
        },
        icon: {
          width: size,
          height: size,
        },
      }),
    [colors, isDark, size],
  );

  return (
    <View style={styles.container}>
      <Image
        source={require('../../../assets/dumshare-mark.png')}
        style={styles.icon}
        resizeMode="contain"
      />
    </View>
  );
}
