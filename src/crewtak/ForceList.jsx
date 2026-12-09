import {
  Add,
  DeleteOutline,
  GavelOutlined,
  HistoryOutlined,
  ScienceOutlined,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Divider,
  FormControl,
  FormLabel,
  IconButton,
  Input,
  Option,
  Select,
  Sheet,
  Stack,
  Switch,
  Typography,
} from '@mui/joy'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import PropTypes from 'prop-types'
import { useEffect, useMemo, useState } from 'react'

import { useCircleMembers } from '@/queries/UserQueries'

import { crewRankLabel } from './crewRank'
import { CrewShiftTag } from './crewShift'
import {
  OT_FORM_KINDS,
  breakdown,
  classifyHoldover,
  formatChangedAt,
  formatDay,
  formatHours,
  isoDay,
  otEntryError,
  otKindInfo,
  tomorrowIso,
  topChangeText,
  topEmailInfo,
} from './forceListRules'
import {
  FORCE_LIST_KEY,
  OT_LOG_KEY,
  SCHEDULE_SETTINGS_KEY,
  TOP_LOG_KEY,
  clearTestData,
  deleteOtEntry,
  loadTestData,
  saveOtEntry,
  saveScheduleSettings,
  useForceList,
  useOtLog,
  useScheduleSettings,
  useTopLog,
} from './forceListApi'

// Force list (Schedule module). Ranked by this year's OT hours, least at the
// top; ties go to the least senior person. Only A/B/C crew are on it. Shows
// who would be forced next for a chosen workday (skipping the crew on duty),
// and the OT log it's built from. Crew admins and managers can log OT,
// delete entries, and load or clear made-up test entries until the real 2026
// numbers are in. Rules: project doc schedule-policy-rules.

const useInvalidate = () => {
  const queryClient = useQueryClient()
  return () => {
    queryClient.invalidateQueries({ queryKey: FORCE_LIST_KEY })
    queryClient.invalidateQueries({ queryKey: OT_LOG_KEY })
    queryClient.invalidateQueries({ queryKey: TOP_LOG_KEY })
  }
}

const memberName = m => m?.displayName || m?.username || ''

const KindChip = ({ kind }) => {
  const info = otKindInfo(kind)
  return (
    <Chip size='sm' variant='soft' color={info?.color || 'neutral'}>
      {info?.label || kind}
    </Chip>
  )
}

KindChip.propTypes = { kind: PropTypes.string }

