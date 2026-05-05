// data.jsx — Mock data for KTUD Pickleball

const TIERS = {
  bronze:   { label: 'Bronze',   className: 'tier-bronze',   min: 0,    max: 1199 },
  silver:   { label: 'Silver',   className: 'tier-silver',   min: 1200, max: 1399 },
  gold:     { label: 'Gold',     className: 'tier-gold',     min: 1400, max: 1599 },
  platinum: { label: 'Platinum', className: 'tier-platinum', min: 1600, max: 1799 },
  diamond:  { label: 'Diamond',  className: 'tier-diamond',  min: 1800, max: 9999 },
};

function tierFor(elo) {
  if (elo >= 1800) return TIERS.diamond;
  if (elo >= 1600) return TIERS.platinum;
  if (elo >= 1400) return TIERS.gold;
  if (elo >= 1200) return TIERS.silver;
  return TIERS.bronze;
}

const PLAYERS = [
  { id: 'p1',  name: 'Nguyễn Minh Quân',   short: 'Q',  elo: 1872, played: 124, won: 92, lost: 32, streak: 'W4', joined: '2024-03' },
  { id: 'p2',  name: 'Trần Thị Hương',     short: 'H',  elo: 1814, played: 98,  won: 71, lost: 27, streak: 'W2', joined: '2024-04' },
  { id: 'p3',  name: 'Lê Hoàng Anh',       short: 'A',  elo: 1768, played: 110, won: 75, lost: 35, streak: 'L1', joined: '2024-02' },
  { id: 'p4',  name: 'Phạm Đức Thắng',     short: 'T',  elo: 1725, played: 87,  won: 56, lost: 31, streak: 'W3', joined: '2024-05' },
  { id: 'p5',  name: 'Vũ Thị Mai',          short: 'M',  elo: 1688, played: 76,  won: 47, lost: 29, streak: 'W1', joined: '2024-06' },
  { id: 'p6',  name: 'Đặng Quốc Bảo',      short: 'B',  elo: 1642, played: 92,  won: 54, lost: 38, streak: 'L2', joined: '2024-03' },
  { id: 'p7',  name: 'Hoàng Thu Hà',       short: 'Hà', elo: 1605, played: 68,  won: 39, lost: 29, streak: 'W2', joined: '2024-07' },
  { id: 'p8',  name: 'Bùi Thanh Sơn',      short: 'S',  elo: 1571, played: 84,  won: 46, lost: 38, streak: 'L1', joined: '2024-04' },
  { id: 'p9',  name: 'Đỗ Văn Khoa',        short: 'K',  elo: 1534, played: 71,  won: 38, lost: 33, streak: 'W1', joined: '2024-08' },
  { id: 'p10', name: 'Ngô Phương Linh',    short: 'L',  elo: 1498, played: 62,  won: 31, lost: 31, streak: 'L1', joined: '2024-09' },
  { id: 'p11', name: 'Lý Tuấn Đạt',        short: 'Đ',  elo: 1456, played: 58,  won: 27, lost: 31, streak: 'W1', joined: '2024-09' },
  { id: 'p12', name: 'Phan Ngọc Diệp',     short: 'D',  elo: 1412, played: 49,  won: 22, lost: 27, streak: 'L3', joined: '2024-10' },
  { id: 'p13', name: 'Cao Việt Hoàng',     short: 'VH', elo: 1378, played: 54,  won: 24, lost: 30, streak: 'W2', joined: '2024-08' },
  { id: 'p14', name: 'Tô Hải Đăng',        short: 'HD', elo: 1342, played: 42,  won: 18, lost: 24, streak: 'L1', joined: '2024-11' },
  { id: 'p15', name: 'Mai Khánh Linh',     short: 'KL', elo: 1298, played: 38,  won: 16, lost: 22, streak: 'W1', joined: '2024-12' },
  { id: 'p16', name: 'Trương Minh Tú',     short: 'MT', elo: 1245, played: 32,  won: 12, lost: 20, streak: 'L2', joined: '2025-01' },
  { id: 'p17', name: 'Hồ Bảo Trân',        short: 'BT', elo: 1188, played: 28,  won:  9, lost: 19, streak: 'W1', joined: '2025-01' },
  { id: 'p18', name: 'Nguyễn Hà Anh',      short: 'HA', elo: 1142, played: 24,  won:  8, lost: 16, streak: 'L1', joined: '2025-02' },
];

// Current logged-in user is p4 — Phạm Đức Thắng
const ME_ID = 'p4';

