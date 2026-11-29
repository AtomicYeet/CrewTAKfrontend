import {
  CalendarMonthOutlined,
  MilitaryTechOutlined,
} from '@mui/icons-material'
import {
  Box,
  Button,
  Chip,
  CircularProgress,
  Container,
  Divider,
  Sheet,
  Stack,
  Typography,
} from '@mui/joy'
import PropTypes from 'prop-types'
import { useMemo } from 'react'
import { useNavigate } from 'react-router-dom'

import { useCircleMembers } from '@/queries/UserQueries'

import {
  buildSeniorityList,
  crewRankLabel,
  formatHireDate,
  serviceLength,
} from './crewRank'
import { CrewShiftTag } from './crewShift'
import ForceList from './ForceList'
import { useCrewAdmin } from './useCrewAdmin'

// Schedule module (/schedule): work in progress.
// Deliberately separate from tasks / chores and their due dates and repeats,
// and from the live shift data (Shift Info, AWS, phone hand-offs). It gets its
// own data as it's built out; plans are in the project's schedule-module doc.
//
// So far: the force list and OT log (ForceList.jsx; running on test data until
// the real 2026 hours are loaded) and the read-only seniority list, built from
// the hire dates set on Settings → Crew Users (earliest hire first).

const memberName = m => m.displayName || m.username

const SeniorityRow = ({ member }) => {
  const rank = crewRankLabel(member.crewRank)
  const length = serviceLength(member.hireDate)
  return (
    <Box
      data-testid='seniority-row'
      sx={{
        alignItems: 'center',
        display: 'grid',
        gap: 1.5,
        gridTemplateColumns: '2.25rem 1fr auto',
        px: { xs: 1.5, sm: 2 },
        py: 1.25,
      }}
    >
      <Typography
        level='title-md'
        textColor='text.tertiary'
        sx={{ fontVariantNumeric: 'tabular-nums', textAlign: 'right' }}
      >
        {member.seniority}
      </Typography>
      <Box sx={{ minWidth: 0 }}>
        <Typography level='title-sm' noWrap>
          {memberName(member)}
        </Typography>
        <Stack direction='row' spacing={1} alignItems='center'>
          <CrewShiftTag shift={member.crewShift} />
          {rank && (
            <Typography level='body-xs' textColor='text.secondary'>
              {rank}
            </Typography>
          )}
        </Stack>
      </Box>
      <Box sx={{ textAlign: 'right' }}>
        <Typography level='body-sm' sx={{ fontVariantNumeric: 'tabular-nums' }}>
          {formatHireDate(member.hireDate)}
        </Typography>
        {length && (
          <Typography level='body-xs' textColor='text.tertiary'>
            {length}
          </Typography>
        )}
      </Box>
    </Box>
  )
}

SeniorityRow.propTypes = {
  member: PropTypes.object.isRequired,
}

const Schedule = () => {
  const navigate = useNavigate()
  const isAdmin = useCrewAdmin()
  const { data: membersData, isLoading } = useCircleMembers()
  const { dated, undated } = useMemo(
    () => buildSeniorityList(membersData?.res),
    [membersData],
  )

  return (
    <Container maxWidth='md' sx={{ py: 3 }}>
      <Stack direction='row' alignItems='center' spacing={1.5} sx={{ mb: 2 }}>
        <Typography level='h2'>Schedule</Typography>
        <Chip size='sm' variant='soft' color='warning'>
          WIP
        </Chip>
      </Stack>

      <Sheet
        variant='soft'
        sx={{
          alignItems: 'center',
          borderRadius: 'lg',
          display: 'flex',
          gap: 1.5,
          mb: 3,
          p: 2,
        }}
      >
        <CalendarMonthOutlined sx={{ color: 'text.tertiary', fontSize: 32 }} />
        <Typography level='body-sm' textColor='text.secondary'>
          The calendar, time off and OT postings are coming. For now this page
          has the force list (with its OT log) and the seniority list.
        </Typography>
      </Sheet>

      <ForceList />

      <Stack direction='row' alignItems='center' spacing={1} sx={{ mb: 1.25 }}>
        <MilitaryTechOutlined color='primary' />
        <Typography level='title-lg' sx={{ fontWeight: 650 }}>
          Seniority
        </Typography>
      </Stack>
      <Typography level='body-sm' textColor='text.secondary' sx={{ mb: 1.5 }}>
        By hire date, earliest first. Hire dates are set on Settings → Crew
        Users.
      </Typography>

      {isLoading ? (
        <Box sx={{ display: 'grid', placeItems: 'center', py: 4 }}>
          <CircularProgress size='sm' />
        </Box>
      ) : dated.length === 0 ? (
        <Sheet
          variant='outlined'
          data-testid='seniority-empty'
          sx={{ borderRadius: 'lg', px: 2, py: 4, textAlign: 'center' }}
        >
          <Typography level='body-sm' textColor='text.tertiary'>
            No hire dates set yet.
          </Typography>
        </Sheet>
      ) : (
        <Sheet
          variant='outlined'
          data-testid='seniority-list'
          sx={{ borderRadius: 'lg', overflow: 'hidden' }}
        >
          {dated.map((m, i) => (
            <Box key={m.userId ?? m.id}>
              {i > 0 && <Divider />}
              <SeniorityRow member={m} />
            </Box>
          ))}
        </Sheet>
      )}

      {!isLoading && undated.length > 0 && (
        <Box sx={{ mt: 2.5 }}>
          <Typography level='title-sm' textColor='text.secondary'>
            No hire date yet ({undated.length})
          </Typography>
          <Typography
            level='body-sm'
            textColor='text.tertiary'
            sx={{ mt: 0.5 }}
          >
            {undated.map(memberName).join(', ')}
          </Typography>
          {isAdmin && (
            <Button
              size='sm'
              variant='plain'
              sx={{ mt: 1, px: 0 }}
              onClick={() => navigate('/settings/subaccounts')}
            >
              Set hire dates in Crew Users
            </Button>
          )}
        </Box>
      )}
    </Container>
  )
}

export default Schedule
