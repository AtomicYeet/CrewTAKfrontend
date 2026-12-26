import { AttachFile, ExpandMore, SearchRounded } from '@mui/icons-material'
import {
  Box,
  Button,
  Chip,
  Container,
  Input,
  Link,
  Option,
  Select,
  Sheet,
  Typography,
} from '@mui/joy'
import { keepPreviousData, useInfiniteQuery } from '@tanstack/react-query'
import PropTypes from 'prop-types'
import { useEffect, useState } from 'react'

import { apiClient } from '@/utils/ApiClient'

import { absoluteLink } from './documents'
import { ModuleHeader } from './ModulePlaceholder'
import {
  entryText,
  foundText,
  otHours,
  sectionLines,
  SECTIONS,
  shiftDates,
  whoWorked,
} from './shiftHistoryRules'
import { SHIFT_COLORS, SHIFT_NAMES } from './shifts'

// Shift History module (/history): a read-only record of every finished
// 48-hour shift, saved by the server at 07:00 when it ends. The search finds
// shifts by person, watch, phone, door, flight, date...; a search like
// "michael 3a" also counts how many times it happened.
// Backend: internal/crewtak/history/history.go.

const fetchPage = async ({ before, q, shift }) => {
  const params = new URLSearchParams()
  if (q) params.set('q', q)
  if (shift) params.set('shift', shift)
  if (before) params.set('before', before)
  const resp = await apiClient.get(`/crewtak/shift-history?${params}`)
  const body = await resp?.json().catch(() => null)
  if (!resp?.ok)
    throw new Error(body?.error || 'Could not load the shift history')
  return body
}

const useShiftHistory = (q, shift) =>
  useInfiniteQuery({
    queryFn: ({ pageParam }) => fetchPage({ before: pageParam, q, shift }),
    initialPageParam: '',
    placeholderData: keepPreviousData,
    getNextPageParam: page =>
      page.more ? page.res[page.res.length - 1].tour : undefined,
    queryKey: ['crewtakShiftHistory', q, shift],
  })

const useDebounced = (value, ms) => {
  const [settled, setSettled] = useState(value)
  useEffect(() => {
    const id = setTimeout(() => setSettled(value), ms)
    return () => clearTimeout(id)
  }, [value, ms])
  return settled
}

const FileLink = ({ file }) => (
  <Link
    href={absoluteLink(apiClient.getApiURL(), file.url)}
    level='body-sm'
    rel='noopener noreferrer'
    startDecorator={<AttachFile fontSize='small' />}
    target='_blank'
    sx={{ overflowWrap: 'anywhere' }}
  >
    {file.name}
  </Link>
)

FileLink.propTypes = { file: PropTypes.object.isRequired }

const Item = ({ entry, note, value }) => (
  <Typography level='body-sm' textColor='text.primary'>
    {value}
    {note && (
      <Typography textColor='text.tertiary' sx={{ ml: 1 }}>
        {note}
      </Typography>
    )}
    {entry.file && (
      <Box component='span' sx={{ ml: 1 }}>
        <FileLink file={entry.file} />
      </Box>
    )}
  </Typography>
)

Item.propTypes = {
  entry: PropTypes.object.isRequired,
  note: PropTypes.string,
  value: PropTypes.string,
}

const Section = ({ entries, kind, title }) => {
  const lines = sectionLines(entries, kind)
  if (!lines.length) return null
  return (
    <Box data-testid={`history-${kind}`} sx={{ minWidth: 0 }}>
      <Typography
        level='body-xs'
        sx={{
          fontWeight: 700,
          letterSpacing: '0.08em',
          mb: 0.5,
          textTransform: 'uppercase',
        }}
      >
        {title}
      </Typography>
      <Box
        sx={{
          columnGap: 1.5,
          display: 'grid',
          gridTemplateColumns: 'minmax(84px, auto) minmax(0, 1fr)',
          rowGap: 0.5,
        }}
      >
        {lines.map(line => (
          <Box key={line.items[0].entry.id} sx={{ display: 'contents' }}>
            <Typography level='body-sm' textColor='text.secondary'>
              {line.label}
            </Typography>
            <Box sx={{ minWidth: 0, overflowWrap: 'anywhere' }}>
              {line.items.map(i => (
                <Item key={i.entry.id} {...i} />
              ))}
            </Box>
          </Box>
        ))}
      </Box>
    </Box>
  )
}

Section.propTypes = {
  entries: PropTypes.array.isRequired,
  kind: PropTypes.string.isRequired,
  title: PropTypes.string.isRequired,
}

const sectionTitle = kind => SECTIONS.find(s => s.kind === kind)?.title

