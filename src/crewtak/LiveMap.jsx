import { VideocamOutlined } from '@mui/icons-material'
import {
  Box,
  Button,
  Container,
  Input,
  Link,
  Modal,
  ModalClose,
  ModalDialog,
  Sheet,
  Typography,
} from '@mui/joy'
import PropTypes from 'prop-types'
import { lazy, Suspense, useMemo, useState } from 'react'

import CameraPlayer from './CameraPlayer'
import { cameraName, milesLabel, searchCameras, viewLabel } from './cameras'
import { useCameras } from './camerasApi'
import { ModuleHeader } from './ModulePlaceholder'

// Live Map module (/map): work in progress.
// Now: WisDOT 511WI traffic cameras near KATW. Planned: live ADS-B air
// traffic plus weather overlays.

const CameraMap = lazy(() => import('./CameraMap'))

const NO_CAMERAS = []

// WisDOT's agreement asks for this wherever their data or video shows.
const Credit = () => (
  <Typography level='body-xs' data-testid='wisdot-credit'>
    Traffic cameras: WisDOT / 511WI. © Wisconsin Department of Transportation.{' '}
    <Link href='https://511wi.gov' target='_blank' rel='noopener noreferrer'>
      511wi.gov
    </Link>
  </Typography>
)

// One camera, playing. Some have several views.
const CameraDialog = ({ camera, onClose }) => {
  const [index, setIndex] = useState(0)
  const view = camera.views[index]
  const name = cameraName(camera)
  return (
    <Modal open onClose={onClose}>
      <ModalDialog
        data-testid='camera-dialog'
        sx={{ maxWidth: '95vw', overflow: 'auto', width: 720 }}
      >
        <ModalClose />
        <Typography level='title-lg' sx={{ pr: 4 }}>
          {name}
        </Typography>
        <Typography level='body-sm'>
          {milesLabel(camera.miles)} from the airport
        </Typography>
        {camera.views.length > 1 && (
          <Box sx={{ display: 'flex', flexWrap: 'wrap', gap: 1 }}>
            {camera.views.map((v, i) => (
              <Button
                key={v.id}
                aria-pressed={i === index}
                size='sm'
                variant={i === index ? 'solid' : 'outlined'}
                onClick={() => setIndex(i)}
              >
                {viewLabel(v, i)}
              </Button>
            ))}
          </Box>
        )}
        <CameraPlayer
          key={view.id}
          pageUrl={view.pageUrl}
          title={name}
          videoUrl={view.videoUrl}
        />
        <Credit />
      </ModalDialog>
    </Modal>
  )
}

CameraDialog.propTypes = {
  camera: PropTypes.object.isRequired,
  onClose: PropTypes.func.isRequired,
}

const CameraList = ({ cameras, onSelect }) => {
  const [query, setQuery] = useState('')
  const shown = searchCameras(cameras, query)
  return (
    <Box>
      <Input
        value={query}
        onChange={e => setQuery(e.target.value)}
        placeholder='Search cameras'
        slotProps={{ input: { 'aria-label': 'Search cameras' } }}
        sx={{ mb: 1 }}
      />
      <Sheet
        variant='outlined'
        data-testid='camera-list'
        sx={{ borderRadius: 'lg', maxHeight: { md: '58vh' }, overflow: 'auto' }}
      >
        {shown.map(camera => (
          <Box
            key={camera.id}
            component='button'
            type='button'
            data-testid={`camera-row-${camera.id}`}
            onClick={() => onSelect(camera)}
            sx={{
              '&:hover': { bgcolor: 'background.level1' },
              alignItems: 'center',
              background: 'none',
              border: 0,
              borderBottom: '1px solid',
              borderColor: 'divider',
              color: 'inherit',
              cursor: 'pointer',
              display: 'flex',
              font: 'inherit',
              gap: 1,
              px: 2,
              py: 1.25,
              textAlign: 'left',
              width: '100%',
            }}
          >
            <VideocamOutlined sx={{ opacity: 0.7 }} />
            <Typography
              level='title-sm'
              sx={{ flex: 1, minWidth: 0, overflowWrap: 'anywhere' }}
            >
              {cameraName(camera)}
            </Typography>
            <Typography level='body-xs' sx={{ whiteSpace: 'nowrap' }}>
              {milesLabel(camera.miles)}
            </Typography>
          </Box>
        ))}
        {!shown.length && (
          <Typography level='body-sm' sx={{ px: 2, py: 3 }}>
            No cameras match
          </Typography>
        )}
      </Sheet>
    </Box>
  )
}

CameraList.propTypes = {
  cameras: PropTypes.array.isRequired,
  onSelect: PropTypes.func.isRequired,
}

const LiveMap = () => {
  const { data, error, isLoading } = useCameras()
  const [selected, setSelected] = useState(null)
  const cameras = data?.cameras || NO_CAMERAS

  const note = useMemo(() => {
    if (isLoading) return 'Loading traffic cameras…'
    if (!data) return error?.message
    if (!data.configured)
      return 'Traffic cameras aren’t set up yet. An admin needs to add the 511WI key in Settings → API Keys, with 511wi.gov as the domain.'
    if (!data.cameras.length)
      return `No traffic cameras within ${data.radiusMiles} miles of the airport`
    if (data.stale || error)
      return '511WI can’t be reached right now. This is the last camera list we got; some may not play.'
    return null
  }, [data, error, isLoading])

  return (
    <Container maxWidth='xl' sx={{ py: 3 }}>
      <ModuleHeader title='Live Map' />
      {note && (
        <Typography level='body-sm' data-testid='camera-note' sx={{ mb: 2 }}>
          {note}
        </Typography>
      )}
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: {
            xs: 'minmax(0, 1fr)',
            md: cameras.length ? 'minmax(0, 1fr) 320px' : 'minmax(0, 1fr)',
          },
          mb: 1.5,
        }}
      >
        <Suspense fallback={<Box sx={{ minHeight: 300 }} />}>
          <CameraMap cameras={cameras} onSelect={setSelected} />
        </Suspense>
        {cameras.length > 0 && (
          <CameraList cameras={cameras} onSelect={setSelected} />
        )}
      </Box>
      <Credit />
      {selected && (
        <CameraDialog camera={selected} onClose={() => setSelected(null)} />
      )}
    </Container>
  )
}

export default LiveMap
