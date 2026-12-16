import { createLedgerAppService } from '../../src/mobile/services/ledgerAppService';
import { createSetupController } from '../../src/mobile/controllers/setupController';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { radiusTokens, spacingTokens } from '../../src/mobile/theme/tokens';
import { setActiveShareId } from '../../src/mobile/state/activeShareStore';
import { FormSelectButton, FormTextInput } from '../../src/mobile/components/FormFields';
import { Button } from '../../src/mobile/components/Button';
import { BottomActionBar, ScreenScroll } from '../../src/mobile/components/AppScaffold';
import { getResponsiveMaxWidth, layoutTokens } from '../../src/mobile/theme/layout';
import { ScreenHeader } from '../../src/mobile/components/ScreenHeader';
import { useTheme } from '../../src/mobile/theme/useTheme';
import { CurrencyPickerSheet } from '../../src/mobile/components/CurrencyPickerSheet';
import { DEFAULT_CURRENCY_CODE, CURRENCY_OPTIONS, fuzzyCurrencySearch } from '../../src/domain/currency/catalog';

const controller = createSetupController(createLedgerAppService());

export async function submitCreateShare(
  title: string,
  organizerName: string,
  nextStep: 'add-now' | 'later',
  defaultCurrency = DEFAULT_CURRENCY_CODE,
) {
  return controller.handleCreateShare({ title, organizerName, nextStep, defaultCurrency });
}

export default function CreateShareScreen(): JSX.Element {
  const router = useRouter();
  const { colors } = useTheme();
  const { width } = useWindowDimensions();
  const maxWidth = getResponsiveMaxWidth(width);
  const [title, setTitle] = useState('');
  const [organizerName, setOrganizerName] = useState('');
  const [defaultCurrency, setDefaultCurrency] = useState(DEFAULT_CURRENCY_CODE);
  const [currencyQuery, setCurrencyQuery] = useState('');
  const [currencyPickerOpen, setCurrencyPickerOpen] = useState(false);
  const nextStep: 'add-now' = 'add-now';
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  const selectedCurrencyOption = useMemo(
    () => CURRENCY_OPTIONS.find((option) => option.code === defaultCurrency),
    [defaultCurrency],
  );

  const styles = useMemo(
    () =>
      StyleSheet.create({
        root: {
          flex: 1,
          backgroundColor: colors.appBackground,
        },
        formCard: {
          backgroundColor: colors.card,
          borderRadius: radiusTokens.md,
          borderWidth: 1,
          borderColor: colors.border,
          padding: spacingTokens.lg,
          gap: spacingTokens.md,
        },
        error: {
          color: colors.destructive,
          fontSize: 14,
        },
      }),
    [colors],
  );

  async function onCreatePress(): Promise<void> {
    if (isSubmitting) {
      return;
    }
    try {
      setIsSubmitting(true);
      setError(null);
      const result = await submitCreateShare(title, organizerName, nextStep, defaultCurrency);
      setActiveShareId(result.ledgerId);
      if (result.nextStep === 'add-now') {
        router.replace({
          pathname: '/(setup)/participants',
          params: { ledgerId: result.ledgerId, ownerName: organizerName.trim() },
        });
        return;
      }
      router.replace('/(tabs)');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to create share');
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <View style={styles.root}>
      <ScreenScroll topInsetOffset={spacingTokens.lg} bottomInsetOffset={layoutTokens.formBottomBarReserve}>
        <ScreenHeader
          title="Create a Share"
          subtitle="Set up your expense sharing group"
          onBack={() => router.back()}
        />

        <View style={styles.formCard}>
          <FormTextInput
            label="Share Name"
            accessibilityLabel="Share title"
            placeholder="e.g., Weekend Trip, Office Lunch"
            value={title}
            onChangeText={setTitle}
            maxLength={100}
            returnKeyType="next"
          />

          <FormTextInput
            label="Your Name"
            accessibilityLabel="Organizer name"
            placeholder="Enter your name"
            value={organizerName}
            onChangeText={setOrganizerName}
            maxLength={80}
            returnKeyType="done"
          />

          <FormSelectButton
            label="Default Currency"
            value={defaultCurrency}
            subtitle={selectedCurrencyOption?.label}
            accessibilityLabel={`Default currency ${defaultCurrency}`}
            onPress={() => setCurrencyPickerOpen(true)}
          />

          {error ? (
            <Text accessibilityLiveRegion="polite" style={styles.error}>
              {error}
            </Text>
          ) : null}
        </View>
      </ScreenScroll>

      <BottomActionBar>
        <Button fullWidth loading={isSubmitting} onPress={() => void onCreatePress()}>
          Create Share
        </Button>
      </BottomActionBar>

      <CurrencyPickerSheet
        visible={currencyPickerOpen}
        query={currencyQuery}
        options={fuzzyCurrencySearch(CURRENCY_OPTIONS, currencyQuery)}
        selectedCode={defaultCurrency}
        maxWidth={maxWidth}
        onQueryChange={setCurrencyQuery}
        onSelect={(code) => {
          setDefaultCurrency(code);
          setCurrencyQuery('');
          setCurrencyPickerOpen(false);
        }}
        onClose={() => {
          setCurrencyQuery('');
          setCurrencyPickerOpen(false);
        }}
      />
    </View>
  );
}
