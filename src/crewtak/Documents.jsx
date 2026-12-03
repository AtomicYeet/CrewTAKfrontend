import {
  ArrowBack,
  DeleteOutline,
  DescriptionOutlined,
  EditOutlined,
  ExpandLess,
  ExpandMore,
  FileDownloadOutlined,
  ImageOutlined,
  InsertDriveFileOutlined,
  PictureAsPdfOutlined,
  SearchRounded,
  TableChartOutlined,
  UploadFileOutlined,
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
import { useEffect, useMemo, useRef, useState } from 'react'
import { Link as RouterLink, useParams } from 'react-router-dom'

import { apiClient } from '@/utils/ApiClient'

import {
  absoluteLink,
  ALL_FILE_TYPES,
  docAccept,
  documentError,
  documentMatches,
  fileError,
  fileTypesHint,
  formatBytes,
  formatDocDate,
  titleFromFileName,
} from './documents'
import {
  deleteDocument,
  deleteDocumentVersion,
  documentsQueryKey,
  replaceDocumentFile,
  updateDocument,
  uploadDocument,
  useDocuments,
} from './documentsApi'
import { ModuleHeader } from './ModulePlaceholder'
import { manageNote } from './resourceBlocks'

// Resources document blocks: /resources/<block key>, e.g. /resources/policies,
// /resources/union, /resources/crash-charts. Who can open them and who can
// upload, rename, replace (older files are kept as history) and delete is set
// per block in Resources → Module Settings, as are the file types it takes.

const KIND_ICONS = {
  Excel: TableChartOutlined,
  Image: ImageOutlined,
  PDF: PictureAsPdfOutlined,
  Word: DescriptionOutlined,
}

const versionShape = PropTypes.shape({
  downloadUrl: PropTypes.string,
  fileName: PropTypes.string,
  id: PropTypes.number,
  kind: PropTypes.string,
  size: PropTypes.number,
  uploadedAt: PropTypes.string,
  uploadedByName: PropTypes.string,
  url: PropTypes.string,
  version: PropTypes.number,
})

const documentShape = PropTypes.shape({
  current: versionShape,
  id: PropTypes.number,
  notes: PropTypes.string,
  title: PropTypes.string,
  versions: PropTypes.arrayOf(versionShape),
})

const link = url => absoluteLink(apiClient.getApiURL(), url)

const byLine = v =>
  [
    v.kind,
    formatBytes(v.size),
    `${formatDocDate(v.uploadedAt)}${v.uploadedByName ? ` by ${v.uploadedByName}` : ''}`,
  ].join(' · ')

// A trash button that needs a second tap ("Delete") within 4 seconds.
const ConfirmDelete = ({ label, onConfirm, size = 'sm', testId }) => {
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (!confirming) return undefined
    const id = setTimeout(() => setConfirming(false), 4000)
    return () => clearTimeout(id)
  }, [confirming])
  return confirming ? (
    <Button color='danger' data-testid={testId} size={size} onClick={onConfirm}>
      Delete
    </Button>
  ) : (
    <IconButton
      aria-label={label}
      color='danger'
      size={size}
      variant='plain'
      onClick={() => setConfirming(true)}
    >
      <DeleteOutline />
    </IconButton>
  )
}

ConfirmDelete.propTypes = {
  label: PropTypes.string.isRequired,
  onConfirm: PropTypes.func.isRequired,
  size: PropTypes.string,
  testId: PropTypes.string,
}

// Hidden file input opened by a button.
const useFilePicker = (onPick, fileTypes) => {
  const ref = useRef(null)
  const input = (
    <input
      ref={ref}
      type='file'
      accept={docAccept(fileTypes)}
      hidden
      data-testid='document-file-input'
      onChange={e => {
        const file = e.target.files?.[0]
        e.target.value = ''
        if (file) onPick(file)
      }}
    />
  )
  return { input, open: () => ref.current?.click() }
}

