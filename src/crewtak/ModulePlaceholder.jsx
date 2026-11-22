import { Chip, Container, Sheet, Stack, Typography } from '@mui/joy'

// Title row for a CrewTAK module, with the WIP tag while it's being built.
// `actions` sit on the right (e.g. an Add button).
export const ModuleHeader = ({ title, wip = true, actions, sx }) => (
  <Stack
    direction='row'
    alignItems='center'
    spacing={1.5}
    useFlexGap
    sx={{ flexWrap: 'wrap', mb: 3, rowGap: 1, ...sx }}
  >
    <Typography level='h2'>{title}</Typography>
    {wip && (
      <Chip size='sm' variant='soft' color='warning'>
        WIP
      </Chip>
    )}
    {actions && (
      <Stack direction='row' spacing={1} sx={{ ml: 'auto' }}>
        {actions}
      </Stack>
    )}
  </Stack>
)

// Shared "work in progress" page for CrewTAK modules that are on the side nav
// but not built yet (Live Map, Fire Extinguishers, Pass-On Log).
const ModulePlaceholder = ({ title, icon: Icon, message, children }) => (
  <Container maxWidth='md' sx={{ py: 3 }}>
    <ModuleHeader title={title} />
    <Sheet
      variant='outlined'
      sx={{
        alignItems: 'center',
        borderRadius: 'lg',
        color: 'text.tertiary',
        display: 'flex',
        flexDirection: 'column',
        gap: 1,
        px: 2,
        py: 6,
        textAlign: 'center',
      }}
    >
      {Icon && <Icon sx={{ fontSize: 48, opacity: 0.6 }} />}
      <Typography level='title-md' sx={{ color: 'text.secondary' }}>
        Nothing here yet
      </Typography>
      <Typography level='body-sm'>{message}</Typography>
      {children}
    </Sheet>
  </Container>
)

export default ModulePlaceholder
