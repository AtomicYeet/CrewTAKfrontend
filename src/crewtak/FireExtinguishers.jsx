import {
  CheckCircle,
  ChevronLeft,
  ChevronRight,
  RadioButtonUnchecked,
  WarningAmber,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Chip,
  Container,
  IconButton,
  Input,
  Sheet,
  Typography,
} from '@mui/joy'
import PropTypes from 'prop-types'
import { useState } from 'react'

import {
  checkLine,
  groupAreas,
  issueError,
  MAX_ISSUE,
  monthLabel,
  shiftMonth,
} from './extinguisherRules'
import { useExtinguisherChange, useExtinguishers } from './extinguishersApi'
import { ModuleHeader } from './ModulePlaceholder'
import { SHIFT_COLORS } from './shifts'

// Fire Extinguishers module (/extinguishers): the areas each shift inspects
// every month, crossed off as they're done. Starts over on the 1st; earlier
// months are read-only. Crossed off by hand until Aerosimple is connected.

const areaShape = PropTypes.shape({
  check: PropTypes.shape({
    at: PropTypes.string,
    by: PropTypes.string,
    issue: PropTypes.bool,
    note: PropTypes.string,
    source: PropTypes.string,
  }),
  key: PropTypes.string,
  name: PropTypes.string,
})

const IssueForm = ({ area, month, onClose }) => {
  const [note, setNote] = useState(area.check?.note || '')
  const [error, setError] = useState(null)
  const save = useExtinguisherChange({
    onError: err => setError(err.message),
  })
  const submit = e => {
    e.preventDefault()
    const problem = issueError(note)
    setError(problem)
    if (problem) return
    save.mutate(
      { done: true, issue: true, key: area.key, month, note },
      { onSuccess: onClose },
    )
  }
  return (
    <Box component='form' onSubmit={submit} sx={{ mt: 1, width: '100%' }}>
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        <Input
          size='sm'
          value={note}
          onChange={e => setNote(e.target.value)}
          placeholder="What's wrong, and which extinguisher?"
          slotProps={{
            input: {
              'aria-label': "What's wrong",
              autoComplete: 'off',
              autoFocus: true,
              maxLength: MAX_ISSUE,
            },
          }}
          sx={{ flex: '1 1 220px' }}
        />
        <Button size='sm' variant='plain' color='neutral' onClick={onClose}>
          Cancel
        </Button>
        <Button size='sm' type='submit' color='danger' loading={save.isPending}>
          Save
        </Button>
      </Box>
      <Typography
        level='body-xs'
        color={error ? 'danger' : undefined}
        sx={{ mt: 0.5 }}
      >
        {error || 'Saving marks the area done, with a red flag.'}
      </Typography>
    </Box>
  )
}

IssueForm.propTypes = {
  area: areaShape.isRequired,
  month: PropTypes.string.isRequired,
  onClose: PropTypes.func.isRequired,
}

