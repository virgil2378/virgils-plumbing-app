import React, { useEffect, useMemo, useState } from 'react'

type Appt = {
  id: number
  customer: { id:number, name:string, phone:string | null } | null
  serviceType: string
  dateTime: string
  duration: number
  status: 'booked'|'in_progress'|'completed'
  location?: string | null
}

function pad(n:number){return String(n).padStart(2,'0')}
function toIsoLocal(d:string,t:string){if(!d||!t)return null;const [y,m,day]=d.split('-').map(Number);const [hh,mm]=t.split(':').map(Number);const x=new Date(y,(m||1)-1,day||1,hh||0,mm||0,0,0);return `${x.getFullYear()}-${pad(x.getMonth()+1)}-${pad(x.getDate())}T${pad(x.getHours())}:${pad(x.getMinutes())}:00`}
const API = (p:string)=> `${import.meta.env?.VITE_API_BASE_URL||''}${p}`

async function getJSON(u:string){ const r = await fetch(u); const t= await r.text(); const j=t?JSON.parse(t):{}; if(!r.ok) throw new Error(`HTTP ${r.status}`); return j }
async function postJSON(u:string,b?:any){ const r= await fetch(u,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(b||{})}); const t= await r.text(); const j=t?JSON.parse(t):{}; if(!r.ok) throw new Error(`HTTP ${r.status}`); return j }

export default function App(){
  const [list,setList]=useState<Appt[]>([])
  const [form,setForm]=useState({name:'',phone:'',address:'',service:'Leak Repair',date:'',time:'',duration:'60'})
  const [tab,setTab]=useState<'schedule'|'payments'|'customers'>('schedule')
  const today=useMemo(()=>new Date().toLocaleDateString(),[])

  const refresh = async()=>{
    try{
      const d:any = await getJSON(API('/api/appointments'))
      setList(Array.isArray(d?.appointments)? d.appointments: [])
    }catch{ setList([]) }
  }

  useEffect(()=>{ refresh() },[])

  async function addAppt(e:React.FormEvent){
    e.preventDefault()
    const dateTime=toIsoLocal(form.date,form.time)
    if(!form.name||!form.phone||!dateTime) return
    try{
      await postJSON(API('/api/appointments'), {
        name:form.name, phone:form.phone, address:form.address,
        serviceType:form.service, dateTime, duration: parseInt(form.duration||'60',10)||60, addToCalendar:true
      })
      setForm({name:'',phone:'',address:'',service:'Leak Repair',date:'',time:'',duration:'60'})
      refresh()
    }catch{}
  }

  function apptsToRadar(appts:Appt[]){
    const now = new Date();
    const start = new Date(now); start.setHours(0,0,0,0);
    const end = new Date(now); end.setHours(23,59,59,999);
    const todays = appts.filter(a=>{ const d=new Date(a.dateTime); return d>=start && d<=end })
      .sort((a,b)=> new Date(a.dateTime).getTime() - new Date(b.dateTime).getTime());
    return todays.map((a)=>{
      const d=new Date(a.dateTime);
      const minutes = d.getHours()*60 + d.getMinutes();
      const angle = (minutes/1440)*2*Math.PI;
      const minutesDiff = (d.getTime()-now.getTime())/60000;
      let r = 0.15 + Math.max(0, Math.min(1, (minutesDiff+240)/720)) * 0.7;
      const cx=50, cy=50;
      const left = cx + Math.cos(angle)*r*45;
      const top  = cy + Math.sin(angle)*r*45;
      return { left: `${left}%`, top: `${top}%`, done: a.status==='completed' };
    });
  }

  function Card({a}:{a:Appt}){
    const start = async()=>{ try{ await postJSON(API(`/api/appointments/${a.id}/start`)); refresh(); }catch{} }
    const stop  = async()=>{ try{ await postJSON(API(`/api/appointments/${a.id}/stop`)); refresh(); }catch{} }
    return (
      <div className="hud-card">
        <div className="hud-card__head">
          <div className="hud-title">{a.customer?.name||'Customer'}</div>
          <span className={`hud-chip ${a.status}`}>{a.status.replace('_',' ')}</span>
        </div>
        <div className="hud-sub">{a.serviceType}</div>
        {a.location && <div className="hud-sub small">{a.location}</div>}
        <div className="hud-actions">
          <button className="hud-btn hud-btn--primary" onClick={start}>Start</button>
          <button className="hud-btn" onClick={stop}>Stop</button>
        </div>
      </div>
    )
  }

  const radarItems = apptsToRadar(list)

  return (
    <div className="hud-root">
      <StyleHUD />
      <header className="hud-card hud-header">
        <div>
          <div className="hud-kicker">TECH HUD</div>
          <h1 className="hud-heading">Virgil's Plumbing — Technician HUD</h1>
          <div className="hud-sub small">Today: {today}</div>
        </div>
        <nav className="hud-tabs">
          <button className={`hud-tab ${tab==='schedule'?'is-active':''}`} onClick={()=>setTab('schedule')}>SCHEDULE</button>
          <button className={`hud-tab ${tab==='payments'?'is-active':''}`} onClick={()=>setTab('payments')}>PAYMENTS</button>
          <button className={`hud-tab ${tab==='customers'?'is-active':''}`} onClick={()=>setTab('customers')}>CUSTOMERS</button>
        </nav>
      </header>

      <section className="hud-grid">
        <div className="hud-card">
          <div className="hud-card__head">
            <div className="hud-title">CREATE APPOINTMENT</div>
            <div className="hud-sub small">{list.length} jobs</div>
          </div>
          <form onSubmit={addAppt} className="hud-form">
            <input className="hud-input" placeholder="Customer name" value={form.name} onChange={e=>setForm({...form,name:e.target.value})}/>
            <input className="hud-input" placeholder="Phone" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})}/>
            <input className="hud-input hud-span-2" placeholder="Address" value={form.address} onChange={e=>setForm({...form,address:e.target.value})}/>
            <select className="hud-input" value={form.service} onChange={e=>setForm({...form,service:e.target.value})}>
              <option>Leak Repair</option>
              <option>Drain Cleaning</option>
              <option>Water Heater</option>
            </select>
            <input className="hud-input" type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})}/>
            <input className="hud-input" type="time" value={form.time} onChange={e=>setForm({...form,time:e.target.value})}/>
            <div className="hud-actions hud-span-2 end">
              <button className="hud-btn hud-btn--primary" type="submit">Create</button>
            </div>
          </form>
        </div>

        <aside className="hud-card">
          <div className="hud-title">RADAR</div>
          <div className="radar-wrap"><Radar items={radarItems}/></div>
        </aside>
      </section>

      <section className="hud-card">
        <div className="hud-card__head"><div className="hud-title">UPCOMING</div></div>
        <div className="hud-cards">
          {list.map(a => <Card key={a.id} a={a} />)}
        </div>
      </section>
    </div>
  )
}

