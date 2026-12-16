import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useFocusEffect } from '@react-navigation/native';
import { useRouter } from 'expo-router';
import ViewShot from 'react-native-view-shot';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { createSettleUpFlowController } from '../../src/mobile/controllers/settleUpFlowController';
import { SettlementRecommendationList } from '../../src/mobile/components/SettlementRecommendationList';
import { ShareableSettlementList } from '../../src/mobile/components/ShareableSettlementList';
import { getActiveShareState, initializeActiveShare, subscribeActiveShare } from '../../src/mobile/state/activeShareStore';
import { subscribeExpenseRefresh } from '../../src/mobile/state/expenseRefreshStore';
import { generateSettlementImage, shareSettlementImage } from '../../src/mobile/actions/generateSettlementImage';
import { radiusTokens, spacingTokens } from '../../src/mobile/theme/tokens';
import { typographyTokens } from '../../src/mobile/theme/typography';
import { Button } from '../../src/mobile/components/Button';
import { FormSelectButton } from '../../src/mobile/components/FormFields';
import { useTheme } from '../../src/mobile/theme/useTheme';
import { getResponsiveMaxWidth } from '../../src/mobile/theme/layout';
import { EmptyStateBlock } from '../../src/mobile/components/AppScaffold';
import { CurrencyPickerSheet } from '../../src/mobile/components/CurrencyPickerSheet';

const flowController = createSettleUpFlowController();

