import { createContext, useContext, useEffect, useRef, useState } from 'react'
import type { ComponentRef, ReactNode, Ref, RefObject } from 'react'
import {
  ActivityIndicator,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text as NativeText,
  TextInput,
  View,
} from 'react-native'
import type { TextInputProps, TextProps } from 'react-native'
import { SafeAreaView } from 'react-native-safe-area-context'
import { StatusBar } from 'expo-status-bar'
import { useTranslation } from 'react-i18next'
import { ApiError, ConflictError } from '@promethee/api-client'
import { locales, resolveLocale } from '@promethee/i18n'
import {
  fonts,
  labelText,
  radius,
  space,
  touchSize,
  usePalette,
} from '../theme'
import type { Palette } from '../theme'

/** Scrolling content of the current page, for in-page links. */
type ScrollViewRef = ComponentRef<typeof ScrollView>
/** Host view instance, to measure or scroll to. */
export type ViewRef = ComponentRef<typeof View>

/** Body face of the app, under any style that names another. */
const bodyFont = { fontFamily: fonts.body } as const
/** Heading face, for the brand and the titles. */
const headingFont = { fontFamily: fonts.heading } as const

/**
 * Text of the app, in the body face: screens import it in place of the
 * React Native one, so that no screen names a face. It scales with the
 * system font size, as every text of the app.
 */
export function Text({ style, ...props }: TextProps) {
  return <NativeText {...props} style={[bodyFont, style]} />
}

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

/**
 * Longest time the pull-to-refresh spinner stays shown. Each request ends
 * within its network timeout, but the retries of a failed one wait between
 * attempts and pause while the app is in the background: the reload may
 * go on, the spinner does not.
 */
export const maxRefreshMs = 10_000

/**
 * Page of the app: safe areas, brand, language and scrolling content.
 * With `onRefresh`, pulling the page down reloads it.
 */
export function Screen({
  title,
  children,
  onLanguage,
  onRefresh,
}: {
  title: string
  children: ReactNode
  onLanguage: (language: string) => void
  onRefresh?: () => Promise<unknown>
}) {
  const palette = usePalette()
  const { t, i18n } = useTranslation(['common', 'navigation'])
  const current = resolveLocale(i18n.resolvedLanguage)
  const scroll = useRef<ScrollViewRef>(null)
  const [refreshing, setRefreshing] = useState(false)
  // A pull while the previous reload runs is ignored.
  const pulling = useRef(false)
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(timer.current), [])
  const refresh =
    onRefresh &&
    (() => {
      if (pulling.current) return
      pulling.current = true
      setRefreshing(true)
      timer.current = setTimeout(() => setRefreshing(false), maxRefreshMs)
      void onRefresh().finally(() => {
        pulling.current = false
        clearTimeout(timer.current)
        setRefreshing(false)
      })
    })
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: palette.canvas }}>
      <StatusBar style="auto" />
      <ScrollView
        ref={scroll}
        contentContainerStyle={{ padding: space(4), gap: space(5) }}
        keyboardShouldPersistTaps="handled"
        refreshControl={
          refresh && (
            <RefreshControl
              refreshing={refreshing}
              onRefresh={refresh}
              colors={[palette.primary]}
              progressBackgroundColor={palette.panel}
            />
          )
        }
      >
        <View style={styles.header}>
          <Text
            style={{
              ...headingFont,
              flexShrink: 1,
              color: palette.primary,
              fontSize: 20,
              fontWeight: '800',
            }}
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
        <Title size="page">{title}</Title>
        <PageScroll.Provider value={scroll}>{children}</PageScroll.Provider>
      </ScrollView>
    </SafeAreaView>
  )
}

/**
 * Sizes of the titles: the page, its subject, a card, an item in a card.
 */
const titleSizes = {
  page: { fontSize: 26, fontWeight: '800' },
  large: { fontSize: 24, fontWeight: '800' },
  medium: { fontSize: 20, fontWeight: '700' },
  small: { fontSize: 18, fontWeight: '700' },
} as const

