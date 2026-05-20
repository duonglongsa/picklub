import { useNavigate } from 'react-router-dom'
import { CreateClubModal } from '../components/CreateClubModal'

export default function CreateClubPage() {
  const navigate = useNavigate()

  return (
    <CreateClubModal
      open={true}
      onClose={() => navigate('/clubs')}
    />
  )
}
