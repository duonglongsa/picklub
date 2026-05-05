// pages-member.jsx — Login, Dashboard, Leaderboard, Record, History, Profile

// ===== Login / Register =====
function LoginPage({ onLogin }) {
  const [mode, setMode] = React.useState('login');
  const [email, setEmail] = React.useState('thang.pham@ktud.club');
  const [password, setPassword] = React.useState('••••••••');

  return (
    <div className="auth-wrap">
      <div className="auth-art">
        <div style={{position:'relative', zIndex:1, display:'flex', alignItems:'center', gap:12}}>
          <div style={{width:42, height:42, borderRadius:11, background:'rgba(255,255,255,0.15)', backdropFilter:'blur(10px)', display:'grid', placeItems:'center', fontWeight:800, color:'white', fontSize:18, position:'relative', border:'1px solid rgba(255,255,255,0.25)'}}>
            K<span style={{position:'absolute', right:5, bottom:4, width:11, height:11, borderRadius:'50%', background:'var(--ball-400)', border:'1.5px solid var(--court-800)'}}></span>
          </div>
          <div>
            <div style={{fontWeight:700, fontSize:16}}>KTUD Pickleball</div>
            <div style={{fontSize:12, opacity:0.75}}>CLB nội bộ · Hà Nội</div>
          </div>
        </div>

        <div style={{position:'relative', zIndex:1}}>
          <h1 style={{color:'white', fontSize:42, lineHeight:1.05, marginBottom:16, maxWidth:380}}>
            Sân chơi.<br/>
            Thứ hạng.<br/>
            <span style={{color:'var(--ball-400)'}}>Cộng đồng.</span>
          </h1>
          <p style={{maxWidth:380, opacity:0.85, fontSize:14, lineHeight:1.6}}>
            Theo dõi trận đấu, leo bảng xếp hạng ELO, và quản lý quỹ CLB —
            tất cả ở một nơi.
          </p>
        </div>

        <div style={{position:'relative', zIndex:1, display:'flex', gap:24, fontSize:12, opacity:0.85}}>
          <div><b style={{fontSize:18, display:'block'}}>18</b>thành viên</div>
          <div><b style={{fontSize:18, display:'block'}}>1.247</b>trận đã ghi</div>
          <div><b style={{fontSize:18, display:'block'}}>3</b>sân hoạt động</div>
        </div>
      </div>

      <div className="auth-form">
        <div style={{marginBottom:28}}>
          <h1 style={{fontSize:30, marginBottom:6}}>{mode === 'login' ? 'Chào mừng trở lại' : 'Tạo tài khoản mới'}</h1>
          <p style={{color:'var(--text-muted)', fontSize:14}}>
            {mode === 'login' ? 'Đăng nhập để theo dõi thành tích của bạn.' : 'Tham gia cộng đồng KTUD Pickleball.'}
          </p>
        </div>

        <div className="seg" style={{marginBottom:20, alignSelf:'flex-start'}}>
          <button className={mode==='login'?'active':''} onClick={()=>setMode('login')}>Đăng nhập</button>
          <button className={mode==='register'?'active':''} onClick={()=>setMode('register')}>Đăng ký</button>
        </div>

        <form className="stack" style={{gap:14}} onSubmit={(e)=>{e.preventDefault(); onLogin();}}>
          {mode === 'register' && (
            <div className="field">
              <label className="label">Họ và tên</label>
              <input className="input" placeholder="VD: Nguyễn Văn A"/>
            </div>
          )}
          <div className="field">
            <label className="label">Email</label>
            <input className="input" type="email" value={email} onChange={(e)=>setEmail(e.target.value)} />
          </div>
          <div className="field">
            <label className="label">Mật khẩu</label>
            <input className="input" type="password" value={password} onChange={(e)=>setPassword(e.target.value)}/>
          </div>
          {mode === 'login' && (
            <div className="row" style={{justifyContent:'space-between', fontSize:13, marginTop:-4}}>
              <label style={{display:'flex', gap:6, alignItems:'center', color:'var(--text-muted)', cursor:'default'}}>
                <input type="checkbox" defaultChecked/> Ghi nhớ đăng nhập
              </label>
              <a style={{color:'var(--primary)', fontWeight:600, textDecoration:'none'}}>Quên mật khẩu?</a>
            </div>
          )}
          <button type="submit" className="btn primary" style={{width:'100%', padding:'12px', fontSize:15, marginTop:6}}>
            {mode === 'login' ? 'Đăng nhập' : 'Đăng ký'} <Icon name="chevron-right" size={16}/>
          </button>
        </form>

        <div style={{marginTop:24, fontSize:12, color:'var(--text-faint)', textAlign:'center'}}>
          Bằng cách tiếp tục, bạn đồng ý với <a style={{color:'var(--text-muted)'}}>Điều khoản</a> & <a style={{color:'var(--text-muted)'}}>Quyền riêng tư</a>.
        </div>
      </div>
    </div>
  );
}

