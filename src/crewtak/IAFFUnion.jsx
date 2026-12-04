import { HandshakeOutlined } from '@mui/icons-material'
import { Container, Typography } from '@mui/joy'

import { useUserProfile } from '../queries/UserQueries'
import ModulePlaceholder, { ModuleHeader } from './ModulePlaceholder'
import { isUnionMember } from './union'

// IAFF Union module (/union): blank for now. Only union members see it — the
// "Union member" box on Settings → Crew Users (users.union_member). When it
// gets content, its server endpoints must check union_member too; hiding the
// nav item and this page is not enough on its own.
const IAFFUnion = () => {
  const { data: profile, isLoading } = useUserProfile()

  if (isLoading) return null
  if (!isUnionMember(profile))
    return (
      <Container maxWidth='md' sx={{ py: 3 }}>
        <ModuleHeader title='IAFF Union' wip={false} />
        <Typography level='body-md' data-testid='union-not-member'>
          Only union members can see this module. Ask an admin if you should
          have access.
        </Typography>
      </Container>
    )

  return (
    <ModulePlaceholder
      title='IAFF Union'
      icon={HandshakeOutlined}
      message='A space for union members. Nothing here yet.'
    />
  )
}

export default IAFFUnion
