import type { ReactNode } from 'react'
import {
  ActivityIndicator,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native'
import type { TextInputProps } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { useTranslation } from 'react-i18next'
import { ApiError } from '@promethee/api-client'
import { locales, resolveLocale } from '@promethee/i18n'
import { radius, space, touchSize, usePalette } from '../theme'

/** Page of the app: safe areas, brand, language and scrolling content. */
export function Screen({
  title,
  children,
  onLanguage,
}: {
  title: string
  children: ReactNode
  onLanguage: (language: string) => void
}) {
  const palette = usePalette()
  const { t, i18n } = useTranslation(['common', 'navigation'])
  const current = resolveLocale(i18n.resolvedLanguage)
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.canvas }}>
      <StatusBar style="auto" />
      <ScrollView
        contentContainerStyle={{ padding: space(4), gap: space(5) }}
        keyboardShouldPersistTaps="handled"
      >
        <View style={styles.header}>
          <Text
            style={{ color: palette.primary, fontSize: 20, fontWeight: '800' }}
          >
            {t('common:brand')}
          </Text>
          <View
            style={styles.row}
            accessibilityRole="radiogroup"
            accessibilityLabel={t('navigation:language')}
          >
            {locales.map((locale) => (
              <Pressable
                key={locale}
                accessibilityRole="radio"
                accessibilityState={{ checked: locale === current }}
                accessibilityLabel={t(
                  locale === 'fr' ? 'navigation:french' : 'navigation:english',
                )}
                onPress={() => onLanguage(locale)}
                style={[
                  styles.chip,
                  {
                    borderColor:
                      locale === current ? palette.primary : palette.outline,
                  },
                ]}
              >
                <Text
                  style={{
                    color: locale === current ? palette.primary : palette.text,
                    fontWeight: '700',
                  }}
                >
                  {locale.toUpperCase()}
                </Text>
              </Pressable>
            ))}
          </View>
        </View>
        <Text
          accessibilityRole="header"
          style={{ color: palette.text, fontSize: 26, fontWeight: '800' }}
        >
          {title}
        </Text>
        {children}
      </ScrollView>
    </SafeAreaView>
  )
}

/** Card on the canvas, one step up as in the web panels. */
export function Panel({ children }: { children: ReactNode }) {
  const palette = usePalette()
  return (
    <View
      style={{
        backgroundColor: palette.panel,
        borderRadius: radius.card,
        padding: space(4),
        gap: space(3),
      }}
    >
      {children}
    </View>
  )
}

export function Body({
  children,
  muted = false,
}: {
  children: ReactNode
  muted?: boolean
}) {
  const palette = usePalette()
  return (
    <Text
      style={{
        color: muted ? palette.muted : palette.text,
        fontSize: 16,
        lineHeight: 24,
      }}
    >
      {children}
    </Text>
  )
}

/** Button of at least 48 dp, filled, outlined or text. */
export function Button({
  label,
  onPress,
  variant = 'contained',
  disabled = false,
  accessibilityLabel,
}: {
  label: string
  onPress: () => void
  variant?: 'contained' | 'outlined' | 'text'
  disabled?: boolean
  accessibilityLabel?: string
}) {
  const palette = usePalette()
  const filled = variant === 'contained'
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: touchSize,
        borderRadius: radius.base,
        paddingHorizontal: space(4),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: filled ? palette.primary : 'transparent',
        borderWidth: variant === 'outlined' ? 1 : 0,
        borderColor: palette.primary,
        opacity: disabled ? 0.5 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <Text
        style={{
          color: filled ? palette.onPrimary : palette.primary,
          fontSize: 16,
          fontWeight: '700',
          textAlign: 'center',
        }}
      >
        {label}
      </Text>
    </Pressable>
  )
}

/** Labelled text field of at least 48 dp. */
export function Field({
  label,
  ...input
}: { label: string } & Omit<TextInputProps, 'accessibilityLabel' | 'style'>) {
  const palette = usePalette()
  return (
    <View style={{ gap: space(1) }}>
      <Text style={{ color: palette.text, fontWeight: '600' }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={palette.muted}
        style={{
          minHeight: touchSize,
          borderWidth: 1,
          borderColor: palette.field,
          borderRadius: radius.base,
          paddingHorizontal: space(3),
          color: palette.text,
          backgroundColor: palette.inset,
          fontSize: 16,
        }}
        {...input}
      />
    </View>
  )
}

/** Error announced at once, or a status announced politely. */
export function Message({
  children,
  tone = 'status',
}: {
  children: ReactNode
  tone?: 'status' | 'error'
}) {
  const palette = usePalette()
  const error = tone === 'error'
  return (
    <View
      accessible
      accessibilityRole={error ? 'alert' : 'text'}
      accessibilityLiveRegion={error ? 'assertive' : 'polite'}
      style={[
        styles.message,
        {
          borderColor: error ? palette.error : palette.info,
          backgroundColor: palette.raised,
        },
      ]}
    >
      {!error && <ActivityIndicator color={palette.info} />}
      <Text style={{ color: palette.text, flexShrink: 1, fontSize: 16 }}>
        {children}
      </Text>
    </View>
  )
}

/** Translated error of a request with its parameters, announced at once. */
export function RequestError({ error }: { error: unknown }) {
  const { t } = useTranslation('errors')
  return (
    <Message tone="error">
      {error instanceof ApiError
        ? t(error.code, { ...error.params })
        : t('INTERNAL_ERROR')}
    </Message>
  )
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  row: { flexDirection: 'row', gap: space(2) },
  chip: {
    minWidth: touchSize,
    minHeight: touchSize,
    borderRadius: radius.pill,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  message: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space(3),
    padding: space(3),
    borderWidth: 1,
    borderRadius: radius.inset,
  },
})
