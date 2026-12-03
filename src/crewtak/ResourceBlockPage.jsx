import { Container, Typography } from '@mui/joy'
import { useParams } from 'react-router-dom'

import Documents from './Documents'
import Passwords from './Passwords'
import { useResourceBlocks } from './resourceBlocksApi'

// /resources/:blockKey — opens the right page for the block's type
// (Passwords & PINs or a document library). The phone book has its own
// route, /resources/contacts. An unknown key falls through to Documents,
// which shows the server's reason.
const ResourceBlockPage = () => {
  const { blockKey } = useParams()
  const { data, isLoading } = useResourceBlocks()
  if (isLoading)
    return (
      <Container maxWidth='md' sx={{ py: 3 }}>
        <Typography level='body-sm' sx={{ color: 'text.tertiary' }}>
          Loading…
        </Typography>
      </Container>
    )
  const block = data?.blocks.find(b => b.key === blockKey)
  if (block?.kind === 'passwords')
    return <Passwords key={blockKey} blockKey={blockKey} />
  return <Documents key={blockKey} category={blockKey} />
}

export default ResourceBlockPage
