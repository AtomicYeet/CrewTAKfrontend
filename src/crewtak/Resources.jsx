import { ChevronRight, SettingsOutlined } from '@mui/icons-material'
import {
  Container,
  IconButton,
  List,
  ListItem,
  ListItemButton,
  ListItemContent,
  ListItemDecorator,
  Sheet,
  Typography,
} from '@mui/joy'
import { Link as RouterLink } from 'react-router-dom'

import BlockIcon from './BlockIcon'
import { ModuleHeader } from './ModulePlaceholder'
import { blockCountText, blockPath, hubBlocks } from './resourceBlocks'
import { useResourceBlocks } from './resourceBlocksApi'

// Resources module (/resources): station reference info. Work in progress.
// The blocks (Contacts, Policies, Union Docs, Crash Charts, and any added
// later) come from the server; admins and managers change them from the gear
// icon → Module Settings (/resources/settings).
const Resources = () => {
  const { data, error, isLoading } = useResourceBlocks()
  const blocks = hubBlocks(data?.blocks)

  return (
    <Container maxWidth='md' sx={{ py: 3 }}>
      <ModuleHeader
        title='Resources'
        actions={
          data?.canEditSettings && (
            <IconButton
              aria-label='Module settings'
              component={RouterLink}
              data-testid='resources-settings'
              to='/resources/settings'
              variant='outlined'
            >
              <SettingsOutlined />
            </IconButton>
          )
        }
      />
      {error && (
        <Typography level='body-sm' color='danger' sx={{ mb: 2 }}>
          {error.message}
        </Typography>
      )}
      <Sheet variant='outlined' sx={{ borderRadius: 'lg', overflow: 'hidden' }}>
        <List sx={{ '--ListItem-paddingY': '12px', py: 0 }}>
          {blocks.map(block => (
            <ListItem key={block.key}>
              <ListItemButton
                component={RouterLink}
                to={blockPath(block)}
                data-testid={`resources-${block.key}`}
              >
                <ListItemDecorator>
                  <BlockIcon icon={block.icon} />
                </ListItemDecorator>
                <ListItemContent>
                  <Typography level='title-md'>{block.title}</Typography>
                  <Typography level='body-sm'>
                    {block.blurb}
                    {blockCountText(block)}
                  </Typography>
                </ListItemContent>
                <ChevronRight />
              </ListItemButton>
            </ListItem>
          ))}
          {!isLoading && !blocks.length && (
            <ListItem>
              <Typography
                level='body-sm'
                sx={{ color: 'text.tertiary', py: 2, textAlign: 'center', width: '100%' }}
              >
                Nothing here yet
              </Typography>
            </ListItem>
          )}
        </List>
      </Sheet>
      {data?.canEditSettings && (
        <Typography level='body-sm' sx={{ color: 'text.tertiary', mt: 2 }}>
          Use the gear to add blocks, reorder them, hide them or change who can
          see them.
        </Typography>
      )}
    </Container>
  )
}

export default Resources
