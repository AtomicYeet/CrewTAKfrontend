import {
  Add,
  DeleteOutline,
  EditOutlined,
  ShoppingCartOutlined,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Container,
  FormControl,
  FormLabel,
  IconButton,
  Input,
  Sheet,
  Tooltip,
  Typography,
} from '@mui/joy'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import PropTypes from 'prop-types'
import { useEffect, useState } from 'react'

import { ModuleHeader } from './ModulePlaceholder'
import {
  addedLine,
  formatAddedDateTime,
  itemError,
  MAX_ITEM,
  MAX_NOTES,
} from './shoppingList'
import {
  deleteShoppingItem,
  saveShoppingItem,
  SHOPPING_QUERY_KEY,
  useShoppingList,
} from './shoppingListApi'

// Shopping List module (/shopping): what the station needs (the old "Station
// Needs" whiteboard). Each item shows who added it and the date. Anyone on
// the crew can add, edit and delete; once something is bought, delete it.

const itemShape = PropTypes.shape({
  addedAt: PropTypes.string,
  addedByName: PropTypes.string,
  id: PropTypes.number,
  item: PropTypes.string,
  notes: PropTypes.string,
})

// Add / edit form. `item` is set when editing.
const ItemForm = ({ item, onCancel, onSaved }) => {
  const queryClient = useQueryClient()
  const [name, setName] = useState(item?.item || '')
  const [notes, setNotes] = useState(item?.notes || '')
  const [error, setError] = useState(null)

  const mutation = useMutation({
    mutationFn: saveShoppingItem,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: SHOPPING_QUERY_KEY })
      onSaved()
    },
    onError: err => setError(err.message),
  })

  const submit = e => {
    e.preventDefault()
    const fields = { item: name, notes }
    const problem = itemError(fields)
    setError(problem)
    if (!problem) mutation.mutate({ ...fields, id: item?.id })
  }

  return (
    <Sheet
      component='form'
      data-testid='shopping-form'
      onSubmit={submit}
      variant={item ? 'soft' : 'outlined'}
      sx={{ borderRadius: item ? 0 : 'lg', mb: item ? 0 : 3, p: 2 }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
        <FormControl
          sx={{ flex: { xs: '1 1 100%', sm: '2 1 0' }, minWidth: 0 }}
        >
          <FormLabel>Item</FormLabel>
          <Input
            value={name}
            onChange={e => setName(e.target.value)}
            placeholder='Rain-X, 1 gallon'
            slotProps={{
              input: {
                'aria-label': 'Item',
                autoComplete: 'off',
                autoFocus: true,
                maxLength: MAX_ITEM,
              },
            }}
          />
        </FormControl>
        <FormControl
          sx={{ flex: { xs: '1 1 100%', sm: '3 1 0' }, minWidth: 0 }}
        >
          <FormLabel>Notes (optional)</FormLabel>
          <Input
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder='For the tablet in 31'
            slotProps={{
              input: {
                'aria-label': 'Notes',
                autoComplete: 'off',
                maxLength: MAX_NOTES,
              },
            }}
          />
        </FormControl>
      </Box>
      {error && (
        <Typography
          level='body-sm'
          color='danger'
          data-testid='shopping-error'
          sx={{ mt: 1 }}
        >
          {error}
        </Typography>
      )}
      <Box sx={{ display: 'flex', gap: 1, justifyContent: 'flex-end', mt: 2 }}>
        <Button variant='plain' color='neutral' onClick={onCancel}>
          Cancel
        </Button>
        <Button type='submit' loading={mutation.isPending}>
          {item ? 'Save' : 'Add item'}
        </Button>
      </Box>
    </Sheet>
  )
}

ItemForm.propTypes = {
  item: itemShape,
  onCancel: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
}

