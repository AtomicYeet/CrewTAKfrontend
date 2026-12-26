// Live Map traffic cameras: wording and checks with no imports, so the tests
// can run them directly (tests/cameras.test.mjs).

// The airport (same point as weather.js and the server's roads/cams package).
export const AIRPORT = [44.2581, -88.5192]

export const milesLabel = miles =>
  Number.isFinite(miles) ? `${miles.toFixed(1)} mi` : ''

// WisDOT's own wording for the place, unchanged.
export const cameraName = camera =>
  camera?.location || camera?.roadway || 'Traffic camera'

// Label for a camera's 2nd, 3rd… picture.
export const viewLabel = (view, index) =>
  view?.description || `View ${index + 1}`

// Match on any word order: "county a 41" finds "I-41 at County A".
export const searchCameras = (cameras, query) => {
  const words = (query || '').toLowerCase().split(/\s+/).filter(Boolean)
  if (!words.length) return cameras
  return cameras.filter(c => {
    const text = `${c.location} ${c.roadway}`.toLowerCase()
    return words.every(w => text.includes(w))
  })
}
