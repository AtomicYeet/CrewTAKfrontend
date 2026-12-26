import 'leaflet/dist/leaflet.css'

import { Box } from '@mui/joy'
import L from 'leaflet'
import PropTypes from 'prop-types'
import { useEffect, useRef } from 'react'

import { AIRPORT, cameraName } from './cameras'

const escapeHtml = s =>
  String(s).replace(
    /[&<>"']/g,
    ch =>
      ({ '"': '&quot;', '&': '&amp;', "'": '&#39;', '<': '&lt;', '>': '&gt;' })[
        ch
      ],
  )

// Material "videocam" shape on a round pin; 36 px so it's easy to tap.
const cameraIcon = L.divIcon({
  className: '',
  html: `<div style="align-items:center;background:#0b6bcb;border:2px solid #fff;border-radius:50%;box-shadow:0 1px 4px rgba(0,0,0,.5);box-sizing:border-box;display:flex;height:36px;justify-content:center;width:36px"><svg width="20" height="20" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><path d="M17 10.5V7c0-.55-.45-1-1-1H4c-.55 0-1 .45-1 1v10c0 .55.45 1 1 1h12c.55 0 1-.45 1-1v-3.5l4 4v-11l-4 4z"/></svg></div>`,
  iconAnchor: [18, 18],
  iconSize: [36, 36],
})

const airportIcon = L.divIcon({
  className: '',
  html: `<div style="background:#1f2937;border:2px solid #fff;border-radius:6px;box-shadow:0 1px 4px rgba(0,0,0,.5);color:#fff;font:700 12px/20px sans-serif;text-align:center">KATW</div>`,
  iconAnchor: [26, 12],
  iconSize: [52, 24],
})

// The Live Map itself. Cameras are its first layer; ADS-B traffic and weather
// are planned as more.
const CameraMap = ({ cameras, onSelect }) => {
  const boxRef = useRef(null)
  const mapRef = useRef(null)
  const layerRef = useRef(null)
  const selectRef = useRef(onSelect)
  useEffect(() => {
    selectRef.current = onSelect
  }, [onSelect])

  useEffect(() => {
    const map = L.map(boxRef.current).setView(AIRPORT, 11)
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
      attribution:
        '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noopener noreferrer">OpenStreetMap</a> contributors',
      maxZoom: 19,
    }).addTo(map)
    L.marker(AIRPORT, {
      alt: 'Appleton International Airport',
      icon: airportIcon,
      interactive: false,
      keyboard: false,
    }).addTo(map)
    layerRef.current = L.layerGroup().addTo(map)
    mapRef.current = map
    // The side nav opening or a phone turning changes the box size.
    const resize = new ResizeObserver(() => map.invalidateSize())
    resize.observe(boxRef.current)
    return () => {
      resize.disconnect()
      map.remove()
      mapRef.current = null
      layerRef.current = null
    }
  }, [])

  useEffect(() => {
    const layer = layerRef.current
    if (!layer) return
    layer.clearLayers()
    for (const camera of cameras) {
      const name = cameraName(camera)
      L.marker([camera.latitude, camera.longitude], {
        alt: name,
        icon: cameraIcon,
        title: name,
      })
        .bindTooltip(escapeHtml(name), { direction: 'top', offset: [0, -18] })
        .on('click', () => selectRef.current(camera))
        .addTo(layer)
    }
    if (cameras.length)
      mapRef.current.fitBounds(
        L.latLngBounds([
          AIRPORT,
          ...cameras.map(c => [c.latitude, c.longitude]),
        ]),
        { maxZoom: 13, padding: [30, 30] },
      )
  }, [cameras])

  return (
    <Box
      ref={boxRef}
      data-testid='live-map'
      sx={{
        border: '1px solid',
        borderColor: 'divider',
        borderRadius: 'lg',
        height: { xs: '50vh', md: '65vh' },
        // Keeps the map's own buttons under menus and dialogs.
        isolation: 'isolate',
        minHeight: 300,
        overflow: 'hidden',
      }}
    />
  )
}

CameraMap.propTypes = {
  cameras: PropTypes.array.isRequired,
  onSelect: PropTypes.func.isRequired,
}

export default CameraMap
