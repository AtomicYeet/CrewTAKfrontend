import {
  AcUnit,
  Air,
  CarCrash,
  Cloud,
  Dehaze,
  DeleteSweep,
  FilterDrama,
  FireExtinguisher,
  FlashOn,
  HomeRounded,
  LocalFireDepartment,
  MeetingRoom,
  MilitaryTech,
  NightsStay,
  PhoneInTalk,
  RestaurantMenu,
  Visibility,
  WaterDrop,
  WbSunny,
} from '@mui/icons-material'
import { Box, Chip, IconButton, Typography } from '@mui/joy'
import { useQueryClient } from '@tanstack/react-query'
import moment from 'moment'
import PropTypes from 'prop-types'
import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useChores, useChoresHistory } from '@/queries/ChoreQueries'
import { useCircleMembers } from '@/queries/UserQueries'

import {
  awsStatus,
  eventsInTour,
  fmtAwsTime,
  fmtDuration,
  useAwsEvents,
  useDoorLabel,
} from './aws'
import { ACCENT, BRAND_BLUE } from './brand'
import { areasLeft, monthLabel } from './extinguisherRules'
import { useExtinguishers } from './extinguishersApi'
import { useGarbage } from './garbageApi'
import { garbageStatus, groupArrivals } from './garbageRules'
import MoonPhase from './MoonPhase'
import { eventLabel, eventRoad, roadsAge, roadsToShow } from './roadRules'
import { useRoadAlerts } from './roadsApi'
import { useShiftPicker } from './ShiftPicker'
import { shiftAt, shiftBoundsAt, shiftDayAt } from './shifts'
import {
  COMPANIES,
  dinnerNoteSlot,
  dinnerPrefix,
  OFFICER_HINT,
  OFFICER_SLOT,
  pairMembers,
  PHONES,
  rigMembers,
  SHIFT_DAYS,
  SLEEP_BLOCKS,
  sleepSlot,
  tourAt,
  watchStatus,
} from './shiftSlots'
import {
  conditionKind,
  STATION,
  todayTomorrow,
  useForecast,
  useMetar,
} from './weather'

// Full-screen station board for a wall TV or tablet. Tasks are read-only:
// crews check them off on their own phones so the log shows who did what.
// Phones, watch times, rigs and dinner can be changed right here by tapping a
// row; the picks are the same ones Shift Info (/shift) shows and saves. AWS
// events and Regulated Garbage are read-only here; they have their own pages
// (/aws, /garbage).

const REFRESH_MS = 60 * 1000
const CLOCK_MS = 15 * 1000

// A red, B green, C blue (same as the badges elsewhere).
const SHIFT_HEX = { A: '#ff4d4f', B: '#3ccf8e', C: BRAND_BLUE[400] }

const BG = '#05080f'
const PANEL = '#0d1320'
const BORDER = 'rgba(255,255,255,0.08)'
const MUTED = 'rgba(255,255,255,0.55)'

// Keep the screen awake where the browser allows it.
const useWakeLock = () => {
  useEffect(() => {
    let lock = null
    let cancelled = false
    const request = async () => {
      try {
        if ('wakeLock' in navigator && document.visibilityState === 'visible') {
          lock = await navigator.wakeLock.request('screen')
        }
      } catch {
        // Not supported or not allowed; the board still works.
      }
    }
    const onVisible = () => {
      if (!cancelled && document.visibilityState === 'visible') request()
    }
    request()
    document.addEventListener('visibilitychange', onVisible)
    return () => {
      cancelled = true
      document.removeEventListener('visibilitychange', onVisible)
      lock?.release?.().catch(() => {})
    }
  }, [])
}

const useNow = interval => {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), interval)
    return () => clearInterval(id)
  }, [interval])
  return now
}

// Time left in the tour, e.g. "9 Hours and 56 Minutes" (hours run past 24
// on a 48-hour shift). Rounded up so it never reads 0 while still on shift.
const plural = (n, word) => `${n} ${word}${n === 1 ? '' : 's'}`
const untilChange = (end, now) => {
  const minutes = Math.max(0, Math.ceil((end - now) / 60000))
  const h = Math.floor(minutes / 60)
  const m = minutes % 60
  return `${plural(h, 'Hour')} and ${plural(m, 'Minute')}`
}

const dueLabel = (date, now) => {
  const due = moment(date)
  const end = moment(due)
  // Tasks without a set time are stored as due at 23:59.
  const allDay = end.hours() === 23 && end.minutes() === 59
  if (due.isSame(now, 'day')) return allDay ? 'Today' : due.format('HH:mm')
  if (due.isSame(moment(now).subtract(1, 'day'), 'day'))
    return allDay ? 'Yesterday' : `Yest. ${due.format('HH:mm')}`
  return allDay ? due.format('ddd D MMM') : due.format('ddd D MMM HH:mm')
}

const Column = ({ accent, children, count, title }) => (
  <Box
    sx={{
      bgcolor: PANEL,
      border: `1px solid ${BORDER}`,
      borderTop: `4px solid ${accent}`,
      borderRadius: '16px',
      display: 'flex',
      flexDirection: 'column',
      minHeight: 0,
      overflow: 'hidden',
    }}
  >
    <Box
      sx={{
        alignItems: 'baseline',
        display: 'flex',
        justifyContent: 'space-between',
        px: 3,
        pt: 2.5,
        pb: 1.5,
      }}
    >
      <Typography
        sx={{
          color: '#fff',
          fontSize: 'clamp(1.1rem, 1.6vw, 1.7rem)',
          fontWeight: 700,
          letterSpacing: '0.04em',
          textTransform: 'uppercase',
        }}
      >
        {title}
      </Typography>
      <Typography
        sx={{
          color: accent,
          fontSize: 'clamp(1.6rem, 2.6vw, 2.8rem)',
          fontVariantNumeric: 'tabular-nums',
          fontWeight: 800,
          lineHeight: 1,
        }}
      >
        {count}
      </Typography>
    </Box>
    <Box sx={{ flex: 1, minHeight: 0, overflow: 'hidden', px: 1.5, pb: 1.5 }}>
      {children}
    </Box>
  </Box>
)

Column.propTypes = {
  accent: PropTypes.string,
  children: PropTypes.node,
  count: PropTypes.number,
  title: PropTypes.string,
}

