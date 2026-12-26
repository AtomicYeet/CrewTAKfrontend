import {
  Add,
  AttachFile,
  Check,
  Close,
  DeleteSweepOutlined,
  EditOutlined,
  SettingsOutlined,
  Undo,
  UploadFileOutlined,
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
  FormHelperText,
  FormLabel,
  IconButton,
  Input,
  Link,
  Modal,
  ModalDialog,
  Sheet,
  Typography,
} from '@mui/joy'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import moment from 'moment'
import PropTypes from 'prop-types'
import { useEffect, useRef, useState } from 'react'

import { apiClient } from '@/utils/ApiClient'

import ConfirmDelete from './ConfirmDelete'
import { absoluteLink, docAccept, fileError } from './documents'
import {
  createArrivals,
  deleteArrival,
  deleteGarbageFile,
  GARBAGE_QUERY_KEY,
  saveGarbageSettings,
  setArrivalDone,
  updateArrival,
  uploadGarbageFile,
  useGarbage,
  useGarbageChange,
} from './garbageApi'
import {
  arrivalDate,
  arrivalError,
  arrivalRow,
  blankArrival,
  canUndo,
  DEFAULT_DONE_AFTER_HOURS,
  DONE_AFTER_LIMITS,
  doneAfterError,
  GARBAGE_FILE_TYPES,
  garbageStatus,
  groupArrivals,
  MAX_GARBAGE_ROWS,
  MAX_NOTE,
  MAX_ORIGIN,
} from './garbageRules'
import { SHIFT_COLORS, shiftAt, shiftBoundsAt, shiftDayAt } from './shifts'

// Regulated Garbage module (/garbage): international flights whose garbage
// the crew handles. Built like AWS: an add form that takes several rows, then
// this shift's arrivals by day. A row is crossed out when someone taps Done,
// or by itself a set number of hours after arrival (gear, admins only). The
// notice email can be attached as a PDF or picture. Finished shifts are kept
// in Shift History.

const hours = n => `${n} hour${n === 1 ? '' : 's'}`

const useClock = () => {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 30 * 1000)
    return () => clearInterval(id)
  }, [])
  return now
}

// Hidden file input opened by a button. Problems go to onError.
const useFilePicker = (onPick, onError) => {
  const ref = useRef(null)
  const input = (
    <input
      ref={ref}
      type='file'
      accept={docAccept(GARBAGE_FILE_TYPES)}
      hidden
      data-testid='garbage-file-input'
      onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (!file) return
        const problem = fileError(file, GARBAGE_FILE_TYPES)
        onError(problem)
        if (!problem) onPick(file)
      }}
    />
  )
  return { input, open: () => ref.current?.click() }
}

