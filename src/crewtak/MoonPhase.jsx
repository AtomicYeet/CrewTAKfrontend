import { Box, Typography } from '@mui/joy'
import PropTypes from 'prop-types'
import { useMemo } from 'react'

import { moonPhase } from './moonPhase'

const LIT = '#f3efe0'
const DARK = '#1b2130'
const FULL_RED = '#ff4d4f'
const MUTED = 'rgba(255,255,255,0.55)'

// Moon drawn as seen from Wisconsin (northern hemisphere): waxing is lit on
// the right, waning on the left.
function MoonIcon({ illumination, label, waxing }) {
  const r = 46
  // Terminator is a half-ellipse; its width shrinks to 0 at the quarters.
  const rx = r * Math.abs(1 - 2 * illumination)
  // Gibbous: the terminator bulges into the dark side.
  const bulgeLeft = illumination >= 0.5 ? 1 : 0
  const lit = `M 0 ${-r} A ${r} ${r} 0 0 1 0 ${r} A ${rx} ${r} 0 0 ${bulgeLeft} 0 ${-r} Z`

  return (
    <Box
      component='svg'
      aria-label={label}
      role='img'
      viewBox='-50 -50 100 100'
      sx={{
        display: 'block',
        filter: 'drop-shadow(0 0 6px rgba(243,239,224,0.25))',
        height: 'clamp(38px, 3.8vw, 68px)',
        width: 'clamp(38px, 3.8vw, 68px)',
      }}
    >
      <circle
        r={r}
        fill={DARK}
        stroke='rgba(255,255,255,0.18)'
        strokeWidth='1.5'
      />
      {illumination > 0.005 && (
        <path
          d={lit}
          fill={LIT}
          transform={waxing ? undefined : 'scale(-1 1)'}
        />
      )}
    </Box>
  )
}

MoonIcon.propTypes = {
  illumination: PropTypes.number.isRequired,
  label: PropTypes.string.isRequired,
  waxing: PropTypes.bool.isRequired,
}

// Small moon + phase name for the wall display header. Full Moon reads red —
// it's a fire department, everyone knows what a full moon means.
export default function MoonPhase({ now }) {
  // Only needs to move once a minute.
  const minute = Math.floor(new Date(now).getTime() / 60000)
  const phase = useMemo(() => moonPhase(new Date(minute * 60000)), [minute])

  return (
    <Box
      data-full={phase.isFull ? 'true' : 'false'}
      data-testid='display-moon'
      sx={{
        alignItems: 'center',
        display: 'flex',
        flexDirection: 'column',
        gap: 0.5,
        textAlign: 'center',
      }}
    >
      <MoonIcon
        illumination={phase.illumination}
        label={phase.name}
        waxing={phase.waxing}
      />
      <Typography
        sx={{
          color: phase.isFull ? FULL_RED : MUTED,
          fontSize: 'clamp(0.75rem, 1vw, 1.1rem)',
          fontWeight: phase.isFull ? 800 : 600,
          letterSpacing: '0.04em',
          lineHeight: 1.15,
          textTransform: 'uppercase',
          whiteSpace: 'nowrap',
        }}
      >
        {phase.name}
      </Typography>
    </Box>
  )
}

MoonPhase.propTypes = {
  now: PropTypes.instanceOf(Date).isRequired,
}
