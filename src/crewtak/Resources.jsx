import {
  ChevronRight,
  ContactPhoneOutlined,
  GavelOutlined,
  HandshakeOutlined,
} from '@mui/icons-material'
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
import { Link as RouterLink } from 'react-router-dom'

import { useContacts } from './contactsApi'
import { DOC_CATEGORIES } from './documents'
import { useDocuments } from './documentsApi'
import { ModuleHeader } from './ModulePlaceholder'

// Resources module (/resources): station reference info. Work in progress;
// each section is its own subpage: Contacts (phone book), Policies and
// Union Docs (document libraries everyone on the crew can view).
const SECTIONS = [
  {
    to: '/resources/contacts',
    title: 'Contacts',
    blurb: 'Phone book: names, phone numbers and emails',
    icon: ContactPhoneOutlined,
    testId: 'resources-contacts',
    count: 'contacts',
  },
  {
    to: DOC_CATEGORIES.policies.path,
    title: DOC_CATEGORIES.policies.title,
    blurb: DOC_CATEGORIES.policies.blurb,
    icon: GavelOutlined,
    testId: DOC_CATEGORIES.policies.testId,
    count: 'policies',
  },
  {
    to: DOC_CATEGORIES.union.path,
    title: DOC_CATEGORIES.union.title,
    blurb: DOC_CATEGORIES.union.blurb,
    icon: HandshakeOutlined,
    testId: DOC_CATEGORIES.union.testId,
    count: 'union',
  },
]

const countText = (key, n) => {
  if (n == null) return ''
  if (key === 'contacts') return ` · ${n} saved`
  return ` · ${n} ${n === 1 ? 'document' : 'documents'}`
}

const Resources = () => {
  const { data: contacts } = useContacts()
  const { data: policies } = useDocuments('policies')
  const { data: union } = useDocuments('union')
  const counts = {
    contacts: contacts?.length,
    policies: policies?.documents.length,
    union: union?.documents.length,
  }

  return (
    <Container maxWidth='md' sx={{ py: 3 }}>
      <ModuleHeader title='Resources' />
      <Sheet variant='outlined' sx={{ borderRadius: 'lg', overflow: 'hidden' }}>
        <List sx={{ '--ListItem-paddingY': '12px', py: 0 }}>
          {SECTIONS.map(({ blurb, count, icon: Icon, testId, title, to }) => (
            <ListItem key={to}>
              <ListItemButton
                component={RouterLink}
                to={to}
                data-testid={testId}
              >
                <ListItemDecorator>
                  <Icon />
                </ListItemDecorator>
                <ListItemContent>
                  <Typography level='title-md'>{title}</Typography>
                  <Typography level='body-sm'>
                    {blurb}
                    {countText(count, counts[count])}
                  </Typography>
                </ListItemContent>
                <ChevronRight />
              </ListItemButton>
            </ListItem>
          ))}
        </List>
      </Sheet>
      <Typography level='body-sm' sx={{ color: 'text.tertiary', mt: 2 }}>
        More resources will be added here.
      </Typography>
    </Container>
  )
}

export default Resources
