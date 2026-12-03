import {
  Add,
  ArrowBack,
  DeleteOutline,
  EditOutlined,
  HistoryOutlined,
  KeyOutlined,
  PersonOutline,
  SearchRounded,
  Visibility,
  VisibilityOff,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  FormControl,
  FormLabel,
  IconButton,
  Input,
  Link,
  Sheet,
  Typography,
} from '@mui/joy'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import PropTypes from 'prop-types'
import { useEffect, useMemo, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'

import { ModuleHeader } from './ModulePlaceholder'
import {
  formatViewedAt,
  MASK,
  MAX_SECRET_NOTES,
  MAX_SECRET_TITLE,
  MAX_SECRET_USERNAME,
  MAX_SECRET_VALUE,
  REVEAL_MS,
  secretEntryError,
  secretMatches,
} from './passwords'
import {
  deleteSecret,
  revealSecret,
  saveSecret,
  secretsQueryKey,
  secretViewsQueryKey,
  useSecrets,
  useSecretViews,
} from './passwordsApi'
import { BLOCKS_QUERY_KEY } from './resourceBlocksApi'

// Resources → Passwords & PINs block (/resources/<block key>): communal
// department passwords and PIN codes. Each entry: title, username (greyed
// "No username" when blank), password / PIN behind an eye, notes. Passwords
// aren't loaded with the page: tapping the eye fetches that one (the server
// records who and when) and it goes back to dots after 30 seconds. Who can
// view and who can add / edit / delete is set in Resources → Module Settings.

const entryShape = PropTypes.shape({
  id: PropTypes.number,
  notes: PropTypes.string,
  title: PropTypes.string,
  username: PropTypes.string,
})

// Add / edit form. `entry` is set when editing.
const SecretForm = ({ block, entry, onCancel, onSaved }) => {
  const queryClient = useQueryClient()
  const [title, setTitle] = useState(entry?.title || '')
  const [username, setUsername] = useState(entry?.username || '')
  const [secret, setSecret] = useState('')
  const [notes, setNotes] = useState(entry?.notes || '')
  const [showTyped, setShowTyped] = useState(false)
  const [error, setError] = useState(null)

  const mutation = useMutation({
    mutationFn: saveSecret,
    onError: err => setError(err.message),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: secretsQueryKey(block) })
      queryClient.invalidateQueries({ queryKey: BLOCKS_QUERY_KEY })
      onSaved()
    },
  })

  const submit = e => {
    e.preventDefault()
    const fields = { notes, secret, title, username }
    const problem = secretEntryError(fields, !entry)
    setError(problem)
    if (!problem) mutation.mutate({ ...fields, block, id: entry?.id })
  }

  const half = { flex: { sm: '1 1 0', xs: '1 1 100%' }, minWidth: 0 }

  return (
    <Sheet
      component='form'
      data-testid='secret-form'
      autoComplete='off'
      onSubmit={submit}
      variant={entry ? 'soft' : 'outlined'}
      sx={{ borderRadius: entry ? 0 : 'lg', mb: entry ? 0 : 3, p: 2 }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
        <FormControl sx={half}>
          <FormLabel>Title</FormLabel>
          <Input
            value={title}
            onChange={e => setTitle(e.target.value)}
            placeholder='e.g. Gate 3 keypad'
            slotProps={{
              input: {
                'aria-label': 'Title',
                autoComplete: 'off',
                autoFocus: !!entry,
                maxLength: MAX_SECRET_TITLE,
              },
            }}
          />
        </FormControl>
        <FormControl sx={half}>
          <FormLabel>Username (optional)</FormLabel>
          <Input
            value={username}
            onChange={e => setUsername(e.target.value)}
            slotProps={{
              input: {
                'aria-label': 'Username',
                autoCapitalize: 'none',
                autoComplete: 'off',
                maxLength: MAX_SECRET_USERNAME,
                spellCheck: false,
              },
            }}
          />
        </FormControl>
        <FormControl sx={half}>
          <FormLabel>Password or PIN</FormLabel>
          <Input
            value={secret}
            onChange={e => setSecret(e.target.value)}
            type={showTyped ? 'text' : 'password'}
            placeholder={entry ? 'Leave blank to keep the current one' : ''}
            endDecorator={
              <IconButton
                aria-label={showTyped ? 'Hide what you typed' : 'Show what you typed'}
                size='sm'
                variant='plain'
                onClick={() => setShowTyped(s => !s)}
              >
                {showTyped ? <VisibilityOff /> : <Visibility />}
              </IconButton>
            }
            slotProps={{
              input: {
                'aria-label': 'Password or PIN',
                // Shared department codes, not this person's own login:
                // keep the browser from offering to save them.
                autoComplete: 'new-password',
                'data-1p-ignore': true,
                'data-lpignore': 'true',
                maxLength: MAX_SECRET_VALUE,
                spellCheck: false,
              },
            }}
          />
        </FormControl>
        <FormControl sx={half}>
          <FormLabel>Notes (optional)</FormLabel>
          <Input
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder='e.g. Keypad by hangar 3'
            slotProps={{
              input: { 'aria-label': 'Notes', maxLength: MAX_SECRET_NOTES },
            }}
          />
        </FormControl>
      </Box>
      {error && (
        <Typography level='body-sm' color='danger' data-testid='secret-error' sx={{ mt: 1 }}>
          {error}
        </Typography>
      )}
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 2 }}>
        <Button
          variant='plain'
          color='neutral'
          onClick={onCancel}
          disabled={mutation.isPending}
        >
          Cancel
        </Button>
        <Button type='submit' loading={mutation.isPending}>
          {entry ? 'Save' : 'Add entry'}
        </Button>
      </Box>
    </Sheet>
  )
}