// ===== Dashboard =====
function Dashboard({ onNav }) {
  const me = window.findPlayer(window.ME_ID);
  const tier = window.tierFor(me.elo);
  const myMatches = window.MATCHES.filter(m => m.myTeam.includes(window.ME_ID));
  const recentMine = myMatches.slice(0, 3);
  const winRate = Math.round((me.won / me.played) * 100);
  const trend = window.eloTrend(window.ME_ID);
  const lastChange = trend[trend.length-1].y - trend[trend.length-2].y;

  // rank position
  const sorted = [...window.PLAYERS].sort((a,b) => b.elo - a.elo);
  const rank = sorted.findIndex(p => p.id === window.ME_ID) + 1;

  return (
    <>
      <PageHeader
        title={`Chào, ${me.name.split(' ').slice(-1)[0]} 👋`}
        sub={`Hôm nay ${new Date('2026-04-29').toLocaleDateString('vi-VN', { weekday:'long', day:'2-digit', month:'long' })} — sẵn sàng vào sân?`}
        actions={<button className="btn primary" onClick={() => onNav('record')}><Icon name="plus-circle" size={16}/> Ghi kết quả</button>}
      />
      <div className="page-body">
        <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(180px, 1fr))', gap:14, marginBottom:20}}>
          <div className="stat-tile accent">
            <div className="stat-label">ELO hiện tại</div>
            <div className="stat-value tabular">{me.elo}</div>
            <div className="stat-trend">
              <Icon name="arrow-up" size={12}/> +{lastChange} sau trận gần nhất
            </div>
            <div style={{position:'absolute', right:-20, bottom:-20, width:120, height:120, borderRadius:'50%', background:'rgba(255,255,255,0.08)'}}></div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">Hạng CLB</div>
            <div className="stat-value tabular">#{rank}</div>
            <div className="stat-trend"><Icon name="arrow-up" size={12}/> +1 trong tuần</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">Tỷ lệ thắng</div>
            <div className="stat-value tabular">{winRate}%</div>
            <div style={{fontSize:12, color:'var(--text-muted)'}}>{me.won}T · {me.lost}B trên {me.played} trận</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">Streak</div>
            <div className="stat-value" style={{display:'flex', alignItems:'center', gap:8}}>
              {me.streak} <Icon name="flame" size={22} stroke={2}/>
            </div>
            <div style={{fontSize:12, color:'var(--text-muted)'}}>3 trận thắng liên tiếp</div>
          </div>
        </div>

        <div style={{display:'grid', gridTemplateColumns:'minmax(0, 2fr) minmax(0, 1fr)', gap:16}}>
          <div className="card">
            <div className="card-head">
              <h3>Phong độ ELO — 14 trận gần nhất</h3>
              <div className="seg">
                <button className="active">14 trận</button>
                <button>30 ngày</button>
                <button>Tất cả</button>
              </div>
            </div>
            <Sparkline points={trend} color="var(--court-500)" width={600} height={140}/>
            <div style={{display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:14, marginTop:14, paddingTop:14, borderTop:'1px solid var(--border)'}}>
              <div>
                <div style={{fontSize:11, color:'var(--text-faint)', textTransform:'uppercase', letterSpacing:'0.05em', fontWeight:600}}>Cao nhất</div>
                <div style={{fontSize:18, fontWeight:600, fontVariantNumeric:'tabular-nums'}}>{Math.max(...trend.map(p=>p.y))}</div>
              </div>
              <div>
                <div style={{fontSize:11, color:'var(--text-faint)', textTransform:'uppercase', letterSpacing:'0.05em', fontWeight:600}}>Thấp nhất</div>
                <div style={{fontSize:18, fontWeight:600, fontVariantNumeric:'tabular-nums'}}>{Math.min(...trend.map(p=>p.y))}</div>
              </div>
              <div>
                <div style={{fontSize:11, color:'var(--text-faint)', textTransform:'uppercase', letterSpacing:'0.05em', fontWeight:600}}>Thay đổi 14 trận</div>
                <div style={{fontSize:18, fontWeight:600, color:'var(--win)', fontVariantNumeric:'tabular-nums'}}>+{trend[trend.length-1].y - trend[0].y}</div>
              </div>
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3>Thông báo</h3>
              <a style={{fontSize:12, color:'var(--primary)', fontWeight:600}}>Xem tất cả</a>
            </div>
            <div className="stack" style={{gap:10}}>
              {window.NOTIFICATIONS.map(n => (
                <div key={n.id} style={{display:'flex', gap:10, padding:'10px', borderRadius:10, background: n.unread ? 'var(--court-50)' : 'var(--surface-2)', border:'1px solid var(--border)'}}>
                  <div style={{fontSize:18}}>{n.icon}</div>
                  <div style={{flex:1, minWidth:0}}>
                    <div style={{fontWeight:600, fontSize:13.5, display:'flex', alignItems:'center', gap:6}}>
                      {n.title}
                      {n.unread && <span style={{width:6, height:6, borderRadius:'50%', background:'var(--primary)'}}></span>}
                    </div>
                    <div style={{fontSize:12.5, color:'var(--text-muted)', marginTop:2}}>{n.body}</div>
                    <div style={{fontSize:11, color:'var(--text-faint)', marginTop:4}}>{n.when}</div>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>

        <div style={{display:'grid', gridTemplateColumns:'minmax(0, 2fr) minmax(0, 1fr)', gap:16, marginTop:16}}>
          <div className="card">
            <div className="card-head">
              <h3>Trận gần nhất của bạn</h3>
              <a style={{fontSize:12, color:'var(--primary)', fontWeight:600, cursor:'default'}} onClick={() => onNav('history')}>Xem tất cả →</a>
            </div>
            <div className="stack" style={{gap:10}}>
              {recentMine.map(m => {
                const opp = m.oppTeam.map(id => window.findPlayer(id));
                return (
                  <div key={m.id} style={{display:'flex', alignItems:'center', gap:14, padding:'12px 14px', background:'var(--surface-2)', borderRadius:11, border:'1px solid var(--border)'}}>
                    <div style={{width:38, height:38, borderRadius:10, background: m.won ? 'oklch(0.62 0.16 150 / 0.12)' : 'oklch(0.62 0.20 25 / 0.10)', color: m.won ? 'var(--win)' : 'var(--loss)', display:'grid', placeItems:'center', fontWeight:700, fontSize:14}}>
                      {m.won ? 'W' : 'L'}
                    </div>
                    <div style={{flex:1, minWidth:0}}>
                      <div style={{fontWeight:600, fontSize:14}}>vs {opp.map(p=>p.name).join(' & ')}</div>
                      <div style={{fontSize:12, color:'var(--text-muted)', display:'flex', gap:8, marginTop:2}}>
                        <span>{m.type === 'singles' ? 'Đơn' : 'Đôi'}</span>
                        <span>·</span><span>{m.court}</span>
                        <span>·</span><span>{window.fmtDateShort(m.date)}</span>
                      </div>
                    </div>
                    <ScoreSets sets={m.sets} won={m.won}/>
                    <span className="tabular" style={{fontWeight:700, color: m.eloChange > 0 ? 'var(--win)' : 'var(--loss)', fontSize:13, minWidth:42, textAlign:'right'}}>
                      {m.eloChange > 0 ? '+' : ''}{m.eloChange}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3>Top CLB</h3>
              <a onClick={() => onNav('leaderboard')} style={{fontSize:12, color:'var(--primary)', fontWeight:600, cursor:'default'}}>BXH →</a>
            </div>
            <div className="stack" style={{gap:8}}>
              {sorted.slice(0, 5).map((p, i) => {
                const t = window.tierFor(p.elo);
                const isMe = p.id === window.ME_ID;
                return (
                  <div key={p.id} style={{display:'flex', alignItems:'center', gap:10, padding:'8px 4px', borderBottom: i < 4 ? '1px solid var(--border)' : 0}}>
                    <div style={{width:24, fontWeight:700, fontVariantNumeric:'tabular-nums', color: i < 3 ? 'var(--primary)' : 'var(--text-muted)', fontSize:14}}>{i+1}</div>
                    <div className="avatar sm">{p.short}</div>
                    <div style={{flex:1, minWidth:0, fontWeight: isMe ? 700 : 500, fontSize:13}}>
                      {p.name}{isMe && <span style={{color:'var(--primary)', marginLeft:4}}>(bạn)</span>}
                    </div>
                    <span className="tabular" style={{fontWeight:600, fontSize:13}}>{p.elo}</span>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

// ===== Leaderboard =====
function Leaderboard() {
  const [mode, setMode] = React.useState('singles');
  const [q, setQ] = React.useState('');
  const sorted = [...window.PLAYERS].sort((a, b) => b.elo - a.elo);
  const filtered = sorted.filter(p => p.name.toLowerCase().includes(q.toLowerCase()));

  return (
    <>
      <PageHeader
        title="Bảng xếp hạng"
        sub={`${window.PLAYERS.length} thành viên · cập nhật theo thời gian thực`}
        actions={
          <div className="seg">
            <button className={mode==='singles'?'active':''} onClick={()=>setMode('singles')}>Đơn</button>
            <button className={mode==='doubles'?'active':''} onClick={()=>setMode('doubles')}>Đôi</button>
          </div>
        }
      />
      <div className="page-body">
        {/* Top 3 podium */}
        <div style={{display:'grid', gridTemplateColumns:'repeat(3, 1fr)', gap:14, marginBottom:20}}>
          {sorted.slice(0, 3).map((p, i) => {
            const t = window.tierFor(p.elo);
            const podium = [
              { color: 'oklch(0.80 0.15 85)', label: '1st', height: 0 },
              { color: 'oklch(0.72 0.02 250)', label: '2nd', height: 18 },
              { color: 'oklch(0.65 0.12 50)', label: '3rd', height: 28 },
            ][i];
            return (
              <div key={p.id} className="card" style={{textAlign:'center', position:'relative', overflow:'hidden', marginTop: podium.height, padding:'24px 16px'}}>
                <div style={{position:'absolute', top:0, left:0, right:0, height:4, background: podium.color}}></div>
                <div style={{fontSize:22, fontWeight:800, color: podium.color, fontFamily:'Bricolage Grotesque'}}>#{i+1}</div>
                <div className="avatar lg" style={{margin:'8px auto'}}>{p.short}</div>
                <div style={{fontWeight:700, fontSize:15, marginTop:6}}>{p.name}</div>
                <div style={{margin:'8px 0'}}>
                  <span className={'tier-badge ' + t.className}><span className="dot"></span>{t.label}</span>
                </div>
                <div style={{fontFamily:'Bricolage Grotesque', fontSize:24, fontWeight:600, fontVariantNumeric:'tabular-nums', letterSpacing:'-0.02em'}}>{p.elo}</div>
                <div style={{fontSize:12, color:'var(--text-muted)', marginTop:2}}>{p.won}T · {p.lost}B · {Math.round(p.won/p.played*100)}%</div>
              </div>
            );
          })}
        </div>

        {/* Search + table */}
        <div className="card" style={{padding:0}}>
          <div style={{padding:'14px 16px', display:'flex', gap:10, borderBottom:'1px solid var(--border)', alignItems:'center', flexWrap:'wrap'}}>
            <div style={{position:'relative', flex:'1 1 220px', minWidth:200}}>
              <span style={{position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', color:'var(--text-faint)'}}><Icon name="search" size={16}/></span>
              <input className="input" placeholder="Tìm thành viên..." value={q} onChange={e=>setQ(e.target.value)} style={{paddingLeft:34}}/>
            </div>
            <button className="btn sm"><Icon name="filter" size={14}/> Bộ lọc</button>
          </div>
          <div style={{overflowX:'auto'}}>
            <table className="tbl">
              <thead>
                <tr>
                  <th style={{width:60}}>#</th>
                  <th>Thành viên</th>
                  <th>Tier</th>
                  <th style={{textAlign:'right'}}>ELO</th>
                  <th style={{textAlign:'center'}}>T/B</th>
                  <th style={{textAlign:'center'}}>Win %</th>
                  <th style={{textAlign:'center'}}>Streak</th>
                  <th style={{width:120}}>Phong độ</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map((p) => {
                  const realRank = sorted.findIndex(x => x.id === p.id) + 1;
                  const t = window.tierFor(p.elo);
                  const isMe = p.id === window.ME_ID;
                  // fake mini trend
                  const seed = p.elo;
                  const points = Array.from({length: 8}, (_, i) => ({ x: i, y: seed - 30 + Math.sin(i*1.3 + p.played) * 18 + i * 4 }));
                  return (
                    <tr key={p.id} style={isMe ? {background:'var(--court-50)'} : {}}>
                      <td className="tabular" style={{fontWeight:700, color: realRank<=3 ? 'var(--primary)' : 'var(--text-muted)'}}>{realRank}</td>
                      <td>
                        <div style={{display:'flex', alignItems:'center', gap:10}}>
                          <div className="avatar sm">{p.short}</div>
                          <div>
                            <div style={{fontWeight: isMe ? 700 : 600}}>{p.name}{isMe && <span style={{color:'var(--primary)', marginLeft:6, fontSize:12}}>(bạn)</span>}</div>
                            <div style={{fontSize:11, color:'var(--text-faint)'}}>Tham gia {p.joined}</div>
                          </div>
                        </div>
                      </td>
                      <td><span className={'tier-badge ' + t.className}><span className="dot"></span>{t.label}</span></td>
                      <td className="tabular" style={{textAlign:'right', fontWeight:700, fontSize:15}}>{p.elo}</td>
                      <td style={{textAlign:'center', fontSize:13}} className="tabular">{p.won}/{p.lost}</td>
                      <td style={{textAlign:'center'}} className="tabular">{Math.round(p.won/p.played*100)}%</td>
                      <td style={{textAlign:'center'}}>
                        <span className={'chip ' + (p.streak.startsWith('W') ? 'win' : 'loss')} style={{fontSize:11}}>{p.streak}</span>
                      </td>
                      <td style={{padding:'8px 12px'}}>
                        <Sparkline points={points} color={p.streak.startsWith('W') ? 'var(--win)' : 'var(--loss)'} width={100} height={30} fill={false}/>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </div>
    </>
  );
}

window.LoginPage = LoginPage;
window.Dashboard = Dashboard;
window.Leaderboard = Leaderboard;
