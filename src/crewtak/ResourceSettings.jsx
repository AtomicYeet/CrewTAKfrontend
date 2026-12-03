import {
  Add,
  ArrowBack,
  ArrowDownward,
  ArrowUpward,
  DeleteOutline,
  EditOutlined,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Checkbox,
  Chip,
  Container,
  FormControl,
  FormLabel,
  IconButton,
  Input,
  Link,
  Radio,
  RadioGroup,
  Sheet,
  Switch,
  Typography,
} from '@mui/joy'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import PropTypes from 'prop-types'
import { useEffect, useState } from 'react'
import { Link as RouterLink } from 'react-router-dom'

import BlockIcon from './BlockIcon'
import { CONTACTS_QUERY_KEY } from './contactsApi'
import { FILE_TYPES, fileTypesHint } from './documents'
import { documentsQueryKey } from './documentsApi'
import { ModuleHeader } from './ModulePlaceholder'
import {
  ACCESS_LEVELS,
  accessSummary,
  BLOCK_ICONS,
  blockError,
  blockPath,
  fixManage,
  manageAllowed,
  MAX_BLOCK_BLURB,
  MAX_BLOCK_TITLE,
  moveKey,
  NEW_BLOCK,
} from './resourceBlocks'
import {
  BLOCKS_QUERY_KEY,
  deleteBlock,
  reorderBlocks,
  saveBlock,
  useResourceBlocks,
} from './resourceBlocksApi'

// Resources → Module Settings (/resources/settings), opened from the gear on
// the Resources page. Admins and managers add document blocks, rename them,
// change their icon, reorder, hide, delete (added blocks only, once empty)
// and set per block who can view it and who can change what's in it, plus
// which file types a document block takes.

const blockShape = PropTypes.shape({
  blurb: PropTypes.string,
  builtin: PropTypes.bool,
  canView: PropTypes.bool,
  fileTypes: PropTypes.arrayOf(PropTypes.string),
  hidden: PropTypes.bool,
  icon: PropTypes.string,
  key: PropTypes.string,
  kind: PropTypes.string,
  manageAccess: PropTypes.string,
  title: PropTypes.string,
  viewAccess: PropTypes.string,
})

const AccessField = ({ label, onChange, testId, value, widest }) => (
  <FormControl>
    <FormLabel>{label}</FormLabel>
    <RadioGroup
      orientation='horizontal'
      data-testid={testId}
      value={value}
      onChange={e => onChange(e.target.value)}
      sx={{ columnGap: 2.5, flexWrap: 'wrap', rowGap: 1 }}
    >
      {ACCESS_LEVELS.map(level => (
        <Radio
          key={level.value}
          value={level.value}
          label={level.label}
          disabled={widest ? !manageAllowed(widest, level.value) : false}
          slotProps={{ input: { 'data-testid': `${testId}-${level.value}` } }}
          sx={{ m: 0 }}
        />
      ))}
    </RadioGroup>
  </FormControl>
)

AccessField.propTypes = {
  label: PropTypes.string.isRequired,
  onChange: PropTypes.func.isRequired,
  testId: PropTypes.string,
  value: PropTypes.string,
  widest: PropTypes.string,
}

