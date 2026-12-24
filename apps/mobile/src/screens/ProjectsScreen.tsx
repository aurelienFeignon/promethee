import { useRef, useState } from 'react'
import { Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  Body,
  Button,
  Field,
  Message,
  PageControls,
  Panel,
  QueryState,
  RequestError,
  SectionTitle,
  useScrollToView,
} from '../components/ui'
import type { ViewRef } from '../components/ui'
import type { Learner } from '../learning/queries'
import type { Navigate } from '../navigation'
import { useCreateProject, useProjects } from '../projects/queries'
import { space, usePalette } from '../theme'

/**
 * « Nos projets »: the projects shared by the whole workshop with their
 * author, page by page, and the form of a new project, as on the site.
 */
export function ProjectsScreen({
  learner,
  navigate,
}: {
  learner: Learner
  navigate: Navigate
}) {
  const { t } = useTranslation('projects')
  const palette = usePalette()
  const [page, setPage] = useState(1)
  const list = useProjects(learner, page)
  const form = useRef<ViewRef>(null)
  const scrollTo = useScrollToView()
  return (
    <>
      <Body muted>{t('eyebrow')}</Body>
      {/* The form stays on the page: the action leads to it. */}
      <Button label={t('newProject')} onPress={() => scrollTo(form.current)} />
      <QueryState query={list} loadingText={t('loading')} />
      {list.data?.entries.length === 0 && (
        <Panel>
          <Body>{t('empty')}</Body>
        </Panel>
      )}
      {list.data?.entries.map((project) => (
        <Panel key={project.id}>
          <View style={{ gap: space(2) }}>
            <Text
              accessibilityRole="header"
              style={{ color: palette.text, fontSize: 20, fontWeight: '700' }}
            >
              {project.title}
            </Text>
            <Body muted>{t('createdBy', { name: project.createdBy })}</Body>
          </View>
          <Button
            variant="outlined"
            label={t('openProject')}
            accessibilityLabel={`${t('openProject')} · ${project.title}`}
            onPress={() => navigate({ name: 'project', projectId: project.id })}
          />
        </Panel>
      ))}
      <PageControls
        page={page}
        hasMore={list.data?.hasMore ?? false}
        onPageChange={setPage}
      />
      <View ref={form}>
        <NewProjectForm learner={learner} navigate={navigate} />
      </View>
    </>
  )
}

/**
 * Name and description of a new project, with the limits of the API. The
 * new project opens once created.
 */
function NewProjectForm({
  learner,
  navigate,
}: {
  learner: Learner
  navigate: Navigate
}) {
  const { t } = useTranslation('projects')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  const [missingTitle, setMissingTitle] = useState(false)
  const creation = useCreateProject(learner)
  // Set before the next render: a second tap would create a duplicate.
  const sending = useRef(false)
  function submit() {
    if (sending.current) return
    if (!title.trim()) {
      setMissingTitle(true)
      return
    }
    sending.current = true
    creation.mutate(
      { title, description },
      {
        onSuccess: (project) =>
          navigate({ name: 'project', projectId: project.id }),
        onSettled: () => (sending.current = false),
      },
    )
  }
  return (
    <Panel>
      <SectionTitle>{t('newProject')}</SectionTitle>
      <Field
        label={t('titleLabel')}
        value={title}
        maxLength={100}
        editable={!creation.isPending}
        onChangeText={(value) => {
          setTitle(value)
          if (value.trim()) setMissingTitle(false)
        }}
        onSubmitEditing={submit}
      />
      {missingTitle && <Message tone="error">{t('missingTitle')}</Message>}
      <Field
        label={t('description')}
        value={description}
        maxLength={2000}
        multiline
        numberOfLines={3}
        textAlignVertical="top"
        editable={!creation.isPending}
        onChangeText={setDescription}
      />
      {creation.isError && <RequestError error={creation.error} />}
      <Button
        label={t(creation.isPending ? 'creating' : 'create')}
        disabled={creation.isPending}
        onPress={submit}
      />
    </Panel>
  )
}