function Radar({items}:{items:{left:string,top:string,done?:boolean}[]}){
  return (
    <div className="radar">
      <div className="r-grid"/>
      <div className="r-sweep"/>
      {items.map((b,i)=> (
        <div key={i} className={`r-blip${b.done?' done':''}`} style={{left:b.left, top:b.top}}/>
      ))}
    </div>
  )
}

function StyleHUD(){
  return (
    <style>{`
      :root{ --bg:#070b16; --panel:#0a1226; --ink:#dff6ff; --ink-dim:#8fc6ff }
      *{box-sizing:border-box}
      body{margin:0;background:radial-gradient(120% 140% at 20% 0%, rgba(65,217,255,.06) 0%, rgba(10,18,38,0.9) 40%, var(--bg) 65%), var(--bg); color:var(--ink)}
      .hud-root{min-height:100vh;display:grid;gap:16px;padding:16px;background-image:repeating-linear-gradient(180deg, rgba(79,164,255,.05) 0 1px, transparent 1px 3px);}
      .hud-card{position:relative;padding:16px;border:1px solid rgba(65,217,255,.25);border-radius:14px;background:
        linear-gradient(180deg, rgba(17,39,84,.85), rgba(10,18,38,.96)),
        repeating-linear-gradient(45deg, rgba(65,217,255,.06) 0 6px, transparent 6px 12px);
        box-shadow:0 10px 30px rgba(0,0,0,.45), 0 0 24px rgba(65,217,255,.15);}
      .hud-header{display:flex;justify-content:space-between;align-items:center}
      .hud-heading{margin:0;font-size:26px;text-shadow:0 0 16px rgba(65,217,255,.35);font-weight:900;letter-spacing:1.2px;text-transform:uppercase}
      .hud-kicker{font-size:11px;letter-spacing:2px;color:var(--ink-dim)}
      .hud-title{font-weight:900;letter-spacing:1px;text-transform:uppercase}
      .hud-sub{color:var(--ink-dim)}
      .hud-sub.small{font-size:12px}
      .hud-tabs{display:flex;gap:10px}
      .hud-tab{cursor:pointer;border:none;color:var(--ink-dim);padding:10px 14px;font-weight:800;background:linear-gradient(180deg, rgba(65,217,255,.18), rgba(79,70,229,.12)); border:1px solid rgba(65,217,255,.35); border-radius:10px;}
      .hud-tab.is-active{color:var(--ink); border-color:rgba(65,217,255,.65)}
      .hud-grid{display:grid;gap:16px;grid-template-columns:1.1fr 1fr}
      .hud-form{display:grid;gap:10px;grid-template-columns:1fr 1fr}
      .hud-span-2{grid-column:1 / -1}
      .hud-input{background:
        linear-gradient(180deg, rgba(15,47,86,.8), rgba(10,18,38,.95)),
        repeating-linear-gradient(0deg, rgba(65,217,255,.06) 0 2px, transparent 2px 4px);
        border:1px solid rgba(65,217,255,.35);border-radius:12px;padding:12px 14px;color:var(--ink);}
      .hud-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:8px}
      .hud-actions.end{justify-content:flex-end}
      .hud-btn{border:1px solid rgba(65,217,255,.45);color:var(--ink);background:linear-gradient(180deg, rgba(65,217,255,.18), rgba(79,70,229,.12)); padding:10px 14px; border-radius:12px; font-weight:800;}
      .hud-btn--primary{border-color:rgba(65,217,255,.75)}
      .hud-chip{padding:4px 10px;border-radius:999px;font-size:12px;color:var(--ink);border:1px solid rgba(65,217,255,.45);background:
        linear-gradient(180deg, rgba(65,217,255,.18), rgba(79,70,229,.12));}
      .hud-cards{display:grid;gap:12px;grid-template-columns:repeat(auto-fill, minmax(280px,1fr))}

      .radar-wrap{display:grid;place-items:center;margin:6px 0}
      .radar{position:relative;width:100%;max-width:260px;aspect-ratio:1;border-radius:50%;
        background: radial-gradient(50% 50% at 50% 50%, rgba(10,18,38,0) 0%, rgba(10,18,38,0) 60%, rgba(10,18,38,.6) 100%),
                    radial-gradient(50% 50% at 50% 50%, rgba(65,217,255,.12) 0%, rgba(65,217,255,.06) 60%, rgba(65,217,255,.02) 100%);
        border:1px solid rgba(65,217,255,.45);
        box-shadow: inset 0 0 24px rgba(65,217,255,.25), 0 0 24px rgba(65,217,255,.18);
        overflow:hidden;}
      .radar:before{content:'';position:absolute;inset:0;border-radius:50%;
        background:
          repeating-radial-gradient(circle at 50% 50%, rgba(65,217,255,.22) 0 1px, transparent 1px 22px),
          linear-gradient(0deg, rgba(65,217,255,.18), rgba(65,217,255,.18)) 50%/1px 100% no-repeat,
          linear-gradient(90deg, rgba(65,217,255,.18), rgba(65,217,255,.18)) 50%/100% 1px no-repeat;
        mix-blend-mode:screen;}
      .r-grid{position:absolute;inset:0;opacity:.25;background:
        radial-gradient(350px 350px at 50% 50%, rgba(79,164,255,.06), transparent 60%),
        repeating-linear-gradient(0deg, rgba(79,164,255,.06) 0 2px, transparent 2px 4px);pointer-events:none;}
      .r-sweep{position:absolute;inset:-10%;border-radius:50%;
        background: conic-gradient(from 0deg, rgba(65,217,255,0) 0%, rgba(65,217,255,.28) 12%, rgba(65,217,255,0) 30%);
        filter: drop-shadow(0 0 12px rgba(65,217,255,.35));
        animation: spin 4.5s linear infinite;
        mix-blend-mode:screen;}
      @keyframes spin{from{transform:rotate(0)}to{transform:rotate(360deg)}}
      .r-blip{position:absolute;width:10px;height:10px;border-radius:50%;
        background: radial-gradient(circle, rgba(223,246,255,1) 0 30%, rgba(65,217,255,.9) 30% 60%, rgba(65,217,255,0) 60%);
        box-shadow:0 0 10px rgba(65,217,255,.9), 0 0 18px rgba(65,217,255,.6);
        animation: ping 2.4s ease-out infinite;}
      .r-blip.done{background: radial-gradient(circle, #eaffea 0 30%, #22c55e 30% 60%, rgba(34,197,94,0) 60%);
        box-shadow:0 0 10px rgba(34,197,94,.9), 0 0 18px rgba(34,197,94,.6); animation:none;}
      @keyframes ping{0%{transform:scale(.6);opacity:.85} 60%{transform:scale(1);opacity:.6} 100%{transform:scale(1.8);opacity:0}}
    `}</style>
  )
}