// Add form (block is null) or the settings for one block.
const BlockForm = ({ block, onCancel, onSaved }) => {
  const queryClient = useQueryClient()
  const kind = block?.kind || 'documents'
  const [fields, setFields] = useState(() =>
    block
      ? {
          blurb: block.blurb || '',
          fileTypes: block.fileTypes || [],
          hidden: Boolean(block.hidden),
          icon: block.icon || 'folder',
          manageAccess: block.manageAccess,
          title: block.title,
          viewAccess: block.viewAccess,
        }
      : NEW_BLOCK,
  )
  const [error, setError] = useState(null)
  const [confirmDelete, setConfirmDelete] = useState(false)
  const set = patch => setFields(f => ({ ...f, ...patch }))

  useEffect(() => {
    if (!confirmDelete) return undefined
    const id = setTimeout(() => setConfirmDelete(false), 4000)
    return () => clearTimeout(id)
  }, [confirmDelete])

  const refresh = () => {
    queryClient.invalidateQueries({ queryKey: BLOCKS_QUERY_KEY })
    if (block?.kind === 'contacts')
      queryClient.invalidateQueries({ queryKey: CONTACTS_QUERY_KEY })
    else if (block)
      queryClient.invalidateQueries({ queryKey: documentsQueryKey(block.key) })
  }
  const save = useMutation({
    mutationFn: saveBlock,
    onError: err => setError(err.message),
    onSuccess: () => {
      refresh()
      onSaved()
    },
  })
  const remove = useMutation({
    mutationFn: deleteBlock,
    onError: err => {
      setConfirmDelete(false)
      setError(err.message)
    },
    onSuccess: () => {
      refresh()
      onSaved()
    },
  })

  const submit = e => {
    e.preventDefault()
    const problem = blockError(fields, kind)
    setError(problem)
    if (!problem) save.mutate({ ...fields, key: block?.key, kind })
  }

  const toggleType = value =>
    setFields(f => ({
      ...f,
      fileTypes: f.fileTypes.includes(value)
        ? f.fileTypes.filter(t => t !== value)
        : [...f.fileTypes, value],
    }))

  const busy = save.isPending || remove.isPending

  return (
    <Sheet
      component='form'
      data-testid='block-form'
      onSubmit={submit}
      variant={block ? 'soft' : 'outlined'}
      sx={{
        borderRadius: block ? 0 : 'lg',
        display: 'flex',
        flexDirection: 'column',
        gap: 2,
        mb: block ? 0 : 3,
        p: 2,
      }}
    >
      {!block && <Typography level='title-md'>New document block</Typography>}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
        <FormControl sx={{ flex: { sm: '2 1 0', xs: '1 1 100%' }, minWidth: 0 }}>
          <FormLabel>Name</FormLabel>
          <Input
            value={fields.title}
            onChange={e => set({ title: e.target.value })}
            placeholder='e.g. Crash Charts'
            slotProps={{
              input: { 'aria-label': 'Name', maxLength: MAX_BLOCK_TITLE },
            }}
          />
        </FormControl>
        <FormControl sx={{ flex: { sm: '3 1 0', xs: '1 1 100%' }, minWidth: 0 }}>
          <FormLabel>Description (optional)</FormLabel>
          <Input
            value={fields.blurb}
            onChange={e => set({ blurb: e.target.value })}
            placeholder='Shown under the name on the Resources page'
            slotProps={{
              input: {
                'aria-label': 'Description',
                maxLength: MAX_BLOCK_BLURB,
              },
            }}
          />
        </FormControl>
      </Box>

      <FormControl>
        <FormLabel>Icon</FormLabel>
        <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.5 }}>
          {BLOCK_ICONS.map(icon => (
            <IconButton
              key={icon}
              aria-label={`Icon ${icon}`}
              data-selected={fields.icon === icon ? 'true' : undefined}
              color={fields.icon === icon ? 'primary' : 'neutral'}
              variant={fields.icon === icon ? 'solid' : 'plain'}
              onClick={() => set({ icon })}
            >
              <BlockIcon icon={icon} />
            </IconButton>
          ))}
        </Box>
      </FormControl>

      <AccessField
        label='Who can see it'
        testId='block-view-access'
        value={fields.viewAccess}
        onChange={viewAccess =>
          set({ manageAccess: fixManage(viewAccess, fields.manageAccess), viewAccess })
        }
      />
      <AccessField
        label={kind === 'contacts' ? 'Who can add, edit and delete' : 'Who can upload, edit and delete'}
        testId='block-manage-access'
        value={fields.manageAccess}
        widest={fields.viewAccess}
        onChange={manageAccess => set({ manageAccess })}
      />

      {kind !== 'contacts' && (
        <FormControl>
          <FormLabel>File types it takes</FormLabel>
          <Box
            data-testid='block-file-types'
            sx={{ columnGap: 2.5, display: 'flex', flexWrap: 'wrap', rowGap: 1 }}
          >
            {FILE_TYPES.map(t => (
              <Checkbox
                key={t.value}
                label={t.label}
                checked={fields.fileTypes.includes(t.value)}
                onChange={() => toggleType(t.value)}
                slotProps={{ input: { 'data-testid': `block-type-${t.value}` } }}
              />
            ))}
          </Box>
        </FormControl>
      )}

      <Typography
        component='label'
        level='body-md'
        startDecorator={
          <Switch
            checked={fields.hidden}
            onChange={e => set({ hidden: e.target.checked })}
            slotProps={{
              input: {
                'aria-label': 'Hide from the Resources page',
                'data-testid': 'block-hidden',
              },
            }}
            sx={{ mr: 1 }}
          />
        }
      >
        Hide from the Resources page
      </Typography>

      {error && (
        <Typography level='body-sm' color='danger' data-testid='block-error'>
          {error}
        </Typography>
      )}
      {block?.builtin && (
        <Typography level='body-xs' sx={{ color: 'text.tertiary' }}>
          {block.title} is one of the starting blocks: it can be hidden but not
          deleted.
        </Typography>
      )}

      <Box sx={{ alignItems: 'center', display: 'flex', gap: 1 }}>
        {block &&
          !block.builtin &&
          (confirmDelete ? (
            <Button
              color='danger'
              data-testid='block-confirm-delete'
              loading={remove.isPending}
              onClick={() => remove.mutate(block.key)}
            >
              Delete block
            </Button>
          ) : (
            <IconButton
              aria-label={`Delete ${block.title}`}
              color='danger'
              variant='plain'
              disabled={busy}
              onClick={() => setConfirmDelete(true)}
            >
              <DeleteOutline />
            </IconButton>
          ))}
        <Box sx={{ flex: 1 }} />
        <Button variant='plain' color='neutral' onClick={onCancel} disabled={busy}>
          Cancel
        </Button>
        <Button type='submit' loading={save.isPending} disabled={remove.isPending}>
          {block ? 'Save' : 'Add block'}
        </Button>
      </Box>
    </Sheet>
  )
}

