import { useTranslation } from 'react-i18next'
import { Body, Button, Panel, QueryState, Title } from '../components/ui'
import type { Learner } from '../learning/queries'
import { ProjectMaterials } from '../materials/ProjectMaterials'
import { useProjectMaterials } from '../materials/queries'
import { openPath } from '../navigation'
import type { Navigate } from '../navigation'
import { PlanProposals } from '../projects/PlanProposals'
import { ProjectBoard } from '../projects/ProjectBoard'
import {
  usePlanProposals,
  useProject,
  useProjectBoard,
} from '../projects/queries'

/**
 * A project of the workshop: title, author, description, the card « À
 * valider », task board and bill of materials. The card, the board and the
 * bill are read along with the project, not after it. A lesson linked to
 * a step or a task opens on the lesson screen.
 */
export function ProjectScreen({
  learner,
  projectId,
  server,
  navigate,
}: {
  learner: Learner
  projectId: string
  server: string
  navigate: Navigate
}) {
  const { t } = useTranslation('projects')
  const project = useProject(learner, projectId)
  const board = useProjectBoard(learner, projectId)
  const proposals = usePlanProposals(learner, projectId)
  const materials = useProjectMaterials(learner, projectId)
  const openLesson = (path: string) => openPath(path, { server, navigate })
  return (
    <>
      <Button
        variant="text"
        label={t('back')}
        onPress={() => navigate({ name: 'projects' })}
      />
      <QueryState query={project} loadingText={t('loading')} />
      {project.data && (
        <>
          <Title size="large">{project.data.title}</Title>
          <Body muted>{t('createdBy', { name: project.data.createdBy })}</Body>
          {project.data.description !== '' && (
            <Panel>
              <Body>{project.data.description}</Body>
            </Panel>
          )}
          <PlanProposals
            learner={learner}
            projectId={projectId}
            proposals={proposals}
            openLesson={openLesson}
          />
          <ProjectBoard {...board} openLesson={openLesson} />
          <ProjectMaterials
            learner={learner}
            state={materials}
            projectTitle={project.data.title}
            navigate={navigate}
          />
        </>
      )}
    </>
  )
}
