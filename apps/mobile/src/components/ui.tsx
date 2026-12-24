import { createContext, useContext, useRef } from 'react'
import type { ComponentRef, ReactNode, RefObject } from 'react'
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
import { monoFont, radius, space, touchSize, usePalette } from '../theme'
import type { Palette } from '../theme'

/** Scrolling content of the current page, for in-page links. */
type ScrollViewRef = ComponentRef<typeof ScrollView>
/** Host view instance, to measure or scroll to. */
export type ViewRef = ComponentRef<typeof View>

const PageScroll = createContext<RefObject<ScrollViewRef | null> | null>(null)

/**
 * Scrolls the page to a view placed inside it, as the site's anchors do.
 * Without a page around, the call does nothing.
 */
export function useScrollToView() {
  const scroll = useContext(PageScroll)
  return (target: ViewRef | null) => {
    const view = scroll?.current
    const content = view?.getInnerViewRef()
    if (!target || !view || !content) return
    target.measureLayout(content, (_x, y) =>
      view.scrollTo({ y: Math.max(y - space(4), 0) }),
    )
  }
}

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
  const scroll = useRef<ScrollViewRef>(null)
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.canvas }}>
      <StatusBar style="auto" />
      <ScrollView
        ref={scroll}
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
        <PageScroll.Provider value={scroll}>{children}</PageScroll.Provider>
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
  wrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    alignItems: 'center',
    gap: space(2),
  },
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

export type Tone = 'primary' | 'secondary' | 'info' | 'success' | 'warning'

const toneColor = (palette: Palette, tone: Tone | undefined) =>
  tone ? palette[tone] : palette.muted

/** Title of a panel, coloured by its tone. */
export function SectionTitle({
  children,
  tone = 'primary',
  aside,
}: {
  children: ReactNode
  tone?: Tone
  aside?: ReactNode
}) {
  const palette = usePalette()
  return (
    <View style={[styles.wrap, { justifyContent: 'space-between' }]}>
      <Text
        accessibilityRole="header"
        style={{
          color: toneColor(palette, tone),
          fontSize: 20,
          fontWeight: '700',
        }}
      >
        {children}
      </Text>
      {aside}
    </View>
  )
}

/** Small monospace label on a tinted pill, such as « 15 minutes ». */
export function MetaLabel({
  children,
  tone,
}: {
  children: ReactNode
  tone?: Tone
}) {
  const palette = usePalette()
  const color = tone ? palette[tone] : palette.text
  return (
    <View
      style={{
        alignSelf: 'flex-start',
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: tone ? color : palette.outline,
        backgroundColor: palette.raised,
        paddingHorizontal: space(3),
        paddingVertical: space(1),
      }}
    >
      <Text
        style={{ color, fontFamily: monoFont, fontSize: 13, fontWeight: '600' }}
      >
        {children}
      </Text>
    </View>
  )
}

/** Row of labels that wraps on narrow screens. */
export function Wrap({ children }: { children: ReactNode }) {
  return <View style={styles.wrap}>{children}</View>
}

/** Determinate bar named by a sentence, for screen readers. */
export function ProgressBar({
  label,
  value,
  max,
  tone = 'primary',
  height = 8,
}: {
  label: string
  value: number
  max: number
  tone?: Tone
  height?: number
}) {
  const palette = usePalette()
  const ratio = Math.min(value / Math.max(max, 1), 1)
  return (
    <View
      accessible
      accessibilityRole="progressbar"
      accessibilityLabel={label}
      accessibilityValue={{ min: 0, max, now: value }}
      style={{
        height,
        borderRadius: radius.pill,
        backgroundColor: palette.raised,
        overflow: 'hidden',
      }}
    >
      <View
        style={{
          width: `${ratio * 100}%`,
          height: '100%',
          backgroundColor: palette[tone],
        }}
      />
    </View>
  )
}

/** Confirmation or information, announced politely, without a spinner. */
export function Notice({
  children,
  tone = 'info',
}: {
  children: ReactNode
  tone?: 'info' | 'success' | 'warning'
}) {
  const palette = usePalette()
  return (
    <View
      accessible
      accessibilityRole="text"
      accessibilityLiveRegion="polite"
      style={[
        styles.message,
        { borderColor: palette[tone], backgroundColor: palette.raised },
      ]}
    >
      <Text style={{ color: palette.text, flexShrink: 1, fontSize: 16 }}>
        {children}
      </Text>
    </View>
  )
}

/**
 * Pressable answer tile of at least 56 dp: a radio button or a checkbox,
 * with a lettered or numbered badge replaced by a check once selected.
 */
export function Choice({
  label,
  badge,
  checked,
  onPress,
  role = 'radio',
  disabled = false,
  accessibilityLabel,
  children,
}: {
  label: string
  badge: string
  checked: boolean
  onPress: () => void
  role?: 'radio' | 'checkbox'
  disabled?: boolean
  accessibilityLabel?: string
  children?: ReactNode
}) {
  const palette = usePalette()
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: 56,
        flexDirection: 'row',
        alignItems: 'center',
        gap: space(3),
        paddingHorizontal: space(3),
        paddingVertical: space(2),
        borderWidth: 1,
        borderRadius: radius.inset,
        borderColor: checked ? palette.primary : palette.outline,
        backgroundColor: palette.raised,
        opacity: disabled && !checked ? 0.6 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <View
        style={{
          width: 32,
          height: 32,
          borderRadius: radius.base,
          alignItems: 'center',
          justifyContent: 'center',
          borderWidth: 1,
          borderColor: checked ? palette.primary : palette.outline,
          backgroundColor: checked ? palette.primary : palette.panel,
        }}
      >
        <Text
          style={{
            color: checked ? palette.onPrimary : palette.muted,
            fontFamily: monoFont,
            fontWeight: '700',
          }}
        >
          {checked ? '✓' : badge}
        </Text>
      </View>
      <View style={{ flex: 1, gap: space(1) }}>
        <Text style={{ color: palette.text, fontSize: 16, lineHeight: 24 }}>
          {label}
        </Text>
        {children}
      </View>
    </Pressable>
  )
}

/**
 * Loading and error states of a query, with a retry. Nothing is shown once
 * the data is there.
 */
export function QueryState({
  query,
  loadingText,
}: {
  query: {
    isPending: boolean
    isError: boolean
    error: unknown
    refetch: () => unknown
  }
  loadingText: string
}) {
  const { t } = useTranslation('common')
  if (query.isError)
    return (
      <View style={{ gap: space(3) }}>
        <RequestError error={query.error} />
        <Button
          variant="outlined"
          label={t('retry')}
          onPress={() => void query.refetch()}
        />
      </View>
    )
  return query.isPending ? <Message>{loadingText}</Message> : null
}