// The fields of one arrival: Date | Arrival | Flight origination | Notes, then
// the file button (new rows only; saved ones have it on their line).
const ArrivalFields = ({
  index,
  onChange,
  onRemove,
  row,
  showErrors,
  withFile,
}) => {
  const first = index === 0
  const n = index + 1
  const suffix = first ? '' : `, row ${n}`
  const [fileProblem, setFileProblem] = useState(null)
  const picker = useFilePicker(file => onChange({ file }), setFileProblem)
  const at = arrivalDate(row)
  const timeBad = row.timeText.trim() !== '' && !at
  // Labels line up as column headings on wide screens; phones keep them all.
  const labelSx = {
    display: { md: first ? 'block' : 'none', xs: 'block' },
  }
  const text = (key, label, placeholder, maxLength, sx, error) => (
    <FormControl error={error} sx={{ minWidth: 0, ...sx }}>
      <FormLabel sx={labelSx}>{label}</FormLabel>
      <Input
        value={row[key]}
        placeholder={placeholder}
        onChange={e => onChange({ [key]: e.target.value })}
        slotProps={{
          input: {
            'aria-label': `${label}${suffix}`,
            autoComplete: 'off',
            maxLength,
          },
        }}
      />
    </FormControl>
  )

  return (
    <Box data-testid={`garbage-form-row-${n}`} sx={{ mb: 1.5 }}>
      <Box
        sx={{
          alignItems: 'end',
          display: 'grid',
          gap: 1.5,
          gridTemplateColumns: {
            md: `160px 90px minmax(0, 1fr) minmax(0, 1fr)${
              withFile ? ' auto 36px' : ''
            }`,
            xs: 'repeat(2, minmax(0, 1fr))',
          },
        }}
      >
        <FormControl>
          <FormLabel sx={labelSx}>Arrival date</FormLabel>
          <Input
            type='date'
            value={row.date}
            onChange={e => onChange({ date: e.target.value })}
            slotProps={{ input: { 'aria-label': `Arrival date${suffix}` } }}
          />
        </FormControl>
        <FormControl error={timeBad || (showErrors && !at)}>
          <FormLabel sx={labelSx}>Time</FormLabel>
          <Input
            placeholder='1615'
            value={row.timeText}
            onChange={e =>
              onChange({
                timeText: e.target.value.replace(/[^\d:]/g, '').slice(0, 5),
              })
            }
            slotProps={{
              input: {
                'aria-label': `Arrival time${suffix}`,
                inputMode: 'numeric',
                maxLength: 5,
              },
            }}
            sx={{ fontVariantNumeric: 'tabular-nums' }}
          />
        </FormControl>
        {text(
          'origin',
          'Flight origination',
          'Munich, Germany',
          MAX_ORIGIN,
          { gridColumn: { md: 'auto', xs: '1 / -1' } },
          showErrors && !row.origin.trim(),
        )}
        {text('note', 'Notes (optional)', '', MAX_NOTE, {
          gridColumn: { md: 'auto', xs: '1 / -1' },
        })}
        {withFile && (
          <>
            {picker.input}
            <Button
              color={row.file ? 'success' : 'neutral'}
              startDecorator={row.file ? <Check /> : <UploadFileOutlined />}
              variant='outlined'
              onClick={picker.open}
            >
              {row.file ? 'Change email' : 'Upload email'}
            </Button>
            <Box sx={{ justifySelf: 'end' }}>
              {onRemove && (
                <IconButton
                  aria-label={`Remove row ${n}`}
                  size='sm'
                  variant='plain'
                  onClick={onRemove}
                >
                  <Close />
                </IconButton>
              )}
            </Box>
          </>
        )}
      </Box>
      {fileProblem && (
        <Typography color='danger' level='body-xs' sx={{ mt: 0.5 }}>
          {fileProblem}
        </Typography>
      )}
      {(at || row.file) && (
        <Typography
          level='body-xs'
          sx={{ color: 'text.secondary', mt: 0.5, overflowWrap: 'anywhere' }}
        >
          {[
            at &&
              `${moment(at).format('ddd D MMM HHmm')} · ${shiftAt(at)} Shift · Day ${shiftDayAt(at)}`,
            row.file?.name,
          ]
            .filter(Boolean)
            .join(' · ')}
        </Typography>
      )}
    </Box>
  )
}

ArrivalFields.propTypes = {
  index: PropTypes.number.isRequired,
  onChange: PropTypes.func.isRequired,
  onRemove: PropTypes.func,
  row: PropTypes.object.isRequired,
  showErrors: PropTypes.bool,
  withFile: PropTypes.bool,
}

const AddForm = ({ onCancel, onSaved }) => {
  const queryClient = useQueryClient()
  const [rows, setRows] = useState(() => [blankArrival()])
  const [error, setError] = useState(null)
  const [showErrors, setShowErrors] = useState(false)
  const many = rows.length > 1

  const mutation = useMutation({
    mutationFn: createArrivals,
    onError: err => setError(err.message),
    onSuccess: failed => {
      queryClient.invalidateQueries({ queryKey: GARBAGE_QUERY_KEY })
      onSaved(
        failed.length
          ? `Saved, but the email didn’t upload for ${failed
              .map(f => `${f.origin} (${f.error})`)
              .join(', ')}. Use the paperclip on its row to try again.`
          : null,
      )
    },
  })

  const submit = e => {
    e.preventDefault()
    const problem =
      rows.map((r, i) => arrivalError(r, many ? i + 1 : null)).find(Boolean) ||
      null
    setError(problem)
    setShowErrors(Boolean(problem))
    if (!problem) mutation.mutate(rows)
  }

  return (
    <Sheet
      component='form'
      data-testid='garbage-form'
      onSubmit={submit}
      variant='outlined'
      sx={{ borderRadius: 'lg', mb: 3, p: 2 }}
    >
      {rows.map((row, i) => (
        <ArrivalFields
          key={row.id}
          index={i}
          row={row}
          showErrors={showErrors}
          withFile
          onChange={patch =>
            setRows(list =>
              list.map(r => (r.id === row.id ? { ...r, ...patch } : r)),
            )
          }
          onRemove={
            many
              ? () => setRows(list => list.filter(r => r.id !== row.id))
              : null
          }
        />
      ))}
      {error && (
        <Typography
          color='danger'
          data-testid='garbage-form-error'
          level='body-sm'
          sx={{ mt: 1 }}
        >
          {error}
        </Typography>
      )}
      <Box
        sx={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: 1,
          justifyContent: 'space-between',
          mt: 1,
        }}
      >
        <Button
          disabled={rows.length >= MAX_GARBAGE_ROWS}
          startDecorator={<Add />}
          variant='plain'
          onClick={() => setRows(list => [...list, blankArrival()])}
        >
          Add a row
        </Button>
        <Box sx={{ display: 'flex', gap: 1 }}>
          <Button color='neutral' variant='plain' onClick={onCancel}>
            Cancel
          </Button>
          <Button type='submit' loading={mutation.isPending}>
            {many ? `Add ${rows.length} events` : 'Add event'}
          </Button>
        </Box>
      </Box>
    </Sheet>
  )
}

