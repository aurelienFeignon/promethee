import { useState } from 'react'
import { Text, View } from 'react-native'
import { useTranslation } from 'react-i18next'
import {
  Body,
  Button,
  Message,
  PageControls,
  Panel,
  QueryState,
  RequestError,
  SectionTitle,
} from '../components/ui'
import { pickFile, useArtifacts, useUploadArtifact } from '../library/queries'
import type { PickedFile } from '../library/queries'
import type { Learner } from '../learning/queries'
import { space, usePalette } from '../theme'

/**
 * « Bibliothèque », as on the site: the STL files of the workshop, page by
 * page, with their size, triangles and author, then the form that uploads
 * a file chosen on the phone. The 3D preview and the download stay on the
 * site.
 */
export function LibraryScreen({ learner }: { learner: Learner }) {
  const { t } = useTranslation(['library', 'mobile'])
  const palette = usePalette()
  const [page, setPage] = useState(1)
  const files = useArtifacts(learner, page)
  return (
    <>
      <Body muted>{t('eyebrow')}</Body>
      <Message>{t('mobile:libraryOnSite')}</Message>
      <QueryState query={files} loadingText={t('loading')} />
      {files.data?.entries.length === 0 && (
        <Panel>
          <Body>{t('empty')}</Body>
        </Panel>
      )}
      {files.data?.entries.map((artifact) => (
        <Panel key={artifact.id}>
          <Text
            accessibilityRole="header"
            style={{ color: palette.text, fontSize: 20, fontWeight: '700' }}
          >
            {artifact.filename}
          </Text>
          <View style={{ gap: space(1) }}>
            <Body muted>
              {t('metadata', {
                size: Math.ceil(artifact.size / 1024),
                triangles: artifact.triangles,
              })}
            </Body>
            <Body muted>{t('by', { name: artifact.uploadedBy })}</Body>
          </View>
        </Panel>
      ))}
      <PageControls
        page={page}
        hasMore={files.data?.hasMore ?? false}
        onPageChange={setPage}
      />
      <UploadForm learner={learner} onUploaded={() => setPage(1)} />
    </>
  )
}

/**
 * « Déposer un fichier STL »: the system picker, the name of the file
 * chosen, the limits of the site, then the upload.
 */
function UploadForm({
  learner,
  onUploaded,
}: {
  learner: Learner
  onUploaded: () => void
}) {
  const { t } = useTranslation(['library', 'mobile'])
  const palette = usePalette()
  const [file, setFile] = useState<PickedFile | null>(null)
  const [uploaded, setUploaded] = useState<string | null>(null)
  const upload = useUploadArtifact(learner)
  return (
    <Panel>
      <SectionTitle>{t('uploadTitle')}</SectionTitle>
      <Text style={{ color: palette.text, fontWeight: '600' }}>
        {t('fileLabel')}
      </Text>
      <Button
        variant="outlined"
        label={t('chooseFile')}
        accessibilityLabel={`${t('chooseFile')} · ${file?.name ?? t('noFile')}`}
        disabled={upload.busy}
        onPress={() =>
          // A picker that fails to open leaves the form as it was.
          void pickFile().then(
            (picked) => {
              if (!picked) return
              upload.reset()
              setUploaded(null)
              setFile(picked)
            },
            () => undefined,
          )
        }
      />
      <Body muted={!file}>{file?.name ?? t('noFile')}</Body>
      <Body muted>{t('uploadHelp')}</Body>
      {upload.isError && <RequestError error={upload.error} />}
      {uploaded && (
        <Message tone="success">
          {t('mobile:uploaded', { name: uploaded })}
        </Message>
      )}
      <Button
        label={t(upload.busy ? 'uploading' : 'upload')}
        disabled={!file || upload.busy}
        onPress={() =>
          upload.run(file!, {
            onSuccess: (artifact) => {
              setFile(null)
              setUploaded(artifact.filename)
              onUploaded()
            },
          })
        }
      />
    </Panel>
  )
}
