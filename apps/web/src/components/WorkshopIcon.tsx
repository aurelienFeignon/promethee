import SvgIcon from '@mui/material/SvgIcon'

const paths = {
  flame:
    'M13.5 2c.6 3.2-1.1 4.9-3.1 6.6C8.2 10.4 7 12.1 7 14.5c0 2.6 2 4.7 5 4.7 2.6 0 5-1.8 5-4.6 0-2-1.1-3.2-2.5-4.6.1 2-1 3.1-2.1 3.5.3-3.7 3.7-5.4 1.1-11.5ZM12 21a7 7 0 0 1-7-6.8c0-3.1 1.8-5.2 4.2-7.2l1.4-1.3-.2 2.1c1.1-1.4 1.9-3 1.5-5.4L11.6 0l2 1.5c3.5 2.7 5.4 8.7 5.4 12.8A7 7 0 0 1 12 21Z',
  home: 'M12 3 3 10v10h6v-6h6v6h6V10l-9-7Zm0 2.6 7 5.5V18h-2v-6H7v6H5v-6.9l7-5.5Z',
  paths:
    'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16Zm4.6 3.4L10 10 7.4 16.6 14 14l2.6-6.6ZM12 11a1 1 0 1 1 0 2 1 1 0 0 1 0-2Z',
  projects:
    'M3 4h7l2 2h9a2 2 0 0 1 2 2v11a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2Zm0 2v13h18V8H11l-2-2H3Z',
  history:
    'M12 3a9 9 0 0 0-8.1 5H2l3 4 3-4H6.2A7 7 0 1 1 5 13H3a9 9 0 1 0 9-10Zm-1 4h2v4l3 2-1 1.7-4-2.6V7Z',
  skills:
    'M12 2a6 6 0 0 0-4 10.5V22l4-2 4 2v-9.5A6 6 0 0 0 12 2Zm0 2a4 4 0 1 1 0 8 4 4 0 0 1 0-8Zm-2 9.7a6 6 0 0 0 4 0v5.1l-2-1-2 1v-5.1Z',
  library:
    'M12 2 3 7v10l9 5 9-5V7l-9-5Zm0 2.3 6 3.4-6 3.3-6-3.3 6-3.4ZM5 9.4l6 3.4v6.3l-6-3.3V9.4Zm14 0v6.4l-6 3.3v-6.3l6-3.4Z',
} as const

export function WorkshopIcon({ icon }: { icon: keyof typeof paths }) {
  return (
    <SvgIcon fontSize="small" aria-hidden="true">
      <path d={paths[icon]} />
    </SvgIcon>
  )
}