// `done` strikes the name through; `dim` only greys it (upcoming tasks).
const Row = ({ dim, done, meta, metaColor, name }) => (
  <Box
    sx={{
      alignItems: 'center',
      borderBottom: `1px solid ${BORDER}`,
      display: 'flex',
      gap: 2,
      justifyContent: 'space-between',
      px: 1.5,
      py: 'clamp(0.5rem, 1.1vh, 1rem)',
      '&:last-of-type': { borderBottom: 'none' },
    }}
  >
    <Typography
      sx={{
        color: done || dim ? MUTED : '#fff',
        fontSize: 'clamp(1rem, 1.55vw, 1.65rem)',
        fontWeight: 600,
        lineHeight: 1.2,
        minWidth: 0,
        overflow: 'hidden',
        textDecoration: done ? 'line-through' : 'none',
        textDecorationColor: 'rgba(255,255,255,0.35)',
        textOverflow: 'ellipsis',
        whiteSpace: 'nowrap',
      }}
    >
      {name}
    </Typography>
    <Typography
      sx={{
        color: metaColor || MUTED,
        flexShrink: 0,
        fontSize: 'clamp(0.9rem, 1.25vw, 1.35rem)',
        fontVariantNumeric: 'tabular-nums',
        fontWeight: 600,
        textAlign: 'right',
      }}
    >
      {meta}
    </Typography>
  </Box>
)

Row.propTypes = {
  dim: PropTypes.bool,
  done: PropTypes.bool,
  meta: PropTypes.node,
  metaColor: PropTypes.string,
  name: PropTypes.string,
}

const Empty = ({ children }) => (
  <Typography
    sx={{
      color: MUTED,
      fontSize: 'clamp(1rem, 1.4vw, 1.5rem)',
      px: 1.5,
      py: 2,
    }}
  >
    {children}
  </Typography>
)

Empty.propTypes = { children: PropTypes.node }

// Title plus label/name rows, centered. Used on its own in a panel, or twice
// side by side for the two watch-time days. Rows with an onClick can be
// tapped to change who's assigned.
const CELL_GAP = 'clamp(4px, 0.45vw, 8px)'

const PanelBody = ({ icon, rows, title, titleColor = MUTED, wrap = false }) => {
  return (
    <Box sx={{ minWidth: 0 }}>
      <Typography
        startDecorator={icon}
        sx={{
          color: titleColor,
          justifyContent: 'center',
          fontSize: 'clamp(0.7rem, 0.85vw, 0.95rem)',
          fontWeight: 700,
          letterSpacing: '0.1em',
          mb: 0.5,
          textTransform: 'uppercase',
        }}
      >
        {title}
      </Typography>
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: 'auto minmax(0, auto)',
          justifyContent: 'center',
          rowGap: 0.25,
        }}
      >
        {rows.map(r => {
          // Watch rows: orange while running, struck through when over (same
          // look as the AWS panel).
          const active = r.status === 'active'
          const done = r.status === 'done'
          const statusSx = {
            ...(active && { color: ACCENT }),
            ...(done && {
              color: 'rgba(255,255,255,0.35)',
              textDecoration: 'line-through',
              textDecorationColor: 'rgba(255,255,255,0.45)',
            }),
          }
          return (
            // `display: contents` keeps both cells on the shared grid; the
            // hover rule still applies because :hover reaches ancestors.
            <Box
              key={r.key}
              data-testid={r.onClick ? `display-slot-${r.key}` : undefined}
              data-status={r.status}
              onClick={r.onClick}
              sx={{
                display: 'contents',
                ...(r.onClick && {
                  cursor: 'pointer',
                  '&:hover > *': { bgcolor: 'rgba(255,255,255,0.08)' },
                  '&:active > *': { bgcolor: 'rgba(255,255,255,0.14)' },
                }),
              }}
            >
              <Typography
                sx={{
                  borderRadius: '6px 0 0 6px',
                  color: MUTED,
                  fontSize: 'clamp(0.8rem, 1vw, 1.15rem)',
                  fontVariantNumeric: 'tabular-nums',
                  fontWeight: 600,
                  pl: CELL_GAP,
                  pr: CELL_GAP,
                  transition: 'background-color 120ms',
                  whiteSpace: 'nowrap',
                  ...statusSx,
                }}
              >
                {r.label}
              </Typography>
              <Typography
                role={r.onClick ? 'button' : undefined}
                tabIndex={r.onClick ? 0 : undefined}
                aria-label={r.onClick ? `Change ${r.label}` : undefined}
                onKeyDown={
                  r.onClick
                    ? e => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          r.onClick()
                        }
                      }
                    : undefined
                }
                sx={{
                  borderRadius: '0 6px 6px 0',
                  color: r.name ? '#fff' : 'rgba(255,255,255,0.3)',
                  fontSize: 'clamp(0.85rem, 1.1vw, 1.3rem)',
                  fontWeight: 700,
                  lineHeight: 1.25,
                  overflow: 'hidden',
                  pl: CELL_GAP,
                  pr: CELL_GAP,
                  textOverflow: 'ellipsis',
                  transition: 'background-color 120ms',
                  whiteSpace: wrap ? 'normal' : 'nowrap',
                  '&:focus-visible': {
                    outline: `2px solid ${ACCENT}`,
                    outlineOffset: -2,
                  },
                  ...statusSx,
                }}
              >
                {r.name || '—'}
              </Typography>
            </Box>
          )
        })}
      </Box>
    </Box>
  )
}

const panelRows = PropTypes.arrayOf(
  PropTypes.shape({
    key: PropTypes.string.isRequired,
    label: PropTypes.string.isRequired,
    name: PropTypes.string,
    onClick: PropTypes.func,
    status: PropTypes.oneOf(['active', 'done', 'upcoming']),
  }),
)

PanelBody.propTypes = {
  icon: PropTypes.node,
  rows: panelRows.isRequired,
  title: PropTypes.string.isRequired,
  titleColor: PropTypes.string,
  // Let long values (several people on one rig) wrap instead of cutting off.
  wrap: PropTypes.bool,
}

const panelSx = {
  bgcolor: PANEL,
  border: `1px solid ${BORDER}`,
  borderRadius: '14px',
  boxSizing: 'border-box',
  display: 'flex',
  height: '100%',
  minWidth: 0,
  px: 'clamp(10px, 1vw, 18px)',
  py: 'clamp(6px, 0.7vw, 12px)',
}

// One assignment panel (phones, rigs).
const AssignmentPanel = props => (
  <Box sx={{ ...panelSx, flexDirection: 'column', justifyContent: 'center' }}>
    <PanelBody {...props} />
  </Box>
)

AssignmentPanel.propTypes = PanelBody.propTypes

// Several PanelBody columns in one panel, e.g. Watch Day 1 | Watch Day 2.
const SplitPanel = ({ columns, testId }) => (
  <Box
    data-testid={testId}
    sx={{
      ...panelSx,
      alignItems: 'center',
      gap: 'clamp(12px, 2vw, 40px)',
      justifyContent: 'space-evenly',
    }}
  >
    {columns.map(col => (
      <PanelBody key={col.title} {...col} />
    ))}
  </Box>
)

