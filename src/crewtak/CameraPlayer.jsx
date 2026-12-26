import { Box, Link, Typography } from '@mui/joy'
import PropTypes from 'prop-types'
import { useEffect, useRef, useState } from 'react'

const HLS_TYPE = 'application/vnd.apple.mpegurl'

// Plays one WisDOT camera straight from WisDOT. Their agreement says the
// video can't be altered: it's shown whole (never cropped), with nothing
// drawn over it, and it isn't recorded. Give it a `key` per view so changing
// camera starts fresh.
const CameraPlayer = ({ pageUrl, title, videoUrl }) => {
  const videoRef = useRef(null)
  const [state, setState] = useState(videoUrl ? 'loading' : 'failed')

  useEffect(() => {
    const video = videoRef.current
    if (!video || !videoUrl) return undefined
    let hls = null
    let gone = false
    const fail = () => !gone && setState('failed')

    const start = async () => {
      // The player library only downloads when a camera is opened.
      const { default: Hls } = await import('hls.js')
      if (gone) return
      if (Hls.isSupported()) {
        hls = new Hls()
        hls.on(Hls.Events.ERROR, (_event, data) => {
          if (!data.fatal) return
          hls.destroy()
          fail()
        })
        hls.loadSource(videoUrl)
        hls.attachMedia(video)
      } else if (video.canPlayType(HLS_TYPE)) {
        // iPhones play these without the library.
        video.src = videoUrl
      } else {
        fail()
        return
      }
      // If autoplay is blocked, the play button is still there.
      video.play().catch(() => {})
    }
    start().catch(fail)

    return () => {
      gone = true
      hls?.destroy()
      video.removeAttribute('src')
      video.load()
    }
  }, [videoUrl])

  return (
    <Box>
      {state !== 'failed' && (
        <Box
          component='video'
          ref={videoRef}
          aria-label={title}
          autoPlay
          controls
          data-state={state}
          data-testid='camera-video'
          muted
          onError={() => videoRef.current?.error && setState('failed')}
          onPlaying={() => setState('playing')}
          playsInline
          sx={{
            aspectRatio: '352 / 240',
            bgcolor: '#000',
            display: 'block',
            maxHeight: '65vh',
            objectFit: 'contain',
            width: '100%',
          }}
        />
      )}
      <Typography
        level='body-sm'
        data-testid='camera-status'
        sx={{ minHeight: '1.5em', mt: 1 }}
      >
        {state === 'loading' && 'Connecting to the camera…'}
        {state === 'failed' &&
          'This camera isn’t sending video right now. Close it and try again in a minute.'}
        {pageUrl && state !== 'loading' && (
          <>
            {' '}
            <Link href={pageUrl} target='_blank' rel='noopener noreferrer'>
              Open on 511WI
            </Link>
          </>
        )}
      </Typography>
    </Box>
  )
}

CameraPlayer.propTypes = {
  pageUrl: PropTypes.string,
  title: PropTypes.string.isRequired,
  videoUrl: PropTypes.string,
}

export default CameraPlayer
