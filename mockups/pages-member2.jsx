// pages-member2.jsx — Record, History, Profile

// ===== Record Match =====
function RecordPage({ onSubmitted }) {
  const me = window.findPlayer(window.ME_ID);
  const [type, setType] = React.useState('singles');
  const [partner, setPartner] = React.useState('p5');
  const [opp1, setOpp1] = React.useState('p2');
  const [opp2, setOpp2] = React.useState('p7');
  const [court, setCourt] = React.useState('Sân 1');
  const [date, setDate] = React.useState('2026-04-29');
  const [sets, setSets] = React.useState([['11','9'],['11','7'],['','']]);

  const others = window.PLAYERS.filter(p => p.id !== window.ME_ID);

  const setScore = (i, j, v) => {
    const next = sets.map(s => [...s]);
    next[i][j] = v.replace(/[^0-9]/g, '').slice(0, 2);
    setSets(next);
  };

  const validSets = sets.filter(s => s[0] !== '' && s[1] !== '');
  const myWins = validSets.filter(s => +s[0] > +s[1]).length;
  const oppWins = validSets.filter(s => +s[1] > +s[0]).length;
  const result = myWins > oppWins ? 'win' : oppWins > myWins ? 'loss' : null;

  return (
    <>
      <PageHeader title="Ghi nhận kết quả" sub="Nhập kết quả trận đấu vừa chơi"/>
      <div className="page-body" style={{maxWidth:760}}>
        <div className="card">
          {/* Type */}
          <div className="field" style={{marginBottom:18}}>
            <label className="label">Loại trận</label>
            <div className="seg" style={{alignSelf:'flex-start'}}>
              <button className={type==='singles'?'active':''} onClick={()=>setType('singles')}>Đơn (1v1)</button>
              <button className={type==='doubles'?'active':''} onClick={()=>setType('doubles')}>Đôi (2v2)</button>
            </div>
          </div>

          {/* Players */}
          <div style={{display:'grid', gridTemplateColumns:'1fr auto 1fr', alignItems:'stretch', gap:14, marginBottom:18}}>
            <div style={{padding:14, border:'1px solid var(--border)', borderRadius:12, background:'var(--court-50)'}}>
              <div className="label" style={{color:'var(--court-700)'}}>Đội của bạn</div>
              <div style={{display:'flex', alignItems:'center', gap:10, padding:'8px 0'}}>
                <div className="avatar sm">{me.short}</div>
                <div style={{fontWeight:600, fontSize:14}}>{me.name}</div>
                <span style={{marginLeft:'auto', fontSize:11, color:'var(--court-700)', fontWeight:700}}>BẠN</span>
              </div>
              {type === 'doubles' && (
                <div style={{marginTop:8}}>
                  <label className="label">Đồng đội</label>
                  <select className="input" value={partner} onChange={e=>setPartner(e.target.value)}>
                    {others.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
              )}
            </div>

            <div style={{display:'grid', placeItems:'center', fontWeight:800, color:'var(--text-faint)', fontSize:18, fontFamily:'Bricolage Grotesque'}}>VS</div>

            <div style={{padding:14, border:'1px solid var(--border)', borderRadius:12, background:'var(--surface-2)'}}>
              <div className="label">Đối thủ</div>
              <div style={{marginTop:0}}>
                <select className="input" value={opp1} onChange={e=>setOpp1(e.target.value)}>
                  {others.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
              </div>
              {type === 'doubles' && (
                <div style={{marginTop:8}}>
                  <select className="input" value={opp2} onChange={e=>setOpp2(e.target.value)}>
                    {others.filter(p=>p.id!==opp1).map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Sets */}
          <div className="field" style={{marginBottom:18}}>
            <label className="label">Tỉ số các set</label>
            <div className="stack" style={{gap:8}}>
              {sets.map((s, i) => (
                <div key={i} style={{display:'grid', gridTemplateColumns:'70px 1fr 24px 1fr', alignItems:'center', gap:10}}>
                  <div style={{fontSize:12, fontWeight:600, color:'var(--text-muted)'}}>Set {i+1}</div>
                  <input className="input" placeholder="11" value={s[0]} onChange={e=>setScore(i,0,e.target.value)} style={{textAlign:'center', fontFamily:'Bricolage Grotesque', fontSize:18, fontWeight:600}}/>
                  <div style={{textAlign:'center', color:'var(--text-faint)', fontWeight:700}}>:</div>
                  <input className="input" placeholder="9" value={s[1]} onChange={e=>setScore(i,1,e.target.value)} style={{textAlign:'center', fontFamily:'Bricolage Grotesque', fontSize:18, fontWeight:600}}/>
                </div>
              ))}
              <div style={{fontSize:12, color:'var(--text-faint)', marginTop:4}}>
                Set 3 chỉ áp dụng nếu hòa 1-1. Bỏ trống nếu không có.
              </div>
            </div>
          </div>

          {/* Meta */}
          <div style={{display:'grid', gridTemplateColumns:'repeat(2, 1fr)', gap:14, marginBottom:18}}>
            <div className="field">
              <label className="label">Sân</label>
              <select className="input" value={court} onChange={e=>setCourt(e.target.value)}>
                <option>Sân 1</option><option>Sân 2</option><option>Sân 3</option>
              </select>
            </div>
            <div className="field">
              <label className="label">Ngày</label>
              <input className="input" type="date" value={date} onChange={e=>setDate(e.target.value)}/>
            </div>
          </div>

          {/* Preview */}
          {result && (
            <div style={{padding:'14px 16px', borderRadius:12, background: result==='win' ? 'oklch(0.62 0.16 150 / 0.10)' : 'oklch(0.62 0.20 25 / 0.08)', border:'1px solid ' + (result==='win' ? 'oklch(0.62 0.16 150 / 0.25)' : 'oklch(0.62 0.20 25 / 0.20)'), display:'flex', alignItems:'center', gap:14, marginBottom:14}}>
              <div style={{width:42, height:42, borderRadius:11, background: result==='win' ? 'var(--win)' : 'var(--loss)', color:'white', display:'grid', placeItems:'center', fontWeight:800, fontSize:16}}>
                {result==='win' ? 'W' : 'L'}
              </div>
              <div style={{flex:1}}>
                <div style={{fontWeight:700}}>{result==='win' ? 'Bạn thắng' : 'Bạn thua'} {myWins}-{oppWins}</div>
                <div style={{fontSize:12, color:'var(--text-muted)'}}>ELO dự kiến: {result==='win' ? '+' : ''}{result==='win' ? 12 : -10} điểm</div>
              </div>
              <ScoreSets sets={validSets.map(s=>[+s[0], +s[1]])} won={result==='win'}/>
            </div>
          )}

          <div style={{display:'flex', gap:10, justifyContent:'flex-end'}}>
            <button className="btn">Hủy</button>
            <button className="btn primary" disabled={!result} onClick={onSubmitted}>
              <Icon name="check" size={16}/> Gửi kết quả
            </button>
          </div>
        </div>

        {/* Hint */}
        <div style={{marginTop:14, padding:14, borderRadius:12, background:'var(--surface-2)', border:'1px dashed var(--border-strong)', fontSize:13, color:'var(--text-muted)', display:'flex', gap:10}}>
          <Icon name="sparkle" size={16}/>
          <div><b style={{color:'var(--text)'}}>Mẹo:</b> Kết quả cần được đối thủ xác nhận trong 24h. ELO sẽ cập nhật tự động sau khi xác nhận.</div>
        </div>
      </div>
    </>
  );
}

// ===== History =====
function HistoryPage() {
  const [filter, setFilter] = React.useState('all');
  const [oppFilter, setOppFilter] = React.useState('');

  const myMatches = window.MATCHES.filter(m => m.myTeam.includes(window.ME_ID));
  const filtered = myMatches.filter(m => {
    if (filter === 'wins' && !m.won) return false;
    if (filter === 'losses' && m.won) return false;
    if (filter === 'singles' && m.type !== 'singles') return false;
    if (filter === 'doubles' && m.type !== 'doubles') return false;
    if (oppFilter) {
      const matched = m.oppTeam.some(id => window.findPlayer(id).name.toLowerCase().includes(oppFilter.toLowerCase()));
      if (!matched) return false;
    }
    return true;
  });

  const wins = myMatches.filter(m => m.won).length;
  const losses = myMatches.length - wins;

  return (
    <>
      <PageHeader title="Lịch sử đấu" sub={`${myMatches.length} trận đã ghi · ${wins}T - ${losses}B`}/>
      <div className="page-body">
        <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(140px, 1fr))', gap:12, marginBottom:16}}>
          <div className="stat-tile">
            <div className="stat-label">Tổng trận</div>
            <div className="stat-value tabular">{myMatches.length}</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">Thắng</div>
            <div className="stat-value tabular" style={{color:'var(--win)'}}>{wins}</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">Thua</div>
            <div className="stat-value tabular" style={{color:'var(--loss)'}}>{losses}</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">Tỷ lệ</div>
            <div className="stat-value tabular">{Math.round(wins/myMatches.length*100)}%</div>
          </div>
        </div>

        <div className="card" style={{padding:0}}>
          <div style={{padding:14, display:'flex', flexWrap:'wrap', gap:10, alignItems:'center', borderBottom:'1px solid var(--border)'}}>
            <div className="seg">
              <button className={filter==='all'?'active':''} onClick={()=>setFilter('all')}>Tất cả</button>
              <button className={filter==='wins'?'active':''} onClick={()=>setFilter('wins')}>Thắng</button>
              <button className={filter==='losses'?'active':''} onClick={()=>setFilter('losses')}>Thua</button>
              <button className={filter==='singles'?'active':''} onClick={()=>setFilter('singles')}>Đơn</button>
              <button className={filter==='doubles'?'active':''} onClick={()=>setFilter('doubles')}>Đôi</button>
            </div>
            <div style={{flex:1, minWidth:200, position:'relative'}}>
              <span style={{position:'absolute', left:10, top:'50%', transform:'translateY(-50%)', color:'var(--text-faint)'}}><Icon name="search" size={16}/></span>
              <input className="input" placeholder="Lọc theo đối thủ..." value={oppFilter} onChange={e=>setOppFilter(e.target.value)} style={{paddingLeft:34}}/>
            </div>
            <button className="btn sm"><Icon name="calendar" size={14}/> Theo tháng</button>
          </div>

          <div style={{overflowX:'auto'}}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Loại</th>
                  <th>Đồng đội</th>
                  <th>Đối thủ</th>
                  <th>Tỉ số</th>
                  <th>Sân</th>
                  <th style={{textAlign:'right'}}>ELO</th>
                  <th style={{textAlign:'center'}}>Kết quả</th>
                </tr>
              </thead>
              <tbody>
                {filtered.map(m => {
                  const partner = m.myTeam.find(id => id !== window.ME_ID);
                  return (
                    <tr key={m.id}>
                      <td className="tabular">{window.fmtDate(m.date)}</td>
                      <td><span className="chip">{m.type === 'singles' ? 'Đơn' : 'Đôi'}</span></td>
                      <td>{partner ? <PlayerChip id={partner}/> : <span style={{color:'var(--text-faint)'}}>—</span>}</td>
                      <td>
                        <div style={{display:'flex', flexDirection:'column', gap:2}}>
                          {m.oppTeam.map(id => <PlayerChip key={id} id={id}/>)}
                        </div>
                      </td>
                      <td><ScoreSets sets={m.sets} won={m.won}/></td>
                      <td style={{color:'var(--text-muted)', fontSize:13}}>{m.court}</td>
                      <td className="tabular" style={{textAlign:'right', fontWeight:700, color: m.eloChange > 0 ? 'var(--win)' : 'var(--loss)'}}>
                        {m.eloChange > 0 ? '+' : ''}{m.eloChange}
                      </td>
                      <td style={{textAlign:'center'}}>
                        <span className={'chip ' + (m.won ? 'win' : 'loss')}>{m.won ? 'Thắng' : 'Thua'}</span>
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

// ===== Profile =====
function ProfilePage() {
  const me = window.findPlayer(window.ME_ID);
  const tier = window.tierFor(me.elo);
  const myMatches = window.MATCHES.filter(m => m.myTeam.includes(window.ME_ID));
  const trend = window.eloTrend(window.ME_ID);

  // head-to-head — best partners and nemeses
  const partnerStats = {};
  const oppStats = {};
  myMatches.forEach(m => {
    const partner = m.myTeam.find(id => id !== window.ME_ID);
    if (partner) {
      if (!partnerStats[partner]) partnerStats[partner] = { won: 0, total: 0 };
      partnerStats[partner].total++;
      if (m.won) partnerStats[partner].won++;
    }
    m.oppTeam.forEach(opId => {
      if (!oppStats[opId]) oppStats[opId] = { won: 0, total: 0 };
      oppStats[opId].total++;
      if (m.won) oppStats[opId].won++;
    });
  });

  const goldenPartners = Object.entries(partnerStats)
    .filter(([_, s]) => s.total >= 1)
    .map(([id, s]) => ({ id, ...s, rate: s.won / s.total }))
    .sort((a, b) => b.rate - a.rate)
    .slice(0, 3);

  const nemeses = Object.entries(oppStats)
    .filter(([_, s]) => s.total >= 2 && s.won / s.total < 0.5)
    .map(([id, s]) => ({ id, ...s, rate: s.won / s.total }))
    .sort((a, b) => a.rate - b.rate)
    .slice(0, 3);

  const sorted = [...window.PLAYERS].sort((a,b) => b.elo - a.elo);
  const rank = sorted.findIndex(p => p.id === window.ME_ID) + 1;

  return (
    <>
      <PageHeader title="Trang cá nhân" actions={
        <div style={{display:'flex', gap:8}}>
          <button className="btn"><Icon name="edit" size={14}/> Chỉnh sửa</button>
          <button className="btn"><Icon name="settings" size={14}/></button>
        </div>
      }/>
      <div className="page-body">
        {/* Hero */}
        <div className="card" style={{marginBottom:16, padding:0, overflow:'hidden'}}>
          <div style={{height:120, background:'linear-gradient(120deg, var(--court-500), var(--court-700))', position:'relative'}}>
            <div style={{position:'absolute', inset:0, background:'repeating-linear-gradient(0deg, transparent 0, transparent 28px, rgba(255,255,255,0.08) 28px, rgba(255,255,255,0.08) 30px), repeating-linear-gradient(90deg, transparent 0, transparent 28px, rgba(255,255,255,0.08) 28px, rgba(255,255,255,0.08) 30px)', opacity:0.6}}></div>
          </div>
          <div style={{padding:'0 24px 24px', display:'flex', alignItems:'flex-end', gap:20, flexWrap:'wrap', marginTop:-44}}>
            <div className="avatar xl" style={{border:'4px solid var(--surface)', boxShadow:'var(--shadow-md)'}}>{me.short}</div>
            <div style={{flex:1, minWidth:200, paddingBottom:8}}>
              <h1 style={{fontSize:26}}>{me.name}</h1>
              <div style={{display:'flex', gap:8, alignItems:'center', marginTop:6, flexWrap:'wrap'}}>
                <span className={'tier-badge ' + tier.className}><span className="dot"></span>{tier.label}</span>
                <span style={{color:'var(--text-muted)', fontSize:13}}>· #{rank} CLB · Tham gia {me.joined}</span>
              </div>
            </div>
            <div style={{display:'flex', gap:24, paddingBottom:8}}>
              <div style={{textAlign:'center'}}>
                <div style={{fontSize:11, color:'var(--text-faint)', textTransform:'uppercase', letterSpacing:'0.05em', fontWeight:600}}>ELO</div>
                <div style={{fontFamily:'Bricolage Grotesque', fontSize:28, fontWeight:600, color:'var(--primary)'}} className="tabular">{me.elo}</div>
              </div>
              <div style={{textAlign:'center'}}>
                <div style={{fontSize:11, color:'var(--text-faint)', textTransform:'uppercase', letterSpacing:'0.05em', fontWeight:600}}>Win %</div>
                <div style={{fontFamily:'Bricolage Grotesque', fontSize:28, fontWeight:600}} className="tabular">{Math.round(me.won/me.played*100)}%</div>
              </div>
              <div style={{textAlign:'center'}}>
                <div style={{fontSize:11, color:'var(--text-faint)', textTransform:'uppercase', letterSpacing:'0.05em', fontWeight:600}}>Trận</div>
                <div style={{fontFamily:'Bricolage Grotesque', fontSize:28, fontWeight:600}} className="tabular">{me.played}</div>
              </div>
            </div>
          </div>
        </div>

        {/* Tier progress */}
        <div className="card" style={{marginBottom:16}}>
          <div className="card-head">
            <h3>Tiến độ lên hạng</h3>
            <span style={{fontSize:13, color:'var(--text-muted)'}}>Còn <b style={{color:'var(--text)'}}>{1800 - me.elo}</b> điểm để lên Platinum</span>
          </div>
          <div style={{position:'relative', height:38, background:'var(--surface-2)', borderRadius:10, overflow:'hidden'}}>
            {[
              { start: 1000, end: 1200, color: 'oklch(0.65 0.12 50 / 0.25)' },
              { start: 1200, end: 1400, color: 'oklch(0.72 0.02 250 / 0.30)' },
              { start: 1400, end: 1600, color: 'oklch(0.80 0.15 85 / 0.30)' },
              { start: 1600, end: 1800, color: 'oklch(0.78 0.06 200 / 0.30)' },
              { start: 1800, end: 2000, color: 'oklch(0.78 0.13 220 / 0.30)' },
            ].map((seg, i) => {
              const left = ((seg.start - 1000) / 1000) * 100;
              const width = ((seg.end - seg.start) / 1000) * 100;
              const labels = ['Bronze', 'Silver', 'Gold', 'Platinum', 'Diamond'];
              return (
                <div key={i} style={{position:'absolute', left:left+'%', width:width+'%', top:0, bottom:0, background:seg.color, borderRight:'1px solid var(--border)', display:'flex', alignItems:'center', justifyContent:'center', fontSize:11, fontWeight:700, color:'var(--text-muted)'}}>
                  {labels[i]}
                </div>
              );
            })}
            <div style={{position:'absolute', left: ((me.elo - 1000) / 1000) * 100 + '%', top:-4, bottom:-4, width:3, background:'var(--primary)', borderRadius:2, boxShadow:'0 0 0 4px oklch(0.62 0.18 145 / 0.2)'}}>
              <div style={{position:'absolute', top:-22, left:'50%', transform:'translateX(-50%)', background:'var(--primary)', color:'white', fontSize:11, fontWeight:700, padding:'2px 8px', borderRadius:4, whiteSpace:'nowrap'}} className="tabular">{me.elo}</div>
            </div>
          </div>
        </div>

        {/* ELO chart + stats */}
        <div style={{display:'grid', gridTemplateColumns:'minmax(0, 2fr) minmax(0, 1fr)', gap:16}}>
          <div className="card">
            <div className="card-head">
              <h3>Biểu đồ phong độ</h3>
              <div className="seg">
                <button className="active">14 trận</button>
                <button>3 tháng</button>
                <button>1 năm</button>
              </div>
            </div>
            <Sparkline points={trend} color="var(--court-500)" width={600} height={180}/>
          </div>

          <div className="card">
            <div className="card-head"><h3>Thống kê chi tiết</h3></div>
            <div className="stack" style={{gap:10, fontSize:14}}>
              {[
                ['Trận thắng', me.won, 'var(--win)'],
                ['Trận thua', me.lost, 'var(--loss)'],
                ['Streak hiện tại', me.streak, 'var(--text)'],
                ['ELO cao nhất', Math.max(...trend.map(p=>p.y)), 'var(--text)'],
                ['Sân hay chơi', 'Sân 2', 'var(--text)'],
                ['Loại trận yêu thích', 'Đơn', 'var(--text)'],
              ].map(([k, v, c]) => (
                <div key={k} style={{display:'flex', justifyContent:'space-between', padding:'6px 0', borderBottom:'1px solid var(--border)'}}>
                  <span style={{color:'var(--text-muted)'}}>{k}</span>
                  <span style={{fontWeight:600, color:c}} className="tabular">{v}</span>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Golden partners + Nemeses */}
        <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:16, marginTop:16}}>
          <div className="card">
            <div className="card-head">
              <h3>🤝 Đồng đội vàng</h3>
              <span style={{fontSize:12, color:'var(--text-muted)'}}>Tỷ lệ thắng cao nhất</span>
            </div>
            <div className="stack" style={{gap:8}}>
              {goldenPartners.map(p => {
                const player = window.findPlayer(p.id);
                return (
                  <div key={p.id} style={{display:'flex', alignItems:'center', gap:10, padding:'10px 12px', background:'var(--surface-2)', borderRadius:10}}>
                    <div className="avatar sm">{player.short}</div>
                    <div style={{flex:1}}>
                      <div style={{fontWeight:600, fontSize:14}}>{player.name}</div>
                      <div style={{fontSize:12, color:'var(--text-muted)'}}>{p.won} thắng / {p.total} trận chung</div>
                    </div>
                    <div className="tabular" style={{fontWeight:700, color:'var(--win)', fontSize:16}}>{Math.round(p.rate*100)}%</div>
                  </div>
                );
              })}
            </div>
          </div>

          <div className="card">
            <div className="card-head">
              <h3>⚔️ Khắc tinh</h3>
              <span style={{fontSize:12, color:'var(--text-muted)'}}>Hay thua trước</span>
            </div>
            <div className="stack" style={{gap:8}}>
              {nemeses.length === 0 && <div style={{padding:14, color:'var(--text-faint)', fontSize:13, textAlign:'center'}}>Chưa có khắc tinh nào — bạn đang chơi tốt!</div>}
              {nemeses.map(p => {
                const player = window.findPlayer(p.id);
                return (
                  <div key={p.id} style={{display:'flex', alignItems:'center', gap:10, padding:'10px 12px', background:'var(--surface-2)', borderRadius:10}}>
                    <div className="avatar sm">{player.short}</div>
                    <div style={{flex:1}}>
                      <div style={{fontWeight:600, fontSize:14}}>{player.name}</div>
                      <div style={{fontSize:12, color:'var(--text-muted)'}}>{p.won}T / {p.total - p.won}B trên {p.total} trận</div>
                    </div>
                    <div className="tabular" style={{fontWeight:700, color:'var(--loss)', fontSize:16}}>{Math.round(p.rate*100)}%</div>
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

window.RecordPage = RecordPage;
window.HistoryPage = HistoryPage;
window.ProfilePage = ProfilePage;
