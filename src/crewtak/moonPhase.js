// Moon phase for the wall display. Worked out locally (no API), from the
// low-precision lunar formulas in Meeus, "Astronomical Algorithms" ch. 48 —
// good to well under an hour against published new / full moon times.

const RAD = Math.PI / 180
const norm360 = deg => ((deg % 360) + 360) % 360

// Days either side of the exact new / full moon that still count as "New
// Moon" / "Full Moon" (about a day, the night of and the nights around it).
// Quarters are a half-day window. Everything else is crescent / gibbous.
const NEW_FULL_WINDOW = 12.2 // degrees of elongation ≈ 1 day
const QUARTER_WINDOW = 6.1 // ≈ half a day

export const MOON_PHASES = {
  NEW: 'New Moon',
  WAXING_CRESCENT: 'Waxing Crescent',
  FIRST_QUARTER: 'First Quarter',
  WAXING_GIBBOUS: 'Waxing Gibbous',
  FULL: 'Full Moon',
  WANING_GIBBOUS: 'Waning Gibbous',
  LAST_QUARTER: 'Last Quarter',
  WANING_CRESCENT: 'Waning Crescent',
}

// Sun–moon elongation in degrees, 0 = new, 90 = first quarter, 180 = full,
// 270 = last quarter.
export function moonElongation(date = new Date()) {
  const jd = new Date(date).getTime() / 86400000 + 2440587.5
  const t = (jd - 2451545) / 36525
  const d = 297.8501921 + 445267.1114034 * t // moon's mean elongation
  const m = 357.5291092 + 35999.0502909 * t // sun's mean anomaly
  const mp = 134.9633964 + 477198.8675055 * t // moon's mean anomaly
  const s = deg => Math.sin(deg * RAD)
  // Phase angle (Meeus 48.4), then elongation = 180 - phase angle.
  const phaseAngle =
    180 -
    d -
    6.289 * s(mp) +
    2.1 * s(m) -
    1.274 * s(2 * d - mp) -
    0.658 * s(2 * d) -
    0.214 * s(2 * mp) -
    0.11 * s(d)
  return norm360(180 - phaseAngle)
}

export function moonPhase(date = new Date()) {
  const e = moonElongation(date)
  const illumination = (1 - Math.cos(e * RAD)) / 2
  const waxing = e < 180
  const near = (target, window) =>
    Math.abs(((e - target + 540) % 360) - 180) <= window

  let name
  if (near(0, NEW_FULL_WINDOW)) name = MOON_PHASES.NEW
  else if (near(180, NEW_FULL_WINDOW)) name = MOON_PHASES.FULL
  else if (near(90, QUARTER_WINDOW)) name = MOON_PHASES.FIRST_QUARTER
  else if (near(270, QUARTER_WINDOW)) name = MOON_PHASES.LAST_QUARTER
  else if (e < 90) name = MOON_PHASES.WAXING_CRESCENT
  else if (e < 180) name = MOON_PHASES.WAXING_GIBBOUS
  else if (e < 270) name = MOON_PHASES.WANING_GIBBOUS
  else name = MOON_PHASES.WANING_CRESCENT

  return {
    elongation: e,
    illumination, // 0..1
    isFull: name === MOON_PHASES.FULL,
    name,
    waxing,
  }
}
