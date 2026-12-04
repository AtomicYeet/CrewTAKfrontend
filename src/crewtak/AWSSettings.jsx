import {
  Add,
  ArrowBack,
  ArrowDownward,
  ArrowUpward,
  Check,
  Close,
  DeleteOutline,
  EditOutlined,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Container,
  FormControl,
  FormHelperText,
  FormLabel,
  IconButton,
  Input,
  Link,
  Sheet,
  Typography,
} from '@mui/joy'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import PropTypes from 'prop-types'
import { useEffect, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'

import {
  addAwsDoor,
  AWS_SETTINGS_QUERY_KEY,
  doorLabelError,
  MAX_DOOR_LABEL,
  moveDoorKey,
  normalizeClock,
  pickableDoors,
  removeAwsDoor,
  renameAwsDoor,
  reorderAwsDoors,
  saveAwsWindow,
  tidyDoorLabel,
  useAwsSettings,
} from './aws'
import { ModuleHeader } from './ModulePlaceholder'

// AWS settings (/aws/settings), opened from the gear on the AWS page. Crew
// admins (and the original account) only:
//   - Event times: earliest event start / latest event end, the same every
//     day. Blank = no limit. Events outside them can still be added, but the
//     AWS page makes the person confirm first. (May later become
//     schedulable, e.g. per weekday.)
//   - Doors: add, rename, reorder, remove. Removing only takes a door off the
//     picker; events already booked on it keep its name.

const sectionTitle = text => (
  <Typography
    level='title-sm'
    sx={{ letterSpacing: '0.08em', mb: 1, textTransform: 'uppercase' }}
  >
    {text}
  </Typography>
)

const useSettingsMutation = (fn, onDone) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: data => {
      // Every change returns the full settings.
      queryClient.setQueryData(AWS_SETTINGS_QUERY_KEY, data)
      onDone?.(data)
    },
  })
}

const clockError = text =>
  normalizeClock(text) === null ? 'Use a 24-hour time like 0500' : null

const WindowSection = ({ settings }) => {
  const [earliest, setEarliest] = useState(settings.earliestStart || '')
  const [latest, setLatest] = useState(settings.latestEnd || '')
  const [saved, setSaved] = useState(false)
  const save = useSettingsMutation(saveAwsWindow, data => {
    setEarliest(data.earliestStart || '')
    setLatest(data.latestEnd || '')
    setSaved(true)
  })
  useEffect(() => {
    if (!saved) return undefined
    const id = setTimeout(() => setSaved(false), 3000)
    return () => clearTimeout(id)
  }, [saved])

  const earliestBad = clockError(earliest)
  const latestBad = clockError(latest)
  const changed =
    normalizeClock(earliest) !== (settings.earliestStart || '') ||
    normalizeClock(latest) !== (settings.latestEnd || '')
  const overnight =
    normalizeClock(earliest) &&
    normalizeClock(latest) &&
    normalizeClock(latest) <= normalizeClock(earliest)

  const submit = e => {
    e.preventDefault()
    if (earliestBad || latestBad) return
    save.mutate({
      earliestStart: normalizeClock(earliest),
      latestEnd: normalizeClock(latest),
    })
  }

  const clockInput = (label, testId, value, setValue, bad) => (
    <FormControl error={Boolean(bad)} sx={{ width: 170 }}>
      <FormLabel>{label}</FormLabel>
      <Input
        data-testid={testId}
        placeholder='No limit'
        value={value}
        onChange={e => {
          setSaved(false)
          setValue(e.target.value.replace(/[^\d:]/g, '').slice(0, 5))
        }}
        slotProps={{ input: { inputMode: 'numeric', maxLength: 5 } }}
        sx={{ fontVariantNumeric: 'tabular-nums' }}
      />
      {bad && <FormHelperText>{bad}</FormHelperText>}
    </FormControl>
  )

  return (
    <Box component='form' onSubmit={submit} sx={{ mb: 4 }}>
      {sectionTitle('Event times')}
      <Sheet variant='outlined' sx={{ borderRadius: 'lg', p: 2 }}>
        <Box
          sx={{
            alignItems: 'flex-start',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1.5,
          }}
        >
          {clockInput(
            'Earliest event start',
            'aws-earliest',
            earliest,
            setEarliest,
            earliestBad,
          )}
          {clockInput(
            'Latest event end',
            'aws-latest',
            latest,
            setLatest,
            latestBad,
          )}
          <Box sx={{ alignItems: 'center', display: 'flex', gap: 1, pt: 3 }}>
            <Button
              data-testid='aws-window-save'
              disabled={!changed || Boolean(earliestBad || latestBad)}
              loading={save.isPending}
              type='submit'
            >
              Save
            </Button>
            {saved && (
              <Typography
                color='success'
                level='body-sm'
                startDecorator={<Check fontSize='small' />}
              >
                Saved
              </Typography>
            )}
          </Box>
        </Box>
        {overnight && (
          <Typography level='body-sm' sx={{ color: 'text.secondary', mt: 1 }}>
            The latest end is at or before the earliest start, so the window
            runs past midnight.
          </Typography>
        )}
        {save.error && (
          <Typography color='danger' level='body-sm' sx={{ mt: 1 }}>
            {save.error.message}
          </Typography>
        )}
        <Typography level='body-sm' sx={{ color: 'text.tertiary', mt: 1.5 }}>
          24-hour station times, the same every day. Events outside them can
          still be added, but whoever adds them is asked to confirm it was
          intentional. Leave a box blank for no limit.
        </Typography>
      </Sheet>
    </Box>
  )
}