AddForm.propTypes = {
  onCancel: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
}

const EditForm = ({ arrival, onClose }) => {
  const [row, setRow] = useState(() => arrivalRow(arrival))
  const [error, setError] = useState(null)
  const save = useGarbageChange(updateArrival, {
    onError: err => setError(err.message),
    onSuccess: onClose,
  })
  return (
    <Sheet
      component='form'
      data-testid='garbage-edit'
      variant='soft'
      onSubmit={e => {
        e.preventDefault()
        const problem = arrivalError(row)
        setError(problem)
        if (!problem) save.mutate({ id: arrival.id, row })
      }}
      sx={{ p: 2 }}
    >
      <ArrivalFields
        index={0}
        row={row}
        showErrors={Boolean(error)}
        onChange={patch => setRow(r => ({ ...r, ...patch }))}
      />
      {error && (
        <Typography color='danger' level='body-sm'>
          {error}
        </Typography>
      )}
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end' }}>
        <Button color='neutral' variant='plain' onClick={onClose}>
          Cancel
        </Button>
        <Button type='submit' loading={save.isPending}>
          Save
        </Button>
      </Box>
    </Sheet>
  )
}

EditForm.propTypes = {
  arrival: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
}

const STATUS_CHIP = {
  active: { color: 'warning', label: 'Arrived' },
  done: { color: 'neutral', label: 'Done' },
}