SplitPanel.propTypes = {
  columns: PropTypes.arrayOf(PropTypes.object).isRequired,
  testId: PropTypes.string,
}

const WEATHER_ICONS = {
  clearNight: { Icon: NightsStay, color: '#c9d6ff' },
  cloud: { Icon: Cloud, color: '#cfd8e3' },
  fog: { Icon: Dehaze, color: '#b8c2cc' },
  partly: { Icon: FilterDrama, color: '#ffd666' },
  partlyNight: { Icon: FilterDrama, color: '#c9d6ff' },
  rain: { Icon: WaterDrop, color: BRAND_BLUE[300] },
  snow: { Icon: AcUnit, color: '#e6f4ff' },
  storm: { Icon: FlashOn, color: '#ffd666' },
  sun: { Icon: WbSunny, color: '#ffd666' },
  wind: { Icon: Air, color: '#cfd8e3' },
}

// One forecast row: label, icon, high/low with the short wording under it.
const WeatherDay = ({ day }) => {
  if (!day) return null
  const { Icon, color } =
    WEATHER_ICONS[conditionKind(day.short, day.isNight)] || WEATHER_ICONS.sun
  const temps =
    day.high != null && day.low != null
      ? `${day.high}° / ${day.low}°`
      : `${day.high ?? day.low ?? '—'}°`
  return (
    <Box
      sx={{
        alignItems: 'center',
        display: 'flex',
        gap: 'clamp(6px, 0.6vw, 12px)',
      }}
    >
      <Typography
        sx={{
          color: MUTED,
          flexShrink: 0,
          fontSize: 'clamp(0.65rem, 0.8vw, 0.9rem)',
          fontWeight: 700,
          letterSpacing: '0.08em',
          textTransform: 'uppercase',
          width: '6.8em',
        }}
      >
        {day.label}
      </Typography>
      <Icon
        sx={{ color, flexShrink: 0, fontSize: 'clamp(1.3rem, 2vw, 2.2rem)' }}
      />
      <Box sx={{ minWidth: 0 }}>
        <Typography
          sx={{
            color: '#fff',
            fontSize: 'clamp(0.95rem, 1.35vw, 1.55rem)',
            fontVariantNumeric: 'tabular-nums',
            fontWeight: 800,
            lineHeight: 1.1,
            whiteSpace: 'nowrap',
          }}
        >
          {temps}
        </Typography>
        <Typography
          title={day.short}
          sx={{
            color: MUTED,
            fontSize: 'clamp(0.65rem, 0.8vw, 0.9rem)',
            fontWeight: 600,
            // Wide enough for "Chance Showers And Thunderstorms"; anything
            // longer wraps onto a second line instead of being cut off.
            WebkitBoxOrient: 'vertical',
            WebkitLineClamp: 2,
            display: '-webkit-box',
            lineHeight: 1.25,
            maxWidth: 'clamp(180px, 17vw, 340px)',
            overflow: 'hidden',
            whiteSpace: 'normal',
          }}
        >
          {day.short}
          {day.pop >= 20 ? ` · ${day.pop}%` : ''}
        </Typography>
      </Box>
    </Box>
  )
}

WeatherDay.propTypes = {
  day: PropTypes.shape({
    high: PropTypes.number,
    isNight: PropTypes.bool,
    label: PropTypes.string,
    low: PropTypes.number,
    pop: PropTypes.number,
    short: PropTypes.string,
  }),
}

// Today / tomorrow forecast for Appleton International.
const WeatherWidget = () => {
  const { data: periods, isError } = useForecast()
  const { today, tomorrow } = todayTomorrow(periods)
  return (
    <Box
      data-testid='weather-widget'
      sx={{
        alignSelf: 'stretch',
        bgcolor: PANEL,
        border: `1px solid ${BORDER}`,
        borderRadius: '14px',
        boxSizing: 'border-box',
        display: 'flex',
        flexDirection: 'column',
        justifyContent: 'center',
        minWidth: 0,
        px: 'clamp(10px, 1vw, 18px)',
        py: 'clamp(6px, 0.7vw, 12px)',
      }}
    >
      {today || tomorrow ? (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            gap: 'clamp(6px, 0.8vw, 14px)',
          }}
        >
          <WeatherDay day={today} />
          <WeatherDay day={tomorrow} />
        </Box>
      ) : (
        <Typography sx={{ color: MUTED, fontWeight: 600 }}>
          {isError ? 'Weather unavailable' : 'Loading weather…'}
        </Typography>
      )}
    </Box>
  )
}

// Thin full-width line with the latest raw METAR from the airport.
const MetarStrip = () => {
  const { data: metar } = useMetar()
  if (!metar?.raw) return null
  const ageMin = metar.time
    ? Math.round((Date.now() - metar.time.getTime()) / 60000)
    : null
  return (
    <Box
      data-testid='metar-strip'
      sx={{
        alignItems: 'center',
        bgcolor: PANEL,
        border: `1px solid ${BORDER}`,
        borderRadius: '10px',
        display: 'flex',
        gap: 1.5,
        gridArea: 'metar',
        minWidth: 0,
        px: 'clamp(10px, 1vw, 18px)',
        py: 'clamp(4px, 0.45vw, 8px)',
      }}
    >
      <Typography
        sx={{
          color: ACCENT,
          flexShrink: 0,
          fontSize: 'clamp(0.7rem, 0.85vw, 0.95rem)',
          fontWeight: 800,
          letterSpacing: '0.1em',
        }}
      >
        {STATION} METAR
      </Typography>
      <Typography
        sx={{
          color: '#fff',
          flex: 1,
          fontFamily:
            'ui-monospace, SFMono-Regular, Menlo, Consolas, monospace',
          fontSize: 'clamp(0.8rem, 1vw, 1.15rem)',
          fontWeight: 600,
          minWidth: 0,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
          whiteSpace: 'nowrap',
        }}
      >
        {metar.raw}
      </Typography>
      {metar.tempF != null && (
        <Typography
          sx={{
            color: '#fff',
            flexShrink: 0,
            fontSize: 'clamp(0.75rem, 0.95vw, 1.05rem)',
            fontWeight: 700,
            whiteSpace: 'nowrap',
          }}
        >
          Now {metar.tempF}°F{metar.text ? ` · ${metar.text}` : ''}
        </Typography>
      )}
      {ageMin != null && (
        <Typography
          sx={{
            color: ageMin > 90 ? '#ff7875' : MUTED,
            flexShrink: 0,
            fontSize: 'clamp(0.7rem, 0.85vw, 0.95rem)',
            fontWeight: 600,
          }}
        >
          {ageMin < 1 ? 'just now' : `${ageMin} min ago`}
        </Typography>
      )}
    </Box>
  )
}