// Upload form (new document), or title/notes editor when `doc` is set.
const DocumentForm = ({ category, doc, fileTypes, onCancel, onSaved }) => {
  const queryClient = useQueryClient()
  const [file, setFile] = useState(null)
  const [title, setTitle] = useState(doc?.title || '')
  const [notes, setNotes] = useState(doc?.notes || '')
  const [error, setError] = useState(null)
  const picker = useFilePicker(picked => {
    const problem = fileError(picked, fileTypes)
    setError(problem)
    if (problem) return
    setFile(picked)
    if (!title.trim()) setTitle(titleFromFileName(picked.name))
  }, fileTypes)

  const mutation = useMutation({
    mutationFn: fields =>
      doc
        ? updateDocument({ ...fields, id: doc.id })
        : uploadDocument({ ...fields, category, file }),
    onError: err => setError(err.message),
    onSuccess: () => {
      queryClient.invalidateQueries({ queryKey: documentsQueryKey(category) })
      onSaved()
    },
  })

  const submit = e => {
    e.preventDefault()
    const problem =
      (!doc && fileError(file, fileTypes)) ||
      documentError({ notes, title }, file?.name)
    setError(problem)
    if (!problem) mutation.mutate({ notes, title })
  }

  return (
    <Sheet
      component='form'
      data-testid='document-form'
      onSubmit={submit}
      variant={doc ? 'soft' : 'outlined'}
      sx={{ borderRadius: doc ? 0 : 'lg', mb: doc ? 0 : 3, p: 2 }}
    >
      {!doc && (
        <Box
          sx={{
            alignItems: 'center',
            display: 'flex',
            flexWrap: 'wrap',
            gap: 1.5,
            mb: 1.5,
          }}
        >
          {picker.input}
          <Button
            variant='outlined'
            startDecorator={<UploadFileOutlined />}
            onClick={picker.open}
            disabled={mutation.isPending}
          >
            {file ? 'Choose a different file' : 'Choose file'}
          </Button>
          <Typography
            level='body-sm'
            data-testid='document-chosen-file'
            sx={{ color: file ? 'text.primary' : 'text.tertiary', minWidth: 0 }}
          >
            {file
              ? `${file.name} · ${formatBytes(file.size)}`
              : `${fileTypesHint(fileTypes)} · up to 50 MB`}
          </Typography>
        </Box>
      )}
      <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1.5 }}>
        <FormControl
          sx={{ flex: { sm: '2 1 0', xs: '1 1 100%' }, minWidth: 0 }}
        >
          <FormLabel>Title</FormLabel>
          <Input
            value={title}
            onChange={e => setTitle(e.target.value)}
            slotProps={{
              input: {
                'aria-label': 'Title',
                autoFocus: !!doc,
                maxLength: 150,
              },
            }}
          />
        </FormControl>
        <FormControl
          sx={{ flex: { sm: '3 1 0', xs: '1 1 100%' }, minWidth: 0 }}
        >
          <FormLabel>Notes (optional)</FormLabel>
          <Input
            value={notes}
            onChange={e => setNotes(e.target.value)}
            placeholder='e.g. Effective Jan 1, 2026'
            slotProps={{ input: { 'aria-label': 'Notes', maxLength: 300 } }}
          />
        </FormControl>
      </Box>
      {error && (
        <Typography
          level='body-sm'
          color='danger'
          data-testid='document-error'
          sx={{ mt: 1 }}
        >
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
          {doc ? 'Save' : 'Upload'}
        </Button>
      </Box>
    </Sheet>
  )
}

DocumentForm.propTypes = {
  category: PropTypes.string.isRequired,
  doc: documentShape,
  fileTypes: PropTypes.arrayOf(PropTypes.string).isRequired,
  onCancel: PropTypes.func.isRequired,
  onSaved: PropTypes.func.isRequired,
}

const DownloadButton = ({ version }) => (
  <IconButton
    aria-label={`Download ${version.fileName}`}
    component='a'
    href={link(version.downloadUrl)}
    size='sm'
    variant='plain'
  >
    <FileDownloadOutlined />
  </IconButton>
)

DownloadButton.propTypes = { version: versionShape.isRequired }

