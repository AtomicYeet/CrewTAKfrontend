import assert from 'node:assert/strict'
import test from 'node:test'

import {
  absoluteLink,
  docAccept,
  documentError,
  documentMatches,
  fileError,
  fileTypesHint,
  fileTypesText,
  formatBytes,
  kindForName,
  MAX_DOC_BYTES,
  sortDocuments,
  titleFromFileName,
} from '../src/crewtak/documents.js'

test('file types a block can take', () => {
  const crash = ['image', 'pdf']
  assert.equal(
    fileTypesText(crash),
    'PDF and image (JPG, PNG, GIF, WebP, HEIC)',
  )
  assert.equal(fileTypesHint(crash), 'PDF or picture')
  assert.equal(fileTypesHint(['pdf', 'word', 'excel', 'image']), 'PDF, Word, Excel or picture')
  assert.equal(fileError({ name: 'B737.pdf', size: 10 }, crash), null)
  assert.equal(fileError({ name: 'A320.HEIC', size: 10 }, crash), null)
  // Same wording as the server (block_rules.go fileTypeAllowed).
  assert.equal(
    fileError({ name: 'charts.docx', size: 10 }, crash),
    'Only PDF and image (JPG, PNG, GIF, WebP, HEIC) files can be uploaded here',
  )
  assert.equal(docAccept(['pdf']), '.pdf,application/pdf')
  assert.match(docAccept(crash), /image\/\*/)
  assert.doesNotMatch(docAccept(crash), /docx/)
})

test('file types and size match the backend', () => {
  const ok = (name, size = 1000) => fileError({ name, size })
  for (const name of [
    'CBA.pdf',
    'SOG.PDF',
    'form.docx',
    'old.doc',
    'ot.xlsx',
    'old.xls',
    'scan.jpg',
    'scan.JPEG',
    'scan.png',
    'a.gif',
    'a.webp',
    'IMG_1234.HEIC',
  ])
    assert.equal(ok(name), null, name)
  assert.match(ok('notes.txt'), /Only PDF, Word, Excel/)
  assert.match(ok('logo.svg'), /Only PDF/)
  assert.match(ok('noext'), /Only PDF/)
  assert.equal(ok('empty.pdf', 0), 'That file is empty')
  assert.equal(ok('max.pdf', MAX_DOC_BYTES), null)
  assert.match(ok('huge.pdf', MAX_DOC_BYTES + 1), /50 MB/)
  assert.equal(fileError(null), 'Choose a file to upload')
})

test('kind labels', () => {
  assert.equal(kindForName('a.pdf'), 'PDF')
  assert.equal(kindForName('a.DOCX'), 'Word')
  assert.equal(kindForName('a.xls'), 'Excel')
  assert.equal(kindForName('a.heic'), 'Image')
  assert.equal(kindForName('a.zip'), 'File')
})

test('title from file name', () => {
  assert.equal(titleFromFileName('Local_1234 CBA.pdf'), 'Local 1234 CBA')
  assert.equal(titleFromFileName('C:\\docs\\SOG  A22.pdf'), 'SOG A22')
  assert.equal(titleFromFileName('README'), 'README')
})

test('title and notes rules', () => {
  assert.equal(documentError({ title: 'SOG A22' }), null)
  assert.equal(documentError({ title: '' }, 'CBA.pdf'), null)
  assert.equal(documentError({ title: '  ' }), 'Enter a title')
  assert.match(documentError({ title: 'x'.repeat(151) }), /150/)
  assert.match(documentError({ notes: 'x'.repeat(301), title: 'ok' }), /300/)
})

test('sorted by title, numbers in order, case ignored', () => {
  const titles = sortDocuments(
    ['SOG A10', 'sog a2', 'Bloodborne', 'SOG A22', 'SOG A1', '2024 MOU'].map(
      (title, id) => ({ id, title }),
    ),
  ).map(d => d.title)
  assert.deepEqual(titles, [
    '2024 MOU',
    'Bloodborne',
    'SOG A1',
    'sog a2',
    'SOG A10',
    'SOG A22',
  ])
})

test('search matches title, notes and file names', () => {
  const doc = {
    notes: 'Effective Jan 2026',
    title: 'Union Contract',
    versions: [{ fileName: 'Local1234_CBA_2026.pdf' }],
  }
  assert.ok(documentMatches(doc, ''))
  assert.ok(documentMatches(doc, 'union'))
  assert.ok(documentMatches(doc, 'contract 2026'))
  assert.ok(documentMatches(doc, 'local1234'))
  assert.ok(!documentMatches(doc, 'holdover'))
})

test('formatting', () => {
  assert.equal(formatBytes(512), '512 B')
  assert.equal(formatBytes(2048), '2 KB')
  assert.equal(formatBytes(2.5 * 1024 * 1024), '2.5 MB')
  assert.equal(formatBytes(42 * 1024 * 1024), '42 MB')
  assert.equal(
    absoluteLink(
      'https://crewtak.local/api/v1',
      '/crewtak/document-files/3?x=1',
    ),
    'https://crewtak.local/api/v1/crewtak/document-files/3?x=1',
  )
  assert.equal(absoluteLink('https://x/api/v1', ''), '')
})