const ArrivalLine = ({
  arrival,
  doneAfterHours,
  now,
  onEdit,
  setError,
  showDate,
}) => {
  const failed = { onError: err => setError(err.message) }
  const done = useGarbageChange(setArrivalDone, failed)
  const remove = useGarbageChange(deleteArrival, failed)
  const attach = useGarbageChange(uploadGarbageFile, failed)
  const detach = useGarbageChange(deleteGarbageFile, failed)
  const picker = useFilePicker(
    file => attach.mutate({ file, id: arrival.id }),
    setError,
  )

  const status = garbageStatus(arrival, now)
  const struck = status === 'done'
  const chip = STATUS_CHIP[status]
  const { file, locked, origin } = arrival
  const strike = {
    color: struck ? 'text.tertiary' : undefined,
    textDecoration: struck ? 'line-through' : 'none',
  }

  return (
    <Box
      data-testid={`garbage-line-${arrival.id}`}
      data-status={status}
      sx={{
        alignItems: 'center',
        borderBottom: '1px solid',
        borderColor: 'divider',
        display: 'flex',
        flexWrap: 'wrap',
        gap: 1,
        px: 1.5,
        py: 1,
        '&:last-of-type': { borderBottom: 'none' },
      }}
    >
      <Box sx={{ flex: '1 1 240px', minWidth: 0 }}>
        <Box
          sx={{
            alignItems: 'center',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1,
          }}
        >
          <Typography
            level='title-md'
            sx={{ ...strike, fontVariantNumeric: 'tabular-nums' }}
          >
            {moment(arrival.arrival).format(
              showDate ? 'ddd D MMM HHmm' : 'HHmm',
            )}
          </Typography>
          <Typography
            level='title-md'
            sx={{ ...strike, minWidth: 0, overflowWrap: 'anywhere' }}
          >
            {origin}
          </Typography>
          {chip && (
            <Chip color={chip.color} size='sm' variant='soft'>
              {chip.label}
            </Chip>
          )}
        </Box>
        {arrival.note && (
          <Typography level='body-sm' sx={{ overflowWrap: 'anywhere' }}>
            {arrival.note}
          </Typography>
        )}
        {struck && arrival.tapped && (
          <Typography level='body-xs' sx={{ color: 'text.tertiary' }}>
            Done {moment(arrival.done).format('HHmm')}
            {arrival.doneByName ? ` by ${arrival.doneByName}` : ''}
          </Typography>
        )}
        {file && (
          <Box sx={{ alignItems: 'center', display: 'flex', gap: 0.5 }}>
            <Link
              data-testid='garbage-file-link'
              href={absoluteLink(apiClient.getApiURL(), file.url)}
              level='body-sm'
              rel='noopener noreferrer'
              startDecorator={<AttachFile fontSize='small' />}
              target='_blank'
              sx={{ minWidth: 0, overflowWrap: 'anywhere' }}
            >
              {file.name}
            </Link>
            {!locked && (
              <ConfirmDelete
                label={`Remove the email from ${origin}`}
                onConfirm={() => detach.mutate(arrival.id)}
              />
            )}
          </Box>
        )}
      </Box>
      <Box sx={{ alignItems: 'center', display: 'flex', gap: 0.5, ml: 'auto' }}>
        {!struck && (
          <Button
            data-testid='garbage-done'
            loading={done.isPending}
            size='sm'
            startDecorator={<Check />}
            variant='soft'
            onClick={() => done.mutate({ done: true, id: arrival.id })}
          >
            Mark done
          </Button>
        )}
        {struck && canUndo(arrival, now, doneAfterHours) && (
          <Button
            color='neutral'
            data-testid='garbage-undo'
            loading={done.isPending}
            size='sm'
            startDecorator={<Undo />}
            variant='plain'
            onClick={() => done.mutate({ done: false, id: arrival.id })}
          >
            Undo
          </Button>
        )}
        {!file && (
          <>
            {picker.input}
            <IconButton
              aria-label={`Upload the email for ${origin}`}
              loading={attach.isPending}
              size='sm'
              variant='plain'
              onClick={picker.open}
            >
              <UploadFileOutlined />
            </IconButton>
          </>
        )}
        {!locked && (
          <>
            <IconButton
              aria-label={`Edit ${origin}`}
              size='sm'
              variant='plain'
              onClick={onEdit}
            >
              <EditOutlined />
            </IconButton>
            <ConfirmDelete
              label={`Delete ${origin}`}
              testId='garbage-confirm-delete'
              onConfirm={() => remove.mutate(arrival.id)}
            />
          </>
        )}
      </Box>
    </Box>
  )
}

ArrivalLine.propTypes = {
  arrival: PropTypes.object.isRequired,
  doneAfterHours: PropTypes.number.isRequired,
  now: PropTypes.instanceOf(Date).isRequired,
  onEdit: PropTypes.func.isRequired,
  setError: PropTypes.func.isRequired,
  showDate: PropTypes.bool,
}

// Admins: how long after arrival a row crosses itself out.
const SettingsDialog = ({ current, onClose }) => {
  const [text, setText] = useState(String(current))
  const [error, setError] = useState(null)
  const save = useGarbageChange(saveGarbageSettings, {
    onError: err => setError(err.message),
    onSuccess: onClose,
  })
  return (
    <Modal open onClose={onClose}>
      <ModalDialog
        component='form'
        data-testid='garbage-settings-dialog'
        onSubmit={e => {
          e.preventDefault()
          const problem = doneAfterError(text)
          setError(problem)
          if (!problem) save.mutate(Number(text))
        }}
        sx={{ width: 'min(420px, 94vw)' }}
      >
        <DialogTitle>Regulated Garbage settings</DialogTitle>
        <DialogContent>
          <FormControl error={Boolean(error)}>
            <FormLabel>Cross out this many hours after arrival</FormLabel>
            <Input
              autoFocus
              type='number'
              value={text}
              onChange={e => setText(e.target.value)}
              slotProps={{
                input: {
                  'aria-label': 'Hours after arrival',
                  step: 1,
                  ...DONE_AFTER_LIMITS,
                },
              }}
            />
            <FormHelperText>
              {error || 'Marking it done crosses it out sooner.'}
            </FormHelperText>
          </FormControl>
        </DialogContent>
        <DialogActions>
          <Button type='submit' loading={save.isPending}>
            Save
          </Button>
          <Button color='neutral' variant='plain' onClick={onClose}>
            Cancel
          </Button>
        </DialogActions>
      </ModalDialog>
    </Modal>
  )
}

