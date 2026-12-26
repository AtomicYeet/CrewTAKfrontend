import { DeleteOutline } from '@mui/icons-material'
import { Button, IconButton } from '@mui/joy'
import PropTypes from 'prop-types'
import { useEffect, useState } from 'react'

// A trash button that needs a second tap ("Delete") within 4 seconds.
const ConfirmDelete = ({ label, onConfirm, size = 'sm', testId }) => {
  const [confirming, setConfirming] = useState(false)
  useEffect(() => {
    if (!confirming) return undefined
    const id = setTimeout(() => setConfirming(false), 4000)
    return () => clearTimeout(id)
  }, [confirming])
  return confirming ? (
    <Button color='danger' data-testid={testId} size={size} onClick={onConfirm}>
      Delete
    </Button>
  ) : (
    <IconButton
      aria-label={label}
      color='danger'
      size={size}
      variant='plain'
      onClick={() => setConfirming(true)}
    >
      <DeleteOutline />
    </IconButton>
  )
}

ConfirmDelete.propTypes = {
  label: PropTypes.string.isRequired,
  onConfirm: PropTypes.func.isRequired,
  size: PropTypes.string,
  testId: PropTypes.string,
}

export default ConfirmDelete