// Match history (most recent first)
function buildMatches() {
  const out = [];
  const today = new Date('2026-04-29');
  const data = [
    // [opponentIds[], partnerId|null, mySets [my, opp], dateOffsetDays, eloChange]
    { opp: ['p7'],         partner: null, sets: [[11,9],[11,7]],         d: 0,  elo: +12, type: 'singles', court: 'Sân 2' },
    { opp: ['p3','p9'],    partner: 'p5', sets: [[11,8],[9,11],[11,6]],  d: 1,  elo: +18, type: 'doubles', court: 'Sân 1' },
    { opp: ['p2'],         partner: null, sets: [[8,11],[7,11]],         d: 3,  elo: -14, type: 'singles', court: 'Sân 3' },
    { opp: ['p6','p11'],   partner: 'p8', sets: [[11,7],[11,5]],         d: 4,  elo: +9,  type: 'doubles', court: 'Sân 2' },
    { opp: ['p10'],        partner: null, sets: [[11,4],[11,8]],         d: 6,  elo: +7,  type: 'singles', court: 'Sân 1' },
    { opp: ['p1'],         partner: null, sets: [[6,11],[8,11]],         d: 7,  elo: -22, type: 'singles', court: 'Sân 1' },
    { opp: ['p14','p16'],  partner: 'p9', sets: [[11,3],[11,6]],         d: 9,  elo: +5,  type: 'doubles', court: 'Sân 3' },
    { opp: ['p5'],         partner: null, sets: [[11,9],[10,12],[11,8]], d: 11, elo: +11, type: 'singles', court: 'Sân 2' },
    { opp: ['p3'],         partner: null, sets: [[7,11],[11,9],[8,11]],  d: 13, elo: -10, type: 'singles', court: 'Sân 1' },
    { opp: ['p7','p13'],   partner: 'p2', sets: [[11,8],[11,6]],         d: 14, elo: +13, type: 'doubles', court: 'Sân 2' },
    { opp: ['p8'],         partner: null, sets: [[11,7],[11,9]],         d: 16, elo: +8,  type: 'singles', court: 'Sân 3' },
    { opp: ['p4','p11'],   partner: 'p6', sets: [[9,11],[11,8],[8,11]],  d: 18, elo: -8,  type: 'doubles', court: 'Sân 1' },
    { opp: ['p2'],         partner: null, sets: [[11,9],[7,11],[11,9]],  d: 20, elo: +14, type: 'singles', court: 'Sân 2' },
    { opp: ['p10'],        partner: null, sets: [[11,8],[11,5]],         d: 22, elo: +6,  type: 'singles', court: 'Sân 3' },
  ];

  data.forEach((m, i) => {
    const date = new Date(today);
    date.setDate(today.getDate() - m.d);
    const won = m.sets.filter(s => s[0] > s[1]).length > m.sets.length / 2;
    out.push({
      id: 'm' + (1000 + i),
      date: date.toISOString().slice(0,10),
      type: m.type,
      court: m.court,
      sets: m.sets,
      won,
      eloChange: m.elo,
      myTeam: m.partner ? [ME_ID, m.partner] : [ME_ID],
      oppTeam: m.opp,
    });
  });
  return out;
}

const MATCHES = buildMatches();

// Recent club-wide matches (for dashboard)
const RECENT_CLUB = [
  { id: 'cm1', a: 'p1', b: 'p2', score: '2-1', when: '2 giờ trước' },
  { id: 'cm2', a: 'p3', b: 'p5', score: '2-0', when: '3 giờ trước' },
  { id: 'cm3', a: 'p4', b: 'p7', score: '2-0', when: 'Hôm nay' },
  { id: 'cm4', a: 'p8', b: 'p11', score: '2-1', when: 'Hôm qua' },
  { id: 'cm5', a: 'p6', b: 'p9', score: '0-2', when: 'Hôm qua' },
];

// Notifications
const NOTIFICATIONS = [
  { id: 'n1', icon: '📣', title: 'Giải đấu nội bộ tháng 5', body: 'Mở đăng ký từ 01/05. Có 12 suất.', when: '2 giờ trước', unread: true },
  { id: 'n2', icon: '⚡', title: 'Bạn lên hạng Gold!', body: 'ELO của bạn đã đạt 1725.', when: 'Hôm qua', unread: true },
  { id: 'n3', icon: '💰', title: 'Lệ phí tháng 4', body: 'Đã thanh toán 300.000đ.', when: '3 ngày trước', unread: false },
];