WindowSection.propTypes = {
  settings: PropTypes.object.isRequired,
}

const iconBtn = { size: 'sm', variant: 'plain' }

const DoorRow = ({ door, doors, first, last, onMove }) => {
  const [editing, setEditing] = useState(false)
  const [text, setText] = useState(door.label)
  const [confirming, setConfirming] = useState(false)
  const rename = useSettingsMutation(renameAwsDoor, () => setEditing(false))
  const remove = useSettingsMutation(removeAwsDoor)

  useEffect(() => {
    if (!confirming) return undefined
    const id = setTimeout(() => setConfirming(false), 4000)
    return () => clearTimeout(id)
  }, [confirming])

  const problem = editing ? doorLabelError(text, doors, door.key) : null
  const error = rename.error?.message || remove.error?.message

  const saveRename = e => {
    e.preventDefault()
    if (problem) return
    const label = tidyDoorLabel(text)
    if (label === door.label) setEditing(false)
    else rename.mutate({ key: door.key, label })
  }

  return (
    <Box
      data-testid={`aws-door-${door.key}`}
      sx={{
        borderBottom: '1px solid',
        borderColor: 'divider',
        px: 1.5,
        py: 1,
        '&:last-of-type': { borderBottom: 'none' },
      }}
    >
      {editing ? (
        <Box
          component='form'
          onSubmit={saveRename}
          sx={{ alignItems: 'flex-start', display: 'flex', gap: 1 }}
        >
          <FormControl error={Boolean(text.trim() && problem)} sx={{ flex: 1 }}>
            <Input
              aria-label={`New name for ${door.label}`}
              autoFocus
              size='sm'
              value={text}
              onChange={e => setText(e.target.value)}
              slotProps={{ input: { maxLength: MAX_DOOR_LABEL + 10 } }}
            />
            {text.trim() && problem && (
              <FormHelperText>{problem}</FormHelperText>
            )}
          </FormControl>
          <Button
            disabled={Boolean(problem)}
            loading={rename.isPending}
            size='sm'
            type='submit'
          >
            Save
          </Button>
          <IconButton
            {...iconBtn}
            aria-label='Cancel rename'
            onClick={() => {
              setText(door.label)
              setEditing(false)
              rename.reset()
            }}
          >
            <Close />
          </IconButton>
        </Box>
      ) : (
        <Box sx={{ alignItems: 'center', display: 'flex', gap: 0.5 }}>
          <Typography level='title-md' sx={{ flex: 1, minWidth: 0 }}>
            {door.label}
          </Typography>
          <IconButton
            {...iconBtn}
            aria-label={`Move ${door.label} up`}
            disabled={first}
            onClick={() => onMove(-1)}
          >
            <ArrowUpward />
          </IconButton>
          <IconButton
            {...iconBtn}
            aria-label={`Move ${door.label} down`}
            disabled={last}
            onClick={() => onMove(1)}
          >
            <ArrowDownward />
          </IconButton>
          <IconButton
            {...iconBtn}
            aria-label={`Rename ${door.label}`}
            onClick={() => {
              setText(door.label)
              setEditing(true)
            }}
          >
            <EditOutlined />
          </IconButton>
          {confirming ? (
            <Button
              color='danger'
              data-testid='aws-door-confirm-remove'
              loading={remove.isPending}
              size='sm'
              onClick={() => remove.mutate(door.key)}
            >
              Remove
            </Button>
          ) : (
            <IconButton
              {...iconBtn}
              aria-label={`Remove ${door.label}`}
              disabled={first && last}
              onClick={() => setConfirming(true)}
            >
              <DeleteOutline />
            </IconButton>
          )}
        </Box>
      )}
      {error && (
        <Typography color='danger' level='body-sm' sx={{ mt: 0.5 }}>
          {error}
        </Typography>
      )}
    </Box>
  )
}

