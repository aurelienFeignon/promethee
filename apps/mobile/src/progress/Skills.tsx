import { useState } from 'react'
import type { ReactNode } from 'react'
import { Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  Badge,
  Body,
  Button,
  Choice,
  MetaLabel,
  Panel,
  ProgressBar,
  QueryState,
  RequestError,
  SectionTitle,
  Wrap,
} from '../components/ui'
import { useDate } from '../format'
import { useRewards } from '../learning/queries'
import type { Learner } from '../learning/queries'
import type { Navigate } from '../navigation'
import { radius, space, usePalette } from '../theme'
import { useConfirmReview, usePracticalCandidates, useSkills } from './queries'

/** Title of a block inside a panel, as the site's level 3 headings. */
function Subtitle({ children }: { children: ReactNode }) {
  const palette = usePalette()
  return (
    <Text
      accessibilityRole="header"
      style={{ color: palette.text, fontSize: 17, fontWeight: '700' }}
    >
      {children}
    </Text>
  )
}

/** A titled block of a skill: its date once reached, else its criterion. */
function Evidence({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={{ gap: space(1) }}>
      <Subtitle>{title}</Subtitle>
      {children}
    </View>
  )
}

/**
 * « Mes badges et mes points »: the points, the lessons completed, then
 * every badge, earned with its date or to come with its progress, as the
 * site's rewards panel.
 */
export function RewardsPanel({ learner }: { learner: Learner }) {
  const { t } = useTranslation('skills')
  const palette = usePalette()
  const date = useDate()
  const rewards = useRewards(learner, true)
  const badges = rewards.data?.badges ?? []
  const earned = badges.filter((badge) => badge.earnedAt).length
  return (
    <Panel>
      <SectionTitle>{t('rewardsTitle')}</SectionTitle>
      <QueryState query={rewards} loadingText={t('rewardsLoading')} />
      {rewards.data && (
        <>
          <Wrap>
            <MetaLabel tone="primary">
              {t('points', { count: rewards.data.points })}
            </MetaLabel>
            <MetaLabel>
              {t('completedLessons', { count: rewards.data.lessons })}
            </MetaLabel>
            <MetaLabel>
              {t('badgeCount', { earned, total: badges.length })}
            </MetaLabel>
          </Wrap>
          <Body muted>{t('pointsRule')}</Body>
          {badges.map(({ id, current, goal, earnedAt }) => {
            const label = t(`rewards.${id}.title`)
            return (
              <View
                key={id}
                style={{
                  gap: space(2),
                  padding: space(3),
                  borderRadius: radius.inset,
                  borderWidth: 1,
                  borderColor: earnedAt ? palette.primary : palette.outline,
                  backgroundColor: palette.raised,
                }}
              >
                <View
                  style={{
                    flexDirection: 'row',
                    alignItems: 'center',
                    gap: space(2),
                  }}
                >
                  <Badge fill={earnedAt ? 'primary' : undefined}>
                    {earnedAt ? '✓' : '★'}
                  </Badge>
                  <View style={{ flex: 1 }}>
                    <Subtitle>{label}</Subtitle>
                  </View>
                </View>
                <Body muted>{t(`rewards.${id}.criterion`)}</Body>
                {earnedAt ? (
                  <Body>{t('earned', { date: date(earnedAt) })}</Body>
                ) : (
                  <>
                    <ProgressBar label={label} value={current} max={goal} />
                    <Body muted>{t('badgeProgress', { current, goal })}</Body>
                  </>
                )}
              </View>
            )
          })}
        </>
      )}
    </Panel>
  )
}

/**
 * The « Compétences » tab: badges and points, then each skill with its
 * level, its evidence and the lesson that proves it. The administrator
 * confirms the practical sketches instead of being reviewed.
 */
