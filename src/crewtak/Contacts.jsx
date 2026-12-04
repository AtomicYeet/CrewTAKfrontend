import {
  Add,
  ArrowBack,
  Close,
  DeleteOutline,
  EditOutlined,
  EmailOutlined,
  PhoneOutlined,
  SearchRounded,
} from '@mui/icons-material'
import {
  Box,
  Button,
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

import {
  contactError,
  contactMatches,
  contactPhones,
  formatPhone,
  MAX_PHONE_LABEL,
  MAX_PHONES,
  telHref,
} from './contacts'
import {
  CONTACTS_QUERY_KEY,
  deleteContact,
  saveContact,
  useContacts,
} from './contactsApi'
import { ModuleHeader } from './ModulePlaceholder'
import { useResourceBlocks } from './resourceBlocksApi'

// Resources → Contacts (/resources/contacts): the station phone book.
// Name plus any number of phone numbers (each with an optional typed
// description, e.g. Cell / Office) and/or an email. Who can add, edit and delete is set
// on the Contacts block in Resources → Module Settings (anyone on the crew to
// start). Stored in CrewTAK only; not synced with any other address book.

const contactShape = PropTypes.shape({
  email: PropTypes.string,
  id: PropTypes.number,
  name: PropTypes.string,
  phone: PropTypes.string,
  phones: PropTypes.arrayOf(
    PropTypes.shape({ label: PropTypes.string, number: PropTypes.string }),
  ),
})

let phoneRowSeq = 0
const phoneRow = (p = {}) => ({
  id: `phone-${++phoneRowSeq}`,
  label: p.label || '',
  number: p.number || '',
})

// Add / edit form. `contact` is set when editing.
const ContactForm = ({ contact, onCancel, onSaved }) => {
  const queryClient = useQueryClient()
  const [name, setName] = useState(contact?.name || '')
  const [phones, setPhones] = useState(() => {
    const list = contactPhones(contact).map(phoneRow)
    return list.length ? list : [phoneRow()]
  })
  const [email, setEmail] = useState(contact?.email || '')
  const [error, setError] = useState(null)

  const mutation = useMutation({
    mutationFn: saveContact,
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: CONTACTS_QUERY_KEY })
      onSaved()
    },
    onError: err => setError(err.message),
  })

  const setPhone = (id, patch) =>
    setPhones(list => list.map(p => (p.id === id ? { ...p, ...patch } : p)))
  const addPhone = () =>
    setPhones(list =>
      list.length >= MAX_PHONES ? list : [...list, phoneRow()],
    )
  const removePhone = id =>
    setPhones(list => {
      const left = list.filter(p => p.id !== id)
      return left.length ? left : [phoneRow()]
    })

  const submit = e => {
    e.preventDefault()
    const fields = {
      email,
      name,
      phones: phones.map(({ label, number }) => ({ label, number })),
    }
    const problem = contactError(fields)
    setError(problem)
    if (!problem) mutation.mutate({ ...fields, id: contact?.id })
  }

  const field = (label, value, setValue, props = {}) => (
    <FormControl sx={{ flex: { xs: '1 1 100%', sm: '1 1 0' }, minWidth: 0 }}>
      <FormLabel>{label}</FormLabel>
      <Input
        value={value}
        onChange={e => setValue(e.target.value)}
        slotProps={{ input: { 'aria-label': label, ...props } }}
      />
    </FormControl>
  )

  return (
    <Sheet
      component='form'
      data-testid='contact-form'
      onSubmit={submit}
      variant={contact ? 'soft' : 'outlined'}
      sx={{ borderRadius: contact ? 0 : 'lg', mb: contact ? 0 : 3, p: 2 }}
    >
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
        {field('Name', name, setName, { autoFocus: true, maxLength: 100 })}
        {field('Email', email, setEmail, {
          autoComplete: 'off',
          inputMode: 'email',
          maxLength: 254,
          placeholder: 'name@example.com',
        })}
      </Box>
      <FormLabel sx={{ mb: 0.75, mt: 1.5 }}>Phone numbers</FormLabel>
      <Box sx={{ display: 'flex', flexDirection: 'column', gap: 1 }}>
        {phones.map((p, i) => (
          <Box
            key={p.id}
            data-testid={`contact-phone-${i + 1}`}
            sx={{ alignItems: 'center', display: 'flex', gap: 1 }}
          >
            <Input
              value={p.number}
              onChange={e => setPhone(p.id, { number: e.target.value })}
              placeholder='920-555-0142'
              slotProps={{
                input: {
                  'aria-label': i === 0 ? 'Phone' : `Phone ${i + 1}`,
                  autoComplete: 'off',
                  inputMode: 'tel',
                  maxLength: 40,
                },
              }}
              sx={{ flex: '3 1 0', minWidth: 0 }}
            />
            <Input
              value={p.label}
              onChange={e => setPhone(p.id, { label: e.target.value })}
              placeholder='Cell, Office…'
              slotProps={{
                input: {
                  'aria-label': `Description for phone ${i + 1}`,
                  autoComplete: 'off',
                  maxLength: MAX_PHONE_LABEL,
                },
              }}
              sx={{ flex: '2 1 0', minWidth: 0 }}
            />
            <IconButton
              aria-label={`Remove phone ${i + 1}`}
              color='neutral'
              disabled={phones.length === 1 && !p.number && !p.label}
              size='sm'
              variant='plain'
              onClick={() => removePhone(p.id)}
            >
              <Close />
            </IconButton>
          </Box>
        ))}
      </Box>
      <Button
        data-testid='contact-add-phone'
        disabled={phones.length >= MAX_PHONES}
        size='sm'
        startDecorator={<Add />}
        variant='plain'
        onClick={addPhone}
        sx={{ mt: 0.5 }}
      >
        Add phone
      </Button>
      {error && (
        <Typography
          level='body-sm'
          color='danger'
          data-testid='contact-error'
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
          {contact ? 'Save' : 'Add contact'}
        </Button>
      </Box>
    </Sheet>
  )
}

ContactForm.propTypes = {
  contact: contactShape,
  onCancel: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
}

// One phone-book row. Delete takes two taps so a stray touch can't remove it.
const ContactRow = ({ canManage, contact, onDelete, onEdit }) => {
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (!confirming) return undefined
    const id = setTimeout(() => setConfirming(false), 4000)
    return () => clearTimeout(id)
  }, [confirming])

  const phones = contactPhones(contact)
  return (
    <Box
      data-testid={`contact-row-${contact.id}`}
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
        <Typography level='title-md'>{contact.name}</Typography>
        <Box
          sx={{
            columnGap: 2.5,
            display: 'flex',
            flexWrap: 'wrap',
            rowGap: 0.25,
          }}
        >
          {phones.map((p, i) => (
            <Box
              key={i}
              sx={{ alignItems: 'baseline', display: 'inline-flex', gap: 0.75 }}
            >
              <Link
                href={telHref(p.number) || undefined}
                level='body-sm'
                startDecorator={<PhoneOutlined fontSize='small' />}
                sx={{ fontVariantNumeric: 'tabular-nums' }}
              >
                {formatPhone(p.number)}
              </Link>
              {p.label && (
                <Typography level='body-xs' sx={{ color: 'text.tertiary' }}>
                  {p.label}
                </Typography>
              )}
            </Box>
          ))}
          {contact.email && (
            <Link
              href={`mailto:${contact.email}`}
              level='body-sm'
              startDecorator={<EmailOutlined fontSize='small' />}
              sx={{ overflowWrap: 'anywhere' }}
            >
              {contact.email}
            </Link>
          )}
        </Box>
      </Box>
      {canManage && (
        <IconButton
          aria-label={`Edit ${contact.name}`}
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
            data-testid='contact-confirm-delete'
            size='sm'
            onClick={() => onDelete(contact.id)}
          >
            Delete
          </Button>
        ) : (
          <IconButton
            aria-label={`Delete ${contact.name}`}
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

ContactRow.propTypes = {
  canManage: PropTypes.bool,
  contact: contactShape.isRequired,
  onDelete: PropTypes.func.isRequired,
  onEdit: PropTypes.func.isRequired,
}

const Contacts = () => {
  const queryClient = useQueryClient()
  const { data, error, isLoading } = useContacts()
  const contacts = useMemo(() => data?.contacts || [], [data])
  const canManage = Boolean(data?.canManage)
  const { data: blockData } = useResourceBlocks()
  const title =
    blockData?.blocks.find(b => b.kind === 'contacts')?.title || 'Contacts'
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [query, setQuery] = useState('')
  const [deleteError, setDeleteError] = useState(null)

  const remove = useMutation({
    mutationFn: deleteContact,
    onSuccess: () => {
      setDeleteError(null)
      queryClient.invalidateQueries({ queryKey: CONTACTS_QUERY_KEY })
    },
    onError: err => setDeleteError(err.message),
  })

  const shown = useMemo(
    () => contacts.filter(c => contactMatches(c, query)),
    [contacts, query],
  )

  let emptyText = null
  if (isLoading) emptyText = 'Loading…'
  else if (!contacts.length) emptyText = 'No contacts yet'
  else if (!shown.length) emptyText = 'No contacts match your search'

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
        title={title}
        actions={
          canManage &&
          !adding && (
            <Button
              startDecorator={<Add />}
              onClick={() => {
                setEditingId(null)
                setAdding(true)
              }}
            >
              Add contact
            </Button>
          )
        }
      />
      {adding && (
        <ContactForm
          onCancel={() => setAdding(false)}
          onSaved={() => setAdding(false)}
        />
      )}
      {(error || deleteError) && (
        <Typography level='body-sm' color='danger' sx={{ mb: 2 }}>
          {deleteError || error.message}
        </Typography>
      )}
      {contacts.length > 0 && (
        <Input
          aria-label='Search contacts'
          placeholder='Search name, phone, description or email'
          startDecorator={<SearchRounded />}
          value={query}
          onChange={e => setQuery(e.target.value)}
          sx={{ mb: 2 }}
        />
      )}
      <Sheet
        variant='outlined'
        data-testid='contacts-list'
        sx={{ borderRadius: 'lg', overflow: 'hidden' }}
      >
        {shown.map(contact =>
          editingId === contact.id ? (
            <ContactForm
              key={contact.id}
              contact={contact}
              onCancel={() => setEditingId(null)}
              onSaved={() => setEditingId(null)}
            />
          ) : (
            <ContactRow
              key={contact.id}
              canManage={canManage}
              contact={contact}
              onDelete={id => remove.mutate(id)}
              onEdit={() => {
                setAdding(false)
                setEditingId(contact.id)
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
      {!isLoading && data && !canManage && (
        <Typography level='body-sm' sx={{ color: 'text.tertiary', mt: 2 }}>
          You can view contacts. Ask an admin or manager to add or change one.
        </Typography>
      )}
    </Container>
  )
}

export default Contacts
