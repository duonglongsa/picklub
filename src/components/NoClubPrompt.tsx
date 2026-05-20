import { useNavigate } from 'react-router-dom'
import { Icon } from './Icon'

/**
 * Hiển thị khi user không có membership ACTIVE nào.
 * Cung cấp lựa chọn tạo CLB mới hoặc khám phá CLB hiện có.
 */
export function NoClubPrompt() {
  const navigate = useNavigate()

  return (
    <div className="card" style={{ textAlign: 'center', padding: '48px 28px' }}>
      <div
        style={{
          width: 56,
          height: 56,
          borderRadius: 14,
          background: 'var(--surface-2)',
          border: '1px solid var(--border)',
          display: 'grid',
          placeItems: 'center',
          margin: '0 auto 16px',
        }}
      >
        <Icon name="users" size={24} />
      </div>
      <h3 style={{ fontSize: 16, fontWeight: 700, margin: '0 0 6px', color: 'var(--text)' }}>
        Bạn chưa tham gia câu lạc bộ nào
      </h3>
      <p style={{ fontSize: 13, color: 'var(--text-muted)', margin: '0 0 20px' }}>
        Tạo câu lạc bộ mới hoặc tìm kiếm câu lạc bộ để tham gia.
      </p>
      <div style={{ display: 'flex', gap: 10, justifyContent: 'center', flexWrap: 'wrap' }}>
        <button
          type="button"
          className="btn primary"
          onClick={() => navigate('/clubs/create')}
        >
          <Icon name="plus-circle" size={16} /> Tạo câu lạc bộ
        </button>
        <button
          type="button"
          className="btn"
          onClick={() => navigate('/clubs')}
        >
          <Icon name="search" size={16} /> Khám phá CLB
        </button>
      </div>
    </div>
  )
}