BlockForm.propTypes = {
  block: blockShape,
  onCancel: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
}

const BlockRow = ({ block, first, last, onEdit, onMove }) => (
  <Box
    data-testid={`block-row-${block.key}`}
    sx={{
      alignItems: 'center',
      borderBottom: '1px solid',
      borderColor: 'divider',
      display: 'flex',
      gap: 1,
      pl: 2,
      pr: 1,
      py: 1.25,
    }}
  >
    <BlockIcon icon={block.icon} sx={{ color: 'text.tertiary', flexShrink: 0 }} />
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Box sx={{ alignItems: 'center', display: 'flex', flexWrap: 'wrap', gap: 1 }}>
        {block.canView ? (
          <Link component={RouterLink} to={blockPath(block)} level='title-md'>
            {block.title}
          </Link>
        ) : (
          <Typography level='title-md'>{block.title}</Typography>
        )}
        {block.hidden && (
          <Chip size='sm' variant='soft' color='neutral'>
            Hidden
          </Chip>
        )}
      </Box>
      <Typography level='body-xs' sx={{ color: 'text.tertiary' }}>
        {accessSummary(block)}
        {block.kind !== 'contacts' && block.fileTypes?.length > 0 &&
          ` · ${fileTypesHint(block.fileTypes)}`}
      </Typography>
    </Box>
    <IconButton
      aria-label={`Move ${block.title} up`}
      size='sm'
      variant='plain'
      disabled={first}
      onClick={() => onMove(-1)}
    >
      <ArrowUpward />
    </IconButton>
    <IconButton
      aria-label={`Move ${block.title} down`}
      size='sm'
      variant='plain'
      disabled={last}
      onClick={() => onMove(1)}
    >
      <ArrowDownward />
    </IconButton>
    <IconButton
      aria-label={`Edit ${block.title}`}
      size='sm'
      variant='plain'
      onClick={onEdit}
    >
      <EditOutlined />
    </IconButton>
  </Box>
)

