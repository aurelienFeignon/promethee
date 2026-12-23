import type { ReactNode } from 'react'
import Stack from '@mui/material/Stack'
import Typography from '@mui/material/Typography'
import { IconTile, type SectionTone } from './SectionTitle'
import { SurfacePanel } from './SurfacePanel'
import type { WorkshopIconName } from './WorkshopIcon'

/**
 * Empty list, as « Aucun module trouvé » in the Stitch catalogue: pictogram,
 * message, optional detail and action, inside a panel.
 */
export function EmptyState({
  icon = 'empty',
  tone = 'info',
  title,
  children,
  action,
}: {
  icon?: WorkshopIconName
  tone?: SectionTone
  title: string
  children?: ReactNode
  action?: ReactNode
}) {
  return (
    <SurfacePanel>
      <Stack spacing={3} sx={{ alignItems: 'center', textAlign: 'center' }}>
        <IconTile icon={icon} tone={tone} size={48} />
        <Typography variant="h6" component="p">
          {title}
        </Typography>
        {children && (
          <Typography color="text.secondary" sx={{ maxWidth: '36rem' }}>
            {children}
          </Typography>
        )}
        {action}
      </Stack>
    </SurfacePanel>
  )
}
