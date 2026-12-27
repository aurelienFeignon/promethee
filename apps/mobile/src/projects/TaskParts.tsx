import { useTranslation } from 'react-i18next'
import { stopRuleOf } from '@promethee/api-client'
import type { ProjectTask, TaskLesson, TaskMode } from '@promethee/api-client'
import { Button, Message, MetaLabel } from '../components/ui'
import { lessonRoute } from '../navigation'
import type { Navigate } from '../navigation'

/**
 * The parts of a step of a plan (ADR 0006, T6), shared by the tasks of the
 * board and the steps of the card « À valider ».
 */

/**
 * The mode of a step or a task, always written: « Je fais seul » neutral,
 * since it is no validation, « Avec un adulte… » in warning.
 */
export function ModeLabel({ mode }: { mode: TaskMode }) {
  const { t } = useTranslation('projects')
  return (
    <MetaLabel tone={mode === 'SOLO' ? undefined : 'warning'}>
      {t(`mode_${mode}`)}
    </MetaLabel>
  )
}

/** The stop rule of a step or a task, by its mode (`stopRuleOf`). */
export function StopRule({
  step,
}: {
  step: Pick<ProjectTask, 'mode' | 'lesson'>
}) {
  const { t } = useTranslation('projects')
  const rule = stopRuleOf(step)
  return rule && <Message live={false}>{t(rule)}</Message>
}

/**
 * The lesson linked to a step: « Apprendre d’abord » until it is done,
 * opened on the lesson screen of the app.
 */
export function LessonLink({
  lesson,
  navigate,
}: {
  lesson: TaskLesson
  navigate: Navigate
}) {
  const { t } = useTranslation('projects')
  return (
    <Button
      variant="text"
      label={t(lesson.completed ? 'lessonDone' : 'learnFirst', {
        title: lesson.title,
      })}
      onPress={() => navigate(lessonRoute(lesson))}
    />
  )
}
