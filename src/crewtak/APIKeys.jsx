import { Add, EditOutlined } from '@mui/icons-material'
import {
  Box,
  Button,
  FormControl,
  FormHelperText,
  FormLabel,
  IconButton,
  Input,
  Sheet,
  Typography,
} from '@mui/joy'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import moment from 'moment'
import PropTypes from 'prop-types'
import { useState } from 'react'

import { apiClient } from '@/utils/ApiClient'
import SettingsLayout from '@/views/Settings/SettingsLayout'

import {
  apiKeyError,
  maskedKey,
  MAX_API_KEY,
  MAX_DOMAIN,
  MAX_KEY_NOTE,
} from './apiKeyRules'
import ConfirmDelete from './ConfirmDelete'

// Settings → API Keys (/settings/api-keys): keys for outside services that
// CrewTAK features use (the Live Map cameras and the wall
// display's Roads panel use the one for 511wi.gov). Crew admins and the
// original account only; the
// server refuses anyone else. A saved key is never sent back, so the list
// only shows its last four characters.
// Backend: internal/crewtak/apikeys/apikeys.go.

const QUERY_KEY = ['crewtakApiKeys']

const call = async (method, path, body) => {
  const url = `/crewtak/api-keys${path}`
  const resp = body
    ? await apiClient[method](url, JSON.stringify(body))
    : await apiClient[method](url)
  const data = await resp?.json().catch(() => null)
  if (!resp?.ok) throw new Error(data?.error || 'Could not reach the server')
  return data.res || []
}

// Every change to the keys returns the whole list.
const useChange = (fn, onDone) => {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: list => {
      queryClient.setQueryData(QUERY_KEY, list)
      // The Live Map's cameras and the wall display's Roads panel depend on
      // the 511wi.gov key.
      queryClient.invalidateQueries({ queryKey: ['crewtakCameras'] })
      queryClient.invalidateQueries({ queryKey: ['crewtakRoadAlerts'] })
      onDone?.()
    },
  })
}

const KeyForm = ({ entry, onClose }) => {
  const [fields, setFields] = useState({
    domain: entry?.domain || '',
    key: '',
    note: entry?.note || '',
  })
  const [problem, setProblem] = useState(null)
  const save = useChange(
    body =>
      entry ? call('put', `/${entry.id}`, body) : call('post', '', body),
    onClose,
  )
  const error = problem || save.error?.message

  const input = (name, label, props, extra) => (
    <FormControl sx={{ flex: { sm: '1 1 0', xs: '1 1 100%' }, minWidth: 0 }}>
      <FormLabel>{label}</FormLabel>
      <Input
        type={name === 'key' ? 'password' : 'text'}
        value={fields[name]}
        onChange={e => setFields(f => ({ ...f, [name]: e.target.value }))}
        slotProps={{
          input: {
            'aria-label': label,
            autoCapitalize: 'none',
            autoComplete: 'off',
            spellCheck: false,
            ...props,
          },
        }}
      />
      {extra && <FormHelperText>{extra}</FormHelperText>}
    </FormControl>
  )

  return (
    <Sheet
      component='form'
      autoComplete='off'
      data-testid='api-key-form'
      variant={entry ? 'soft' : 'outlined'}
      onSubmit={e => {
        e.preventDefault()
        const found = apiKeyError(fields, Boolean(entry))
        setProblem(found)
        if (!found) save.mutate(fields)
      }}
      sx={{ borderRadius: entry ? 0 : 'lg', mb: entry ? 0 : 3, p: 2 }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5, mb: 1.5 }}>
        {input('domain', 'Domain', {
          autoFocus: true,
          maxLength: MAX_DOMAIN,
          placeholder: 'api.example.com',
        })}
        {input(
          'key',
          'API key',
          {
            // Not this person's login: keep password managers out of it.
            autoComplete: 'new-password',
            'data-1p-ignore': true,
            'data-lpignore': 'true',
            maxLength: MAX_API_KEY,
          },
          entry && 'Leave blank to keep the current key',
        )}
      </Box>
      {input('note', 'Note (optional)', {
        autoCapitalize: 'sentences',
        maxLength: MAX_KEY_NOTE,
      })}
      {error && (
        <Typography
          color='danger'
          data-testid='api-key-error'
          level='body-sm'
          sx={{ mt: 1 }}
        >
          {error}
        </Typography>
      )}
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 2 }}>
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

KeyForm.propTypes = {
  entry: PropTypes.object,
  onClose: PropTypes.func.isRequired,
}