// Finance — transactions
const TRANSACTIONS = [
  { id: 't001', date: '2026-04-28', type: 'income',  category: 'Phí thành viên', desc: 'Phí tháng 4 — 18 thành viên', amount: 5400000, by: 'admin' },
  { id: 't002', date: '2026-04-27', type: 'expense', category: 'Lệ phí sân',     desc: 'Sân Olympia — 4 buổi tuần này', amount: 2400000, by: 'admin' },
  { id: 't003', date: '2026-04-26', type: 'expense', category: 'Tiền bóng',      desc: '2 hộp bóng Franklin X-40', amount: 680000,  by: 'admin' },
  { id: 't004', date: '2026-04-22', type: 'income',  category: 'Tài trợ',         desc: 'Cửa hàng Pickleball Pro', amount: 3000000, by: 'admin' },
  { id: 't005', date: '2026-04-20', type: 'expense', category: 'Giải đấu',        desc: 'Phần thưởng giải tháng 4', amount: 1500000, by: 'admin' },
  { id: 't006', date: '2026-04-18', type: 'expense', category: 'Lệ phí sân',     desc: 'Sân Olympia — 4 buổi', amount: 2400000, by: 'admin' },
  { id: 't007', date: '2026-04-15', type: 'income',  category: 'Phí thành viên', desc: 'Phí tháng 4 — bổ sung 3 TV', amount: 900000,  by: 'admin' },
  { id: 't008', date: '2026-04-12', type: 'expense', category: 'Trang thiết bị', desc: 'Đèn chiếu sáng dự phòng', amount: 1200000, by: 'admin' },
  { id: 't009', date: '2026-04-10', type: 'expense', category: 'Lệ phí sân',     desc: 'Sân Olympia — 4 buổi', amount: 2400000, by: 'admin' },
  { id: 't010', date: '2026-04-05', type: 'income',  category: 'Sự kiện',         desc: 'Phí tham gia giải nội bộ', amount: 1800000, by: 'admin' },
  { id: 't011', date: '2026-04-02', type: 'expense', category: 'Tiền bóng',      desc: '1 hộp bóng', amount: 340000,  by: 'admin' },
  { id: 't012', date: '2026-03-30', type: 'income',  category: 'Phí thành viên', desc: 'Phí tháng 3', amount: 4800000, by: 'admin' },
];

const CATEGORIES = [
  { id: 'phi-tv',  label: 'Phí thành viên', kind: 'income',  color: 'oklch(0.62 0.18 145)' },
  { id: 'tai-tro', label: 'Tài trợ',         kind: 'income',  color: 'oklch(0.72 0.16 200)' },
  { id: 'su-kien', label: 'Sự kiện',          kind: 'income',  color: 'oklch(0.78 0.15 85)' },
  { id: 'le-phi',  label: 'Lệ phí sân',      kind: 'expense', color: 'oklch(0.62 0.20 25)' },
  { id: 'bong',    label: 'Tiền bóng',        kind: 'expense', color: 'oklch(0.65 0.18 60)' },
  { id: 'giai',    label: 'Giải đấu',         kind: 'expense', color: 'oklch(0.55 0.18 320)' },
  { id: 'thiet-bi',label: 'Trang thiết bị',  kind: 'expense', color: 'oklch(0.55 0.10 270)' },
  { id: 'khac',    label: 'Khác',             kind: 'both',    color: 'oklch(0.55 0.02 145)' },
];

function findPlayer(id) { return PLAYERS.find(p => p.id === id); }
function fmtVND(n) {
  return new Intl.NumberFormat('vi-VN').format(n) + 'đ';
}
function fmtVNDShort(n) {
  if (n >= 1000000) return (n/1000000).toFixed(1).replace(/\.0$/,'') + 'tr';
  if (n >= 1000) return (n/1000).toFixed(0) + 'k';
  return n.toString();
}
function fmtDate(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' });
}
function fmtDateShort(iso) {
  const d = new Date(iso);
  return d.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' });
}

// ELO trend for current user (last 14 matches, oldest first)
function eloTrend(playerId) {
  const userMatches = MATCHES
    .filter(m => m.myTeam.includes(playerId) || m.oppTeam.includes(playerId))
    .slice()
    .reverse();
  let elo = 1620; // starting point
  const points = [{ x: 0, y: elo }];
  userMatches.forEach((m, i) => {
    const isMine = m.myTeam.includes(playerId);
    const change = isMine ? m.eloChange : -m.eloChange;
    elo += change;
    points.push({ x: i + 1, y: elo });
  });
  return points;
}

Object.assign(window, {
  TIERS, tierFor, PLAYERS, ME_ID, MATCHES, RECENT_CLUB, NOTIFICATIONS,
  TRANSACTIONS, CATEGORIES, findPlayer, fmtVND, fmtVNDShort, fmtDate, fmtDateShort, eloTrend,
});