const ShiftCard = ({ record }) => {
  const [open, setOpen] = useState(false)
  const { entries, matches } = record
  const worked = whoWorked(entries)
  const found = entries.filter(e => matches.includes(e.id))

  return (
    <Sheet
      data-testid={`history-shift-${record.tour}`}
      variant='outlined'
      sx={{ borderRadius: 'lg', mb: 1.5, overflow: 'hidden' }}
    >
      <Box
        component='button'
        type='button'
        aria-expanded={open}
        onClick={() => setOpen(o => !o)}
        sx={{
          alignItems: 'center',
          bgcolor: 'transparent',
          border: 0,
          color: 'inherit',
          cursor: 'pointer',
          display: 'flex',
          font: 'inherit',
          gap: 1.5,
          px: 2,
          py: 1.25,
          textAlign: 'start',
          width: '100%',
          '&:hover': { bgcolor: 'background.level1' },
        }}
      >
        <Chip color={SHIFT_COLORS[record.shift]} variant='solid'>
          {record.shift} Shift
        </Chip>
        <Box sx={{ flex: 1, minWidth: 0 }}>
          <Typography level='title-md'>{shiftDates(record)}</Typography>
          <Typography
            data-testid='history-worked'
            level='body-sm'
            sx={{ overflowWrap: 'anywhere' }}
          >
            {worked.length
              ? worked
                  .map(p => (p.ot ? `${p.name} (OT ${otHours(p.ot)})` : p.name))
                  .join(', ')
              : 'No assignments recorded'}
          </Typography>
        </Box>
        <ExpandMore
          sx={{
            transform: open ? 'rotate(180deg)' : 'none',
            transition: 'transform 150ms',
          }}
        />
      </Box>
      {!open && found.length > 0 && (
        <Box data-testid='history-matches' sx={{ pb: 1.25, px: 2 }}>
          {found.map(e => {
            const { label, note, value } = entryText(e)
            return (
              <Typography
                key={e.id}
                level='body-sm'
                sx={{ overflowWrap: 'anywhere' }}
              >
                {[sectionTitle(e.kind), label, value, note]
                  .filter((t, i, all) => t && all.indexOf(t) === i)
                  .join(' · ')}
              </Typography>
            )
          })}
        </Box>
      )}
      {open && (
        <Box
          data-testid='history-details'
          sx={{
            borderTop: '1px solid',
            borderTopColor: 'divider',
            columnGap: 4,
            display: 'grid',
            gridTemplateColumns: { md: '1fr 1fr', xs: '1fr' },
            p: 2,
            rowGap: 2.5,
          }}
        >
          {SECTIONS.map(s => (
            <Section key={s.kind} entries={entries} {...s} />
          ))}
          {!entries.length && (
            <Typography level='body-sm'>
              Nothing was filled in on this shift.
            </Typography>
          )}
          {record.backfilled && (
            <Typography
              level='body-xs'
              sx={{ color: 'text.tertiary', gridColumn: '1 / -1' }}
            >
              From before Shift History was added: AWS events weren’t kept, and
              phones show only the last person to hold each one.
            </Typography>
          )}
        </Box>
      )}
    </Sheet>
  )
}

ShiftCard.propTypes = { record: PropTypes.object.isRequired }

const ShiftHistory = () => {
  const [text, setText] = useState('')
  const [shift, setShift] = useState('')
  const q = useDebounced(text.trim(), 300)
  const {
    data,
    error,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isLoading,
  } = useShiftHistory(q, shift)
  const records = data?.pages.flatMap(p => p.res) || []
  const totals = data?.pages[0]
  const filtered = Boolean(q || shift)

  return (
    <Container maxWidth='md' sx={{ py: 3 }}>
      <ModuleHeader title='Shift History' wip={false} />
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1, mb: 1 }}>
        <Input
          placeholder='Name, watch, door, flight, date…'
          startDecorator={<SearchRounded />}
          value={text}
          onChange={e => setText(e.target.value)}
          slotProps={{
            input: { 'aria-label': 'Search shift history', type: 'search' },
          }}
          sx={{ flex: '1 1 240px' }}
        />
        <Select
          value={shift}
          onChange={(_e, v) => setShift(v || '')}
          slotProps={{ button: { 'aria-label': 'Shift' } }}
          sx={{ minWidth: 130 }}
        >
          <Option value=''>All shifts</Option>
          {SHIFT_NAMES.map(s => (
            <Option key={s} value={s}>
              {s} Shift
            </Option>
          ))}
        </Select>
      </Box>
      <Typography
        data-testid='history-found'
        level='body-sm'
        sx={{ mb: 2, minHeight: '1.5em' }}
      >
        {totals && filtered
          ? foundText(totals)
          : 'Search for who had what, like “Michael 3a day 1”, to see how often.'}
      </Typography>

      {error && (
        <Typography color='danger' level='body-sm' sx={{ mb: 2 }}>
          {error.message}
        </Typography>
      )}
      {records.map(r => (
        <ShiftCard key={r.tour} record={r} />
      ))}
      {!records.length && !error && (
        <Sheet
          variant='outlined'
          sx={{ borderRadius: 'lg', px: 2, py: 5, textAlign: 'center' }}
        >
          <Typography level='body-sm'>
            {isLoading
              ? 'Loading…'
              : filtered
                ? 'No shifts match'
                : 'The first shift is saved here when it ends at 0700.'}
          </Typography>
        </Sheet>
      )}
      {hasNextPage && (
        <Box sx={{ textAlign: 'center' }}>
          <Button
            loading={isFetchingNextPage}
            variant='plain'
            onClick={() => fetchNextPage()}
          >
            Older shifts
          </Button>
        </Box>
      )}
    </Container>
  )
}

export default ShiftHistory