// One older file in a document's history.
const HistoryRow = ({ canManage, onDelete, version }) => (
  <Box
    data-testid={`document-version-${version.id}`}
    sx={{
      alignItems: 'center',
      display: 'flex',
      gap: 1,
      pl: 6,
      pr: 2,
      py: 0.5,
    }}
  >
    <Box sx={{ flex: 1, minWidth: 0 }}>
      <Link
        href={link(version.url)}
        target='_blank'
        rel='noopener noreferrer'
        level='body-sm'
        sx={{ overflowWrap: 'anywhere' }}
      >
        v{version.version} · {version.fileName}
      </Link>
      <Typography level='body-xs' sx={{ color: 'text.tertiary' }}>
        {byLine(version)}
      </Typography>
    </Box>
    <DownloadButton version={version} />
    {canManage && (
      <ConfirmDelete
        label={`Delete version ${version.version}`}
        testId='document-version-confirm-delete'
        onConfirm={() => onDelete(version.id)}
      />
    )}
  </Box>
)

HistoryRow.propTypes = {
  canManage: PropTypes.bool,
  onDelete: PropTypes.func.isRequired,
  version: versionShape.isRequired,
}

const DocumentRow = ({
  canManage,
  category,
  doc,
  fileTypes,
  onEdit,
  setError,
}) => {
  const queryClient = useQueryClient()
  const [showHistory, setShowHistory] = useState(false)
  const refresh = () =>
    queryClient.invalidateQueries({ queryKey: documentsQueryKey(category) })
  const onError = err => setError(err.message)

  const replace = useMutation({
    mutationFn: replaceDocumentFile,
    onError,
    onSuccess: () => {
      setError(null)
      refresh()
    },
  })
  const remove = useMutation({
    mutationFn: deleteDocument,
    onError,
    onSuccess: refresh,
  })
  const removeVersion = useMutation({
    mutationFn: deleteDocumentVersion,
    onError,
    onSuccess: refresh,
  })
  const picker = useFilePicker(file => {
    const problem = fileError(file, fileTypes)
    if (problem) setError(problem)
    else replace.mutate({ file, id: doc.id })
  }, fileTypes)

  const current = doc.current
  const older = (doc.versions || []).slice(1)
  const Icon = KIND_ICONS[current?.kind] || InsertDriveFileOutlined

  return (
    <Box
      data-testid={`document-row-${doc.id}`}
      sx={{ borderBottom: '1px solid', borderColor: 'divider', py: 1.25 }}
    >
      <Box sx={{ alignItems: 'center', display: 'flex', gap: 1.5, px: 2 }}>
        <Icon sx={{ color: 'text.tertiary', flexShrink: 0 }} />
        <Box sx={{ flex: 1, minWidth: 0 }}>
          {current ? (
            <Link
              href={link(current.url)}
              target='_blank'
              rel='noopener noreferrer'
              level='title-md'
              data-testid='document-open'
              sx={{ overflowWrap: 'anywhere' }}
            >
              {doc.title}
            </Link>
          ) : (
            <Typography level='title-md'>{doc.title}</Typography>
          )}
          {doc.notes && (
            <Typography level='body-sm' sx={{ overflowWrap: 'anywhere' }}>
              {doc.notes}
            </Typography>
          )}
          {current && (
            <Typography level='body-xs' sx={{ color: 'text.tertiary' }}>
              {byLine(current)}
              {older.length > 0 && ` · v${current.version}`}
            </Typography>
          )}
        </Box>
        {current && <DownloadButton version={current} />}
        {canManage && (
          <>
            {picker.input}
            {replace.isPending ? (
              <CircularProgress size='sm' aria-label='Uploading' />
            ) : (
              <IconButton
                aria-label={`Replace file for ${doc.title}`}
                size='sm'
                variant='plain'
                onClick={picker.open}
              >
                <UploadFileOutlined />
              </IconButton>
            )}
            <IconButton
              aria-label={`Edit ${doc.title}`}
              size='sm'
              variant='plain'
              onClick={onEdit}
            >
              <EditOutlined />
            </IconButton>
            <ConfirmDelete
              label={`Delete ${doc.title}`}
              testId='document-confirm-delete'
              onConfirm={() => remove.mutate(doc.id)}
            />
          </>
        )}
      </Box>
      {older.length > 0 && (
        <Box sx={{ pl: 5.5, pt: 0.5 }}>
          <Button
            size='sm'
            variant='plain'
            color='neutral'
            data-testid='document-history-toggle'
            endDecorator={showHistory ? <ExpandLess /> : <ExpandMore />}
            onClick={() => setShowHistory(s => !s)}
          >
            {older.length === 1
              ? '1 older version'
              : `${older.length} older versions`}
          </Button>
        </Box>
      )}
      {showHistory &&
        older.map(v => (
          <HistoryRow
            key={v.id}
            canManage={canManage}
            version={v}
            onDelete={versionId =>
              removeVersion.mutate({ id: doc.id, versionId })
            }
          />
        ))}
    </Box>
  )
}

