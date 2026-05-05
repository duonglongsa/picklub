// shell.jsx — Shared layout: sidebar, topbar, bottom nav

const NAV_MEMBER = [
  { id: 'dashboard',   label: 'Trang chủ',          icon: 'home' },
  { id: 'leaderboard', label: 'Bảng xếp hạng',     icon: 'trophy' },
  { id: 'record',      label: 'Ghi nhận kết quả',  icon: 'plus-circle' },
  { id: 'history',     label: 'Lịch sử đấu',   icon: 'history' },
  { id: 'profile',     label: 'Trang cá nhân',           icon: 'user' },
];
const NAV_ADMIN = [
  { id: 'finance',  label: 'Quản lý Thu-Chi', icon: 'wallet' },
  { id: 'report',   label: 'Báo cáo',          icon: 'chart' },
];

function BrandMark() {
  return (
    <div className="brand-mark">K
      <span style={{position:'absolute', right:5, bottom:4, width:10, height:10, borderRadius:'50%', background:'var(--ball-400)', border:'1.5px solid var(--court-700)'}}></span>
    </div>
  );
}

function Sidebar({ current, onNav }) {
  const me = window.findPlayer(window.ME_ID);
  const tier = window.tierFor(me.elo);
  return (
    <aside className="sidebar">
      <div className="sidebar-brand">
        <BrandMark />
        <div className="brand-text">
          <span className="brand-text-name">KTUD Pickleball</span>
          <span className="brand-text-sub">CLB nội bộ</span>
        </div>
      </div>
      <div className="nav-section">Thành viên</div>
      {NAV_MEMBER.map(n => (
        <button key={n.id} className={'nav-item ' + (current === n.id ? 'active' : '')} onClick={() => onNav(n.id)}>
          <span className="ic"><Icon name={n.icon} size={18}/></span>
          <span>{n.label}</span>
        </button>
      ))}
      <div className="nav-section">Quản trị</div>
      {NAV_ADMIN.map(n => (
        <button key={n.id} className={'nav-item ' + (current === n.id ? 'active' : '')} onClick={() => onNav(n.id)}>
          <span className="ic"><Icon name={n.icon} size={18}/></span>
          <span>{n.label}</span>
          <span style={{marginLeft:'auto', fontSize:10, fontWeight:700, padding:'2px 6px', borderRadius:4, background:'var(--ball-400)', color:'var(--court-900)'}}>ADMIN</span>
        </button>
      ))}

      <div className="nav-spacer"></div>

      <button className="user-card" onClick={() => onNav('profile')} style={{border:0, cursor:'default', textAlign:'left'}}>
        <div className="avatar">{me.name.split(' ').slice(-1)[0][0]}</div>
        <div className="user-card-info">
          <div className="user-card-name">{me.name}</div>
          <div className="user-card-tier">
            <span className={'tier-badge ' + tier.className} style={{padding:'1px 6px 1px 4px', fontSize:10}}>
              <span className="dot"></span>{tier.label} · {me.elo}
            </span>
          </div>
        </div>
      </button>
    </aside>
  );
}

function Topbar({ current, onNav, onMenu, dark, onToggleTheme }) {
  const titles = {
    dashboard: 'Trang chủ',
    leaderboard: 'Bảng xếp hạng',
    record: 'Ghi nhận kết quả',
    history: 'Lịch sử đấu',
    profile: 'Cá nhân',
    finance: 'Thu-Chi',
    report: 'Báo cáo',
    transaction: 'Thêm giao dịch',
  };
  return (
    <div className="topbar">
      <BrandMark />
      <div style={{flex:1, fontWeight:700, fontSize:16}}>{titles[current] || 'KTUD'}</div>
      <button className="theme-toggle" onClick={onToggleTheme} title="Theme">
        <Icon name={dark ? 'sun' : 'moon'} size={16}/>
      </button>
      <button className="theme-toggle" onClick={() => onNav('dashboard')} title="Thông báo">
        <Icon name="bell" size={16}/>
      </button>
    </div>
  );
}

function BottomNav({ current, onNav }) {
  const items = [
    { id: 'dashboard',   label: 'Home',   icon: 'home' },
    { id: 'leaderboard', label: 'BXH',     icon: 'trophy' },
    { id: 'record',      label: 'Ghi',     icon: 'plus-circle' },
    { id: 'history',     label: 'Lịch sử', icon: 'history' },
    { id: 'profile',     label: 'Cá nhân', icon: 'user' },
  ];
  return (
    <div className="bottom-nav">
      {items.map(it => (
        <button key={it.id} className={'bottom-nav-item ' + (current === it.id ? 'active' : '')} onClick={() => onNav(it.id)}>
          <span className="ic"><Icon name={it.icon} size={20}/></span>
          <span>{it.label}</span>
        </button>
      ))}
    </div>
  );
}

function PageHeader({ title, sub, actions }) {
  return (
    <div className="page-header">
      <div className="page-title">
        <h1>{title}</h1>
        {sub && <div className="sub">{sub}</div>}
      </div>
      {actions && <div className="page-actions">{actions}</div>}
    </div>
  );
}

function ThemeToggleBtn({ dark, onToggle }) {
  return (
    <button className="theme-toggle" onClick={onToggle} title={dark ? 'Light' : 'Dark'}>
      <Icon name={dark ? 'sun' : 'moon'} size={16}/>
    </button>
  );
}

function PlayerChip({ id, size = 'sm' }) {
  const p = window.findPlayer(id);
  if (!p) return null;
  return (
    <span className="player-chip">
      <span className={'avatar ' + size}>{p.short}</span>
      <span>{p.name}</span>
    </span>
  );
}

function Sparkline({ points, color, width = 200, height = 60, fill = true }) {
  if (!points || points.length === 0) return null;
  const xs = points.map(p => p.x);
  const ys = points.map(p => p.y);
  const minX = Math.min(...xs), maxX = Math.max(...xs);
  const minY = Math.min(...ys) - 8, maxY = Math.max(...ys) + 8;
  const sx = (x) => ((x - minX) / Math.max(1, maxX - minX)) * width;
  const sy = (y) => height - ((y - minY) / Math.max(1, maxY - minY)) * height;
  const d = points.map((p, i) => (i === 0 ? 'M' : 'L') + sx(p.x) + ',' + sy(p.y)).join(' ');
  const fillD = d + ' L' + sx(maxX) + ',' + height + ' L' + sx(minX) + ',' + height + ' Z';
  const id = 'spark-' + Math.random().toString(36).slice(2, 8);
  return (
    <svg className="spark" viewBox={`0 0 ${width} ${height}`} preserveAspectRatio="none">
      <defs>
        <linearGradient id={id} x1="0" x2="0" y1="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.35"/>
          <stop offset="100%" stopColor={color} stopOpacity="0"/>
        </linearGradient>
      </defs>
      {fill && <path d={fillD} fill={`url(#${id})`} />}
      <path d={d} fill="none" stroke={color} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
    </svg>
  );
}

function ScoreSets({ sets, won }) {
  return (
    <span className="score">
      {sets.map((s, i) => {
        const w = s[0] > s[1];
        return (
          <span key={i} className={'score-set ' + (w ? 'win-set' : 'loss-set')}>
            {s[0]}-{s[1]}
          </span>
        );
      })}
    </span>
  );
}

Object.assign(window, { Sidebar, Topbar, BottomNav, PageHeader, ThemeToggleBtn, PlayerChip, Sparkline, ScoreSets, BrandMark });