// Asks the server to try the saved key. Only services the server knows how to
// test have this (backend check.go).
const useKeyTest = id =>
  useMutation({ mutationFn: () => call('post', `/${id}/test`) })

const KeyRow = ({ entry, onDelete, onEdit }) => {
  const test = useKeyTest(entry.id)
  const connected = test.data?.ok === true
  const message = test.isPending
    ? null
    : test.error?.message || test.data?.message
  return (
    <Box
      data-testid={`api-key-${entry.id}`}
      sx={{
        alignItems: 'center',
        borderBottom: '1px solid',
        borderColor: 'divider',
        display: 'flex',
        gap: 1,
        px: 2,
        py: 1.25,
        '&:last-of-type': { borderBottom: 'none' },
      }}
    >
      <Box sx={{ flex: 1, minWidth: 0 }}>
        <Typography level='title-md' sx={{ overflowWrap: 'anywhere' }}>
          {entry.domain}
        </Typography>
        <Typography level='body-sm' sx={{ fontFamily: 'code' }}>
          {maskedKey(entry.ending)}
        </Typography>
        {entry.note && (
          <Typography level='body-sm' sx={{ overflowWrap: 'anywhere' }}>
            {entry.note}
          </Typography>
        )}
        <Typography level='body-xs' sx={{ color: 'text.tertiary' }}>
          Saved {moment(entry.updatedAt).format('MMM D, YYYY')}
          {entry.updatedByName ? ` by ${entry.updatedByName}` : ''}
        </Typography>
        {message && (
          <Typography
            color={connected ? 'success' : 'danger'}
            data-testid='key-test-result'
            level='body-sm'
            role='status'
            sx={{ mt: 0.5 }}
          >
            {message}
          </Typography>
        )}
      </Box>
      {entry.testable && (
        <Button
          aria-label={`Test ${entry.domain}`}
          loading={test.isPending}
          size='sm'
          variant='outlined'
          onClick={() => test.mutate()}
        >
          Test
        </Button>
      )}
      <IconButton
        aria-label={`Edit ${entry.domain}`}
        size='sm'
        variant='plain'
        onClick={onEdit}
      >
        <EditOutlined />
      </IconButton>
      <ConfirmDelete
        label={`Delete ${entry.domain}`}
        testId='api-key-confirm-delete'
        onConfirm={onDelete}
      />
    </Box>
  )
}

KeyRow.propTypes = {
  entry: PropTypes.object.isRequired,
  onDelete: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
}

const APIKeys = () => {
  const {
    data: keys,
    error,
    isLoading,
  } = useQuery({
    queryFn: () => call('get', ''),
    queryKey: QUERY_KEY,
    retry: false,
  })
  const [editing, setEditing] = useState(null) // 'new' or an id
  const remove = useChange(id => call('delete', `/${id}`))

  return (
    <SettingsLayout title='API Keys'>
      <Typography level='body-md' sx={{ mb: 3, mt: -2 }}>
        Keys for outside services CrewTAK connects to. Only admins can see this
        page. The Live Map’s traffic cameras and the wall display’s Roads panel
        use the key for 511wi.gov. Test checks that a saved key is accepted.
      </Typography>
      {(error || remove.error) && (
        <Typography
          color='danger'
          data-testid='api-keys-load-error'
          level='body-sm'
          sx={{ mb: 2 }}
        >
          {(error || remove.error).message}
        </Typography>
      )}
      {editing === 'new' && <KeyForm onClose={() => setEditing(null)} />}
      {keys && editing !== 'new' && (
        <Button
          startDecorator={<Add />}
          onClick={() => setEditing('new')}
          sx={{ mb: 3 }}
        >
          Add new
        </Button>
      )}
      {(keys || isLoading) && (
        <Sheet
          variant='outlined'
          sx={{ borderRadius: 'lg', overflow: 'hidden' }}
        >
          {keys?.map(k =>
            editing === k.id ? (
              <KeyForm key={k.id} entry={k} onClose={() => setEditing(null)} />
            ) : (
              <KeyRow
                key={k.id}
                entry={k}
                onDelete={() => remove.mutate(k.id)}
                onEdit={() => setEditing(k.id)}
              />
            ),
          )}
          {!keys?.length && (
            <Typography
              level='body-sm'
              sx={{ color: 'text.tertiary', px: 2, py: 3, textAlign: 'center' }}
            >
              {isLoading ? 'Loading…' : 'No API keys yet'}
            </Typography>
          )}
        </Sheet>
      )}
    </SettingsLayout>
  )
}

export default APIKeys
