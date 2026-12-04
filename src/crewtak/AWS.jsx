import {
  Add,
  Close,
  DeleteOutline,
  MeetingRoomOutlined,
  SettingsOutlined,
  WarningAmberRounded,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Chip,
  Container,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControl,
  FormLabel,
  IconButton,
  Input,
  Modal,
  ModalDialog,
  Option,
  Select,
  Sheet,
  Typography,
} from '@mui/joy'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import moment from 'moment'
import PropTypes from 'prop-types'
import { useEffect, useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'

import {
  AWS_QUERY_KEY,
  awsStatus,
  blankRow,
  createAwsEvents,
  deleteAwsEvent,
  doorLabel,
  eventsInTour,
  fmtAwsTime,
  fmtDuration,
  MAX_AWS_ROWS,
  parseHHMM,
  pickableDoors,
  rowError,
  rowSpan,
  useAwsEvents,
  useAwsSettings,
  useDoorLabel,
  windowProblems,
} from './aws'
import { SHIFT_COLORS, shiftAt, shiftBoundsAt, shiftDayAt } from './shifts'

// AWS module: add and delete AWS events (one door, a start and an end time).
// The add form takes several rows at once (Date, Start, End, Door). Events
// outside the earliest-start / latest-end window from AWS settings need a
// confirm before they're saved. The wall display shows this shift's events
// read-only. Completed events clear out at shift change. Separate from tasks.
// Admins get a gear → AWS settings (/aws/settings).

const useClock = () => {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30 * 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

const shiftLabel = date => {
  const s = shiftAt(date)
  return s ? `${s} Shift · Day ${shiftDayAt(date)}` : ''
}

const fmtSpan = span =>
  `${moment(span.start).format('ddd D MMM HHmm')} – ${moment(span.end).format(
    span.overnight ? 'ddd D MMM HHmm' : 'HHmm',
  )}`

// Labels show on the first row only on wider screens (they line up as column
// headings); on phones every row keeps them.
const labelSx = first => ({
  display: { xs: 'block', sm: first ? 'block' : 'none' },
})

// One row of the add form: Date | Start | End | Door | Duration | ✕.
const AddRow = ({
  doors,
  first,
  index,
  onChange,
  onRemove,
  row,
  settings,
  showErrors,
}) => {
  const span = rowSpan(row)
  const startBad = row.startText.trim() !== '' && !parseHHMM(row.startText)
  const endBad = row.endText.trim() !== '' && !parseHHMM(row.endText)
  const problems = windowProblems(span, settings)
  const n = index + 1

  const timeInput = (label, key, bad) => (
    <FormControl error={bad || (showErrors && !span)}>
      <FormLabel sx={labelSx(first)}>{label}</FormLabel>
      <Input
        aria-label={`${label} time${first ? '' : `, row ${n}`}`}
        placeholder='1615'
        value={row[key]}
        onChange={e =>
          onChange({
            [key]: e.target.value.replace(/[^\d:]/g, '').slice(0, 5),
          })
        }
        slotProps={{ input: { inputMode: 'numeric', maxLength: 5 } }}
        sx={{ fontVariantNumeric: 'tabular-nums' }}
      />
    </FormControl>
  )

  return (
    <Box data-testid={`aws-row-${n}`} sx={{ mb: 1.5 }}>
      <Box
        sx={{
          alignItems: 'end',
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: {
            xs: '1fr 1fr',
            sm: '170px 100px 100px minmax(150px, 1fr) 80px 36px',
          },
        }}
      >
        <FormControl sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' } }}>
          <FormLabel sx={labelSx(first)}>Date</FormLabel>
          <Input
            aria-label={`Date${first ? '' : `, row ${n}`}`}
            type='date'
            value={row.date}
            onChange={e => onChange({ date: e.target.value })}
          />
        </FormControl>
        {timeInput('Start', 'startText', startBad)}
        {timeInput('End', 'endText', endBad)}
        <FormControl
          error={showErrors && !row.door}
          sx={{ gridColumn: { xs: '1 / -1', sm: 'auto' }, minWidth: 0 }}
        >
          <FormLabel sx={labelSx(first)}>Door</FormLabel>
          <Select
            aria-label={`Door${first ? '' : `, row ${n}`}`}
            placeholder='Pick a door'
            value={row.door}
            onChange={(_e, v) => onChange({ door: v })}
          >
            {doors.map(d => (
              <Option key={d.key} value={d.key}>
                {d.label}
              </Option>
            ))}
          </Select>
        </FormControl>
        <Box sx={{ pb: 0.75 }}>
          <Typography
            level='body-xs'
            sx={{ ...labelSx(first), color: 'text.tertiary' }}
          >
            Duration
          </Typography>
          <Typography
            data-testid={first ? 'aws-duration' : `aws-duration-${n}`}
            level='title-lg'
            sx={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {span ? fmtDuration(span.end - span.start) : '—'}
          </Typography>
        </Box>
        <Box
          sx={{
            alignSelf: 'center',
            justifySelf: 'end',
            pt: { sm: first ? 2.5 : 0 },
          }}
        >
          {onRemove && (
            <IconButton
              aria-label={`Remove row ${n}`}
              color='neutral'
              size='sm'
              variant='plain'
              onClick={onRemove}
            >
              <Close />
            </IconButton>
          )}
        </Box>
      </Box>
      {span && (
        <Typography level='body-xs' sx={{ color: 'text.secondary', mt: 0.5 }}>
          {fmtSpan(span)}
          {span.overnight ? ' (runs past midnight)' : ''}
          {shiftLabel(span.start) ? ` · ${shiftLabel(span.start)}` : ''}
        </Typography>
      )}
      {problems.length > 0 && (
        <Typography
          color='warning'
          data-testid={`aws-row-${n}-outside`}
          level='body-xs'
          startDecorator={<WarningAmberRounded fontSize='small' />}
          sx={{ mt: 0.25 }}
        >
          Outside the AWS window: {problems.join('; ')}
        </Typography>
      )}
    </Box>
  )
}

AddRow.propTypes = {
  doors: PropTypes.array.isRequired,
  first: PropTypes.bool,
  index: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
  onRemove: PropTypes.func,
  row: PropTypes.object.isRequired,
  settings: PropTypes.object,
  showErrors: PropTypes.bool,
}

// Asks the person to confirm events outside the window. Nothing is logged;
// it's just a check that it was intentional.
const WindowWarning = ({ flagged, onBack, onConfirm, saving }) => (
  <Modal open={flagged.length > 0} onClose={onBack}>
    <ModalDialog
      data-testid='aws-window-warning'
      role='alertdialog'
      sx={{ width: 'min(520px, 94vw)' }}
    >
      <DialogTitle>
        <WarningAmberRounded color='warning' />
        Outside the AWS window
      </DialogTitle>
      <DialogContent>
        <Typography level='body-sm' sx={{ mb: 1 }}>
          {flagged.length === 1
            ? 'This event is outside the AWS earliest start / latest end. ' +
              'Check it’s right before adding it.'
            : 'These events are outside the AWS earliest start / latest end. ' +
              'Check they’re right before adding them.'}
        </Typography>
        {flagged.map(f => (
          <Box key={f.n} sx={{ mb: 1 }}>
            <Typography level='title-sm'>
              {f.many ? `Row ${f.n} · ` : ''}
              {f.door} · {fmtSpan(f.span)}
            </Typography>
            <Typography color='warning' level='body-sm'>
              {f.problems.join('; ')}
            </Typography>
          </Box>
        ))}
      </DialogContent>
      <DialogActions>
        <Button
          data-testid='aws-window-confirm'
          color='warning'
          loading={saving}
          onClick={onConfirm}
        >
          Yes, add anyway
        </Button>
        <Button variant='plain' color='neutral' onClick={onBack}>
          Go back
        </Button>
      </DialogActions>
    </ModalDialog>
  </Modal>
)

WindowWarning.propTypes = {
  flagged: PropTypes.array.isRequired,
  onBack: PropTypes.func.isRequired,
  onConfirm: PropTypes.func.isRequired,
  saving: PropTypes.bool,
}

const AddForm = ({ onCancel, onSaved }) => {
  const queryClient = useQueryClient()
  const { data: settings } = useAwsSettings()
  const doors = pickableDoors(settings?.doors)
  const [rows, setRows] = useState(() => [blankRow()])
  const [error, setError] = useState(null)
  const [showErrors, setShowErrors] = useState(false)
  const [flagged, setFlagged] = useState([])

  const mutation = useMutation({
    mutationFn: createAwsEvents,
    onSuccess: () => {
      setFlagged([])
      queryClient.invalidateQueries({ queryKey: AWS_QUERY_KEY })
      onSaved()
    },
    onError: err => {
      setFlagged([])
      setError(err.message)
    },
  })

  const many = rows.length > 1
  const update = (id, patch) =>
    setRows(list => list.map(r => (r.id === id ? { ...r, ...patch } : r)))
  const addRow = () =>
    setRows(list =>
      list.length >= MAX_AWS_ROWS ? list : [...list, blankRow()],
    )
  const removeRow = id => setRows(list => list.filter(r => r.id !== id))

  const save = () =>
    mutation.mutate(rows.map(r => ({ door: r.door, ...rowSpan(r) })))

  const submit = e => {
    e.preventDefault()
    setError(null)
    const problem = rows
      .map((r, i) => rowError(r, many ? i + 1 : null))
      .find(Boolean)
    if (problem) {
      setShowErrors(true)
      setError(problem)
      return
    }
    const outside = rows
      .map((r, i) => {
        const span = rowSpan(r)
        return {
          door: doorLabel(r.door, settings?.doors),
          many,
          n: i + 1,
          problems: windowProblems(span, settings),
          span,
        }
      })
      .filter(f => f.problems.length > 0)
    if (outside.length) setFlagged(outside)
    else save()
  }

  return (
    <Sheet
      component='form'
      data-testid='aws-add-line'
      onSubmit={submit}
      variant='outlined'
      sx={{ borderRadius: 'lg', mb: 3, p: 2 }}
    >
      {rows.map((row, i) => (
        <AddRow
          key={row.id}
          doors={doors}
          first={i === 0}
          index={i}
          row={row}
          settings={settings}
          showErrors={showErrors}
          onChange={patch => update(row.id, patch)}
          onRemove={many ? () => removeRow(row.id) : null}
        />
      ))}
      {error && (
        <Typography color='danger' level='body-sm' sx={{ mt: 1 }}>
          {error}
        </Typography>
      )}
      <Box
        sx={{
          alignItems: 'center',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 1,
          justifyContent: 'space-between',
          mt: 1,
        }}
      >
        <Button
          data-testid='aws-add-row'
          disabled={rows.length >= MAX_AWS_ROWS}
          startDecorator={<Add />}
          variant='plain'
          onClick={addRow}
        >
          Add a row
        </Button>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button variant='plain' color='neutral' onClick={onCancel}>
            Cancel
          </Button>
          <Button type='submit' loading={mutation.isPending && !flagged.length}>
            {many ? `Add ${rows.length} events` : 'Add event'}
          </Button>
        </Box>
      </Box>
      <WindowWarning
        flagged={flagged}
        saving={mutation.isPending}
        onBack={() => setFlagged([])}
        onConfirm={save}
      />
    </Sheet>
  )
}

AddForm.propTypes = {
  onCancel: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
}

const STATUS_CHIP = {
  active: { color: 'warning', label: 'Now' },
  done: { color: 'neutral', label: 'Done' },
}

// One event line. Delete takes two taps so a stray touch can't remove it.
const EventLine = ({ event, label, now, onDelete, showDate }) => {
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (!confirming) return undefined
    const id = setTimeout(() => setConfirming(false), 4000)
    return () => clearTimeout(id)
  }, [confirming])

  const status = awsStatus(event, now)
  const done = status === 'done'
  const chip = STATUS_CHIP[status]
  return (
    <Box
      data-testid={`aws-line-${event.id}`}
      data-status={status}
      sx={{
        alignItems: 'center',
        borderBottom: '1px solid',
        borderColor: 'divider',
        display: 'grid',
        gap: { xs: 1, sm: 2 },
        // Door (+ Now/Done) | time | duration | delete
        gridTemplateColumns: {
          xs: 'minmax(0, 1fr) auto 36px 64px',
          sm: 'minmax(0, 1fr) auto 56px 72px',
        },
        px: 1.5,
        py: 1,
        '&:last-of-type': { borderBottom: 'none' },
      }}
    >
      <Box
        sx={{
          alignItems: 'center',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 1,
          minWidth: 0,
        }}
      >
        <Typography
          level='title-md'
          sx={{
            color: done ? 'text.tertiary' : undefined,
            textDecoration: done ? 'line-through' : 'none',
          }}
        >
          {label(event.door)}
        </Typography>
        {chip && (
          <Chip color={chip.color} size='sm' variant='soft'>
            {chip.label}
          </Chip>
        )}
      </Box>
      <Typography
        level='body-md'
        sx={{
          color: done ? 'text.tertiary' : undefined,
          fontVariantNumeric: 'tabular-nums',
          textAlign: 'right',
          textDecoration: done ? 'line-through' : 'none',
          whiteSpace: 'nowrap',
        }}
      >
        {showDate && (
          <Box component='span' sx={{ display: { xs: 'block', sm: 'inline' } }}>
            {moment(event.start).format('ddd D MMM')}
            <Box
              component='span'
              sx={{ display: { xs: 'none', sm: 'inline' } }}
            >
              {' · '}
            </Box>
          </Box>
        )}
        {fmtAwsTime(event.start)}–{fmtAwsTime(event.end)}
      </Typography>
      <Typography
        level='body-sm'
        sx={{ color: 'text.secondary', fontVariantNumeric: 'tabular-nums' }}
      >
        {fmtDuration(event.end - event.start)}
      </Typography>
      {confirming ? (
        <Button
          color='danger'
          data-testid='aws-confirm-delete'
          size='sm'
          onClick={() => onDelete(event.id)}
          sx={{ justifySelf: 'end', minWidth: 0, px: 1 }}
        >
          Delete
        </Button>
      ) : (
        <IconButton
          aria-label={`Delete ${label(event.door)} ${fmtAwsTime(event.start)}`}
          color='neutral'
          size='sm'
          variant='plain'
          onClick={() => setConfirming(true)}
          sx={{ justifySelf: 'end' }}
        >
          <DeleteOutline />
        </IconButton>
      )}
    </Box>
  )
}

EventLine.propTypes = {
  event: PropTypes.object.isRequired,
  label: PropTypes.func.isRequired,
  now: PropTypes.instanceOf(Date).isRequired,
  onDelete: PropTypes.func.isRequired,
  showDate: PropTypes.bool,
}

const Group = ({ children, title, today }) => (
  <Box sx={{ mb: 3 }}>
    <Box sx={{ alignItems: 'center', display: 'flex', gap: 1, mb: 1 }}>
      <Typography
        level='title-sm'
        sx={{ letterSpacing: '0.08em', textTransform: 'uppercase' }}
      >
        {title}
      </Typography>
      {today && (
        <Chip color='primary' size='sm' variant='soft'>
          Today
        </Chip>
      )}
    </Box>
    <Sheet variant='outlined' sx={{ borderRadius: 'lg', py: 0.5 }}>
      {children}
    </Sheet>
  </Box>
)

Group.propTypes = {
  children: PropTypes.node,
  title: PropTypes.string.isRequired,
  today: PropTypes.bool,
}

const AWS = () => {
  const now = useClock()
  const queryClient = useQueryClient()
  const { data: events = [], isError, isLoading } = useAwsEvents()
  const { data: settings } = useAwsSettings()
  const label = useDoorLabel()
  const [adding, setAdding] = useState(false)
  const [error, setError] = useState(null)

  const shift = shiftAt(now)
  const shiftDay = shiftDayAt(now)
  const bounds = shiftBoundsAt(now)

  const remove = useMutation({
    mutationFn: deleteAwsEvent,
    onMutate: async id => {
      setError(null)
      await queryClient.cancelQueries({ queryKey: AWS_QUERY_KEY })
      const previous = queryClient.getQueryData(AWS_QUERY_KEY)
      queryClient.setQueryData(AWS_QUERY_KEY, old =>
        (old || []).filter(e => e.id !== id),
      )
      return { previous }
    },
    onError: (err, _id, ctx) => {
      queryClient.setQueryData(AWS_QUERY_KEY, ctx?.previous)
      setError(err.message)
    },
    onSettled: () => queryClient.invalidateQueries({ queryKey: AWS_QUERY_KEY }),
  })

  const { byDay, later } = useMemo(() => {
    const inTour = eventsInTour(events, bounds)
    const ids = new Set(inTour.map(e => e.id))
    return {
      byDay: [1, 2].map(day => inTour.filter(e => e.shiftDay === day)),
      // Loaded for later shifts (and anything left from before this tour).
      later: events.filter(e => !ids.has(e.id)),
    }
  }, [events, bounds])

  const line = (e, showDate = false) => (
    <EventLine
      key={e.id}
      event={e}
      label={label}
      now={now}
      onDelete={id => remove.mutate(id)}
      showDate={showDate}
    />
  )

  return (
    <Container maxWidth='md' sx={{ py: 3 }}>
      <Box
        sx={{
          alignItems: 'center',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 1,
          justifyContent: 'space-between',
          mb: 3,
        }}
      >
        <Typography level='h2' startDecorator={<MeetingRoomOutlined />}>
          AWS
        </Typography>
        <Box sx={{ alignItems: 'center', display: 'flex', gap: 1.5 }}>
          <Typography
            level='title-lg'
            sx={{ fontVariantNumeric: 'tabular-nums' }}
          >
            {moment(now).format('HH:mm')}
          </Typography>
          {shift && (
            <Chip color={SHIFT_COLORS[shift]} size='lg' variant='solid'>
              {shift} Shift · Day {shiftDay}
            </Chip>
          )}
          {settings?.canEditSettings && (
            <IconButton
              aria-label='AWS settings'
              component={RouterLink}
              data-testid='aws-settings'
              to='/aws/settings'
              variant='outlined'
            >
              <SettingsOutlined />
            </IconButton>
          )}
        </Box>
      </Box>

      {adding ? (
        <AddForm
          onCancel={() => setAdding(false)}
          onSaved={() => setAdding(false)}
        />
      ) : (
        <Button
          startDecorator={<Add />}
          onClick={() => setAdding(true)}
          sx={{ mb: 3 }}
        >
          Add AWS Event
        </Button>
      )}

      {(error || isError) && (
        <Typography color='danger' level='body-sm' sx={{ mb: 2 }}>
          {error || 'Could not load AWS events. Retrying…'}
        </Typography>
      )}

      {[1, 2].map(day => (
        <Group
          key={day}
          title={`This shift · Day ${day}${
            bounds
              ? ` · ${moment(bounds.start)
                  .add(day - 1, 'day')
                  .format('ddd D MMM')}`
              : ''
          }`}
          today={day === shiftDay}
        >
          {byDay[day - 1].length ? (
            byDay[day - 1].map(e => line(e))
          ) : (
            <Typography
              level='body-sm'
              sx={{ color: 'text.tertiary', px: 1.5, py: 1 }}
            >
              {isLoading ? 'Loading…' : 'No events'}
            </Typography>
          )}
        </Group>
      ))}

      {later.length > 0 && (
        <Group title='Later shifts'>{later.map(e => line(e, true))}</Group>
      )}

      <Typography level='body-xs' sx={{ color: 'text.tertiary' }}>
        Events show on the wall display during their shift and are struck
        through once they end. Completed events clear out at shift change.
      </Typography>
    </Container>
  )
}

export default AWS