// Overdue / Due today / Done this shift. Off for now; flip
// SHOW_TASK_COLUMNS to bring them back.
const SHOW_TASK_COLUMNS = false

const TaskColumns = ({ bounds, membersById, now, shiftColor }) => {
  const queryClient = useQueryClient()
  const { data: choresData } = useChores(false)
  // Two days of history always covers the whole 48-hour shift.
  const { data: history } = useChoresHistory(3, true)

  // Pull fresh data every minute even when no live update arrives.
  useEffect(() => {
    const id = setInterval(() => {
      queryClient.invalidateQueries({ queryKey: ['chores'] })
      queryClient.invalidateQueries({ queryKey: ['choresHistory'] })
    }, REFRESH_MS)
    return () => clearInterval(id)
  }, [queryClient])

  const { dueToday, overdue, upNext } = useMemo(() => {
    const chores = (choresData?.res || []).filter(
      c => c.isActive !== false && c.nextDueDate,
    )
    const endOfToday = moment(now).endOf('day')
    const endOfTomorrow = moment(now).add(1, 'day').endOf('day')
    const sorted = [...chores].sort(
      (a, b) => new Date(a.nextDueDate) - new Date(b.nextDueDate),
    )
    return {
      overdue: sorted.filter(c => moment(c.nextDueDate).isBefore(now)),
      dueToday: sorted.filter(
        c =>
          !moment(c.nextDueDate).isBefore(now) &&
          moment(c.nextDueDate).isSameOrBefore(endOfToday),
      ),
      upNext: sorted.filter(
        c =>
          moment(c.nextDueDate).isAfter(endOfToday) &&
          moment(c.nextDueDate).isSameOrBefore(endOfTomorrow),
      ),
    }
  }, [choresData, now])

  const doneThisShift = useMemo(() => {
    if (!bounds) return []
    const names = new Map((choresData?.res || []).map(c => [c.id, c.name]))
    return (history || [])
      .filter(
        h =>
          h.status === 1 &&
          h.performedAt &&
          new Date(h.performedAt) >= bounds.start,
      )
      .sort((a, b) => new Date(b.performedAt) - new Date(a.performedAt))
      .map(h => ({
        id: h.id,
        name: names.get(h.choreId) || h.choreName || 'Task',
        by: membersById.get(h.completedBy) || '',
        at: moment(h.performedAt).format('HH:mm'),
      }))
  }, [history, bounds, choresData, membersById])

  return (
    <Box
      sx={{
        display: 'grid',
        gap: 'clamp(12px, 1.4vw, 24px)',
        gridTemplateColumns: {
          xs: '1fr',
          md: 'repeat(3, minmax(0, 1fr))',
        },
        minHeight: 0,
      }}
    >
      <Column title='Overdue' count={overdue.length} accent='#ff4d4f'>
        {overdue.length === 0 ? (
          <Empty>Nothing overdue.</Empty>
        ) : (
          overdue.map(c => (
            <Row
              key={c.id}
              name={c.name}
              meta={dueLabel(c.nextDueDate, now)}
              metaColor='#ff7875'
            />
          ))
        )}
      </Column>

      <Column
        title='Due today'
        count={dueToday.length}
        accent={BRAND_BLUE[400]}
      >
        {dueToday.length === 0 ? (
          <Empty>All of today&apos;s tasks are done.</Empty>
        ) : (
          dueToday.map(c => (
            <Row
              key={c.id}
              name={c.name}
              meta={
                c.status === 1 ? 'In progress' : dueLabel(c.nextDueDate, now)
              }
              metaColor={c.status === 1 ? ACCENT : undefined}
            />
          ))
        )}
        {upNext.length > 0 && (
          <>
            <Typography
              sx={{
                color: MUTED,
                fontSize: 'clamp(0.85rem, 1.1vw, 1.15rem)',
                fontWeight: 700,
                letterSpacing: '0.06em',
                px: 1.5,
                pt: 2,
                pb: 0.5,
                textTransform: 'uppercase',
              }}
            >
              Tomorrow
            </Typography>
            {upNext.map(c => (
              <Row
                key={c.id}
                name={c.name}
                meta={dueLabel(c.nextDueDate, now)}
                dim
              />
            ))}
          </>
        )}
      </Column>

      <Column
        title='Done this shift'
        count={doneThisShift.length}
        accent={shiftColor}
      >
        {doneThisShift.length === 0 ? (
          <Empty>Nothing checked off yet this shift.</Empty>
        ) : (
          doneThisShift.map(h => (
            <Row
              key={h.id}
              name={h.name}
              meta={h.by ? `${h.by} · ${h.at}` : h.at}
              done
            />
          ))
        )}
      </Column>
    </Box>
  )
}

TaskColumns.propTypes = {
  bounds: PropTypes.shape({
    end: PropTypes.instanceOf(Date),
    start: PropTypes.instanceOf(Date),
  }),
  membersById: PropTypes.instanceOf(Map).isRequired,
  now: PropTypes.instanceOf(Date).isRequired,
  shiftColor: PropTypes.string.isRequired,
}

// Small uppercase panel heading, matching the phones / watch / rig panels.
const PanelTitle = ({ children, icon }) => (
  <Typography
    startDecorator={icon}
    sx={{
      color: MUTED,
      fontSize: 'clamp(0.7rem, 0.85vw, 0.95rem)',
      fontWeight: 700,
      justifyContent: 'center',
      letterSpacing: '0.1em',
      mb: 0.75,
      textTransform: 'uppercase',
    }}
  >
    {children}
  </Typography>
)

PanelTitle.propTypes = { children: PropTypes.node, icon: PropTypes.node }

const LABEL_FONT = 'clamp(0.8rem, 1vw, 1.15rem)'
const VALUE_FONT = 'clamp(0.85rem, 1.1vw, 1.3rem)'

// A tappable cell on the board (dinner cooks / description).
const TapCell = ({ children, empty, label, onClick, testId, wrap }) => (
  <Typography
    data-testid={testId}
    role='button'
    tabIndex={0}
    aria-label={label}
    onClick={onClick}
    onKeyDown={e => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault()
        onClick()
      }
    }}
    sx={{
      borderRadius: '6px',
      color: empty ? 'rgba(255,255,255,0.3)' : '#fff',
      cursor: 'pointer',
      fontSize: VALUE_FONT,
      fontWeight: wrap ? 600 : 700,
      lineHeight: 1.25,
      minWidth: 0,
      overflow: 'hidden',
      px: CELL_GAP,
      py: '2px',
      transition: 'background-color 120ms',
      ...(wrap
        ? {
            WebkitBoxOrient: 'vertical',
            WebkitLineClamp: 2,
            display: '-webkit-box',
            whiteSpace: 'normal',
          }
        : { textOverflow: 'ellipsis', whiteSpace: 'nowrap' }),
      '&:hover': { bgcolor: 'rgba(255,255,255,0.08)' },
      '&:active': { bgcolor: 'rgba(255,255,255,0.14)' },
      '&:focus-visible': { outline: `2px solid ${ACCENT}`, outlineOffset: -2 },
    }}
  >
    {children}
  </Typography>
)

