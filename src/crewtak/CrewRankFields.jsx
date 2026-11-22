import { CheckRounded } from '@mui/icons-material'
import { Box, Chip, Input, Typography } from '@mui/joy'
import PropTypes from 'prop-types'
import { useEffect, useState } from 'react'

import {
  CREW_QUALIFICATIONS,
  parseHireDate,
  parseQualifications,
  serviceLength,
  toggleQualification,
} from './crewRank'

// CrewTAK: Settings → Crew Users fields for qualifications and hire date.
// Used on each person's row (saves straight away) and on the Add User form.

// Tap-to-toggle chips, one per qualification. onChange(nextList) may return
// a promise; the chips are disabled until it settles.
export const CrewQualsField = ({ value, name, onChange, disabled }) => {
  const [saving, setSaving] = useState(false)
  const current = parseQualifications(value)

  const toggle = async code => {
    if (saving || disabled) return
    setSaving(true)
    try {
      await onChange(toggleQualification(current, code))
    } finally {
      setSaving(false)
    }
  }

  return (
    <Box
      role='group'
      aria-label={name ? `Qualifications: ${name}` : 'Qualifications'}
      data-testid='crew-quals'
      sx={{ display: 'flex', flexWrap: 'wrap', gap: 0.75 }}
    >
      {CREW_QUALIFICATIONS.map(q => {
        const on = current.includes(q.value)
        return (
          <Chip
            key={q.value}
            size='sm'
            variant={on ? 'solid' : 'outlined'}
            color={on ? 'primary' : 'neutral'}
            disabled={disabled || saving}
            startDecorator={on ? <CheckRounded sx={{ fontSize: 14 }} /> : null}
            onClick={() => toggle(q.value)}
            aria-pressed={on}
            title={q.label}
            data-qual={q.value}
          >
            {q.short}
          </Chip>
        )
      })}
    </Box>
  )
}

CrewQualsField.propTypes = {
  disabled: PropTypes.bool,
  name: PropTypes.string,
  onChange: PropTypes.func.isRequired,
  value: PropTypes.oneOfType([PropTypes.array, PropTypes.string]),
}

// Date box for the hire date (YYYY-MM-DD; empty clears it). With onSave it
// saves when the box loses focus or Enter is pressed, and only when the value
// changed; onSave(date) resolves true when the server accepted it. Without
// onSave it's a plain controlled input (onChange gets the string).
export const HireDateField = ({ value, name, onSave, onChange }) => {
  const [draft, setDraft] = useState(value || '')
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setDraft(value || '')
  }, [value])

  const commit = async () => {
    if (!onSave) return
    const next = draft.trim()
    if (next === (value || '')) return
    if (next && !parseHireDate(next)) {
      setDraft(value || '')
      return
    }
    setSaving(true)
    const ok = await onSave(next)
    setSaving(false)
    if (!ok) setDraft(value || '')
  }

  const length = serviceLength(value)

  return (
    <Box sx={{ alignItems: 'center', display: 'flex', gap: 1 }}>
      <Input
        size='sm'
        type='date'
        value={draft}
        disabled={saving}
        onChange={e => {
          setDraft(e.target.value)
          if (onChange) onChange(e.target.value)
        }}
        onBlur={commit}
        onKeyDown={e => {
          if (e.key === 'Enter') {
            e.preventDefault()
            commit()
          }
        }}
        slotProps={{
          input: {
            'aria-label': name ? `Hire date: ${name}` : 'Hire date',
            'data-testid': 'crew-hire-date',
            max: '2100-12-31',
            min: '1950-01-01',
          },
        }}
        sx={{ width: 160 }}
      />
      {onSave && length && (
        <Typography level='body-xs' textColor='text.tertiary'>
          {length}
        </Typography>
      )}
    </Box>
  )
}

HireDateField.propTypes = {
  name: PropTypes.string,
  onChange: PropTypes.func,
  onSave: PropTypes.func,
  value: PropTypes.string,
}
