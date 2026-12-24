import { useState } from 'react'
import { Pressable, Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import type { createApiClient } from '@promethee/api-client'
import {
  Badge,
  Body,
  Button,
  Choice,
  MetaLabel,
  Message,
  Panel,
  RequestError,
  SectionTitle,
  Wrap,
  type ViewRef,
} from '../components/ui'
import { radius, space, touchSize, usePalette } from '../theme'
import type { useSaveBookmark } from './queries'

type Lesson = Awaited<
  ReturnType<ReturnType<typeof createApiClient>['getLesson']>
>
type Step = Lesson['steps'][number]

/**
 * Steps of the lesson as numbered tiles. The bookmarked step is outlined,
 * the steps done carry a check. Each step not yet done can be ticked.
 */
export function LessonSteps({
  steps,
  bookmarked,
  done,
  busy,
  onTick,
  stepRef,
}: {
  steps: Step[]
  /** 1-based step saved as the reading bookmark, if any. */
  bookmarked: number | undefined
  /** Number of leading steps done. */
  done: number
  /** A write is running or the lesson state is loading: ticks wait. */
  busy: boolean
  onTick: (step: number) => void
  /** Receives each step tile, for the bookmark to scroll to it. */
  stepRef: (step: number, view: ViewRef | null) => void
}) {
  const { t } = useTranslation('curriculum')
  const palette = usePalette()
  return (
    <Panel>
      <SectionTitle
        tone="secondary"
        aside={
          <Wrap>
            {done > 0 && (
              <MetaLabel tone="success">
                {t('stepsDone', { done, count: steps.length })}
              </MetaLabel>
            )}
            {bookmarked && (
              <MetaLabel>
                {t('bookmarkProgress', {
                  step: bookmarked,
                  count: steps.length,
                })}
              </MetaLabel>
            )}
          </Wrap>
        }
      >
        {t('steps')}
      </SectionTitle>
      {steps.map((step, index) => {
        const number = index + 1
        const isBookmarked = number === bookmarked
        const isDone = number <= done
        return (
          <View
            key={index}
            ref={(view) => stepRef(number, view)}
            style={{
              gap: space(2),
              padding: space(3),
              borderRadius: radius.inset,
              borderWidth: 1,
              borderColor: isBookmarked ? palette.primary : palette.outline,
              backgroundColor: palette.raised,
            }}
          >
            {(isBookmarked || isDone) && (
              <Wrap>
                {isBookmarked && (
                  <MetaLabel tone="primary">{t('bookmarkedStep')}</MetaLabel>
                )}
                {isDone && (
                  <MetaLabel tone="success">{t('stepDone')}</MetaLabel>
                )}
              </Wrap>
            )}
            <View
              style={{
                flexDirection: 'row',
                alignItems: 'center',
                gap: space(3),
              }}
            >
              <Badge
                fill={isBookmarked ? 'primary' : isDone ? 'success' : undefined}
              >
                {isDone && !isBookmarked ? '✓' : number}
              </Badge>
              <Text
                accessibilityRole="header"
                style={{
                  flex: 1,
                  color: palette.text,
                  fontSize: 18,
                  fontWeight: '700',
                }}
              >
                {t('playerProgress', { step: number, count: steps.length })}
                {' · '}
                {step.title}
              </Text>
            </View>
            {step.instruction.split('\n\n').map((paragraph, at) => (
              <Body key={at} muted>
                {paragraph}
              </Body>
            ))}
            <Pressable
              accessibilityRole="checkbox"
              accessibilityLabel={`${t('stepDone')} · ${step.title}`}
              accessibilityState={{ checked: isDone, disabled: isDone || busy }}
              disabled={isDone || busy}
              onPress={() => onTick(number)}
              style={({ pressed }) => ({
                minHeight: touchSize,
                flexDirection: 'row',
                alignItems: 'center',
                gap: space(3),
                opacity: busy && !isDone ? 0.6 : 1,
                transform: [{ scale: pressed ? 0.98 : 1 }],
              })}
            >
              <Badge fill={isDone ? 'success' : undefined}>
                {isDone ? '✓' : null}
              </Badge>
              <Text style={{ color: palette.text, fontSize: 16 }}>
                {t('stepDone')}
              </Text>
            </Pressable>
          </View>
        )
      })}
    </Panel>
  )
}

/**
 * Reading bookmark: the learner picks a step and saves it, then can scroll
 * back to it. The site uses a native select; the app lists the steps.
 */
export function ReadingBookmark({
  titles,
  current,
  save,
  busy,
  onResume,
}: {
  titles: string[]
  current: number | undefined
  /** A write of the lesson is running, this one or another: wait. */
  busy: boolean
  save: ReturnType<typeof useSaveBookmark>
  onResume: (step: number) => void
}) {
  const { t } = useTranslation('curriculum')
  const [edited, setEdited] = useState<number | null>(null)
  const step = edited ?? current ?? 1
  return (
    <Panel>
      <SectionTitle>{t('bookmarkTitle')}</SectionTitle>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t('bookmarkStep')}
        style={{ gap: space(2) }}
      >
        {titles.map((title, index) => (
          <Choice
            key={index}
            badge={String(index + 1)}
            label={title}
            checked={step === index + 1}
            disabled={busy}
            onPress={() => setEdited(index + 1)}
          />
        ))}
      </View>
      <Button
        variant="outlined"
        label={t(save.isPending ? 'savingCompletion' : 'saveBookmark')}
        disabled={busy || step === current}
        onPress={() => save.mutate(step, { onSuccess: () => setEdited(null) })}
      />
      {save.isError && <RequestError error={save.error} />}
      {save.isSuccess && <Message tone="success">{t('bookmarkSaved')}</Message>}
      {current && (
        <Button
          variant="text"
          label={t('resumeReading', { step: current })}
          onPress={() => onResume(current)}
        />
      )}
    </Panel>
  )
}
