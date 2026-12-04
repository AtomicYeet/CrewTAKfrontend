import {
  Box,
  Checkbox,
  FormControl,
  FormHelperText,
  Input,
  Option,
  Select,
  Typography,
} from '@mui/joy'
import { useEffect, useState } from 'react'
import { useTranslation } from 'react-i18next'

import ModalActions from '../../../components/common/ModalActions'
import {
  CREW_EMAIL_HINT,
  isValidCrewEmail,
  normalizeCrewEmail,
} from '../../../crewtak/crewEmail'
import { CREW_RANKS, parseHireDate } from '../../../crewtak/crewRank'
import { CrewQualsField, HireDateField } from '../../../crewtak/CrewRankFields'
import { CREW_ROLES, DEFAULT_CREW_ROLE } from '../../../crewtak/crewRoles'
import { CREW_SHIFTS } from '../../../crewtak/crewShift'
import { useResponsiveModal } from '../../../hooks/useResponsiveModal'

function CreateChildUserModal({ isOpen, onClose, onSuccess }) {
  const { t } = useTranslation('settings')
  const { ResponsiveModal } = useResponsiveModal()

  const [childName, setChildName] = useState('')
  const [displayName, setDisplayName] = useState('')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [confirmPassword, setConfirmPassword] = useState('')
  const [crewShift, setCrewShift] = useState('')
  const [role, setRole] = useState(DEFAULT_CREW_ROLE)
  const [crewRank, setCrewRank] = useState('')
  const [qualifications, setQualifications] = useState([])
  const [hireDate, setHireDate] = useState('')
  const [unionMember, setUnionMember] = useState(false)
  const [errors, setErrors] = useState({})
  const [touched, setTouched] = useState({})
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    const newErrors = {}

    if (touched.childName) {
      if (!childName.trim()) {
        newErrors.childName = t('childUsers.errNameRequired')
      } else if (childName.length < 2) {
        newErrors.childName = t('childUsers.errNameMin')
      } else if (childName.length > 20) {
        newErrors.childName = t('childUsers.errNameMax')
      } else if (!/^[a-z0-9.@-]+$/.test(childName)) {
        newErrors.childName = t('childUsers.errNameChars')
      }
    }

    if (touched.password) {
      if (!password) {
        newErrors.password = t('childUsers.errPasswordRequired')
      } else if (password.length < 8) {
        newErrors.password = t('childUsers.errPasswordLength')
      } else if (password.length > 64) {
        newErrors.password = t('childUsers.errPasswordLength')
      }
    }

    if (touched.confirmPassword) {
      if (password !== confirmPassword) {
        newErrors.confirmPassword = t('childUsers.errPasswordMatch')
      }
    }

    if (touched.displayName && displayName.length > 50) {
      newErrors.displayName = t('childUsers.errDisplayNameMax')
    }

    if (touched.email && !isValidCrewEmail(email)) {
      newErrors.email = "That doesn't look like a valid email address"
    }

    if (hireDate && !parseHireDate(hireDate)) {
      newErrors.hireDate = 'Pick a real date'
    }

    setErrors(newErrors)
  }, [
    childName,
    displayName,
    email,
    hireDate,
    password,
    confirmPassword,
    touched,
    t,
  ])

  const handleSubmit = async () => {
    setTouched({
      childName: true,
      password: true,
      confirmPassword: true,
      displayName: true,
      email: true,
    })

    if (Object.keys(errors).length > 0 || !isValidCrewEmail(email)) {
      return
    }

    setIsSubmitting(true)
    try {
      await onSuccess({
        childName: childName.trim(),
        displayName: displayName.trim() || childName.trim(),
        password,
        crewShift,
        role,
        email: normalizeCrewEmail(email),
        crewRank,
        qualifications,
        hireDate,
        unionMember,
      })
      handleClose()
    } catch (error) {
      console.error('Failed to create child user:', error)
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleClose = () => {
    setChildName('')
    setDisplayName('')
    setEmail('')
    setPassword('')
    setConfirmPassword('')
    setCrewShift('')
    setRole(DEFAULT_CREW_ROLE)
    setCrewRank('')
    setQualifications([])
    setHireDate('')
    setUnionMember(false)
    setErrors({})
    setTouched({})
    setIsSubmitting(false)
    onClose()
  }

  const isValid =
    Object.keys(errors).length === 0 &&
    childName.trim() &&
    password &&
    password === confirmPassword

  return (
    <ResponsiveModal
      open={isOpen}
      onClose={handleClose}
      title={t('childUsers.createTitle')}
      description={t('childUsers.createDescription')}
      size='md'
      closeOnBackdrop={!isSubmitting}
      closeOnEscape={!isSubmitting}
      footer={
        <ModalActions
          secondary={{
            label: t('accountSettings.cancel'),
            onClick: handleClose,
            disabled: isSubmitting,
          }}
          primary={{
            label: t('childUsers.createButton'),
            onClick: handleSubmit,
            disabled: !isValid || isSubmitting,
            loading: isSubmitting,
          }}
        />
      }
    >
      <FormControl error={!!errors.childName} sx={{ mb: 2 }}>
        <Typography level='body2' mb={1}>
          {t('childUsers.nameLabel')}
        </Typography>
        <Input
          required
          fullWidth
          id='childName'
          name='childName'
          placeholder={t('childUsers.namePlaceholder')}
          value={childName}
          onChange={e => {
            setChildName(e.target.value)
            setTouched(prev => ({ ...prev, childName: true }))
          }}
        />
        {errors.childName && (
          <FormHelperText>{errors.childName}</FormHelperText>
        )}
      </FormControl>

      <FormControl error={!!errors.displayName} sx={{ mb: 2 }}>
        <Typography level='body2' mb={1}>
          {t('childUsers.displayNameLabel')}
        </Typography>
        <Input
          fullWidth
          id='displayName'
          name='displayName'
          placeholder={t('childUsers.displayNamePlaceholder')}
          value={displayName}
          onChange={e => {
            setDisplayName(e.target.value)
            setTouched(prev => ({ ...prev, displayName: true }))
          }}
        />
        {errors.displayName && (
          <FormHelperText>{errors.displayName}</FormHelperText>
        )}
      </FormControl>

      {/* CrewTAK: optional email (notifications / password resets later). */}
      <FormControl error={!!errors.email} sx={{ mb: 2 }}>
        <Typography level='body2' mb={1}>
          Email
        </Typography>
        <Input
          fullWidth
          id='email'
          name='email'
          type='email'
          autoComplete='off'
          placeholder='name@example.com (optional)'
          value={email}
          onChange={e => setEmail(e.target.value)}
          onBlur={() => setTouched(prev => ({ ...prev, email: true }))}
        />
        <FormHelperText>{errors.email || CREW_EMAIL_HINT}</FormHelperText>
      </FormControl>

      {/* CrewTAK: shift and role side by side (stacked on phones). */}
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
          mb: 2,
        }}
      >
        <FormControl>
          <Typography level='body2' mb={1}>
            Shift
          </Typography>
          <Select
            aria-label='Shift'
            placeholder='Not set'
            value={crewShift || null}
            onChange={(_e, value) => setCrewShift(value || '')}
          >
            <Option value=''>Not set</Option>
            {CREW_SHIFTS.map(s => (
              <Option key={s.value} value={s.value}>
                {s.label}
              </Option>
            ))}
          </Select>
        </FormControl>

        <FormControl>
          <Typography level='body2' mb={1}>
            Role
          </Typography>
          <Select
            aria-label='Role'
            value={role}
            onChange={(_e, value) => setRole(value || DEFAULT_CREW_ROLE)}
          >
            {CREW_ROLES.map(r => (
              <Option key={r.value} value={r.value} label={r.label}>
                <Box>
                  <Typography level='title-sm'>{r.label}</Typography>
                  <Typography level='body-xs' textColor='text.secondary'>
                    {r.description}
                  </Typography>
                </Box>
              </Option>
            ))}
          </Select>
        </FormControl>
      </Box>

      {/* CrewTAK: rank and hire date side by side (stacked on phones). */}
      <Box
        sx={{
          display: 'grid',
          gap: 2,
          gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
          mb: 2,
        }}
      >
        <FormControl>
          <Typography level='body2' mb={1}>
            Rank
          </Typography>
          <Select
            aria-label='Rank'
            placeholder='Not set'
            value={crewRank || null}
            onChange={(_e, value) => setCrewRank(value || '')}
          >
            <Option value=''>Not set</Option>
            {CREW_RANKS.map(r => (
              <Option key={r.value} value={r.value}>
                {r.label}
              </Option>
            ))}
          </Select>
        </FormControl>

        <FormControl error={!!errors.hireDate}>
          <Typography level='body2' mb={1}>
            Hire date
          </Typography>
          <HireDateField value={hireDate} onChange={setHireDate} />
          <FormHelperText>
            {errors.hireDate || 'Sets seniority. Optional.'}
          </FormHelperText>
        </FormControl>
      </Box>

      <FormControl sx={{ mb: 2 }}>
        <Typography level='body2' mb={1}>
          Qualifications
        </Typography>
        <CrewQualsField value={qualifications} onChange={setQualifications} />
        <FormHelperText>Seats this person can fill. Pick any.</FormHelperText>
      </FormControl>

      <FormControl sx={{ mb: 2 }}>
        <Checkbox
          label='Union member'
          checked={unionMember}
          onChange={e => setUnionMember(e.target.checked)}
          data-testid='new-crew-union'
        />
        <FormHelperText>
          Union members can see the IAFF Union module.
        </FormHelperText>
      </FormControl>

      <FormControl error={!!errors.password} sx={{ mb: 2 }}>
        <Typography level='body2' mb={1}>
          {t('childUsers.passwordLabel')}
        </Typography>
        <Input
          required
          fullWidth
          name='password'
          type='password'
          id='password'
          placeholder={t('childUsers.passwordPlaceholder')}
          value={password}
          onChange={e => {
            setPassword(e.target.value)
            setTouched(prev => ({ ...prev, password: true }))
          }}
        />
        {errors.password && <FormHelperText>{errors.password}</FormHelperText>}
      </FormControl>

      <FormControl error={!!errors.confirmPassword} sx={{ mb: 3 }}>
        <Typography level='body2' mb={1}>
          {t('childUsers.confirmPasswordLabel')}
        </Typography>
        <Input
          required
          fullWidth
          name='confirmPassword'
          type='password'
          id='confirmPassword'
          placeholder={t('childUsers.confirmPasswordPlaceholder')}
          value={confirmPassword}
          onChange={e => {
            setConfirmPassword(e.target.value)
            setTouched(prev => ({ ...prev, confirmPassword: true }))
          }}
        />
        {errors.confirmPassword && (
          <FormHelperText>{errors.confirmPassword}</FormHelperText>
        )}
      </FormControl>
    </ResponsiveModal>
  )
}

export default CreateChildUserModal