const ForceRow = ({ row, isNext }) => {
  const rank = crewRankLabel(row.rank)
  const parts = breakdown(row)
  return (
    <Box
      data-testid='force-row'
      data-next={isNext ? 'true' : 'false'}
      sx={{
        alignItems: 'center',
        bgcolor: isNext ? 'danger.softBg' : undefined,
        display: 'grid',
        gap: 1.5,
        gridTemplateColumns: '2.25rem 1fr auto',
        px: { xs: 1.5, sm: 2 },
        py: 1.25,
      }}
    >
      <Typography
        level='title-md'
        textColor='text.tertiary'
        sx={{ fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}
      >
        {row.position}
      </Typography>
      <Box sx={{ minWidth: 0 }}>
        <Stack direction='row' spacing={1} alignItems='center'>
          <Typography level='title-sm' noWrap>
            {row.name}
          </Typography>
          {isNext && (
            <Chip size='sm' color='danger' variant='solid'>
              Next up
            </Chip>
          )}
        </Stack>
        <Stack direction='row' spacing={1} alignItems='center'>
          <CrewShiftTag shift={row.shift} />
          {rank && (
            <Typography level='body-xs' textColor='text.secondary'>
              {rank}
            </Typography>
          )}
        </Stack>
      </Box>
      <Box sx={{ textAlign: 'right' }}>
        <Typography
          level='title-sm'
          sx={{ fontVariantNumeric: 'tabular-nums' }}
        >
          {formatHours(row.minutes)} h
        </Typography>
        {parts && (
          <Typography level='body-xs' textColor='text.tertiary'>
            {parts}
          </Typography>
        )}
      </Box>
    </Box>
  )
}

ForceRow.propTypes = {
  isNext: PropTypes.bool,
  row: PropTypes.object.isRequired,
}

// Log OT form (crew admins and managers).
const OtForm = ({ members, onDone }) => {
  const invalidate = useInvalidate()
  const [userId, setUserId] = useState(null)
  const [workDate, setWorkDate] = useState(isoDay(new Date()))
  const [kind, setKind] = useState('OT')
  const [hours, setHours] = useState('24')
  const [startTime, setStartTime] = useState('')
  const [note, setNote] = useState('')
  const [error, setError] = useState(null)

  const mutation = useMutation({
    mutationFn: saveOtEntry,
    onSuccess: () => {
      invalidate()
      onDone()
    },
    onError: err => setError(err.message),
  })

  const holdoverAs = kind === 'HOLDOVER' ? classifyHoldover(hours) : null

  const submit = e => {
    e.preventDefault()
    const fields = { hours, kind, note, startTime, userId, workDate }
    const problem = otEntryError(fields)
    setError(problem)
    if (!problem) mutation.mutate(fields)
  }

  const box = { flex: { xs: '1 1 100%', sm: '1 1 0' }, minWidth: 0 }

  return (
    <Sheet
      component='form'
      data-testid='ot-form'
      onSubmit={submit}
      variant='outlined'
      sx={{ borderRadius: 'lg', mb: 2, p: 2 }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
        <FormControl sx={box}>
          <FormLabel>Who</FormLabel>
          <Select
            aria-label='Who'
            placeholder='Pick a person'
            value={userId}
            onChange={(_, v) => setUserId(v)}
          >
            {members.map(m => (
              <Option key={m.userId} value={m.userId}>
                {memberName(m)}
              </Option>
            ))}
          </Select>
        </FormControl>
        <FormControl sx={box}>
          <FormLabel>Workday</FormLabel>
          <Input
            type='date'
            value={workDate}
            onChange={e => setWorkDate(e.target.value)}
            slotProps={{ input: { 'aria-label': 'Workday' } }}
          />
        </FormControl>
        <FormControl sx={box}>
          <FormLabel>Kind</FormLabel>
          <Select
            aria-label='Kind'
            value={kind}
            onChange={(_, v) => setKind(v)}
          >
            {OT_FORM_KINDS.map(k => (
              <Option key={k.value} value={k.value}>
                {k.label}
              </Option>
            ))}
          </Select>
        </FormControl>
      </Box>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mt: 1.5 }}>
        <FormControl sx={box}>
          <FormLabel>
            {kind === 'HOLDOVER' ? 'Hours past shift end' : 'Hours'}
          </FormLabel>
          <Input
            value={hours}
            onChange={e => setHours(e.target.value)}
            slotProps={{
              input: { 'aria-label': 'Hours', inputMode: 'decimal' },
            }}
          />
        </FormControl>
        <FormControl sx={box}>
          <FormLabel>Start (optional)</FormLabel>
          <Input
            value={startTime}
            placeholder='07:00'
            onChange={e => setStartTime(e.target.value)}
            slotProps={{ input: { 'aria-label': 'Start time', maxLength: 5 } }}
          />
        </FormControl>
        <FormControl sx={{ ...box, flex: { xs: '1 1 100%', sm: '2 1 0' } }}>
          <FormLabel>Note (optional)</FormLabel>
          <Input
            value={note}
            placeholder='Covering vacation, training…'
            onChange={e => setNote(e.target.value)}
            slotProps={{ input: { 'aria-label': 'Note', maxLength: 200 } }}
          />
        </FormControl>
      </Box>
      {holdoverAs && (
        <Typography
          level='body-sm'
          textColor='text.secondary'
          data-testid='ot-holdover-as'
          sx={{ mt: 1 }}
        >
          Logs as{' '}
          <strong>{holdoverAs === 'HOLD' ? 'Hold' : 'OT Forced'}</strong> (under
          4 h past shift end is a Hold, 4 h or more is a Force).
        </Typography>
      )}
      {error && (
        <Typography
          level='body-sm'
          color='danger'
          data-testid='ot-error'
          sx={{ mt: 1 }}
        >
          {error}
        </Typography>
      )}
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 2 }}>
        <Button variant='plain' color='neutral' onClick={onDone}>
          Cancel
        </Button>
        <Button type='submit' loading={mutation.isPending}>
          Save
        </Button>
      </Box>
    </Sheet>
  )
}

OtForm.propTypes = {
  members: PropTypes.array.isRequired,
  onDone: PropTypes.func.isRequired,
}

