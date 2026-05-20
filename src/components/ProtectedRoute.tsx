import { useState, useEffect } from 'react'
import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'
import { ClubProvider } from '../contexts/ClubContext'

/**
 * Safety timeout (ms) — nếu loading kéo dài quá lâu (ví dụ do network issue
 * hoặc token refresh bị treo), tự động redirect về login thay vì hiện loading mãi.
 */
const LOADING_TIMEOUT_MS = 10_000

export default function ProtectedRoute() {
  const { user, loading } = useAuth()
  const [timedOut, setTimedOut] = useState(false)

  useEffect(() => {
    if (!loading) {
      setTimedOut(false)
      return
    }

    const timer = setTimeout(() => {
      setTimedOut(true)
    }, LOADING_TIMEOUT_MS)

    return () => clearTimeout(timer)
  }, [loading])

  if (loading && !timedOut) {
    return (
      <div className="loading-screen" style={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}>
        <div className="loading-spinner" aria-label="Đang tải...">Đang tải...</div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  return (
    <ClubProvider>
      <Outlet />
    </ClubProvider>
  )
}