export function SkillsPanel({
  learner,
  canReview,
  navigate,
}: {
  learner: Learner
  canReview: boolean
  navigate: Navigate
}) {
  const { t } = useTranslation('skills')
  const date = useDate()
  const skills = useSkills(learner)
  return (
    <>
      <RewardsPanel learner={learner} />
      <QueryState query={skills} loadingText={t('loading')} />
      {skills.data?.length === 0 && (
        <Panel>
          <Body>{t('empty')}</Body>
        </Panel>
      )}
      {skills.data?.map(
        ({
          skill,
          badge,
          level,
          earnedAt,
          exercisePassedAt,
          exerciseAvailable,
          reviewedAt,
          masteredAt,
          evidence,
        }) => (
          <Panel key={skill}>
            <SectionTitle tone="info">{t(skill)}</SectionTitle>
            <MetaLabel>{t(level)}</MetaLabel>
            <Evidence title={t(badge)}>
              <Body muted>
                {earnedAt
                  ? t('earned', { date: date(earnedAt) })
                  : t('criterion')}
              </Body>
            </Evidence>
            {exerciseAvailable && (
              <Evidence title={t('exerciseEvidence')}>
                <Body muted>
                  {exercisePassedAt
                    ? t('passedExercise', { date: date(exercisePassedAt) })
                    : t('guidedCriterion')}
                </Body>
              </Evidence>
            )}
            {!canReview && (
              <Evidence title={t('practicalEvidence')}>
                <Body muted>
                  {reviewedAt
                    ? t('reviewedOn', { date: date(reviewedAt) })
                    : t('autonomyCriterion')}
                </Body>
              </Evidence>
            )}
            {!canReview && reviewedAt && (
              <Evidence title={t('masteryChallenge')}>
                <Body muted>{t('masteryCriterion')}</Body>
                {masteredAt && (
                  <Body muted>
                    {t('masteredOn', { date: date(masteredAt) })}
                  </Body>
                )}
              </Evidence>
            )}
            <Button
              variant="outlined"
              label={evidence.title}
              onPress={() =>
                navigate({
                  name: 'lesson',
                  courseSlug: evidence.courseSlug,
                  moduleSlug: evidence.moduleSlug,
                  lessonSlug: evidence.lessonSlug,
                })
              }
            />
          </Panel>
        ),
      )}
      {canReview && <PracticalReviewPanel learner={learner} />}
    </>
  )
}

/**
 * « Valider les esquisses »: the administrator ticks what was observed,
 * then confirms the autonomy, and later the mastery, of each learner.
 */
function PracticalReviewPanel({ learner }: { learner: Learner }) {
  const { t } = useTranslation('skills')
  const date = useDate()
  const candidates = usePracticalCandidates(learner)
  const confirm = useConfirmReview(learner)
  return (
    <Panel>
      <SectionTitle>{t('reviewHeading')}</SectionTitle>
      <QueryState query={candidates} loadingText={t('reviewLoading')} />
      {candidates.data?.length === 0 && <Body>{t('reviewEmpty')}</Body>}
      {candidates.data?.map(({ id, displayName, reviewedAt, masteredAt }) => (
        <View key={id} style={{ gap: space(2) }}>
          <Subtitle>{displayName}</Subtitle>
          {reviewedAt && (
            <Body muted>{t('reviewedOn', { date: date(reviewedAt) })}</Body>
          )}
          {masteredAt ? (
            <Body muted>{t('masteredOn', { date: date(masteredAt) })}</Body>
          ) : (
            <ConfirmReview
              // A new stage starts unticked.
              key={reviewedAt ?? 'autonomy'}
              stage={reviewedAt ? 'MASTERY' : 'AUTONOMY'}
              busy={confirm.busy}
              saving={confirm.busy && confirm.variables?.id === id}
              error={confirm.variables?.id === id ? confirm.error : null}
              onConfirm={(stage) => {
                confirm.reset()
                confirm.run({ id, stage })
              }}
            />
          )}
        </View>
      ))}
    </Panel>
  )
}

function ConfirmReview({
  stage,
  busy,
  saving,
  error,
  onConfirm,
}: {
  stage: 'AUTONOMY' | 'MASTERY'
  /** A confirmation is being sent, for this learner or another. */
  busy: boolean
  /** The confirmation being sent is this one. */
  saving: boolean
  error: unknown
  onConfirm: (stage: 'AUTONOMY' | 'MASTERY') => void
}) {
  const { t } = useTranslation('skills')
  const [observed, setObserved] = useState(false)
  return (
    <View style={{ gap: space(2) }}>
      <Choice
        role="checkbox"
        badge=""
        label={t(
          stage === 'MASTERY' ? 'masteryAttestation' : 'reviewAttestation',
        )}
        checked={observed}
        disabled={busy}
        onPress={() => setObserved(!observed)}
      />
      {error != null && <RequestError error={error} />}
      <Button
        label={t(
          saving
            ? 'approving'
            : stage === 'MASTERY'
              ? 'approveMastery'
              : 'approve',
        )}
        disabled={!observed || busy}
        onPress={() => onConfirm(stage)}
      />
    </View>
  )
}