DoorRow.propTypes = {
  door: PropTypes.object.isRequired,
  doors: PropTypes.array.isRequired,
  first: PropTypes.bool,
  last: PropTypes.bool,
  onMove: PropTypes.func.isRequired,
}

const DoorsSection = ({ settings }) => {
  const queryClient = useQueryClient()
  const doors = pickableDoors(settings.doors)
  const [text, setText] = useState('')
  const [tried, setTried] = useState(false)
  const add = useSettingsMutation(addAwsDoor, () => {
    setText('')
    setTried(false)
  })
  const reorder = useMutation({
    mutationFn: reorderAwsDoors,
    onMutate: keys => {
      // Move right away; the server's order comes back after.
      const prev = queryClient.getQueryData(AWS_SETTINGS_QUERY_KEY)
      if (prev) {
        const byKey = Object.fromEntries(prev.doors.map(d => [d.key, d]))
        const removed = prev.doors.filter(d => d.removed)
        queryClient.setQueryData(AWS_SETTINGS_QUERY_KEY, {
          ...prev,
          doors: [...keys.map(k => byKey[k]).filter(Boolean), ...removed],
        })
      }
      return { prev }
    },
    onError: (_err, _keys, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(AWS_SETTINGS_QUERY_KEY, ctx.prev)
    },
    onSuccess: data => queryClient.setQueryData(AWS_SETTINGS_QUERY_KEY, data),
  })

  const problem = doorLabelError(text, settings.doors)
  const submit = e => {
    e.preventDefault()
    setTried(true)
    if (!problem) add.mutate(tidyDoorLabel(text))
  }
  const move = (index, delta) =>
    reorder.mutate(
      moveDoorKey(
        doors.map(d => d.key),
        index,
        delta,
      ),
    )

  return (
    <Box>
      {sectionTitle('Doors')}
      <Box
        component='form'
        onSubmit={submit}
        sx={{ alignItems: 'flex-start', display: 'flex', gap: 1, mb: 1.5 }}
      >
        <FormControl
          error={Boolean((tried || text.trim()) && problem)}
          sx={{ flex: 1, maxWidth: 360 }}
        >
          <Input
            aria-label='New door name'
            data-testid='aws-door-add-input'
            placeholder='New door, e.g. Cargo Ramp'
            value={text}
            onChange={e => setText(e.target.value)}
            slotProps={{ input: { maxLength: MAX_DOOR_LABEL + 10 } }}
          />
          {(tried || text.trim()) && problem && (
            <FormHelperText>{problem}</FormHelperText>
          )}
        </FormControl>
        <Button
          data-testid='aws-door-add'
          loading={add.isPending}
          startDecorator={<Add />}
          type='submit'
        >
          Add door
        </Button>
      </Box>
      {(add.error || reorder.error) && (
        <Typography color='danger' level='body-sm' sx={{ mb: 1 }}>
          {(add.error || reorder.error).message}
        </Typography>
      )}
      <Sheet
        data-testid='aws-doors-list'
        variant='outlined'
        sx={{ borderRadius: 'lg', overflow: 'hidden' }}
      >
        {doors.map((door, i) => (
          <DoorRow
            key={door.key}
            door={door}
            doors={settings.doors}
            first={i === 0}
            last={i === doors.length - 1}
            onMove={delta => move(i, delta)}
          />
        ))}
      </Sheet>
      <Typography level='body-sm' sx={{ color: 'text.tertiary', mt: 1.5 }}>
        The add form lists doors in this order. Removing a door takes it off the
        list for new events; events already booked on it keep its name. Adding a
        door with a removed door&apos;s name brings it back.
      </Typography>
    </Box>
  )
}

DoorsSection.propTypes = {
  settings: PropTypes.object.isRequired,
}

const AWSSettings = () => {
  const { data, error, isLoading } = useAwsSettings()

  const back = (
    <Link
      component={RouterLink}
      to='/aws'
      level='body-sm'
      startDecorator={<ArrowBack fontSize='small' />}
      sx={{ mb: 1 }}
    >
      AWS
    </Link>
  )

  return (
    <Container maxWidth='md' sx={{ py: 3 }}>
      {back}
      <ModuleHeader title='AWS Settings' wip={false} />
      {error && (
        <Typography color='danger' level='body-sm' sx={{ mb: 2 }}>
          {error.message}
        </Typography>
      )}
      {isLoading && (
        <Typography level='body-sm' sx={{ color: 'text.tertiary' }}>
          Loading…
        </Typography>
      )}
      {data && !data.canEditSettings && (
        <Typography level='body-md'>
          Only admins can change AWS settings.
        </Typography>
      )}
      {data?.canEditSettings && (
        <>
          <WindowSection settings={data} />
          <DoorsSection settings={data} />
        </>
      )}
    </Container>
  )
}

export default AWSSettings