DocumentRow.propTypes = {
  canManage: PropTypes.bool,
  category: PropTypes.string.isRequired,
  doc: documentShape.isRequired,
  fileTypes: PropTypes.arrayOf(PropTypes.string).isRequired,
  onEdit: PropTypes.func.isRequired,
  setError: PropTypes.func.isRequired,
}

const Documents = ({ category }) => {
  const { data, error, isLoading } = useDocuments(category)
  const block = data?.block
  const title = block?.title || ''
  const fileTypes = block?.fileTypes?.length ? block.fileTypes : ALL_FILE_TYPES
  const documents = useMemo(() => data?.documents || [], [data])
  const canManage = Boolean(data?.canManage)
  const [adding, setAdding] = useState(false)
  const [editingId, setEditingId] = useState(null)
  const [query, setQuery] = useState('')
  const [rowError, setRowError] = useState(null)

  const shown = useMemo(
    () => documents.filter(d => documentMatches(d, query)),
    [documents, query],
  )

  let emptyText = null
  if (isLoading) emptyText = 'Loading…'
  else if (error) emptyText = null
  else if (!documents.length) emptyText = `Nothing in ${title} yet`
  else if (!shown.length) emptyText = 'No documents match your search'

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
          canManage &&
          !adding && (
            <Button
              startDecorator={<UploadFileOutlined />}
              data-testid='document-upload'
              onClick={() => {
                setEditingId(null)
                setAdding(true)
              }}
            >
              Upload
            </Button>
          )
        }
      />
      {block?.hidden && (
        <Chip size='sm' variant='soft' color='neutral' sx={{ mb: 2 }}>
          Hidden from the Resources page
        </Chip>
      )}
      {adding && (
        <DocumentForm
          category={category}
          fileTypes={fileTypes}
          onCancel={() => setAdding(false)}
          onSaved={() => setAdding(false)}
        />
      )}
      {(error || rowError) && (
        <Typography level='body-sm' color='danger' sx={{ mb: 2 }}>
          {rowError || error.message}
        </Typography>
      )}
      {documents.length > 0 && (
        <Input
          aria-label={`Search ${title}`}
          placeholder='Search titles, notes or file names'
          startDecorator={<SearchRounded />}
          value={query}
          onChange={e => setQuery(e.target.value)}
          sx={{ mb: 2 }}
        />
      )}
      <Sheet
        variant='outlined'
        data-testid='documents-list'
        sx={{ borderRadius: 'lg', overflow: 'hidden' }}
      >
        {shown.map(doc =>
          editingId === doc.id ? (
            <DocumentForm
              key={doc.id}
              category={category}
              doc={doc}
              fileTypes={fileTypes}
              onCancel={() => setEditingId(null)}
              onSaved={() => setEditingId(null)}
            />
          ) : (
            <DocumentRow
              key={doc.id}
              canManage={canManage}
              category={category}
              doc={doc}
              fileTypes={fileTypes}
              setError={setRowError}
              onEdit={() => {
                setAdding(false)
                setEditingId(doc.id)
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
      {block && !canManage && manageNote(block.manageAccess) && (
        <Typography level='body-sm' sx={{ color: 'text.tertiary', mt: 2 }}>
          {manageNote(block.manageAccess)}
        </Typography>
      )}
    </Container>
  )
}

Documents.propTypes = {
  category: PropTypes.string.isRequired,
}

// Route element for /resources/:blockKey.
export const DocumentsPage = () => {
  const { blockKey } = useParams()
  return <Documents key={blockKey} category={blockKey} />
}

export default Documents