TapCell.propTypes = {
  children: PropTypes.node,
  empty: PropTypes.bool,
  label: PropTypes.string.isRequired,
  onClick: PropTypes.func.isRequired,
  testId: PropTypes.string,
  wrap: PropTypes.bool,
}

// Crew Officer (one person, left) beside the phone list (right). Tapping the
// officer opens a one-person picker; they take the Captain's phone back at
// 07:00 on Day 2.
const OfficerPhonesPanel = ({ officer, onOfficer, phoneRows }) => (
  <Box
    data-testid='display-phones'
    sx={{
      ...panelSx,
      alignItems: 'center',
      gap: 'clamp(10px, 1.6vw, 32px)',
      justifyContent: 'space-evenly',
    }}
  >
    <Box sx={{ minWidth: 0, textAlign: 'center' }}>
      <PanelTitle icon={<MilitaryTech sx={{ fontSize: '1.1em' }} />}>
        Crew Officer
      </PanelTitle>
      <TapCell
        empty={!officer}
        label='Change crew officer'
        onClick={onOfficer}
        testId='display-slot-officer'
      >
        {officer || '—'}
      </TapCell>
    </Box>
    <PanelBody
      icon={<PhoneInTalk sx={{ fontSize: '1.1em' }} />}
      rows={phoneRows}
      title='Phones'
      wrap
    />
  </Box>
)

OfficerPhonesPanel.propTypes = {
  officer: PropTypes.string,
  onOfficer: PropTypes.func.isRequired,
  phoneRows: panelRows.isRequired,
}

// Small muted heading over a column of the Dinner grid.
const ColumnHeading = ({ children }) => (
  <Typography
    sx={{
      color: MUTED,
      fontSize: 'clamp(0.65rem, 0.75vw, 0.85rem)',
      fontWeight: 700,
      letterSpacing: '0.1em',
      mb: '-2px',
      px: CELL_GAP,
      textTransform: 'uppercase',
      whiteSpace: 'nowrap',
    }}
  >
    {children}
  </Typography>
)

ColumnHeading.propTypes = { children: PropTypes.node }

// Dinner: Day 1 → who's cooking → what's for dinner, then the same for Day
// 2. Both can be changed by tapping (same data as Shift Info).
const DinnerPanel = ({ membersById, onCooks, onNote, shiftDay, slots }) => (
  <Box
    data-testid='display-dinner'
    sx={{ ...panelSx, flexDirection: 'column' }}
  >
    <PanelTitle icon={<RestaurantMenu sx={{ fontSize: '1.1em' }} />}>
      Dinner
    </PanelTitle>
    <Box
      sx={{
        alignItems: 'center',
        columnGap: 'clamp(8px, 1vw, 18px)',
        display: 'grid',
        gridTemplateColumns: 'auto minmax(0, 0.8fr) minmax(0, 1.4fr)',
        rowGap: 'clamp(4px, 0.6vw, 10px)',
      }}
    >
      {/* Column headings over the cooks and the description. */}
      <Box />
      <ColumnHeading>Chef</ColumnHeading>
      <ColumnHeading>What&apos;s the Dish?</ColumnHeading>
      {SHIFT_DAYS.map(day => {
        const cooks = pairMembers(slots, dinnerPrefix(day))
          .map(id => membersById.get(id) || 'Former member')
          .join(', ')
        const note = slots[dinnerNoteSlot(day)] || ''
        return (
          <Box key={day} sx={{ display: 'contents' }}>
            <Typography
              sx={{
                color: day === shiftDay ? '#fff' : MUTED,
                fontSize: LABEL_FONT,
                fontWeight: 700,
                letterSpacing: '0.04em',
                textTransform: 'uppercase',
                whiteSpace: 'nowrap',
              }}
            >
              Day {day}
            </Typography>
            <TapCell
              empty={!cooks}
              label={`Change Day ${day} dinner cooks`}
              onClick={() => onCooks(day)}
              testId={`display-dinner-${day}-cooks`}
            >
              {cooks || '—'}
            </TapCell>
            <TapCell
              empty={!note}
              label={`Change Day ${day} dinner description`}
              onClick={() => onNote(day)}
              testId={`display-dinner-${day}-note`}
              wrap
            >
              {note || "Tap to add what's for dinner"}
            </TapCell>
          </Box>
        )
      })}
    </Box>
  </Box>
)

DinnerPanel.propTypes = {
  membersById: PropTypes.instanceOf(Map).isRequired,
  onCooks: PropTypes.func.isRequired,
  onNote: PropTypes.func.isRequired,
  shiftDay: PropTypes.number,
  slots: PropTypes.object.isRequired,
}

// One line of an events panel (AWS, Regulated Garbage): title | time | extra.
// Finished ones are struck through; the running one is highlighted.
const EventLine = ({ extra, status, testId, time, title }) => {
  const done = status === 'done'
  const cell = {
    color: done
      ? 'rgba(255,255,255,0.35)'
      : status === 'active'
        ? ACCENT
        : '#fff',
    fontVariantNumeric: 'tabular-nums',
    lineHeight: 1.3,
    textDecoration: done ? 'line-through' : 'none',
    textDecorationColor: 'rgba(255,255,255,0.45)',
    whiteSpace: 'nowrap',
  }
  return (
    <Box data-testid={testId} data-status={status} sx={{ display: 'contents' }}>
      <Typography
        sx={{
          ...cell,
          fontSize: VALUE_FONT,
          fontWeight: 700,
          overflow: 'hidden',
          textOverflow: 'ellipsis',
        }}
      >
        {title}
      </Typography>
      <Typography sx={{ ...cell, fontSize: VALUE_FONT, fontWeight: 700 }}>
        {time}
      </Typography>
      <Typography
        sx={{
          ...cell,
          color: done ? 'rgba(255,255,255,0.35)' : MUTED,
          fontSize: LABEL_FONT,
          fontWeight: 600,
          textAlign: 'right',
        }}
      >
        {extra}
      </Typography>
    </Box>
  )
}

EventLine.propTypes = {
  extra: PropTypes.string,
  status: PropTypes.string.isRequired,
  testId: PropTypes.string.isRequired,
  time: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
}