// One OT log line. Delete takes two taps.
const OtRow = ({ entry, name, canManage, onDelete }) => {
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (!confirming) return undefined
    const id = setTimeout(() => setConfirming(false), 4000)
    return () => clearTimeout(id)
  }, [confirming])
  return (
    <Box
      data-testid='ot-row'
      sx={{
        alignItems: 'center',
        display: 'flex',
        gap: 1,
        px: { xs: 1.5, sm: 2 },
        py: 1,
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Stack direction='row' spacing={1} alignItems='center'>
          <Typography level='title-sm' noWrap>
            {name}
          </Typography>
          <KindChip kind={entry.kind} />
          {entry.isTest && (
            <Chip size='sm' variant='outlined' color='neutral'>
              TEST
            </Chip>
          )}
        </Stack>
        <Typography level='body-xs' textColor='text.tertiary' noWrap>
          {formatDay(entry.workDate)}
          {entry.startTime ? ` · from ${entry.startTime}` : ''}
          {entry.note && !entry.isTest ? ` · ${entry.note}` : ''}
        </Typography>
      </Box>
      <Typography
        level='title-sm'
        sx={{ fontVariantNumeric: 'tabular-nums', whiteSpace: 'nowrap' }}
      >
        {formatHours(entry.minutes)} h
      </Typography>
      {canManage &&
        (confirming ? (
          <Button size='sm' color='danger' onClick={() => onDelete(entry.id)}>
            Delete
          </Button>
        ) : (
          <IconButton
            size='sm'
            variant='plain'
            color='neutral'
            aria-label='Delete entry'
            onClick={() => setConfirming(true)}
          >
            <DeleteOutline />
          </IconButton>
        ))}
    </Box>
  )
}

OtRow.propTypes = {
  canManage: PropTypes.bool,
  entry: PropTypes.object.isRequired,
  name: PropTypes.string,
  onDelete: PropTypes.func.isRequired,
}

// The "email the new #1" switch (admins and managers). Off by default.
const TopEmailSwitch = () => {
  const queryClient = useQueryClient()
  const { data: settings } = useScheduleSettings()
  const [error, setError] = useState(null)
  const save = useMutation({
    mutationFn: saveScheduleSettings,
    onSuccess: res => {
      setError(null)
      queryClient.setQueryData(SCHEDULE_SETTINGS_KEY, res)
    },
    onError: err => setError(err.message),
  })
  if (!settings?.canEdit) return null
  const on = Boolean(settings.emailTop)
  return (
    <Box
      data-testid='top-email'
      sx={{
        borderBottom: '1px solid',
        borderColor: 'divider',
        px: { xs: 1.5, sm: 2 },
        py: 1.25,
      }}
    >
      <Typography
        component='label'
        level='title-sm'
        startDecorator={
          <Switch
            checked={on}
            disabled={save.isPending}
            onChange={e => save.mutate({ emailTop: e.target.checked })}
            slotProps={{
              input: {
                'aria-label': 'Email the new #1',
                'data-testid': 'top-email-switch',
              },
            }}
            sx={{ mr: 1 }}
          />
        }
      >
        Email the new #1
      </Typography>
      <Typography level='body-xs' textColor='text.tertiary' sx={{ mt: 0.5 }}>
        {on
          ? 'Whoever becomes #1 gets one email at the address set for them in Crew Users.'
          : 'Off: nobody is emailed. Changes are still logged below.'}
        {on && !settings.emailReady
          ? ' The server has no email settings yet, so nothing will actually be sent.'
          : ''}
      </Typography>
      {error && (
        <Typography level='body-xs' color='danger' sx={{ mt: 0.5 }}>
          {error}
        </Typography>
      )}
    </Box>
  )
}

// Who was #1 on the force list and when (like Todd's Force History tab).
const TopLog = ({ rows }) => (
  <Sheet
    variant='outlined'
    data-testid='top-log'
    sx={{ borderRadius: 'lg', mt: 1, overflow: 'hidden' }}
  >
    <TopEmailSwitch />
    {rows.length === 0 ? (
      <Typography
        level='body-sm'
        textColor='text.tertiary'
        sx={{ px: 2, py: 3, textAlign: 'center' }}
      >
        No changes logged yet this year.
      </Typography>
    ) : (
      rows.map((r, i) => {
        const email = topEmailInfo(r.emailStatus)
        const change = topChangeText(r)
        return (
          <Box key={r.id}>
            {i > 0 && <Divider />}
            <Box
              data-testid='top-row'
              sx={{
                alignItems: 'center',
                display: 'flex',
                gap: 1,
                px: { xs: 1.5, sm: 2 },
                py: 1,
              }}
            >
              <Box sx={{ flex: 1, minWidth: 0 }}>
                <Stack direction='row' spacing={1} alignItems='center'>
                  <Typography level='title-sm' noWrap>
                    #1 {r.name}
                  </Typography>
                  {email && (
                    <Chip size='sm' variant='soft' color={email.color}>
                      {email.label}
                    </Chip>
                  )}
                </Stack>
                <Typography level='body-xs' textColor='text.tertiary' noWrap>
                  {formatChangedAt(r.changedAt)}
                  {change ? ` · ${change}` : ''}
                </Typography>
              </Box>
              <Typography
                level='title-sm'
                sx={{
                  fontVariantNumeric: 'tabular-nums',
                  whiteSpace: 'nowrap',
                }}
              >
                {formatHours(r.minutes)} h
              </Typography>
            </Box>
          </Box>
        )
      })
    )}
  </Sheet>
)

TopLog.propTypes = { rows: PropTypes.array.isRequired }

const ForceList = () => {
  const invalidate = useInvalidate()
  const [date, setDate] = useState(tomorrowIso())
  const [adding, setAdding] = useState(false)
  const [showLog, setShowLog] = useState(false)
  const [showTop, setShowTop] = useState(false)
  const [actionError, setActionError] = useState(null)
  const { data, isLoading, error } = useForceList(date)
  const { data: log = [] } = useOtLog(data?.year)
  const { data: topData } = useTopLog(data?.year)
  const topRows = topData?.res || []
  const { data: membersData } = useCircleMembers()

  const canManage = Boolean(data?.canManage)
  const rows = data?.rows || []
  const next = data?.nextForced

  // Everyone except the original owner account, by name.
  const members = useMemo(
    () =>
      (membersData?.res || [])
        .filter(m => m.userType !== 0 && m.isActive !== false)
        .slice()
        .sort((a, b) => memberName(a).localeCompare(memberName(b))),
    [membersData],
  )
  const nameOf = useMemo(() => {
    const map = new Map(members.map(m => [m.userId, memberName(m)]))
    return id => map.get(id) || 'Former member'
  }, [members])

  const onError = err => setActionError(err.message)
  const onSuccess = () => {
    setActionError(null)
    invalidate()
  }
  const remove = useMutation({ mutationFn: deleteOtEntry, onError, onSuccess })
  const loadTest = useMutation({ mutationFn: loadTestData, onError, onSuccess })
  const clearTest = useMutation({
    mutationFn: clearTestData,
    onError,
    onSuccess,
  })

  return (
    <Box sx={{ mb: 4 }}>
      <Stack direction='row' alignItems='center' spacing={1} sx={{ mb: 1.25 }}>
        <GavelOutlined color='danger' />
        <Typography level='title-lg' sx={{ fontWeight: 650, flex: 1 }}>
          Force list{data?.year ? ` · ${data.year}` : ''}
        </Typography>
        {canManage && !adding && (
          <Button
            size='sm'
            startDecorator={<Add />}
            onClick={() => setAdding(true)}
          >
            Log OT
          </Button>
        )}
      </Stack>
      <Typography level='body-sm' textColor='text.secondary' sx={{ mb: 1.5 }}>
        Least OT hours this year at the top. Every OT hour counts (OT, OT
        Forced, Hold, training). Ties go to the least senior. A, B and C crew
        only.
      </Typography>

      {data?.testEntries > 0 && (
        <Sheet
          variant='soft'
          color='warning'
          data-testid='force-test-banner'
          sx={{
            alignItems: 'center',
            borderRadius: 'lg',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1,
            mb: 1.5,
            p: 1.5,
          }}
        >
          <ScienceOutlined />
          <Typography level='body-sm' sx={{ flex: 1, minWidth: 200 }}>
            Test numbers ({data.testEntries} made-up entries). Not real until
            the 2026 hours are loaded.
          </Typography>
          {canManage && (
            <Button
              size='sm'
              variant='outlined'
              color='warning'
              loading={clearTest.isPending}
              onClick={() => clearTest.mutate()}
            >
              Clear test data
            </Button>
          )}
        </Sheet>
      )}

      {adding && <OtForm members={members} onDone={() => setAdding(false)} />}
      {(error || actionError) && (
        <Typography level='body-sm' color='danger' sx={{ mb: 1.5 }}>
          {actionError || error.message}
        </Typography>
      )}

      <Sheet
        variant='soft'
        data-testid='force-next'
        sx={{
          alignItems: 'center',
          borderRadius: 'lg',
          display: 'flex',
          flexWrap: 'wrap',
          gap: 1.5,
          mb: 1.5,
          p: 1.5,
        }}
      >
        <FormControl size='sm' sx={{ width: 170 }}>
          <FormLabel>Workday to fill</FormLabel>
          <Input
            type='date'
            value={date}
            onChange={e => e.target.value && setDate(e.target.value)}
            slotProps={{ input: { 'aria-label': 'Workday to fill' } }}
          />
        </FormControl>
        <Box sx={{ flex: 1, minWidth: 200 }}>
          {data && (
            <>
              <Typography level='body-xs' textColor='text.tertiary'>
                {formatDay(data.date)} · {data.onDuty} shift on duty
              </Typography>
              <Typography level='title-md' data-testid='force-next-name'>
                {next
                  ? `Next forced: ${next.name} (${formatHours(next.minutes)} h)`
                  : 'Nobody eligible'}
              </Typography>
            </>
          )}
        </Box>
      </Sheet>
      <Typography
        level='body-xs'
        textColor='text.tertiary'
        sx={{ mb: 1.5, mt: -0.5 }}
      >
        Skips the crew on duty that day. Leave before or after the OT isn&apos;t
        checked yet (time off comes later), so confirm before forcing.
      </Typography>

      {isLoading ? (
        <Box sx={{ display: 'grid', placeItems: 'center', py: 4 }}>
          <CircularProgress size='sm' />
        </Box>
      ) : rows.length === 0 ? (
        <Sheet
          variant='outlined'
          data-testid='force-empty'
          sx={{ borderRadius: 'lg', px: 2, py: 4, textAlign: 'center' }}
        >
          <Typography level='body-sm' textColor='text.tertiary'>
            Nobody on A, B or C shift yet. Set shifts on Settings → Crew Users.
          </Typography>
        </Sheet>
      ) : (
        <Sheet
          variant='outlined'
          data-testid='force-list'
          sx={{ borderRadius: 'lg', overflow: 'hidden' }}
        >
          {rows.map((r, i) => (
            <Box key={r.userId}>
              {i > 0 && <Divider />}
              <ForceRow row={r} isNext={next?.userId === r.userId} />
            </Box>
          ))}
        </Sheet>
      )}

      <Stack
        direction='row'
        spacing={1}
        alignItems='center'
        sx={{ flexWrap: 'wrap', mt: 1.5 }}
      >
        <Button
          size='sm'
          variant='plain'
          data-testid='ot-log-toggle'
          onClick={() => setShowLog(s => !s)}
        >
          {showLog ? 'Hide OT log' : `Show OT log (${log.length})`}
        </Button>
        <Button
          size='sm'
          variant='plain'
          data-testid='top-log-toggle'
          startDecorator={<HistoryOutlined />}
          onClick={() => setShowTop(s => !s)}
        >
          {showTop ? 'Hide #1 log' : `Show #1 log (${topRows.length})`}
        </Button>
        {canManage && !(data?.testEntries > 0) && (
          <Button
            size='sm'
            variant='plain'
            color='neutral'
            startDecorator={<ScienceOutlined />}
            loading={loadTest.isPending}
            onClick={() => loadTest.mutate()}
          >
            Load test data
          </Button>
        )}
      </Stack>

      {showTop && <TopLog rows={topRows} />}

      {showLog && (
        <Sheet
          variant='outlined'
          data-testid='ot-log'
          sx={{ borderRadius: 'lg', mt: 1, overflow: 'hidden' }}
        >
          {log.length === 0 ? (
            <Typography
              level='body-sm'
              textColor='text.tertiary'
              sx={{ px: 2, py: 3, textAlign: 'center' }}
            >
              No OT logged this year yet.
            </Typography>
          ) : (
            log.map((e, i) => (
              <Box key={e.id}>
                {i > 0 && <Divider />}
                <OtRow
                  entry={e}
                  name={nameOf(e.userId)}
                  canManage={canManage}
                  onDelete={id => remove.mutate(id)}
                />
              </Box>
            ))
          )}
        </Sheet>
      )}
    </Box>
  )
}

export default ForceList