export default function SettleUpScreen(): JSX.Element {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { colors } = useTheme();
  const maxWidth = getResponsiveMaxWidth(width);
  const [activeShareId, setActiveShareId] = useState<string | null>(getActiveShareState().activeShareId);
  const [currencyQuery, setCurrencyQuery] = useState('');
  const [currencyPickerOpen, setCurrencyPickerOpen] = useState(false);
  const [isCalculating, setIsCalculating] = useState(false);
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [previewModalVisible, setPreviewModalVisible] = useState(false);
  const [settlementImageUri, setSettlementImageUri] = useState<string | null>(null);
  const [model, setModel] = useState(flowController.getState());
  const requestVersion = useRef(0);
  const viewShotRef = useRef<ViewShot>(null);

  const dynamicStyles = useMemo(
    () =>
      StyleSheet.create({
        screen: {
          flex: 1,
          backgroundColor: colors.appBackground,
        },
        scrollContent: {
          paddingHorizontal: spacingTokens.lg,
          paddingTop: spacingTokens.lg,
          gap: spacingTokens.lg,
        },
        content: {
          width: '100%',
          alignSelf: 'center',
          gap: spacingTokens.lg,
        },
        bottomAction: {
          borderTopWidth: 1,
          borderTopColor: colors.border,
          backgroundColor: colors.card,
          paddingHorizontal: spacingTokens.lg,
          paddingTop: spacingTokens.md,
        },
        section: {
          gap: spacingTokens.sm,
        },
        sectionLabel: {
          ...typographyTokens.sectionLabel,
          color: colors.textMuted,
        },
        card: {
          padding: spacingTokens.lg,
          borderRadius: radiusTokens.md,
          borderWidth: 1,
          borderColor: colors.border,
          backgroundColor: colors.card,
          gap: spacingTokens.sm,
        },
        errorCard: {
          padding: spacingTokens.md,
          borderRadius: radiusTokens.md,
          borderWidth: 1,
          borderColor: colors.destructive,
          backgroundColor: colors.card,
          gap: spacingTokens.sm,
        },
        error: {
          color: colors.destructive,
          fontSize: 14,
        },
        hint: {
          fontSize: 13,
          lineHeight: 18,
          color: colors.textMuted,
        },
        previewOverlay: {
          flex: 1,
          justifyContent: 'center',
          backgroundColor: colors.scrim,
          padding: spacingTokens.lg,
        },
        previewBackdrop: {
          ...StyleSheet.absoluteFillObject,
        },
        previewSheet: {
          backgroundColor: colors.card,
          borderRadius: radiusTokens.lg,
          borderWidth: 1,
          borderColor: colors.border,
          padding: spacingTokens.lg,
          gap: spacingTokens.md,
          width: '100%',
          maxWidth: 480,
          alignSelf: 'center',
          maxHeight: '85%',
        },
        previewTitle: {
          fontSize: 18,
          fontWeight: '700',
          color: colors.textPrimary,
          textAlign: 'center',
        },
        previewImage: {
          width: '100%',
          height: 300,
          borderRadius: radiusTokens.md,
          backgroundColor: colors.appBackground,
        },
      }),
    [colors],
  );

  useEffect(() => subscribeActiveShare((state) => setActiveShareId(state.activeShareId)), []);

  const selectedOption = useMemo(
    () => model.currencyOptions.find((option) => option.code === model.selectedCurrencyCode),
    [model.currencyOptions, model.selectedCurrencyCode],
  );

  const reload = useCallback(async (nextShareId: string | null, nextSelectedCurrencyCode?: string): Promise<void> => {
    requestVersion.current += 1;
    const version = requestVersion.current;
    setIsCalculating(true);
    try {
      const resolvedShareId = nextShareId ?? (await initializeActiveShare());
      if (version !== requestVersion.current) {
        return;
      }

      const nextModel = await flowController.load({
        selectedLedgerId: resolvedShareId,
        selectedCurrencyCode: nextSelectedCurrencyCode,
      });
      if (version !== requestVersion.current) {
        return;
      }
      setModel(nextModel);
      const recommendations = await flowController.generateRecommendations();
      if (version === requestVersion.current) {
        setModel(recommendations);
        setError(null);
      }
    } catch {
      if (version === requestVersion.current) {
        setError('Could not calculate settlement recommendations. Try again.');
      }
    } finally {
      if (version === requestVersion.current) {
        setIsCalculating(false);
      }
    }
  }, []);

  useEffect(() => {
    void reload(activeShareId);
  }, [activeShareId, reload]);

  useFocusEffect(
    useCallback(() => {
      void reload(getActiveShareState().activeShareId);
      return undefined;
    }, [reload]),
  );

  useEffect(
    () =>
      subscribeExpenseRefresh(() => {
        void reload(getActiveShareState().activeShareId);
      }),
    [reload],
  );

  function closeCurrencyPicker(): void {
    setCurrencyPickerOpen(false);
    setCurrencyQuery('');
    void flowController.searchAndSelectCurrency({ query: '', selectedCurrencyCode: model.selectedCurrencyCode }).then((nextModel) => {
      setModel(nextModel);
    });
  }

  return (
    <View style={dynamicStyles.screen}>
      <ScrollView
        contentContainerStyle={[dynamicStyles.scrollContent, { paddingBottom: spacingTokens.xl }]}
        keyboardShouldPersistTaps="handled"
      >
        <View style={[dynamicStyles.content, { maxWidth }]}>
          <View style={dynamicStyles.section}>
            <Text style={dynamicStyles.sectionLabel}>SETTLEMENT CURRENCY</Text>
            <View style={dynamicStyles.card}>
              <Text style={dynamicStyles.hint}>Choose the currency for calculating who should pay whom.</Text>
              <FormSelectButton
                value={model.selectedCurrencyCode}
                subtitle={selectedOption?.label}
                accessibilityLabel={`Settlement currency ${model.selectedCurrencyCode}`}
                onPress={() => setCurrencyPickerOpen(true)}
              />
            </View>
          </View>

          <CurrencyPickerSheet
            visible={currencyPickerOpen}
            query={currencyQuery}
            options={model.currencyOptions}
            selectedCode={model.selectedCurrencyCode}
            maxWidth={maxWidth}
            onQueryChange={(nextQuery) => {
              setCurrencyQuery(nextQuery);
              void flowController.searchAndSelectCurrency({ query: nextQuery }).then((nextModel) => setModel(nextModel));
            }}
            onSelect={async (code) => {
              setCurrencyPickerOpen(false);
              setCurrencyQuery('');
              await reload(activeShareId, code);
            }}
            onClose={closeCurrencyPicker}
          />

          {isCalculating && !model.hasLedger ? (
            <Text style={dynamicStyles.hint}>Calculating recommendations...</Text>
          ) : !model.hasLedger ? (
            <EmptyStateBlock
              title="No active share"
              message="Create or select a share to generate settlement recommendations."
              action={
                <Button fullWidth onPress={() => router.push('/(setup)/create-share')}>
                  Create a Share
                </Button>
              }
            />
          ) : (
            <View style={dynamicStyles.section}>
              <Text style={dynamicStyles.sectionLabel}>RECOMMENDED TRANSFERS</Text>
              {isCalculating ? <Text style={dynamicStyles.hint}>Calculating recommendations...</Text> : null}
              <SettlementRecommendationList model={{ recommendations: model.recommendations }} />
            </View>
          )}

          {error ? (
            <View style={dynamicStyles.errorCard}>
              <Text style={dynamicStyles.error}>{error}</Text>
              <Button variant="secondary" onPress={() => void reload(activeShareId, model.selectedCurrencyCode)}>
                Retry
              </Button>
            </View>
          ) : null}

          <Modal transparent visible={previewModalVisible} animationType="fade" onRequestClose={() => setPreviewModalVisible(false)}>
            <View style={dynamicStyles.previewOverlay}>
              <Pressable style={dynamicStyles.previewBackdrop} onPress={() => setPreviewModalVisible(false)} />
              <View style={dynamicStyles.previewSheet}>
                <Text style={dynamicStyles.previewTitle}>Recommendations Preview</Text>
                {settlementImageUri ? (
                  <Image source={{ uri: settlementImageUri }} style={dynamicStyles.previewImage} resizeMode="contain" />
                ) : null}
                <Button
                  leftIcon={<Ionicons name="share-social" size={20} color={colors.accentForeground} />}
                  fullWidth
                  onPress={async () => {
                    if (!settlementImageUri) return;
                    try {
                      await shareSettlementImage(settlementImageUri);
                      setError(null);
                    } catch {
                      setPreviewModalVisible(false);
                      setError('Could not share the recommendations image. Try again.');
                    }
                  }}
                >
                  Share image
                </Button>
                <Button variant="secondary" fullWidth onPress={() => setPreviewModalVisible(false)}>
                  Done
                </Button>
              </View>
            </View>
          </Modal>

          <View style={{ position: 'absolute', opacity: 0, pointerEvents: 'none' }}>
            <ShareableSettlementList
              ref={viewShotRef}
              model={{
                currency: model.selectedCurrencyCode,
                recommendations: model.recommendations,
              }}
            />
          </View>
        </View>
      </ScrollView>

      <View style={[dynamicStyles.bottomAction, { paddingBottom: insets.bottom + spacingTokens.sm }]}>
        <View style={{ width: '100%', maxWidth, alignSelf: 'center' }}>
          <Button
            fullWidth
            loading={isGeneratingImage}
            disabled={model.recommendations.length === 0 || isCalculating}
            leftIcon={<Ionicons name="share-outline" size={19} color={colors.accentForeground} />}
            onPress={async () => {
              setIsGeneratingImage(true);
              try {
                const imageUri = await generateSettlementImage(viewShotRef);
                setSettlementImageUri(imageUri);
                setPreviewModalVisible(true);
                setError(null);
              } catch {
                setError('Could not create the recommendations image. Try again.');
              } finally {
                setIsGeneratingImage(false);
              }
            }}
          >
            Share Recommendations
          </Button>
        </View>
      </View>
    </View>
  );
}
