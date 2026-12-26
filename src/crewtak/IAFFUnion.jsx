import { ChevronRight } from '@mui/icons-material'
import {
  Container,
  List,
  ListItem,
  ListItemButton,
  ListItemContent,
  ListItemDecorator,
  Sheet,
  Typography,
} from '@mui/joy'
import PropTypes from 'prop-types'
import { Link as RouterLink } from 'react-router-dom'

import { useUserProfile } from '../queries/UserQueries'
import BlockIcon from './BlockIcon'
import Documents from './Documents'
import { useDocuments } from './documentsApi'
import { ModuleHeader } from './ModulePlaceholder'
import { blockSubtitle } from './resourceBlocks'
import { isUnionMember, UNION_DOCS } from './union'

// IAFF Union module (/union): Union Docs for now, more to come. Only union
// members see it — the "Union member" box on Settings → Crew Users
// (users.union_member). The server checks union_member for Union Docs too;
// anything added here later needs the same check on its endpoints.
const MembersOnly = ({ children }) => {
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
  return children
}

MembersOnly.propTypes = { children: PropTypes.node }

const UnionHub = () => {
  const { data, error } = useDocuments(UNION_DOCS)
  const block = data?.block && {
    ...data.block,
    count: data.documents.length,
  }

  return (
    <Container maxWidth='md' sx={{ py: 3 }}>
      <ModuleHeader title='IAFF Union' />
      {error && (
        <Typography level='body-sm' color='danger' sx={{ mb: 2 }}>
          {error.message}
        </Typography>
      )}
      <Sheet variant='outlined' sx={{ borderRadius: 'lg', overflow: 'hidden' }}>
        <List sx={{ '--ListItem-paddingY': '12px', py: 0 }}>
          <ListItem>
            <ListItemButton
              component={RouterLink}
              to='/union/docs'
              data-testid='union-docs'
            >
              <ListItemDecorator>
                <BlockIcon icon={block?.icon || 'handshake'} />
              </ListItemDecorator>
              <ListItemContent>
                <Typography level='title-md'>
                  {block?.title || 'Union Docs'}
                </Typography>
                <Typography level='body-sm'>{blockSubtitle(block)}</Typography>
              </ListItemContent>
              <ChevronRight />
            </ListItemButton>
          </ListItem>
        </List>
      </Sheet>
    </Container>
  )
}

// /union/docs
export const UnionDocs = () => (
  <MembersOnly>
    <Documents backLabel='IAFF Union' backTo='/union' category={UNION_DOCS} />
  </MembersOnly>
)

const IAFFUnion = () => (
  <MembersOnly>
    <UnionHub />
  </MembersOnly>
)

export default IAFFUnion
