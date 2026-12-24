import type { SvgIconProps } from '@mui/material/SvgIcon'
import type { ComponentType } from 'react'
// One module per icon keeps the bundle to the pictograms in use.
import Add from '@mui/icons-material/Add'
import ArchitectureOutlined from '@mui/icons-material/ArchitectureOutlined'
import ArrowBack from '@mui/icons-material/ArrowBack'
import ArrowForward from '@mui/icons-material/ArrowForward'
import BookmarkBorderOutlined from '@mui/icons-material/BookmarkBorderOutlined'
import Check from '@mui/icons-material/Check'
import ChecklistOutlined from '@mui/icons-material/ChecklistOutlined'
import Close from '@mui/icons-material/Close'
import DownloadOutlined from '@mui/icons-material/DownloadOutlined'
import ExpandMore from '@mui/icons-material/ExpandMore'
import ExploreOutlined from '@mui/icons-material/ExploreOutlined'
import FlagOutlined from '@mui/icons-material/FlagOutlined'
import HistoryOutlined from '@mui/icons-material/HistoryOutlined'
import HomeOutlined from '@mui/icons-material/HomeOutlined'
import InboxOutlined from '@mui/icons-material/InboxOutlined'
import Inventory2Outlined from '@mui/icons-material/Inventory2Outlined'
import LightbulbOutlined from '@mui/icons-material/LightbulbOutlined'
import LocalFireDepartment from '@mui/icons-material/LocalFireDepartment'
import MilitaryTechOutlined from '@mui/icons-material/MilitaryTechOutlined'
import PlayArrow from '@mui/icons-material/PlayArrow'
import QuizOutlined from '@mui/icons-material/QuizOutlined'
import RocketLaunchOutlined from '@mui/icons-material/RocketLaunchOutlined'
import ScheduleOutlined from '@mui/icons-material/ScheduleOutlined'
import ViewInArOutlined from '@mui/icons-material/ViewInArOutlined'
import WarningAmberOutlined from '@mui/icons-material/WarningAmberOutlined'

/** Material Symbols of the Stitch screens, by role in the application. */
const icons = {
  add: Add,
  flame: LocalFireDepartment,
  home: HomeOutlined,
  paths: ExploreOutlined,
  projects: RocketLaunchOutlined,
  history: HistoryOutlined,
  skills: MilitaryTechOutlined,
  library: ViewInArOutlined,
  steps: ChecklistOutlined,
  diagram: ArchitectureOutlined,
  hint: LightbulbOutlined,
  bookmark: BookmarkBorderOutlined,
  quiz: QuizOutlined,
  flag: FlagOutlined,
  clock: ScheduleOutlined,
  check: Check,
  chevronDown: ExpandMore,
  download: DownloadOutlined,
  empty: InboxOutlined,
  previous: ArrowBack,
  next: ArrowForward,
  play: PlayArrow,
  close: Close,
  inventory: Inventory2Outlined,
  warning: WarningAmberOutlined,
} satisfies Record<string, ComponentType<SvgIconProps>>

export type WorkshopIconName = keyof typeof icons

/** Decorative pictogram: the text next to it carries the meaning. */
export function WorkshopIcon({
  icon,
  fontSize = 'small',
}: {
  icon: WorkshopIconName
  fontSize?: SvgIconProps['fontSize']
}) {
  const Icon = icons[icon]
  return <Icon fontSize={fontSize} aria-hidden="true" />
}
