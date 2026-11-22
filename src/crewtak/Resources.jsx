import { ChevronRight, ContactPhoneOutlined } from '@mui/icons-material'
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
import { ModuleHeader } from './ModulePlaceholder'

// Resources module (/resources): station reference info. Work in progress;
// each section is its own subpage. First one: Contacts (phone book).
const SECTIONS = [
  {
    to: '/resources/contacts',
    title: 'Contacts',
    blurb: 'Phone book: names, phone numbers and emails',
    icon: ContactPhoneOutlined,
    testId: 'resources-contacts',
  },
]

const Resources = () => {
  const { data: contacts } = useContacts()
  const count = contacts?.length

  return (
    <Container maxWidth='md' sx={{ py: 3 }}>
      <ModuleHeader title='Resources' />
      <Sheet variant='outlined' sx={{ borderRadius: 'lg', overflow: 'hidden' }}>
        <List sx={{ '--ListItem-paddingY': '12px', py: 0 }}>
          {SECTIONS.map(({ blurb, icon: Icon, testId, title, to }) => (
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
                    {to === '/resources/contacts' && count != null
                      ? ` · ${count} saved`
                      : ''}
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