/** Heading of a page, a subject, a card or an item, in the heading face. */
export function Title({
  children,
  size = 'medium',
  tone = 'text',
}: {
  children: ReactNode
  size?: keyof typeof titleSizes
  /** Colour of the title: the text colour by default. */
  tone?: Tone | 'text' | 'onPrimary'
}) {
  const palette = usePalette()
  return (
    <Text
      accessibilityRole="header"
      style={{
        ...headingFont,
        color: palette[tone],
        flexShrink: 1,
        ...titleSizes[size],
      }}
    >
      {children}
    </Text>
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

/**
 * Raised item inside a card, one step up from the panel: a task of the
 * board, a step of a proposal.
 */
export function RaisedItem({ children }: { children: ReactNode }) {
  const palette = usePalette()
  return (
    <View
      style={{
        gap: space(3),
        padding: space(3),
        borderWidth: 1,
        borderRadius: radius.inset,
        borderColor: palette.outline,
        backgroundColor: palette.raised,
      }}
    >
      {children}
    </View>
  )
}

export function Body({
  children,
  muted = false,
  strong = false,
}: {
  children: ReactNode
  muted?: boolean
  /** In bold, as a rule always in sight (« ne touche plus rien… »). */
  strong?: boolean
}) {
  const palette = usePalette()
  return (
    <Text
      style={{
        color: muted ? palette.muted : palette.text,
        fontSize: 16,
        lineHeight: 24,
        fontWeight: strong ? '700' : undefined,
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
  hint,
  tone = 'primary',
}: {
  label: string
  onPress: () => void
  variant?: 'contained' | 'outlined' | 'text'
  disabled?: boolean
  accessibilityLabel?: string
  /** Read after the label, such as why the button is disabled. */
  hint?: string
  /** Outlined or text, the error colour marks the emergency numbers. */
  tone?: 'primary' | 'error'
}) {
  const palette = usePalette()
  const filled = variant === 'contained'
  const color = palette[tone]
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel ?? label}
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: touchSize,
        borderRadius: radius.base,
        paddingHorizontal: space(4),
        alignItems: 'center',
        justifyContent: 'center',
        backgroundColor: filled ? color : 'transparent',
        borderWidth: variant === 'outlined' ? 1 : 0,
        borderColor: color,
        opacity: disabled ? 0.5 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <Text
        style={{
          color: filled ? palette.onPrimary : color,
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

/**
 * Labelled text field of at least 48 dp. `help` is read after the label;
 * `error` replaces it, in the error colour, and is announced politely.
 */
export function Field({
  label,
  help,
  error,
  ...input
}: { label: string; help?: string; error?: string | null } & Omit<
  TextInputProps,
  'accessibilityLabel' | 'accessibilityHint' | 'style'
>) {
  const palette = usePalette()
  const hint = error || help
  return (
    <View style={{ gap: space(1) }}>
      <Text style={{ color: palette.text, fontWeight: '600' }}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        accessibilityHint={hint || undefined}
        placeholderTextColor={palette.muted}
        style={{
          ...bodyFont,
          minHeight: touchSize,
          borderWidth: 1,
          borderColor: error ? palette.error : palette.field,
          borderRadius: radius.base,
          paddingHorizontal: space(3),
          color: palette.text,
          backgroundColor: palette.inset,
          fontSize: 16,
        }}
        {...input}
      />
      {hint ? (
        <Text
          accessibilityLiveRegion="polite"
          style={{ color: error ? palette.error : palette.muted, fontSize: 14 }}
        >
          {hint}
        </Text>
      ) : null}
    </View>
  )
}

/**
 * Pill of at least 48 dp for a short option: a radio button in a group, or
 * a checkbox on its own, as the filters of a list.
 */
export function Chip({
  label,
  checked,
  onPress,
  role = 'radio',
  disabled = false,
}: {
  label: string
  checked: boolean
  onPress: () => void
  role?: 'radio' | 'checkbox'
  disabled?: boolean
}) {
  const palette = usePalette()
  return (
    <Pressable
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityState={{ checked, disabled }}
      disabled={disabled}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: touchSize,
        justifyContent: 'center',
        paddingHorizontal: space(4),
        borderRadius: radius.pill,
        borderWidth: 1,
        borderColor: checked ? palette.primary : palette.outline,
        backgroundColor: checked ? palette.primary : palette.raised,
        opacity: disabled ? 0.5 : 1,
        transform: [{ scale: pressed ? 0.98 : 1 }],
      })}
    >
      <Text
        style={{
          color: checked ? palette.onPrimary : palette.text,
          fontSize: 16,
          fontWeight: '600',
        }}
      >
        {checked && role === 'checkbox' ? `✓ ${label}` : label}
      </Text>
    </Pressable>
  )
}

/** Group of chips named for screen readers, wrapping on narrow screens. */
export function ChipGroup({
  label,
  children,
}: {
  label: string
  children: ReactNode
}) {
  const palette = usePalette()
  return (
    <View style={{ gap: space(2) }}>
      <Text style={{ color: palette.text, fontWeight: '600' }}>{label}</Text>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={label}
        style={styles.wrap}
      >
        {children}
      </View>
    </View>
  )
}

/**
 * Message in a bordered box: an error announced at once, or a status
 * announced politely. `busy` adds a spinner while something loads; `ref`
 * lets the screen move the screen reader's focus to it. `live={false}`
 * makes a note read in its place only, never announced.
 */
export function Message({
  children,
  tone = 'info',
  busy = false,
  ref,
  live = true,
}: {
  children: ReactNode
  tone?: 'info' | 'success' | 'warning' | 'error'
  busy?: boolean
  ref?: Ref<ViewRef>
  live?: boolean
}) {
  const palette = usePalette()
  const error = tone === 'error'
  return (
    <View
      ref={ref}
      accessible
      accessibilityRole={error ? 'alert' : 'text'}
      accessibilityLiveRegion={live ? (error ? 'assertive' : 'polite') : 'none'}
      style={[
        styles.message,
        { borderColor: palette[tone], backgroundColor: palette.raised },
      ]}
    >
      {busy && <ActivityIndicator color={palette.info} />}
      <Text style={{ color: palette.text, flexShrink: 1, fontSize: 16 }}>
        {children}
      </Text>
    </View>
  )
}

/**
 * Error of a write, unless it is one the screen tells in its own words: a
 * conflict by default, and the errors of `ignore`.
 */
export function WriteError({
  error,
  ignore = [],
}: {
  error: unknown
  ignore?: (abstract new (...args: never[]) => Error)[]
}) {
  if (error == null) return null
  if ([ConflictError, ...ignore].some((kind) => error instanceof kind))
    return null
  return <RequestError error={error} />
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
    flexWrap: 'wrap',
    justifyContent: 'space-between',
    alignItems: 'center',
    gap: space(2),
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

export type Tone =
  'primary' | 'secondary' | 'info' | 'success' | 'warning' | 'error'

/** Colour of an optional tone; without one, the muted text. */
export const toneColor = (palette: Palette, tone: Tone | undefined) =>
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
  return (
    <View style={[styles.wrap, { justifyContent: 'space-between' }]}>
      <Title tone={tone}>{children}</Title>
      {aside}
    </View>
  )
}

/**
 * Overline above a title, in capitals as the mockups. Screen readers get
 * the words as written, which they read better than capitals.
 */
export function Overline({
  children,
  tone,
  header = false,
}: {
  children: string
  /** Colour of the words; without one, the muted text. */
  tone?: Tone
  header?: boolean
}) {
  const palette = usePalette()
  return (
    <Text
      accessibilityRole={header ? 'header' : undefined}
      accessibilityLabel={children}
      style={{
        ...labelText,
        color: toneColor(palette, tone),
        fontSize: 13,
        fontWeight: '700',
      }}
    >
      {children.toUpperCase()}
    </Text>
  )
}

/** Small label on a tinted pill, such as « 15 minutes ». */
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
      <Text style={{ ...labelText, color, fontSize: 13, fontWeight: '600' }}>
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

/**
 * Square pastille of 32 dp with a letter, a number or a check, filled with
 * a tone once selected or done.
 */
export function Badge({
  children,
  fill,
}: {
  children?: ReactNode
  fill?: 'primary' | 'success'
}) {
  const palette = usePalette()
  return (
    <View
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
      style={{
        minWidth: 32,
        minHeight: 32,
        paddingHorizontal: space(1),
        borderRadius: radius.base,
        alignItems: 'center',
        justifyContent: 'center',
        borderWidth: 1,
        borderColor: fill ? palette[fill] : palette.outline,
        backgroundColor: fill ? palette[fill] : palette.panel,
      }}
    >
      <Text
        style={{
          ...labelText,
          color: fill ? palette.onPrimary : palette.muted,
          fontWeight: '700',
        }}
      >
        {children}
      </Text>
    </View>
  )
}

/**
 * Pressable answer tile of at least 56 dp, as a radio button, with a
 * lettered or numbered badge replaced by a check once selected. `ref`
 * lets the screen move the screen reader's focus to it.
 */
export function Choice({
  label,
  badge,
  checked,
  onPress,
  disabled = false,
  role = 'radio',
  detail,
  ref,
}: {
  label: string
  badge: string
  checked: boolean
  onPress: () => void
  disabled?: boolean
  /** A checkbox among others, rather than one answer of a group. */
  role?: 'radio' | 'checkbox'
  /** Second line, in the muted colour, read after the label. */
  detail?: string
  ref?: Ref<ViewRef>
}) {
  const palette = usePalette()
  return (
    <Pressable
      ref={ref}
      accessibilityRole={role}
      accessibilityLabel={label}
      accessibilityHint={detail}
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
      <Badge fill={checked ? 'primary' : undefined}>
        {checked ? '✓' : badge}
      </Badge>
      <View style={{ flex: 1 }}>
        <Text style={{ color: palette.text, fontSize: 16, lineHeight: 24 }}>
          {label}
        </Text>
        {detail !== undefined && (
          <Text style={{ color: palette.muted, fontSize: 14, lineHeight: 20 }}>
            {detail}
          </Text>
        )}
      </View>
    </Pressable>
  )
}

/**
 * Loading and error states of a query, with a retry. Nothing else is shown
 * once the data is there.
 *
 * Data already read stays usable after a failed reload, shown with its
 * error: a screen tests `query.data`, never `query.isSuccess`, which turns
 * false as soon as a reload fails.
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
  return query.isPending ? <Message busy>{loadingText}</Message> : null
}

/**
 * Row of a list that opens a screen, as the site's list links: a title
 * and a muted detail line, at least 48 dp high, read as one link.
 */
export function LinkRow({
  title,
  detail,
  onPress,
}: {
  title: string
  detail: string
  onPress: () => void
}) {
  const palette = usePalette()
  return (
    <Pressable
      accessibilityRole="link"
      accessibilityLabel={`${title}, ${detail}`}
      onPress={onPress}
      style={({ pressed }) => ({
        minHeight: touchSize,
        justifyContent: 'center',
        paddingVertical: space(2),
        paddingHorizontal: space(3),
        borderRadius: radius.base,
        backgroundColor: pressed ? palette.raised : 'transparent',
        borderBottomWidth: 1,
        borderBottomColor: palette.outline,
      })}
    >
      <Text style={{ color: palette.text, fontSize: 16 }}>{title}</Text>
      <Text style={{ color: palette.muted, fontSize: 14 }}>{detail}</Text>
    </Pressable>
  )
}

/**
 * Tabs of at least 48 dp, as the site's: the current one in the primary
 * colour, bold and underlined, so that its state is not told by colour
 * alone.
 */
export function Tabs<T extends string>({
  label,
  tabs,
  value,
  onChange,
}: {
  label: string
  tabs: { value: T; label: string }[]
  value: T
  onChange: (value: T) => void
}) {
  const palette = usePalette()
  return (
    <View
      accessibilityRole="tablist"
      accessibilityLabel={label}
      style={{
        flexDirection: 'row',
        borderBottomWidth: 1,
        borderColor: palette.outline,
      }}
    >
      {tabs.map((tab) => {
        const selected = tab.value === value
        return (
          <Pressable
            key={tab.value}
            accessibilityRole="tab"
            accessibilityLabel={tab.label}
            accessibilityState={{ selected }}
            onPress={() => onChange(tab.value)}
            style={{
              flex: 1,
              minHeight: touchSize,
              alignItems: 'center',
              justifyContent: 'center',
              paddingHorizontal: space(2),
              borderBottomWidth: 3,
              borderColor: selected ? palette.primary : 'transparent',
            }}
          >
            <Text
              style={{
                color: selected ? palette.primary : palette.muted,
                fontSize: 16,
                fontWeight: selected ? '700' : '400',
                textAlign: 'center',
              }}
            >
              {tab.label}
            </Text>
          </Pressable>
        )
      })}
    </View>
  )
}

/** Previous and next page of a paged list, hidden when there is one page. */
export function PageControls({
  page,
  hasMore,
  onPageChange,
}: {
  page: number
  hasMore: boolean
  onPageChange: (page: number) => void
}) {
  const { t } = useTranslation('common')
  if (page === 1 && !hasMore) return null
  return (
    <View style={[styles.wrap, { justifyContent: 'space-between' }]}>
      <Button
        variant="text"
        label={t('previousPage')}
        disabled={page === 1}
        onPress={() => onPageChange(page - 1)}
      />
      <View accessible accessibilityLiveRegion="polite">
        <Body>{t('currentPage', { page })}</Body>
      </View>
      <Button
        variant="text"
        label={t('nextPage')}
        disabled={!hasMore}
        onPress={() => onPageChange(page + 1)}
      />
    </View>
  )
}
