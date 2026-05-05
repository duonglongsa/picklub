import { useState, useEffect } from 'react'
import type { FormEvent } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

export default function LoginPage() {
  const [mode, setMode] = useState<'login' | 'register'>('login')
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [fullName, setFullName] = useState('')
  const [rememberMe, setRememberMe] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [success, setSuccess] = useState<string | null>(null)
  const [loading, setLoading] = useState(false)

  const { user, signIn, signUp } = useAuth()
  const navigate = useNavigate()

  // Redirect to dashboard when user is authenticated.
  // This handles both: fresh login (onAuthStateChange sets user)
  // and already-logged-in user visiting /login directly.
  useEffect(() => {
    if (user) {
      navigate('/', { replace: true })
    }
  }, [user, navigate])

  function switchMode(newMode: 'login' | 'register') {
    setMode(newMode)
    setError(null)
    setSuccess(null)
  }

  async function handleSubmit(e: FormEvent) {
    e.preventDefault()
    setError(null)
    setSuccess(null)
    setLoading(true)

    try {
      if (mode === 'login') {
        const { error: authError } = await signIn(email, password)
        if (authError) {
          setError(authError.message)
          setLoading(false)
          return
        }
        // Don't navigate here — the useEffect above will handle it
        // once onAuthStateChange updates the user state.
      } else {
        if (!fullName.trim()) {
          setError('Vui lòng nhập họ và tên')
          setLoading(false)
          return
        }
        const { error: authError } = await signUp(email, password, fullName.trim())
        if (authError) {
          setError(authError.message)
          setLoading(false)
          return
        }
        // Signup successful — show confirmation email notice
        setSuccess('Đăng ký thành công! Vui lòng kiểm tra email để xác nhận tài khoản.')
        setLoading(false)
      }
    } catch {
      setError('Đã xảy ra lỗi. Vui lòng thử lại.')
      setLoading(false)
    }
  }

  return (
    <div className="auth-wrap">
      {/* Left column — branding art */}
      <div className="auth-art">
        <div style={{ position: 'relative', zIndex: 1, display: 'flex', alignItems: 'center', gap: 12 }}>
          <div
            style={{
              width: 42,
              height: 42,
              borderRadius: 11,
              background: 'rgba(255,255,255,0.15)',
              backdropFilter: 'blur(10px)',
              display: 'grid',
              placeItems: 'center',
              fontWeight: 800,
              color: 'white',
              fontSize: 18,
              position: 'relative',
              border: '1px solid rgba(255,255,255,0.25)',
            }}
          >
            P
            <span
              style={{
                position: 'absolute',
                right: 5,
                bottom: 4,
                width: 11,
                height: 11,
                borderRadius: '50%',
                background: 'var(--ball-400)',
                border: '1.5px solid var(--court-800)',
              }}
            />
          </div>
          <div>
            <div style={{ fontWeight: 700, fontSize: 16 }}>Picklub</div>
            <div style={{ fontSize: 12, opacity: 0.75 }}>CLB nội bộ · Hà Nội</div>
          </div>
        </div>

        <div style={{ position: 'relative', zIndex: 1 }}>
          <h1 style={{ color: 'white', fontSize: 42, lineHeight: 1.05, marginBottom: 16, maxWidth: 380 }}>
            Sân chơi.
            <br />
            Thứ hạng.
            <br />
            <span style={{ color: 'var(--ball-400)' }}>Cộng đồng.</span>
          </h1>
          <p style={{ maxWidth: 380, opacity: 0.85, fontSize: 14, lineHeight: 1.6 }}>
            Theo dõi trận đấu, leo bảng xếp hạng ELO, và quản lý quỹ CLB — tất cả ở một nơi.
          </p>
        </div>

        <div style={{ position: 'relative', zIndex: 1, display: 'flex', gap: 24, fontSize: 12, opacity: 0.85 }}>
          <div>
            <b style={{ fontSize: 18, display: 'block' }}>18</b>thành viên
          </div>
          <div>
            <b style={{ fontSize: 18, display: 'block' }}>1.247</b>trận đã ghi
          </div>
          <div>
            <b style={{ fontSize: 18, display: 'block' }}>3</b>sân hoạt động
          </div>
        </div>
      </div>

      {/* Right column — auth form */}
      <div className="auth-form">
        <div style={{ marginBottom: 28 }}>
          <h1 style={{ fontSize: 30, marginBottom: 6 }}>
            {mode === 'login' ? 'Chào mừng trở lại' : 'Tạo tài khoản mới'}
          </h1>
          <p style={{ color: 'var(--text-muted)', fontSize: 14 }}>
            {mode === 'login'
              ? 'Đăng nhập để theo dõi thành tích của bạn.'
              : 'Tham gia cộng đồng Picklub.'}
          </p>
        </div>

        {/* Mode toggle */}
        <div className="seg" style={{ marginBottom: 20, alignSelf: 'flex-start' }}>
          <button
            type="button"
            className={mode === 'login' ? 'active' : ''}
            onClick={() => switchMode('login')}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            className={mode === 'register' ? 'active' : ''}
            onClick={() => switchMode('register')}
          >
            Đăng ký
          </button>
        </div>

        {/* Error message */}
        {error && (
          <div
            role="alert"
            style={{
              padding: '10px 14px',
              borderRadius: 9,
              background: 'oklch(0.62 0.20 25 / 0.10)',
              color: 'var(--loss)',
              fontSize: 13,
              fontWeight: 500,
              marginBottom: 14,
              border: '1px solid oklch(0.62 0.20 25 / 0.22)',
            }}
          >
            {error}
          </div>
        )}

        {/* Success message */}
        {success && (
          <div
            role="status"
            style={{
              padding: '10px 14px',
              borderRadius: 9,
              background: 'oklch(0.72 0.15 145 / 0.10)',
              color: 'var(--win)',
              fontSize: 13,
              fontWeight: 500,
              marginBottom: 14,
              border: '1px solid oklch(0.72 0.15 145 / 0.22)',
            }}
          >
            {success}
          </div>
        )}

        <form className="stack" style={{ gap: 14 }} onSubmit={handleSubmit}>
          {mode === 'register' && (
            <div className="field">
              <label className="label" htmlFor="fullName">
                Họ và tên
              </label>
              <input
                id="fullName"
                className="input"
                placeholder="VD: Nguyễn Văn A"
                value={fullName}
                onChange={(e) => setFullName(e.target.value)}
                required
                autoComplete="name"
              />
            </div>
          )}

          <div className="field">
            <label className="label" htmlFor="email">
              Email
            </label>
            <input
              id="email"
              className="input"
              type="email"
              placeholder="you@example.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
            />
          </div>

          <div className="field">
            <label className="label" htmlFor="password">
              Mật khẩu
            </label>
            <input
              id="password"
              className="input"
              type="password"
              placeholder="••••••••"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
            />
          </div>

          {mode === 'login' && (
            <div className="row" style={{ justifyContent: 'space-between', fontSize: 13, marginTop: -4 }}>
              <label
                style={{
                  display: 'flex',
                  gap: 6,
                  alignItems: 'center',
                  color: 'var(--text-muted)',
                  cursor: 'default',
                }}
              >
                <input
                  type="checkbox"
                  checked={rememberMe}
                  onChange={(e) => setRememberMe(e.target.checked)}
                />{' '}
                Ghi nhớ đăng nhập
              </label>
              <a
                href="#"
                style={{ color: 'var(--primary)', fontWeight: 600, textDecoration: 'none' }}
                onClick={(e) => e.preventDefault()}
              >
                Quên mật khẩu?
              </a>
            </div>
          )}

          <button
            type="submit"
            className="btn primary"
            disabled={loading}
            style={{ width: '100%', padding: '12px', fontSize: 15, marginTop: 6 }}
          >
            {loading
              ? 'Đang xử lý...'
              : mode === 'login'
                ? 'Đăng nhập'
                : 'Đăng ký'}
          </button>
        </form>

        <div style={{ marginTop: 24, fontSize: 12, color: 'var(--text-faint)', textAlign: 'center' }}>
          Bằng cách tiếp tục, bạn đồng ý với{' '}
          <a href="#" style={{ color: 'var(--text-muted)' }} onClick={(e) => e.preventDefault()}>
            Điều khoản
          </a>{' '}
          &amp;{' '}
          <a href="#" style={{ color: 'var(--text-muted)' }} onClick={(e) => e.preventDefault()}>
            Quyền riêng tư
          </a>
          .
        </div>
      </div>
    </div>
  )
}