// AWS events in this 48-hour tour, read-only (added and deleted on the AWS
// page). Finished ones are struck through; the running one is highlighted.
// Events for other crews' tours don't show until that tour starts.
const AwsLine = ({ event, label, now }) => {
  const status = awsStatus(event, now)
  return (
    <EventLine
      status={status}
      testId={`display-aws-${event.id}`}
      time={`${fmtAwsTime(event.start)}–${fmtAwsTime(event.end)}`}
      title={label(event.door)}
      extra={status === 'active' ? 'NOW' : fmtDuration(event.end - event.start)}
    />
  )
}

AwsLine.propTypes = {
  event: PropTypes.object.isRequired,
  label: PropTypes.func.isRequired,
  now: PropTypes.instanceOf(Date).isRequired,
}

// A panel of this shift's events in two columns, Day 1 | Day 2. `none` is
// the line shown when there's nothing left.
const EventsPanel = ({ days, icon, none, shiftDay, testId, title }) => {
  const any = days.some(lines => lines.length > 0)
  return (
    <Box data-testid={testId} sx={{ ...panelSx, flexDirection: 'column' }}>
      <PanelTitle icon={icon}>{title}</PanelTitle>
      {any && (
        <Box
          sx={{
            display: 'grid',
            gap: 'clamp(12px, 2vw, 40px)',
            gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
          }}
        >
          {SHIFT_DAYS.map((day, i) => (
            <Box key={day} sx={{ minWidth: 0 }}>
              <Typography
                sx={{
                  color: day === shiftDay ? '#fff' : MUTED,
                  fontSize: 'clamp(0.65rem, 0.8vw, 0.9rem)',
                  fontWeight: 700,
                  letterSpacing: '0.1em',
                  mb: 0.25,
                  textAlign: 'center',
                  textTransform: 'uppercase',
                }}
              >
                Day {day}
              </Typography>
              {days[i].length ? (
                <Box
                  sx={{
                    columnGap: 'clamp(8px, 1vw, 16px)',
                    display: 'grid',
                    gridTemplateColumns: 'minmax(0, auto) auto auto',
                    justifyContent: 'center',
                    rowGap: 0.25,
                  }}
                >
                  {days[i]}
                </Box>
              ) : (
                <Typography
                  sx={{
                    color: 'rgba(255,255,255,0.3)',
                    fontWeight: 700,
                    textAlign: 'center',
                  }}
                >
                  —
                </Typography>
              )}
            </Box>
          ))}
        </Box>
      )}
      {none && (
        <Typography
          data-testid={`${testId}-none`}
          sx={{
            color: MUTED,
            fontSize: VALUE_FONT,
            fontWeight: 700,
            mt: any ? 1 : 0,
            textAlign: 'center',
          }}
        >
          {none}
        </Typography>
      )}
    </Box>
  )
}

EventsPanel.propTypes = {
  days: PropTypes.array.isRequired,
  icon: PropTypes.node,
  none: PropTypes.string,
  shiftDay: PropTypes.number,
  testId: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
}

const AwsPanel = ({ bounds, now, shiftDay }) => {
  const { data: events, isError } = useAwsEvents()
  const label = useDoorLabel()
  const inTour = useMemo(() => eventsInTour(events, bounds), [events, bounds])
  const line = e => <AwsLine key={e.id} event={e} label={label} now={now} />
  return (
    <EventsPanel
      days={SHIFT_DAYS.map(day =>
        inTour.filter(e => e.shiftDay === day).map(line),
      )}
      icon={<MeetingRoom sx={{ fontSize: '1.1em' }} />}
      none={
        inTour.some(e => awsStatus(e, now) !== 'done')
          ? null
          : isError && !events
            ? 'AWS unavailable'
            : 'No Events this shift'
      }
      shiftDay={shiftDay}
      testId='display-aws'
      title='AWS'
    />
  )
}

AwsPanel.propTypes = {
  bounds: PropTypes.shape({
    end: PropTypes.instanceOf(Date),
    start: PropTypes.instanceOf(Date),
  }),
  now: PropTypes.instanceOf(Date).isRequired,
  shiftDay: PropTypes.number,
}

// Regulated Garbage arriving this shift, read-only. Ones still open from the
// last shift show under Day 1 until they're done.
const GarbagePanel = ({ bounds, now, shiftDay }) => {
  const { data, isError } = useGarbage()
  const { carried, days } = groupArrivals(data?.arrivals, bounds)
  const byDay = [[...carried, ...days[0]], days[1]]
  const line = a => {
    const status = garbageStatus(a, now)
    return (
      <EventLine
        key={a.id}
        status={status}
        testId={`display-garbage-${a.id}`}
        time={fmtAwsTime(a.arrival)}
        title={a.origin}
        extra={status === 'active' ? 'ARRIVED' : ''}
      />
    )
  }
  return (
    <EventsPanel
      days={byDay.map(list => list.map(line))}
      icon={<DeleteSweep sx={{ fontSize: '1.1em' }} />}
      none={
        byDay.flat().some(a => garbageStatus(a, now) !== 'done')
          ? null
          : isError && !data
            ? 'Regulated Garbage unavailable'
            : 'None this shift'
      }
      shiftDay={shiftDay}
      testId='display-garbage'
      title='Regulated Garbage'
    />
  )
}

GarbagePanel.propTypes = AwsPanel.propTypes

// WisDOT 511WI's own winter map colors, lightened for the dark board (their
// "travel not advised" is black, so that one is red here).
const WINTER_HEX = {
  'completely covered': '#ff8ad8',
  'partially covered': '#69b1ff',
  'travel not advised': '#ff7875',
}

