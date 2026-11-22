import { EditNoteOutlined } from '@mui/icons-material'

import ModulePlaceholder from './ModulePlaceholder'

// Pass-On Log module (/pass-on): work in progress.
// Planned: replace the crew's pass-on Google Sheet (and its scripts).
const PassOnLog = () => (
  <ModulePlaceholder
    title='Pass-On Log'
    icon={EditNoteOutlined}
    message='The pass-on log is moving here from the Google Sheet. Keep using the sheet until then.'
  />
)

export default PassOnLog
