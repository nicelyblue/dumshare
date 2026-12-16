import { useMemo } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { getDefaultParticipantIcon } from '../utils/participantIcons';
import { radiusTokens } from '../theme/tokens';
import { useTheme } from '../theme/useTheme';

type ParticipantAvatarProps = {
  name: string;
  icon?: string | null;
  size?: 'sm' | 'md' | 'lg';
};

export function ParticipantAvatar({ name, icon, size = 'md' }: ParticipantAvatarProps): JSX.Element {
  const { colors } = useTheme();

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        avatar: {
          borderRadius: radiusTokens.pill,
          backgroundColor: colors.subtleSurface,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: colors.border,
        },
        avatarSm: {
          width: 28,
          height: 28,
        },
        avatarMd: {
          width: 36,
          height: 36,
        },
        avatarLg: {
          width: 44,
          height: 44,
        },
        iconSm: {
          fontSize: 13,
          color: colors.textPrimary,
        },
        iconMd: {
          fontSize: 17,
          color: colors.textPrimary,
        },
        iconLg: {
          fontSize: 20,
          color: colors.textPrimary,
        },
      }),
    [colors],
  );

  const sizeStyle =
    size === 'sm' ? dynamicStyles.avatarSm : size === 'lg' ? dynamicStyles.avatarLg : dynamicStyles.avatarMd;
  const iconStyle =
    size === 'sm' ? dynamicStyles.iconSm : size === 'lg' ? dynamicStyles.iconLg : dynamicStyles.iconMd;

  return (
    <View style={[dynamicStyles.avatar, sizeStyle]}>
      <Text style={iconStyle}>{icon || getDefaultParticipantIcon(name)}</Text>
    </View>
  );
}