SecretForm.propTypes = {
  block: PropTypes.string.isRequired,
  entry: entryShape,
  onCancel: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
}

const SecretRow = ({ block, canManage, entry, onDelete, onEdit, setError }) => {
  const queryClient = useQueryClient()
  const [shown, setShown] = useState(null)
  const [loading, setLoading] = useState(false)
  const [confirming, setConfirming] = useState(false)

  // Back to dots after 30 s.
  useEffect(() => {
    if (shown == null) return undefined
    const id = setTimeout(() => setShown(null), REVEAL_MS)
    return () => clearTimeout(id)
  }, [shown])

  useEffect(() => {
    if (!confirming) return undefined
    const id = setTimeout(() => setConfirming(false), 4000)
    return () => clearTimeout(id)
  }, [confirming])

  const toggle = async () => {
    if (shown != null) {
      setShown(null)
      return
    }
    setLoading(true)
    try {
      setShown(await revealSecret(entry.id))
      setError(null)
      queryClient.invalidateQueries({ queryKey: secretViewsQueryKey(block) })
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  const hasUser = Boolean(entry.username)

  return (
    <Box
      data-testid={`secret-row-${entry.id}`}
      sx={{
        alignItems: 'center',
        borderBottom: '1px solid',
        borderColor: 'divider',
        display: 'flex',
        gap: 1,
        px: 2,
        py: 1.25,
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography level='title-md' sx={{ overflowWrap: 'anywhere' }}>
          {entry.title}
        </Typography>
        <Typography
          level='body-sm'
          data-testid='secret-username'
          data-empty={hasUser ? undefined : 'true'}
          startDecorator={<PersonOutline fontSize='small' />}
          sx={{
            color: hasUser ? 'text.secondary' : 'text.tertiary',
            fontStyle: hasUser ? 'normal' : 'italic',
            opacity: hasUser ? 1 : 0.6,
            overflowWrap: 'anywhere',
          }}
        >
          {hasUser ? entry.username : 'No username'}
        </Typography>
        <Box sx={{ alignItems: 'center', display: 'flex', gap: 0.5 }}>
          <KeyOutlined fontSize='small' sx={{ color: 'text.tertiary' }} />
          <Typography
            level='body-sm'
            data-testid='secret-value'
            data-shown={shown != null ? 'true' : undefined}
            sx={{
              fontFamily: 'code',
              letterSpacing: shown != null ? 'normal' : '0.1em',
              overflowWrap: 'anywhere',
              userSelect: shown != null ? 'text' : 'none',
            }}
          >
            {shown != null ? shown : MASK}
          </Typography>
          {loading ? (
            <CircularProgress size='sm' aria-label='Loading password' />
          ) : (
            <IconButton
              aria-label={`${shown != null ? 'Hide' : 'Show'} password for ${entry.title}`}
              data-testid='secret-eye'
              size='sm'
              variant='plain'
              onClick={toggle}
            >
              {shown != null ? <VisibilityOff /> : <Visibility />}
            </IconButton>
          )}
          {shown != null && (
            <Typography level='body-xs' sx={{ color: 'text.tertiary' }}>
              hides in 30 s
            </Typography>
          )}
        </Box>
        {entry.notes && (
          <Typography level='body-sm' sx={{ overflowWrap: 'anywhere' }}>
            {entry.notes}
          </Typography>
        )}
      </Box>
      {canManage && (
        <IconButton
          aria-label={`Edit ${entry.title}`}
          size='sm'
          variant='plain'
          onClick={onEdit}
        >
          <EditOutlined />
        </IconButton>
      )}
      {canManage &&
        (confirming ? (
          <Button
            color='danger'
            data-testid='secret-confirm-delete'
            size='sm'
            onClick={() => onDelete(entry.id)}
          >
            Delete
          </Button>
        ) : (
          <IconButton
            aria-label={`Delete ${entry.title}`}
            color='danger'
            size='sm'
            variant='plain'
            onClick={() => setConfirming(true)}
          >
            <DeleteOutline />
          </IconButton>
        ))}
    </Box>
  )
}

SecretRow.propTypes = {
  block: PropTypes.string.isRequired,
  canManage: PropTypes.bool,
  entry: entryShape.isRequired,
  onDelete: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
  setError: PropTypes.func.isRequired,
}

// Who tapped the eye, newest first (admins and managers).
const ViewLog = ({ block }) => {
  const { data = [], error, isLoading } = useSecretViews(block, true)
  return (
    <Sheet
      variant='soft'
      data-testid='secret-log'
      sx={{ borderRadius: 'lg', mb: 2, p: 2 }}
    >
      <Typography level='title-sm' sx={{ mb: 1 }}>
        Who viewed passwords (latest 100)
      </Typography>
      {error && (
        <Typography level='body-sm' color='danger'>
          {error.message}
        </Typography>
      )}
      {isLoading && <Typography level='body-sm'>Loading…</Typography>}
      {!isLoading && !error && !data.length && (
        <Typography level='body-sm' sx={{ color: 'text.tertiary' }}>
          Nobody has viewed a password here yet.
        </Typography>
      )}
      {data.map(v => (
        <Typography key={v.id} level='body-sm' data-testid='secret-log-row'>
          <b>{v.userName || 'Someone'}</b> viewed {v.title} ·{' '}
          <Typography component='span' sx={{ color: 'text.tertiary' }}>
            {formatViewedAt(v.viewedAt)}
          </Typography>
        </Typography>
      ))}
    </Sheet>
  )
}

ViewLog.propTypes = { block: PropTypes.string.isRequired }

const Passwords = ({ blockKey }) => {
  const queryClient = useQueryClient()
  const { data, error, isLoading } = useSecrets(blockKey)
  const entries = useMemo(() => data?.entries || [], [data])
  const canManage = Boolean(data?.canManage)
  const title = data?.block?.title || ''
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [query, setQuery] = useState('')
  const [rowError, setRowError] = useState(null)
  const [showLog, setShowLog] = useState(false)

  const remove = useMutation({
    mutationFn: deleteSecret,
    onError: err => setRowError(err.message),
    onSuccess: () => {
      setRowError(null)
      queryClient.invalidateQueries({ queryKey: secretsQueryKey(blockKey) })
      queryClient.invalidateQueries({ queryKey: BLOCKS_QUERY_KEY })
    },
  })

  const shown = useMemo(
    () => entries.filter(e => secretMatches(e, query)),
    [entries, query],
  )

  let emptyText = null
  if (isLoading) emptyText = 'Loading…'
  else if (error) emptyText = null
  else if (!entries.length) emptyText = `Nothing in ${title} yet`
  else if (!shown.length) emptyText = 'No entries match your search'

  return (
    <Container maxWidth='md' sx={{ py: 3 }}>
      <Link
        component={RouterLink}
        to='/resources'
        level='body-sm'
        startDecorator={<ArrowBack fontSize='small' />}
        sx={{ mb: 1 }}
      >
        Resources
      </Link>
      <ModuleHeader
        title={title || (error ? 'Resources' : '…')}
        actions={
          <>
            {data?.canSeeLog && (
              <Button
                variant={showLog ? 'soft' : 'outlined'}
                color='neutral'
                startDecorator={<HistoryOutlined />}
                data-testid='secret-log-toggle'
                onClick={() => setShowLog(s => !s)}
              >
                Viewing log
              </Button>
            )}
            {canManage && !adding && (
              <Button
                startDecorator={<Add />}
                data-testid='secret-add'
                onClick={() => {
                  setEditingId(null)
                  setAdding(true)
                }}
              >
                Add entry
              </Button>
            )}
          </>
        }
      />
      {data?.block?.hidden && (
        <Chip size='sm' variant='soft' color='neutral' sx={{ mb: 2 }}>
          Hidden from the Resources page
        </Chip>
      )}
      {showLog && <ViewLog block={blockKey} />}
      {adding && (
        <SecretForm
          block={blockKey}
          onCancel={() => setAdding(false)}
          onSaved={() => setAdding(false)}
        />
      )}
      {(error || rowError) && (
        <Typography level='body-sm' color='danger' sx={{ mb: 2 }}>
          {rowError || error.message}
        </Typography>
      )}
      {entries.length > 0 && (
        <Input
          aria-label={`Search ${title}`}
          placeholder='Search titles, usernames or notes'
          startDecorator={<SearchRounded />}
          value={query}
          onChange={e => setQuery(e.target.value)}
          sx={{ mb: 2 }}
        />
      )}
      <Sheet
        variant='outlined'
        data-testid='secrets-list'
        sx={{ borderRadius: 'lg', overflow: 'hidden' }}
      >
        {shown.map(entry =>
          editingId === entry.id ? (
            <SecretForm
              key={entry.id}
              block={blockKey}
              entry={entry}
              onCancel={() => setEditingId(null)}
              onSaved={() => setEditingId(null)}
            />
          ) : (
            <SecretRow
              key={entry.id}
              block={blockKey}
              canManage={canManage}
              entry={entry}
              setError={setRowError}
              onDelete={id => remove.mutate(id)}
              onEdit={() => {
                setAdding(false)
                setEditingId(entry.id)
              }}
            />
          ),
        )}
        {emptyText && (
          <Typography
            level='body-sm'
            sx={{ color: 'text.tertiary', px: 2, py: 3, textAlign: 'center' }}
          >
            {emptyText}
          </Typography>
        )}
      </Sheet>
      {data && (
        <Typography level='body-sm' sx={{ color: 'text.tertiary', mt: 2 }}>
          Tap the eye to show a password or PIN; it hides again after 30
          seconds. Each time one is shown, who and when is recorded.
          {!canManage && ' Ask an admin or manager to add or change an entry.'}
        </Typography>
      )}
    </Container>
  )
}

Passwords.propTypes = { blockKey: PropTypes.string.isRequired }

export default Passwords