const AreaRow = ({ area, month, onError, readOnly }) => {
  const [flagging, setFlagging] = useState(false)
  const change = useExtinguisherChange({
    onError: err => onError(err.message),
    onMutate: () => onError(null),
  })
  const { check } = area
  const StatusIcon = !check
    ? RadioButtonUnchecked
    : check.issue
      ? WarningAmber
      : CheckCircle
  const iconColor = !check
    ? 'neutral.400'
    : check.issue
      ? 'danger.500'
      : 'success.500'
  return (
    <Box
      data-testid={`extinguisher-${area.key}`}
      sx={{
        alignItems: 'center',
        borderTop: '1px solid',
        // After borderTop, which would reset it.
        borderTopColor: 'divider',
        display: 'flex',
        flexWrap: 'wrap',
        gap: 1,
        px: 2,
        py: 1.25,
      }}
    >
      <StatusIcon sx={{ color: iconColor }} />
      <Box sx={{ flex: '1 1 120px', minWidth: 0 }}>
        <Typography
          level='title-md'
          sx={
            check && {
              color: 'text.tertiary',
              textDecoration: 'line-through',
            }
          }
        >
          {area.name}
        </Typography>
        {check && <Typography level='body-xs'>{checkLine(check)}</Typography>}
        {check?.issue && (
          <Typography
            level='body-sm'
            color='danger'
            sx={{ fontWeight: 600, overflowWrap: 'anywhere' }}
          >
            Issue found: {check.note}
          </Typography>
        )}
        {!check && readOnly && (
          <Typography level='body-xs'>Not crossed off</Typography>
        )}
      </Box>
      {!readOnly && !flagging && (
        <Box sx={{ display: 'flex', gap: 1, ml: 'auto' }}>
          <Button
            size='sm'
            variant='plain'
            color='danger'
            onClick={() => setFlagging(true)}
          >
            {check?.issue ? 'Edit issue' : 'Issue'}
          </Button>
          {(!check || check.source === 'hand') && (
            <Button
              size='sm'
              variant={check ? 'plain' : 'soft'}
              color={check ? 'neutral' : 'success'}
              loading={change.isPending}
              onClick={() =>
                change.mutate({ done: !check, key: area.key, month })
              }
            >
              {check ? 'Undo' : 'Done'}
            </Button>
          )}
        </Box>
      )}
      {flagging && (
        <IssueForm
          area={area}
          month={month}
          onClose={() => setFlagging(false)}
        />
      )}
    </Box>
  )
}

AreaRow.propTypes = {
  area: areaShape.isRequired,
  month: PropTypes.string.isRequired,
  onError: PropTypes.func.isRequired,
  readOnly: PropTypes.bool,
}

const FireExtinguishers = () => {
  // '' follows the current month, so the page turns over on the 1st.
  const [picked, setPicked] = useState('')
  const [saveError, setSaveError] = useState(null)
  const { data, error } = useExtinguishers(picked)
  const month = data?.month
  const past = Boolean(data) && month !== data.currentMonth
  const go = by => {
    const next = shiftMonth(month, by)
    setSaveError(null)
    setPicked(next === data.currentMonth ? '' : next)
  }
  return (
    <Container maxWidth='md' sx={{ py: 3 }}>
      <ModuleHeader title='Fire Extinguishers' />
      {(saveError || error) && (
        <Typography level='body-sm' color='danger' sx={{ mb: 2 }}>
          {saveError || error.message}
        </Typography>
      )}
      {data && (
        <>
          <Box
            sx={{
              alignItems: 'center',
              display: 'flex',
              gap: 1,
              justifyContent: 'center',
              mb: 2,
            }}
          >
            <IconButton
              aria-label='Previous month'
              disabled={month <= data.earliestMonth}
              onClick={() => go(-1)}
            >
              <ChevronLeft />
            </IconButton>
            <Typography
              level='title-lg'
              data-testid='extinguisher-month'
              sx={{ minWidth: 160, textAlign: 'center' }}
            >
              {monthLabel(month)}
            </Typography>
            <IconButton
              aria-label='Next month'
              disabled={!past}
              onClick={() => go(1)}
            >
              <ChevronRight />
            </IconButton>
          </Box>
          {groupAreas(data.res).map(g => (
            <Sheet
              key={g.shift}
              variant='outlined'
              sx={{ borderRadius: 'lg', mb: 2, overflow: 'hidden' }}
            >
              <Box
                sx={{
                  alignItems: 'center',
                  display: 'flex',
                  justifyContent: 'space-between',
                  px: 2,
                  py: 1.25,
                }}
              >
                <Chip color={SHIFT_COLORS[g.shift]} variant='soft'>
                  {g.shift} Shift
                </Chip>
                <Typography level='body-sm'>
                  {g.done} of {g.areas.length} done
                </Typography>
              </Box>
              {g.areas.map(area => (
                <AreaRow
                  key={`${month}-${area.key}`}
                  area={area}
                  month={month}
                  onError={setSaveError}
                  readOnly={past}
                />
              ))}
            </Sheet>
          ))}
          <Typography
            level='body-xs'
            sx={{ color: 'text.tertiary', textAlign: 'center' }}
          >
            Crossing an area off here doesn&apos;t submit its Aerosimple form.
          </Typography>
        </>
      )}
    </Container>
  )
}

export default FireExtinguishers