BlockRow.propTypes = {
  block: blockShape.isRequired,
  first: PropTypes.bool,
  last: PropTypes.bool,
  onEdit: PropTypes.func.isRequired,
  onMove: PropTypes.func.isRequired,
}

const ResourceSettings = () => {
  const queryClient = useQueryClient()
  const { data, error, isLoading } = useResourceBlocks()
  const blocks = data?.blocks || []
  const [adding, setAdding] = useState(false)
  const [editingKey, setEditingKey] = useState(null)
  const [moveError, setMoveError] = useState(null)

  const reorder = useMutation({
    mutationFn: reorderBlocks,
    onMutate: keys => {
      // Move right away; the server's order comes back after.
      const prev = queryClient.getQueryData(BLOCKS_QUERY_KEY)
      if (prev) {
        const byKey = Object.fromEntries(prev.blocks.map(b => [b.key, b]))
        queryClient.setQueryData(BLOCKS_QUERY_KEY, {
          ...prev,
          blocks: keys.map(k => byKey[k]).filter(Boolean),
        })
      }
      return { prev }
    },
    onError: (err, _keys, ctx) => {
      if (ctx?.prev) queryClient.setQueryData(BLOCKS_QUERY_KEY, ctx.prev)
      setMoveError(err.message)
    },
    onSuccess: () => setMoveError(null),
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: BLOCKS_QUERY_KEY }),
  })

  const move = (index, delta) =>
    reorder.mutate(moveKey(blocks.map(b => b.key), index, delta))

  const back = (
    <Link
      component={RouterLink}
      to='/resources'
      level='body-sm'
      startDecorator={<ArrowBack fontSize='small' />}
      sx={{ mb: 1 }}
    >
      Resources
    </Link>
  )

  if (data && !data.canEditSettings)
    return (
      <Container maxWidth='md' sx={{ py: 3 }}>
        {back}
        <ModuleHeader title='Module Settings' wip={false} />
        <Typography level='body-md'>
          Only admins and managers can change Resources settings.
        </Typography>
      </Container>
    )

  return (
    <Container maxWidth='md' sx={{ py: 3 }}>
      {back}
      <ModuleHeader
        title='Module Settings'
        wip={false}
        actions={
          !adding && (
            <Button
              startDecorator={<Add />}
              data-testid='block-add'
              onClick={() => {
                setEditingKey(null)
                setAdding(true)
              }}
            >
              Add block
            </Button>
          )
        }
      />
      <Typography level='body-sm' sx={{ color: 'text.tertiary', mb: 2, mt: -2 }}>
        Resources blocks: what shows on the Resources page, in what order, and
        who can see and change each one.
      </Typography>
      {adding && (
        <BlockForm onCancel={() => setAdding(false)} onSaved={() => setAdding(false)} />
      )}
      {(error || moveError) && (
        <Typography level='body-sm' color='danger' sx={{ mb: 2 }}>
          {moveError || error.message}
        </Typography>
      )}
      <Sheet
        variant='outlined'
        data-testid='blocks-list'
        sx={{ borderRadius: 'lg', overflow: 'hidden' }}
      >
        {blocks.map((block, i) =>
          editingKey === block.key ? (
            <BlockForm
              key={block.key}
              block={block}
              onCancel={() => setEditingKey(null)}
              onSaved={() => setEditingKey(null)}
            />
          ) : (
            <BlockRow
              key={block.key}
              block={block}
              first={i === 0}
              last={i === blocks.length - 1}
              onMove={delta => move(i, delta)}
              onEdit={() => {
                setAdding(false)
                setEditingKey(block.key)
              }}
            />
          ),
        )}
        {isLoading && (
          <Typography
            level='body-sm'
            sx={{ color: 'text.tertiary', px: 2, py: 3, textAlign: 'center' }}
          >
            Loading…
          </Typography>
        )}
      </Sheet>
      <Typography level='body-sm' sx={{ color: 'text.tertiary', mt: 2 }}>
        Hidden blocks stay here for admins and managers to open. A block you
        added can be deleted once its documents are gone.
      </Typography>
    </Container>
  )
}

export default ResourceSettings
