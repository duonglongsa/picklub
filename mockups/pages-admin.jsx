// pages-admin.jsx — Finance dashboard, Add transaction modal, Report

// ===== Finance Dashboard =====
function FinancePage({ onAddTx, onNav }) {
  const txs = window.TRANSACTIONS;
  const totalIncome = txs.filter(t => t.type === 'income').reduce((s, t) => s + t.amount, 0);
  const totalExpense = txs.filter(t => t.type === 'expense').reduce((s, t) => s + t.amount, 0);
  const balance = totalIncome - totalExpense;

  // Build last 6 months data
  const monthly = {};
  txs.forEach(t => {
    const m = t.date.slice(0, 7);
    if (!monthly[m]) monthly[m] = { income: 0, expense: 0 };
    monthly[m][t.type] += t.amount;
  });
  const months = Object.keys(monthly).sort();

  // Category breakdown for expenses
  const expenseByCat = {};
  txs.filter(t => t.type === 'expense').forEach(t => {
    expenseByCat[t.category] = (expenseByCat[t.category] || 0) + t.amount;
  });
  const expenseCats = Object.entries(expenseByCat).sort((a,b) => b[1] - a[1]);
  const totalExpenseAll = expenseCats.reduce((s, [_,v]) => s + v, 0);

  return (
    <>
      <PageHeader
        title="Quản lý Thu-Chi"
        sub="Tài chính CLB · Cập nhật theo thời gian thực"
        actions={
          <>
            <button className="btn"><Icon name="download" size={14}/> Xuất Excel</button>
            <button className="btn primary" onClick={onAddTx}><Icon name="plus-circle" size={16}/> Thêm giao dịch</button>
          </>
        }
      />
      <div className="page-body">
        {/* Big stats */}
        <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(220px, 1fr))', gap:14, marginBottom:20}}>
          <div className="stat-tile accent" style={{minHeight:130}}>
            <div className="stat-label">Số dư hiện tại</div>
            <div className="stat-value tabular" style={{fontSize:32}}>{window.fmtVND(balance)}</div>
            <div className="stat-trend"><Icon name="arrow-up" size={12}/> +{window.fmtVNDShort(900000)} so với tháng trước</div>
            <div style={{position:'absolute', right:-30, bottom:-30, width:140, height:140, borderRadius:'50%', background:'rgba(255,255,255,0.06)'}}></div>
          </div>
          <div className="stat-tile">
            <div className="stat-label" style={{display:'flex', alignItems:'center', gap:6}}>
              <span style={{width:8, height:8, borderRadius:'50%', background:'var(--win)'}}></span>
              Tổng thu (tháng)
            </div>
            <div className="stat-value tabular" style={{color:'var(--win)'}}>{window.fmtVND(totalIncome)}</div>
            <div style={{fontSize:12, color:'var(--text-muted)'}}>{txs.filter(t=>t.type==='income').length} giao dịch</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label" style={{display:'flex', alignItems:'center', gap:6}}>
              <span style={{width:8, height:8, borderRadius:'50%', background:'var(--loss)'}}></span>
              Tổng chi (tháng)
            </div>
            <div className="stat-value tabular" style={{color:'var(--loss)'}}>{window.fmtVND(totalExpense)}</div>
            <div style={{fontSize:12, color:'var(--text-muted)'}}>{txs.filter(t=>t.type==='expense').length} giao dịch</div>
          </div>
        </div>

        <div style={{display:'grid', gridTemplateColumns:'minmax(0, 1.6fr) minmax(0, 1fr)', gap:16}}>
          {/* Bar chart */}
          <div className="card">
            <div className="card-head">
              <h3>Thu - Chi 6 tháng gần nhất</h3>
              <div style={{display:'flex', gap:14, fontSize:12, color:'var(--text-muted)', alignItems:'center'}}>
                <span style={{display:'flex', alignItems:'center', gap:5}}><span style={{width:10, height:10, borderRadius:3, background:'var(--win)'}}></span>Thu</span>
                <span style={{display:'flex', alignItems:'center', gap:5}}><span style={{width:10, height:10, borderRadius:3, background:'var(--loss)'}}></span>Chi</span>
              </div>
            </div>
            <BarChart data={months.map(m => ({
              label: m.slice(5) + '/' + m.slice(2,4),
              income: monthly[m].income,
              expense: monthly[m].expense,
            }))}/>
          </div>

          {/* Category donut */}
          <div className="card">
            <div className="card-head">
              <h3>Phân bổ chi tiêu</h3>
            </div>
            <Donut data={expenseCats.map(([cat, val]) => {
              const c = window.CATEGORIES.find(x => x.label === cat);
              return { label: cat, value: val, color: c ? c.color : 'oklch(0.55 0.02 145)' };
            })} total={totalExpenseAll}/>
          </div>
        </div>

        {/* Recent transactions */}
        <div className="card" style={{marginTop:16, padding:0}}>
          <div style={{padding:'14px 16px', borderBottom:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center'}}>
            <h3 style={{fontSize:15}}>Giao dịch gần nhất</h3>
            <button className="btn sm" onClick={() => onNav('report')}>Xem tất cả →</button>
          </div>
          <div style={{overflowX:'auto'}}>
            <table className="tbl">
              <thead>
                <tr>
                  <th>Ngày</th>
                  <th>Nội dung</th>
                  <th>Phân loại</th>
                  <th style={{textAlign:'right'}}>Số tiền</th>
                  <th style={{width:60}}></th>
                </tr>
              </thead>
              <tbody>
                {txs.slice(0, 6).map(t => {
                  const cat = window.CATEGORIES.find(c => c.label === t.category);
                  return (
                    <tr key={t.id}>
                      <td className="tabular" style={{color:'var(--text-muted)', fontSize:13}}>{window.fmtDate(t.date)}</td>
                      <td><div style={{fontWeight:500, fontSize:14}}>{t.desc}</div></td>
                      <td>
                        <span className="chip" style={cat ? {background: cat.color + '22', color: cat.color, borderColor: cat.color + '44'} : {}}>
                          {t.category}
                        </span>
                      </td>
                      <td className="tabular" style={{textAlign:'right', fontWeight:700, color: t.type === 'income' ? 'var(--win)' : 'var(--loss)'}}>
                        {t.type === 'income' ? '+' : '-'}{window.fmtVND(t.amount)}
                      </td>
                      <td><button className="btn ghost sm icon"><Icon name="eye" size={14}/></button></td>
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

function BarChart({ data }) {
  const max = Math.max(...data.flatMap(d => [d.income, d.expense]), 1);
  return (
    <div style={{display:'grid', gridTemplateColumns:`repeat(${data.length}, 1fr)`, gap:14, alignItems:'end', height:220, paddingTop:20}}>
      {data.map((d, i) => (
        <div key={i} style={{display:'flex', flexDirection:'column', alignItems:'center', gap:6, height:'100%'}}>
          <div style={{display:'flex', gap:4, alignItems:'flex-end', flex:1, width:'100%', justifyContent:'center'}}>
            <div title={'Thu: ' + window.fmtVND(d.income)} style={{
              width:'40%', maxWidth:28,
              height: (d.income / max * 100) + '%',
              background: 'linear-gradient(180deg, var(--win), oklch(0.50 0.16 150))',
              borderRadius:'5px 5px 0 0',
              minHeight: d.income > 0 ? 4 : 0,
            }}></div>
            <div title={'Chi: ' + window.fmtVND(d.expense)} style={{
              width:'40%', maxWidth:28,
              height: (d.expense / max * 100) + '%',
              background: 'linear-gradient(180deg, var(--loss), oklch(0.50 0.18 25))',
              borderRadius:'5px 5px 0 0',
              minHeight: d.expense > 0 ? 4 : 0,
            }}></div>
          </div>
          <div style={{fontSize:11, color:'var(--text-muted)', fontWeight:600}}>{d.label}</div>
        </div>
      ))}
    </div>
  );
}

function Donut({ data, total }) {
  const r = 70, cx = 100, cy = 100;
  let acc = 0;
  const arcs = data.map((d, i) => {
    const frac = d.value / total;
    const start = acc;
    acc += frac;
    const end = acc;
    const a1 = start * Math.PI * 2 - Math.PI/2;
    const a2 = end * Math.PI * 2 - Math.PI/2;
    const x1 = cx + r * Math.cos(a1), y1 = cy + r * Math.sin(a1);
    const x2 = cx + r * Math.cos(a2), y2 = cy + r * Math.sin(a2);
    const large = end - start > 0.5 ? 1 : 0;
    return { ...d, d: `M ${cx} ${cy} L ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2} Z`, frac };
  });
  return (
    <div style={{display:'flex', flexDirection:'column', gap:14, alignItems:'center'}}>
      <div style={{position:'relative', width:200, height:200}}>
        <svg viewBox="0 0 200 200" width="200" height="200">
          {arcs.map((a, i) => <path key={i} d={a.d} fill={a.color}/>)}
          <circle cx={cx} cy={cy} r={42} fill="var(--surface)"/>
        </svg>
        <div style={{position:'absolute', inset:0, display:'flex', flexDirection:'column', alignItems:'center', justifyContent:'center'}}>
          <div style={{fontSize:11, color:'var(--text-faint)', fontWeight:600, textTransform:'uppercase'}}>Tổng chi</div>
          <div style={{fontFamily:'Bricolage Grotesque', fontWeight:600, fontSize:18}} className="tabular">{window.fmtVNDShort(total)}</div>
        </div>
      </div>
      <div style={{width:'100%', display:'flex', flexDirection:'column', gap:6}}>
        {arcs.map((a, i) => (
          <div key={i} style={{display:'flex', alignItems:'center', gap:8, fontSize:13}}>
            <span style={{width:10, height:10, borderRadius:3, background:a.color, flexShrink:0}}></span>
            <span style={{flex:1, color:'var(--text-muted)'}}>{a.label}</span>
            <span className="tabular" style={{fontWeight:600}}>{Math.round(a.frac*100)}%</span>
          </div>
        ))}
      </div>
    </div>
  );
}

// ===== Add Transaction Modal =====
function AddTxModal({ onClose, onSave }) {
  const [type, setType] = React.useState('expense');
  const [amount, setAmount] = React.useState('');
  const [desc, setDesc] = React.useState('');
  const [category, setCategory] = React.useState('Lệ phí sân');
  const [date, setDate] = React.useState('2026-04-29');

  const cats = window.CATEGORIES.filter(c => c.kind === type || c.kind === 'both');

  const fmtAmount = (v) => {
    const num = v.replace(/\D/g, '');
    if (!num) return '';
    return new Intl.NumberFormat('vi-VN').format(+num);
  };

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="modal" onClick={e=>e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h3 style={{fontSize:18}}>Thêm giao dịch mới</h3>
            <div style={{fontSize:12, color:'var(--text-muted)', marginTop:2}}>Ghi nhận một khoản thu hoặc chi</div>
          </div>
          <button className="btn ghost icon" onClick={onClose}><Icon name="x" size={16}/></button>
        </div>
        <div className="modal-body">
          <div className="field">
            <label className="label">Loại giao dịch</label>
            <div style={{display:'grid', gridTemplateColumns:'1fr 1fr', gap:8}}>
              <button className={'btn ' + (type==='income'?'primary':'')} onClick={()=>setType('income')} style={type==='income' ? {background:'var(--win)', borderColor:'var(--win)'} : {}}>
                <Icon name="arrow-down" size={14}/> Thu
              </button>
              <button className={'btn ' + (type==='expense'?'primary':'')} onClick={()=>setType('expense')} style={type==='expense' ? {background:'var(--loss)', borderColor:'var(--loss)'} : {}}>
                <Icon name="arrow-up" size={14}/> Chi
              </button>
            </div>
          </div>

          <div className="field">
            <label className="label">Số tiền</label>
            <div style={{position:'relative'}}>
              <input className="input" placeholder="0" value={fmtAmount(amount)} onChange={e=>setAmount(e.target.value)} style={{fontFamily:'Bricolage Grotesque', fontSize:24, fontWeight:600, padding:'14px 16px', paddingRight:50}}/>
              <span style={{position:'absolute', right:16, top:'50%', transform:'translateY(-50%)', color:'var(--text-muted)', fontWeight:600}}>VNĐ</span>
            </div>
          </div>

          <div className="field">
            <label className="label">Phân loại</label>
            <div style={{display:'flex', flexWrap:'wrap', gap:6}}>
              {cats.map(c => (
                <button key={c.id} onClick={()=>setCategory(c.label)} className="chip" style={{
                  cursor:'default',
                  background: category === c.label ? c.color + '22' : 'var(--surface-2)',
                  color: category === c.label ? c.color : 'var(--text-muted)',
                  borderColor: category === c.label ? c.color + '55' : 'var(--border)',
                  padding:'6px 12px',
                  fontSize:13,
                }}>{c.label}</button>
              ))}
            </div>
          </div>

          <div className="field">
            <label className="label">Nội dung</label>
            <input className="input" placeholder="VD: Thuê sân Olympia tuần này" value={desc} onChange={e=>setDesc(e.target.value)}/>
          </div>

          <div className="field">
            <label className="label">Ngày giao dịch</label>
            <input className="input" type="date" value={date} onChange={e=>setDate(e.target.value)}/>
          </div>
        </div>
        <div className="modal-foot">
          <button className="btn" onClick={onClose}>Hủy</button>
          <button className="btn primary" onClick={onSave}>Lưu giao dịch</button>
        </div>
      </div>
    </div>
  );
}

// ===== Report =====
function ReportPage({ onAddTx }) {
  const [period, setPeriod] = React.useState('month');
  const [cat, setCat] = React.useState('all');
  const [type, setType] = React.useState('all');

  let txs = window.TRANSACTIONS;
  if (cat !== 'all') txs = txs.filter(t => t.category === cat);
  if (type !== 'all') txs = txs.filter(t => t.type === type);

  const income = txs.filter(t => t.type === 'income').reduce((s,t)=>s+t.amount, 0);
  const expense = txs.filter(t => t.type === 'expense').reduce((s,t)=>s+t.amount, 0);

  return (
    <>
      <PageHeader
        title="Báo cáo tài chính"
        sub={`${txs.length} giao dịch · ${window.fmtVND(income - expense)} ròng`}
        actions={
          <>
            <button className="btn"><Icon name="download" size={14}/> Excel</button>
            <button className="btn"><Icon name="download" size={14}/> CSV</button>
            <button className="btn primary" onClick={onAddTx}><Icon name="plus-circle" size={16}/> Thêm</button>
          </>
        }
      />
      <div className="page-body">
        {/* Filters */}
        <div className="card" style={{marginBottom:16, padding:16}}>
          <div style={{display:'flex', flexWrap:'wrap', gap:14, alignItems:'flex-end'}}>
            <div className="field" style={{minWidth:200, flex:1}}>
              <label className="label">Thời gian</label>
              <div className="seg">
                <button className={period==='week'?'active':''} onClick={()=>setPeriod('week')}>Tuần</button>
                <button className={period==='month'?'active':''} onClick={()=>setPeriod('month')}>Tháng</button>
                <button className={period==='quarter'?'active':''} onClick={()=>setPeriod('quarter')}>Quý</button>
                <button className={period==='year'?'active':''} onClick={()=>setPeriod('year')}>Năm</button>
                <button className={period==='custom'?'active':''} onClick={()=>setPeriod('custom')}>Tùy chọn</button>
              </div>
            </div>
            <div className="field" style={{minWidth:160}}>
              <label className="label">Loại</label>
              <select className="input" value={type} onChange={e=>setType(e.target.value)}>
                <option value="all">Tất cả</option>
                <option value="income">Thu</option>
                <option value="expense">Chi</option>
              </select>
            </div>
            <div className="field" style={{minWidth:200}}>
              <label className="label">Danh mục</label>
              <select className="input" value={cat} onChange={e=>setCat(e.target.value)}>
                <option value="all">Tất cả</option>
                {window.CATEGORIES.map(c => <option key={c.id} value={c.label}>{c.label}</option>)}
              </select>
            </div>
          </div>
        </div>

        {/* Summary cards */}
        <div style={{display:'grid', gridTemplateColumns:'repeat(auto-fit, minmax(200px, 1fr))', gap:14, marginBottom:16}}>
          <div className="stat-tile">
            <div className="stat-label">Tổng thu</div>
            <div className="stat-value tabular" style={{color:'var(--win)'}}>{window.fmtVND(income)}</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">Tổng chi</div>
            <div className="stat-value tabular" style={{color:'var(--loss)'}}>{window.fmtVND(expense)}</div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">Ròng</div>
            <div className="stat-value tabular" style={{color: income-expense >= 0 ? 'var(--win)' : 'var(--loss)'}}>
              {income-expense >= 0 ? '+' : ''}{window.fmtVND(income - expense)}
            </div>
          </div>
          <div className="stat-tile">
            <div className="stat-label">Số giao dịch</div>
            <div className="stat-value tabular">{txs.length}</div>
          </div>
        </div>

        {/* Full table */}
        <div className="card" style={{padding:0}}>
          <div style={{overflowX:'auto'}}>
            <table className="tbl">
              <thead>
                <tr>
                  <th style={{width:50}}><input type="checkbox"/></th>
                  <th>Mã GD</th>
                  <th>Ngày</th>
                  <th>Nội dung</th>
                  <th>Phân loại</th>
                  <th>Loại</th>
                  <th style={{textAlign:'right'}}>Số tiền</th>
                  <th>Người tạo</th>
                  <th style={{width:100}}></th>
                </tr>
              </thead>
              <tbody>
                {txs.map(t => {
                  const c = window.CATEGORIES.find(x => x.label === t.category);
                  return (
                    <tr key={t.id}>
                      <td><input type="checkbox"/></td>
                      <td className="tabular" style={{color:'var(--text-faint)', fontSize:12, fontFamily:'ui-monospace, monospace'}}>{t.id}</td>
                      <td className="tabular" style={{fontSize:13}}>{window.fmtDate(t.date)}</td>
                      <td style={{fontWeight:500}}>{t.desc}</td>
                      <td>
                        <span className="chip" style={c ? {background: c.color + '22', color: c.color, borderColor: c.color + '44'} : {}}>{t.category}</span>
                      </td>
                      <td>
                        <span className={'chip ' + (t.type === 'income' ? 'win' : 'loss')}>
                          {t.type === 'income' ? 'Thu' : 'Chi'}
                        </span>
                      </td>
                      <td className="tabular" style={{textAlign:'right', fontWeight:700, color: t.type === 'income' ? 'var(--win)' : 'var(--loss)'}}>
                        {t.type === 'income' ? '+' : '-'}{window.fmtVND(t.amount)}
                      </td>
                      <td style={{fontSize:13, color:'var(--text-muted)'}}>{t.by}</td>
                      <td>
                        <div style={{display:'flex', gap:4}}>
                          <button className="btn ghost sm icon"><Icon name="eye" size={14}/></button>
                          <button className="btn ghost sm icon"><Icon name="edit" size={14}/></button>
                          <button className="btn ghost sm icon"><Icon name="trash" size={14}/></button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div style={{padding:'12px 16px', borderTop:'1px solid var(--border)', display:'flex', justifyContent:'space-between', alignItems:'center', fontSize:13, color:'var(--text-muted)'}}>
            <span>Hiển thị {txs.length} / {window.TRANSACTIONS.length} giao dịch</span>
            <div style={{display:'flex', gap:6}}>
              <button className="btn sm" disabled>← Trước</button>
              <button className="btn sm">Sau →</button>
            </div>
          </div>
        </div>
      </div>
    </>
  );
}

window.FinancePage = FinancePage;
window.AddTxModal = AddTxModal;
window.ReportPage = ReportPage;
