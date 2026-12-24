import { Text } from 'react-native'
import { useTranslation } from 'react-i18next'
import { Body, Button, Panel, QueryState } from '../components/ui'
import type { Learner } from '../learning/queries'
import { ProjectMaterials } from '../materials/ProjectMaterials'
import { useProjectMaterials } from '../materials/queries'
import type { Navigate } from '../navigation'
import { ProjectBoard } from '../projects/ProjectBoard'
import { useProject, useProjectBoard } from '../projects/queries'
import { usePalette } from '../theme'

/**
 * A project of the workshop: title, author, description, task board and
 * bill of materials. The board and the bill are read along with the
 * project, not after it.
 */
export function ProjectScreen({
  learner,
  projectId,
  navigate,
}: {
  learner: Learner
  projectId: string
  navigate: Navigate
}) {
  const { t } = useTranslation('projects')
  const palette = usePalette()
  const project = useProject(learner, projectId)
  const board = useProjectBoard(learner, projectId)
  const materials = useProjectMaterials(learner, projectId)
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
          <Text
            accessibilityRole="header"
            style={{ color: palette.text, fontSize: 24, fontWeight: '800' }}
          >
            {project.data.title}
          </Text>
          <Body muted>{t('createdBy', { name: project.data.createdBy })}</Body>
          {project.data.description !== '' && (
            <Panel>
              <Body>{project.data.description}</Body>
            </Panel>
          )}
          <ProjectBoard {...board} />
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
