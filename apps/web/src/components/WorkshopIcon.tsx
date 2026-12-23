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
  steps:
    'M3 5h2v2H3V5Zm4 0h14v2H7V5Zm-4 6h2v2H3v-2Zm4 0h14v2H7v-2Zm-4 6h2v2H3v-2Zm4 0h14v2H7v-2Z',
  diagram: 'M3 21V3l18 18H3Zm2-2h11.2L5 7.8V19Zm2-2v-4.4l4.4 4.4H7Z',
  hint: 'M12 2a7 7 0 0 0-4 12.7V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.3A7 7 0 0 0 12 2Zm2.4 11.3-.4.3V16h-4v-2.4l-.4-.3a5 5 0 1 1 4.8 0ZM9 20h6v2H9v-2Z',
  bookmark:
    'M6 2h12a1 1 0 0 1 1 1v19l-7-4-7 4V3a1 1 0 0 1 1-1Zm1 2v14.6l5-2.9 5 2.9V4H7Z',
  quiz: 'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16Zm-1 11h2v2h-2v-2Zm1-8a3.5 3.5 0 0 0-3.5 3.5h2A1.5 1.5 0 1 1 12 12a1 1 0 0 0-1 1v1h2v-.2a3.5 3.5 0 0 0-1-6.8Z',
  flag: 'M5 2h2v1h12l-2 5 2 5H7v9H5V2Zm2 3v6h9.1l-1.2-3 1.2-3H7Z',
  clock:
    'M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20Zm0 2a8 8 0 1 1 0 16 8 8 0 0 1 0-16Zm-1 3h2v4.6l3.4 2-1 1.7-4.4-2.6V7Z',
  check: 'M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4L9 16.2Z',
  chevronDown: 'M7.4 8.6 12 13.2l4.6-4.6L18 10l-6 6-6-6 1.4-1.4Z',
  download:
    'M11 3h2v10.2l3.6-3.6L18 11l-6 6-6-6 1.4-1.4 3.6 3.6V3ZM4 19h16v2H4v-2Z',
  previous: 'M20 11H7.8l5.6-5.6L12 4l-8 8 8 8 1.4-1.4L7.8 13H20v-2Z',
  next: 'M4 11h12.2l-5.6-5.6L12 4l8 8-8 8-1.4-1.4 5.6-5.6H4v-2Z',
} as const

export type WorkshopIconName = keyof typeof paths

export function WorkshopIcon({ icon }: { icon: WorkshopIconName }) {
  return (
    <SvgIcon fontSize="small" aria-hidden="true">
      <path d={paths[icon]} />
    </SvgIcon>
  )
}