SettingsDialog.propTypes = {
  current: PropTypes.number.isRequired,
  onClose: PropTypes.func.isRequired,
}

const Group = ({ children, empty, title, today }) => (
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
    <Sheet
      variant='outlined'
      sx={{ borderRadius: 'lg', overflow: 'hidden', py: 0.5 }}
    >
      {children?.length ? (
        children
      ) : (
        <Typography
          level='body-sm'
          sx={{ color: 'text.tertiary', px: 1.5, py: 1 }}
        >
          {empty}
        </Typography>
      )}
    </Sheet>
  </Box>
)

Group.propTypes = {
  children: PropTypes.array,
  empty: PropTypes.string,
  title: PropTypes.string.isRequired,
  today: PropTypes.bool,
}

const RegulatedGarbage = () => {
  const now = useClock()
  const { data, error: loadError, isLoading } = useGarbage()
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [settingsOpen, setSettingsOpen] = useState(false)
  const [error, setError] = useState(null)

  const shift = shiftAt(now)
  const shiftDay = shiftDayAt(now)
  const bounds = shiftBoundsAt(now)
  const doneAfterHours = data?.doneAfterHours ?? DEFAULT_DONE_AFTER_HOURS
  const { carried, days, later } = groupArrivals(data?.arrivals, bounds)

  const line = (a, showDate) =>
    editingId === a.id ? (
      <EditForm key={a.id} arrival={a} onClose={() => setEditingId(null)} />
    ) : (
      <ArrivalLine
        key={a.id}
        arrival={a}
        doneAfterHours={doneAfterHours}
        now={now}
        setError={setError}
        showDate={showDate}
        onEdit={() => {
          setError(null)
          setEditingId(a.id)
        }}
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
        <Typography level='h2' startDecorator={<DeleteSweepOutlined />}>
          Regulated Garbage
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
          {data?.canEditSettings && (
            <IconButton
              aria-label='Regulated Garbage settings'
              data-testid='garbage-settings'
              variant='outlined'
              onClick={() => setSettingsOpen(true)}
            >
              <SettingsOutlined />
            </IconButton>
          )}
        </Box>
      </Box>

      {adding ? (
        <AddForm
          onCancel={() => setAdding(false)}
          onSaved={problem => {
            setAdding(false)
            setError(problem)
          }}
        />
      ) : (
        <Button
          startDecorator={<Add />}
          onClick={() => {
            setError(null)
            setAdding(true)
          }}
          sx={{ mb: 3 }}
        >
          Add Regulated Garbage
        </Button>
      )}

      {(error || loadError) && (
        <Typography
          color='danger'
          data-testid='garbage-error'
          level='body-sm'
          sx={{ mb: 2 }}
        >
          {error || loadError.message}
        </Typography>
      )}

      {carried.length > 0 && (
        <Group title='Left from last shift'>
          {carried.map(a => line(a, true))}
        </Group>
      )}
      {days.map((list, i) => (
        <Group
          key={i}
          empty={isLoading ? 'Loading…' : 'Nothing arriving'}
          title={`This shift · Day ${i + 1}${
            bounds
              ? ` · ${moment(bounds.start).add(i, 'day').format('ddd D MMM')}`
              : ''
          }`}
          today={i + 1 === shiftDay}
        >
          {list.map(a => line(a, false))}
        </Group>
      ))}
      {later.length > 0 && (
        <Group title='Later shifts'>{later.map(a => line(a, true))}</Group>
      )}

      <Typography level='body-xs' sx={{ color: 'text.tertiary' }}>
        Mark it done when it’s handled. Otherwise it’s crossed out{' '}
        {hours(doneAfterHours)} after arrival. Finished shifts move to Shift
        History.
      </Typography>

      {settingsOpen && (
        <SettingsDialog
          current={doneAfterHours}
          onClose={() => setSettingsOpen(false)}
        />
      )}
    </Container>
  )
}

export default RegulatedGarbage
