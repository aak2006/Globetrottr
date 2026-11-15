import type { ReactNode } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import { AlertBanner, Button, Card } from './ui'
import { useAuth } from '../lib/authContext'
import type { Role } from '../lib/authContext'

interface RequireRoleProps {
  role: Role
  children: ReactNode
}

/**
 * Protects role-restricted routes so a Traveller session cannot access Company pages.
 * Never automatically mutates the user's role; requires explicit logout and re-authentication.
 */
export default function RequireRole({ role, children }: RequireRoleProps) {
  const { user, signOut } = useAuth()
  const navigate = useNavigate()

  if (!user) {
    return <Navigate to={`/auth?mode=login&role=${role}`} replace />
  }

  if (user.role !== role) {
    const handleSwitchAccount = () => {
      signOut()
      navigate(`/auth?mode=login&role=${role}`, { replace: true })
    }

    return (
      <div className="mx-auto max-w-lg py-10">
        <Card className="space-y-4">
          <h1 className="text-2xl font-bold text-navy">
            {role === 'company' ? 'Company Account Required' : 'Traveller Account Required'}
          </h1>
          <AlertBanner variant="warning">
            {role === 'company'
              ? 'You are logged in as a Traveller. Please log in with a Company account to access this dashboard.'
              : 'You are logged in as a Company user. Please log in with a Traveller account to access this page.'}
          </AlertBanner>
          <div className="flex flex-wrap gap-3 pt-1">
            <Button onClick={handleSwitchAccount}>
              Log Out &amp; Switch to {role === 'company' ? 'Company' : 'Traveller'} Account
            </Button>
            <Button
              variant="outline"
              onClick={() => navigate(user.role === 'company' ? '/company/dashboard' : '/traveller/dashboard')}
            >
              Return to My Dashboard
            </Button>
          </div>
        </Card>
      </div>
    )
  }

  return <>{children}</>
}
