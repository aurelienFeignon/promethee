import { Chip, Stack } from '@mui/material'
import { useTranslation } from 'react-i18next'
import { audienceIncludes } from '@promethee/api-client'
import type { Audience } from '@promethee/api-client'

/** Localized label of a course audience, such as « Dès 9 ans ». */
function useAudienceLabel() {
  const { t } = useTranslation('curriculum')
  return ({ minAge, maxAge }: Audience) => {
    if (maxAge === null) return t('audienceFrom', { minAge })
    if (maxAge === minAge) return t('audienceExact', { age: minAge })
    return t('audienceRange', { minAge, maxAge })
  }
}

/**
 * Audience chip of a course, followed by a text marker when the signed-in
 * learner's age falls within it. Nothing is rendered without an audience.
 */
export function CourseAudience({
  audience,
  learnerAge = null,
}: {
  audience: Audience | null
  learnerAge?: number | null
}) {
  const { t } = useTranslation('curriculum')
  const label = useAudienceLabel()
  if (!audience) return null
  return (
    <Stack direction="row" spacing={2} useFlexGap sx={{ flexWrap: 'wrap' }}>
      <Chip variant="outlined" label={label(audience)} />
      {audienceIncludes(audience, learnerAge) && (
        <Chip color="success" label={t('suitedToAge')} />
      )}
    </Stack>
  )
}
