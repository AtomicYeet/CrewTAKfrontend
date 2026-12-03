import {
  BuildOutlined,
  ContactPhoneOutlined,
  DescriptionOutlined,
  FlightOutlined,
  FolderOutlined,
  GavelOutlined,
  HandshakeOutlined,
  KeyOutlined,
  LocalFireDepartmentOutlined,
  LockOutlined,
  MapOutlined,
  MedicalServicesOutlined,
  MenuBookOutlined,
  WarningAmberOutlined,
} from '@mui/icons-material'
import PropTypes from 'prop-types'

// Pictures for the Resources block icons (BLOCK_ICONS in resourceBlocks.js
// and blockIcons in block_rules.go).
export const BLOCK_ICON_COMPONENTS = {
  book: MenuBookOutlined,
  build: BuildOutlined,
  contacts: ContactPhoneOutlined,
  description: DescriptionOutlined,
  fire: LocalFireDepartmentOutlined,
  flight: FlightOutlined,
  folder: FolderOutlined,
  gavel: GavelOutlined,
  handshake: HandshakeOutlined,
  key: KeyOutlined,
  lock: LockOutlined,
  map: MapOutlined,
  medical: MedicalServicesOutlined,
  warning: WarningAmberOutlined,
}

const BlockIcon = ({ icon, ...props }) => {
  const Icon = BLOCK_ICON_COMPONENTS[icon] || FolderOutlined
  return <Icon {...props} />
}

BlockIcon.propTypes = { icon: PropTypes.string }

export default BlockIcon
