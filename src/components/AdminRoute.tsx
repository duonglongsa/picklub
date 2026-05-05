import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function AdminRoute() {
  const { user, profile, loading } = useAuth()

  if (loading) {
    return (
      <div className="loading-screen" style={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}>
        <div className="loading-spinner" aria-label="Đang tải...">Đang tải...</div>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  if (profile?.role !== 'ADMIN') {
    return (
      <div className="unauthorized-screen" style={{ display: 'grid', placeItems: 'center', minHeight: '100vh' }}>
        <div style={{ textAlign: 'center' }}>
          <h2>Không có quyền truy cập</h2>
          <p style={{ color: 'var(--text-muted)', marginTop: '8px' }}>
            Bạn không có quyền truy cập trang này. Chỉ quản trị viên mới được phép.
          </p>
        </div>
      </div>
    )
  }

  return <Outlet />
}