// Incidents, full closures and bad winter roads near the airport. Only on
// the board when there's something to report. WisDOT's agreement: their
// wording is shown word for word, with credit to them on the panel.
const RoadsPanel = ({ now }) => {
  const { data } = useRoadAlerts()
  const show = roadsToShow(data)
  if (!show) return null
  const age = roadsAge(data, now)
  const label = { fontSize: LABEL_FONT, fontWeight: 800 }
  return (
    <Box
      data-testid='display-roads'
      sx={{
        ...panelSx,
        borderColor: 'rgba(255,120,117,0.45)',
        flexDirection: 'column',
        gap: 0.75,
      }}
    >
      <PanelTitle icon={<CarCrash sx={{ fontSize: '1.1em' }} />}>
        Roads
      </PanelTitle>
      <Typography
        data-testid='display-roads-credit'
        sx={{
          color: MUTED,
          fontSize: 'clamp(0.65rem, 0.75vw, 0.85rem)',
          mt: -0.75,
          textAlign: 'center',
        }}
      >
        Data: WisDOT / 511WI (511wi.gov). © Wisconsin Department of
        Transportation.
        {age != null && ` Checked ${age < 1 ? 'just now' : `${age} min ago`}.`}
      </Typography>
      {show.conditions.map(c => (
        <Typography
          key={c.condition}
          data-testid='display-road-winter'
          sx={{ color: '#fff', fontSize: VALUE_FONT, fontWeight: 700 }}
        >
          <Box
            component='span'
            sx={{
              ...label,
              color: WINTER_HEX[c.condition.toLowerCase()] || ACCENT,
              mr: 1,
            }}
          >
            {c.condition}
          </Box>
          {c.roads.join(', ')}
        </Typography>
      ))}
      {show.events.map(e => (
        <Box key={e.id} data-testid='display-road-event'>
          <Typography sx={{ ...label, color: '#ff7875' }}>
            {eventLabel(e)}
            <Box component='span' sx={{ color: '#fff', mx: 1 }}>
              {eventRoad(e)}
            </Box>
            <Box component='span' sx={{ color: MUTED, fontWeight: 600 }}>
              {e.miles.toFixed(1)} mi
            </Box>
          </Typography>
          <Typography
            sx={{ color: '#fff', fontSize: LABEL_FONT, lineHeight: 1.3 }}
          >
            {e.description}
          </Typography>
        </Box>
      ))}
      {show.more > 0 && (
        <Typography
          data-testid='display-roads-more'
          sx={{ color: MUTED, fontSize: LABEL_FONT, fontWeight: 700 }}
        >
          +{show.more} more on 511wi.gov
        </Typography>
      )}
      {show.notice && (
        <Typography
          data-testid='display-roads-notice'
          sx={{ ...label, color: ACCENT }}
        >
          {show.notice}
        </Typography>
      )}
    </Box>
  )
}

RoadsPanel.propTypes = { now: PropTypes.instanceOf(Date).isRequired }

// Areas the shift on duty still has to inspect this month, read-only. Leaves
// the board once they're all done.
const ExtinguishersPanel = ({ shift }) => {
  const { data } = useExtinguishers()
  const left = areasLeft(data?.res, shift)
  if (!left.length) return null
  return (
    <Box
      data-testid='display-extinguishers'
      sx={{ ...panelSx, flexDirection: 'column' }}
    >
      <PanelTitle icon={<FireExtinguisher sx={{ fontSize: '1.1em' }} />}>
        Fire Extinguishers
      </PanelTitle>
      <Typography
        sx={{
          color: MUTED,
          fontSize: LABEL_FONT,
          fontWeight: 700,
          textAlign: 'center',
        }}
      >
        <Box component='span' sx={{ color: SHIFT_HEX[shift] }}>
          {shift} Shift
        </Box>
        {` · ${left.length} left for ${monthLabel(data.month)}`}
      </Typography>
      <Typography
        sx={{
          color: '#fff',
          fontSize: VALUE_FONT,
          fontWeight: 700,
          lineHeight: 1.4,
          textAlign: 'center',
        }}
      >
        {left.map(a => a.name).join(' · ')}
      </Typography>
    </Box>
  )
}

ExtinguishersPanel.propTypes = { shift: PropTypes.string }

