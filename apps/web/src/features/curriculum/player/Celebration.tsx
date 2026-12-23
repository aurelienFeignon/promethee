import { useEffect, useState, type CSSProperties } from 'react'
import { Box } from '@mui/material'
import { WorkshopIcon } from '../../../components/WorkshopIcon'
import { celebrationDuration, flamePop, sparkOut } from './motion'

const sparks = Array.from({ length: 10 }, (_, index) => ({
  angle: index * 36,
  tone: (['primary', 'secondary', 'info'] as const)[index % 3],
  delay: (index % 4) * 60,
}))

/**
 * Flame of the end screen. Sparks fly out once, for at most 1.2 s, unless
 * the learner prefers less motion. The animation never blocks the screen:
 * a click on it or the Escape key stops it at once.
 */
export function Celebration({ reducedMotion }: { reducedMotion: boolean }) {
  const [playing, setPlaying] = useState(!reducedMotion)

  useEffect(() => {
    if (!playing) return
    const stop = () => setPlaying(false)
    const timer = setTimeout(stop, celebrationDuration)
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') stop()
    }
    window.addEventListener('keydown', onKey)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', onKey)
    }
  }, [playing])

  return (
    <Box
      aria-hidden="true"
      data-celebration={playing ? 'playing' : 'still'}
      onClick={() => setPlaying(false)}
      sx={{
        position: 'relative',
        display: 'grid',
        placeItems: 'center',
        width: 96,
        height: 96,
        // Stack children lose their auto margins: centre by alignment.
        alignSelf: 'center',
      }}
    >
      {playing &&
        sparks.map(({ angle, tone, delay }) => (
          <Box
            key={angle}
            data-spark=""
            style={{ '--spark-angle': `${angle}deg` } as CSSProperties}
            sx={{
              position: 'absolute',
              top: 'calc(50% - 4px)',
              left: 'calc(50% - 4px)',
              width: 8,
              height: 8,
              borderRadius: '50%',
              bgcolor: `${tone}.main`,
              opacity: 0,
              animation: `${sparkOut} 900ms ease-out ${delay}ms both`,
            }}
          />
        ))}
      <Box
        sx={{
          display: 'grid',
          placeItems: 'center',
          width: 88,
          height: 88,
          borderRadius: '28px',
          color: 'primary.contrastText',
          bgcolor: 'primary.main',
          boxShadow:
            '0 0 0 8px color-mix(in srgb, var(--mui-palette-primary-main) 20%, transparent)',
          animation: playing ? `${flamePop} 600ms ease-out both` : 'none',
          '& .MuiSvgIcon-root': { fontSize: 52 },
        }}
      >
        <WorkshopIcon icon="flame" />
      </Box>
    </Box>
  )
}