// One list row. Delete takes two taps so a stray touch can't remove it.
const ItemRow = ({ item, onDelete, onEdit }) => {
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (!confirming) return undefined
    const id = setTimeout(() => setConfirming(false), 4000)
    return () => clearTimeout(id)
  }, [confirming])

  return (
    <Box
      data-testid={`shopping-row-${item.id}`}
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
          {item.item}
        </Typography>
        {item.notes && (
          <Typography
            level='body-sm'
            data-testid='shopping-notes'
            sx={{ overflowWrap: 'anywhere' }}
          >
            {item.notes}
          </Typography>
        )}
        <Tooltip title={formatAddedDateTime(item.addedAt)} variant='soft'>
          <Typography
            level='body-xs'
            data-testid='shopping-added'
            sx={{ color: 'text.tertiary', mt: 0.25, width: 'fit-content' }}
          >
            {addedLine(item)}
          </Typography>
        </Tooltip>
      </Box>
      <IconButton
        aria-label={`Edit ${item.item}`}
        size='sm'
        variant='plain'
        onClick={onEdit}
      >
        <EditOutlined />
      </IconButton>
      {confirming ? (
        <Button
          color='danger'
          data-testid='shopping-confirm-delete'
          size='sm'
          onClick={() => onDelete(item.id)}
        >
          Delete
        </Button>
      ) : (
        <IconButton
          aria-label={`Delete ${item.item}`}
          color='danger'
          size='sm'
          variant='plain'
          onClick={() => setConfirming(true)}
        >
          <DeleteOutline />
        </IconButton>
      )}
    </Box>
  )
}

ItemRow.propTypes = {
  item: itemShape.isRequired,
  onDelete: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
}

const ShoppingList = () => {
  const queryClient = useQueryClient()
  const { data: items = [], error, isLoading } = useShoppingList()
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [deleteError, setDeleteError] = useState(null)

  const remove = useMutation({
    mutationFn: deleteShoppingItem,
    onSuccess: () => {
      setDeleteError(null)
      queryClient.invalidateQueries({ queryKey: SHOPPING_QUERY_KEY })
    },
    onError: err => setDeleteError(err.message),
  })

  return (
    <Container maxWidth='md' sx={{ py: 3 }}>
      <ModuleHeader
        title='Shopping List'
        wip={false}
        actions={
          !adding && (
            <Button
              startDecorator={<Add />}
              onClick={() => {
                setEditingId(null)
                setAdding(true)
              }}
            >
              Add item
            </Button>
          )
        }
      />
      {adding && (
        <ItemForm
          onCancel={() => setAdding(false)}
          onSaved={() => setAdding(false)}
        />
      )}
      {(error || deleteError) && (
        <Typography level='body-sm' color='danger' sx={{ mb: 2 }}>
          {deleteError || error.message}
        </Typography>
      )}
      <Sheet
        variant='outlined'
        data-testid='shopping-list'
        sx={{ borderRadius: 'lg', overflow: 'hidden' }}
      >
        {items.map(item =>
          editingId === item.id ? (
            <ItemForm
              key={item.id}
              item={item}
              onCancel={() => setEditingId(null)}
              onSaved={() => setEditingId(null)}
            />
          ) : (
            <ItemRow
              key={item.id}
              item={item}
              onDelete={id => remove.mutate(id)}
              onEdit={() => {
                setAdding(false)
                setEditingId(item.id)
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
        {!isLoading && !items.length && (
          <Box
            sx={{
              alignItems: 'center',
              color: 'text.tertiary',
              display: 'flex',
              flexDirection: 'column',
              gap: 0.5,
              px: 2,
              py: 5,
              textAlign: 'center',
            }}
          >
            <ShoppingCartOutlined sx={{ fontSize: 40, opacity: 0.6 }} />
            <Typography level='body-sm'>
              The station doesn&apos;t need anything right now
            </Typography>
          </Box>
        )}
      </Sheet>
      {items.length > 0 && (
        <Typography
          level='body-xs'
          sx={{ color: 'text.tertiary', mt: 1.5, textAlign: 'center' }}
        >
          Bought something? Delete it from the list.
        </Typography>
      )}
    </Container>
  )
}

export default ShoppingList