const WallDisplay = () => {
  useWakeLock()
  const navigate = useNavigate()
  const now = useNow(CLOCK_MS)
  const { data: membersData } = useCircleMembers()

  const shift = shiftAt(now)
  const shiftDay = shiftDayAt(now)
  const bounds = shiftBoundsAt(now)
  // Fire Extinguishers moves to the other column when Roads is up, so a long
  // list isn't pushed off the bottom.
  const { data: roadAlerts } = useRoadAlerts()
  const roadsShown = Boolean(roadsToShow(roadAlerts))

  const membersById = useMemo(() => {
    const map = new Map()
    ;(membersData?.res || []).forEach(m => map.set(m.userId, m.displayName))
    return map
  }, [membersData])

  // Phone holders, watch times and rigs (shared with Shift Info). Tapping a
  // row opens the same picker Shift Info uses and saves to the same place.
  const {
    error: pickError,
    nameFor: slotName,
    noteEditor,
    openNote,
    openPicker,
    picker,
    slots,
  } = useShiftPicker(tourAt(now), { dark: true })
  const phoneRows = PHONES.map(p => ({
    key: p.slot,
    label: p.short,
    name: slotName(p.slot),
    onClick: () => openPicker({ slot: p.slot, title: `${p.label} phone` }),
  }))
  const rigRows = COMPANIES.map(co => ({
    key: co.slot,
    label: co.short,
    name:
      rigMembers(slots, co)
        .map(id => membersById.get(id) || 'Former member')
        .join(', ') || null,
    onClick: () =>
      openPicker({
        hint: 'Tap everyone on this rig. People can be on more than one rig.',
        prefix: co.slot,
        title: co.label,
      }),
  }))
  const watchColumns = SHIFT_DAYS.map(day => ({
    icon: <Visibility sx={{ fontSize: '1.1em' }} />,
    rows: SLEEP_BLOCKS.map(b => ({
      key: `sleep-${day}-${b.index}`,
      label: b.label,
      name: slotName(sleepSlot(day, b.index)),
      // Orange while the watch is on, struck through once it's over.
      status: watchStatus(bounds?.start, day, b, now),
      onClick: () =>
        openPicker({
          slot: sleepSlot(day, b.index),
          title: `Day ${day} watch ${b.label}`,
        }),
    })),
    title: `Watch · Day ${day}`,
    // The current shift day's title stands out.
    titleColor: day === shiftDay ? '#fff' : MUTED,
    wrap: true,
  }))

  const shiftColor = SHIFT_HEX[shift] || ACCENT

  return (
    <Box
      sx={{
        bgcolor: BG,
        color: '#fff',
        display: 'grid',
        gap: 'clamp(12px, 1.4vw, 24px)',
        gridTemplateRows: 'auto 1fr',
        height: '100dvh',
        inset: 0,
        overflow: 'hidden',
        p: 'clamp(12px, 1.6vw, 32px)',
        position: 'fixed',
        zIndex: 1300,
      }}
    >
      {/* Header */}
      <Box
        sx={{
          alignItems: 'center',
          display: 'grid',
          gap: 'clamp(10px, 1.2vw, 20px)',
          // home+weather | clock | shift, then the METAR line, then the
          // phones / watch / rigs panels.
          gridTemplateAreas: `"brand clock shift" "metar metar metar" "panels panels panels"`,
          gridTemplateColumns: 'minmax(0, 1fr) auto minmax(0, 1fr)',
        }}
      >
        <Box
          sx={{
            alignItems: 'center',
            alignSelf: 'stretch',
            display: 'flex',
            gap: 1.5,
            gridArea: 'brand',
            minWidth: 0,
          }}
        >
          {/* Touchscreens have no back button, so give them a way out. */}
          <IconButton
            aria-label='Back to tasks'
            onClick={() => navigate('/')}
            variant='soft'
            sx={{
              '--IconButton-size': 'clamp(44px, 3.6vw, 64px)',
              bgcolor: 'rgba(255,255,255,0.08)',
              borderRadius: '14px',
              color: '#fff',
              '&:hover': { bgcolor: 'rgba(255,255,255,0.16)' },
            }}
          >
            <HomeRounded sx={{ fontSize: 'clamp(24px, 2vw, 36px)' }} />
          </IconButton>
          <WeatherWidget />
        </Box>

        {/* Date on top, then local | Zulu. */}
        <Box
          data-testid='display-clock'
          sx={{ gridArea: 'clock', textAlign: 'center' }}
        >
          <Typography
            sx={{
              color: MUTED,
              fontSize: 'clamp(0.9rem, 1.3vw, 1.4rem)',
              fontWeight: 700,
              letterSpacing: '0.06em',
              mb: 0.5,
              textTransform: 'uppercase',
              whiteSpace: 'nowrap',
            }}
          >
            {moment(now).format('ddd, MMMM D')}
          </Typography>
          <Typography
            sx={{
              color: '#fff',
              fontSize: 'clamp(1.9rem, 3.6vw, 4.2rem)',
              fontVariantNumeric: 'tabular-nums',
              fontWeight: 800,
              letterSpacing: '-0.02em',
              lineHeight: 1,
              whiteSpace: 'nowrap',
            }}
          >
            {moment(now).format('HH:mm')}
            <Box
              component='span'
              sx={{
                color: 'rgba(255,255,255,0.3)',
                fontWeight: 300,
                mx: '0.3em',
              }}
            >
              |
            </Box>
            {moment(now).utc().format('HH:mm')}
            <Box
              component='span'
              sx={{
                color: MUTED,
                fontSize: '0.45em',
                fontWeight: 700,
                ml: '0.15em',
              }}
            >
              Z
            </Box>
          </Typography>
        </Box>

        {/* Moon phase, then the shift chip + time to shift change. */}
        <Box
          sx={{
            alignItems: 'center',
            display: 'flex',
            gap: 'clamp(16px, 2.4vw, 48px)',
            gridArea: 'shift',
            justifySelf: 'end',
            textAlign: 'right',
          }}
        >
          <MoonPhase now={now} />
          <Box>
            {shift && (
              <>
                <Chip
                  variant='solid'
                  sx={{
                    bgcolor: shiftColor,
                    color: '#05080f',
                    fontSize: 'clamp(1.1rem, 1.9vw, 2.1rem)',
                    fontWeight: 800,
                    letterSpacing: '0.04em',
                    px: 2,
                    py: 0.75,
                  }}
                >
                  {shift} SHIFT · DAY {shiftDay}
                </Chip>
                {bounds && (
                  <Typography
                    sx={{
                      color: MUTED,
                      fontSize: 'clamp(0.85rem, 1.15vw, 1.25rem)',
                      fontWeight: 600,
                      lineHeight: 1.3,
                      mt: 0.75,
                    }}
                  >
                    {untilChange(bounds.end, now)}
                    <br />
                    until shift change
                  </Typography>
                )}
              </>
            )}
          </Box>
        </Box>

        <MetarStrip />

        {/* Phones, watch times and rigs in their own row under the METAR. */}
        <Box
          sx={{
            display: 'grid',
            gap: 'clamp(10px, 1.2vw, 20px)',
            gridArea: 'panels',
            gridTemplateColumns: 'repeat(3, minmax(0, 1fr))',
          }}
        >
          <Box sx={{ minWidth: 0 }}>
            <OfficerPhonesPanel
              officer={slotName(OFFICER_SLOT)}
              phoneRows={phoneRows}
              onOfficer={() =>
                openPicker({
                  hint: OFFICER_HINT,
                  slot: OFFICER_SLOT,
                  title: 'Crew Officer',
                })
              }
            />
          </Box>

          <Box sx={{ minWidth: 0 }}>
            <SplitPanel columns={watchColumns} testId='display-watch' />
          </Box>

          <Box sx={{ minWidth: 0 }}>
            <AssignmentPanel
              icon={<LocalFireDepartment sx={{ fontSize: '1.1em' }} />}
              rows={rigRows}
              title='Rig Assignments'
              wrap
            />
          </Box>
        </Box>
      </Box>

      {/* Task columns are switched off for now (SHOW_TASK_COLUMNS); their
          row holds the Dinner, AWS and Regulated Garbage panels instead. */}
      {SHOW_TASK_COLUMNS ? (
        <TaskColumns
          bounds={bounds}
          membersById={membersById}
          now={now}
          shiftColor={shiftColor}
        />
      ) : (
        // Dinner over Roads (when there's something to report) and Fire
        // Extinguishers (until this shift's are done) | AWS over Regulated
        // Garbage, sized to their contents; any room left below
        // stays blank.
        <Box
          sx={{
            alignContent: 'start',
            display: 'grid',
            gap: 'clamp(10px, 1.2vw, 20px)',
            gridTemplateColumns: { xs: '1fr', md: 'repeat(2, minmax(0, 1fr))' },
            minHeight: 0,
            overflow: 'hidden',
          }}
        >
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 'clamp(10px, 1.2vw, 20px)',
              minWidth: 0,
            }}
          >
            <DinnerPanel
              membersById={membersById}
              shiftDay={shiftDay}
              slots={slots}
              onCooks={day =>
                openPicker({
                  hint: 'Tap everyone cooking. Pick as many as you need.',
                  prefix: dinnerPrefix(day),
                  title: `Day ${day} dinner`,
                })
              }
              onNote={day =>
                openNote({
                  slot: dinnerNoteSlot(day),
                  title: `Day ${day} dinner`,
                })
              }
            />
            <RoadsPanel now={now} />
            {!roadsShown && <ExtinguishersPanel shift={shift} />}
          </Box>
          <Box
            sx={{
              display: 'flex',
              flexDirection: 'column',
              gap: 'clamp(10px, 1.2vw, 20px)',
              minWidth: 0,
            }}
          >
            <AwsPanel bounds={bounds} now={now} shiftDay={shiftDay} />
            <GarbagePanel bounds={bounds} now={now} shiftDay={shiftDay} />
            {roadsShown && <ExtinguishersPanel shift={shift} />}
          </Box>
        </Box>
      )}

      {picker}
      {noteEditor}
      {pickError && (
        <Typography
          role='alert'
          sx={{
            bgcolor: '#2a0f12',
            border: '1px solid #ff4d4f',
            borderRadius: '10px',
            bottom: 'clamp(12px, 1.6vw, 32px)',
            color: '#ff7875',
            fontWeight: 700,
            left: '50%',
            position: 'fixed',
            px: 2,
            py: 1,
            transform: 'translateX(-50%)',
          }}
        >
          {pickError}
        </Typography>
      )}
    </Box>
  )
}

export default WallDisplay
