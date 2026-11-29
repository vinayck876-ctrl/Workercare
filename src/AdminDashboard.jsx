import React, { useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, Bell, CheckCircle2, ChevronRight,
  Clock3, HardHat, LayoutDashboard, LogOut, Radio, Search,
  ShieldCheck, Thermometer, Users, Wifi, WifiOff
} from 'lucide-react';
import './admin-dashboard.css';

function formatTime(value) {
  if (!value) return 'No contact yet';
  return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function titleCase(value = '') {
  return value.replaceAll('_', ' ').replace(/\\b\\w/g, letter => letter.toUpperCase());
}

export default function AdminDashboard({ profile, session, workers, devices, readings, alerts, onAcknowledge, onSignOut }) {
  const [page, setPage] = useState('Overview');
  const [search, setSearch] = useState('');
  const [busyAlert, setBusyAlert] = useState(null);

  const latestByWorker = useMemo(() => {
    const map = new Map();
    [...readings].sort((a, b) => new Date(b.recorded_at) - new Date(a.recorded_at))
      .forEach(reading => { if (!map.has(reading.worker_id)) map.set(reading.worker_id, reading); });
    return map;
  }, [readings]);

  const filteredWorkers = workers.filter(worker =>
    [worker.full_name, worker.worker_code, worker.worker_type, worker.sites?.name]
      .join(' ').toLowerCase().includes(search.toLowerCase())
  );
  const onlineDevices = devices.filter(device =>
    device.is_enabled && device.last_seen_at &&
    Date.now() - new Date(device.last_seen_at).getTime() < 120000
  );
  const openAlerts = alerts.filter(alert => alert.status === 'open');

  async function acknowledge(alertId) {
    setBusyAlert(alertId);
    try { await onAcknowledge(alertId); }
    finally { setBusyAlert(null); }
  }

  const nav = [
    { label: 'Overview', icon: LayoutDashboard },
    { label: 'Workers', icon: Users },
    { label: 'Devices', icon: Radio },
    { label: 'Alerts & incidents', icon: Bell }
  ];

  return (
    <main className="ad-shell">
      <aside className="ad-sidebar">
        <div className="ad-brand"><span><ShieldCheck size={23}/></span><div><b>WorkerCare</b><small>ADMIN WORKSPACE</small></div></div>
        <div className="ad-nav-label">MANAGEMENT</div>
        <nav>{nav.map(({label, icon: Icon}) =>
          <button key={label} className={page === label ? 'active' : ''} onClick={() => { setPage(label); setSearch(''); }}>
            <Icon size={18}/><span>{label}</span>
            {label === 'Alerts & incidents' && openAlerts.length > 0 && <em>{openAlerts.length}</em>}
          </button>
        )}</nav>
        <div className="ad-sidebar-bottom">
          <div className="ad-profile"><span>{(profile?.display_name || session?.user?.email || 'A').slice(0,1).toUpperCase()}</span><div><b>{profile?.display_name || 'Administrator'}</b><small>System administrator</small></div></div>
          <button className="ad-signout" onClick={onSignOut}><LogOut size={17}/> Sign out</button>
        </div>
      </aside>

      <section className="ad-main">
        <header className="ad-topbar"><div><span>WorkerCare</span><ChevronRight size={14}/><b>{page}</b></div><span className="ad-connected"><i/> Supabase connected</span></header>
        <div className="ad-content">
          <div className="ad-heading"><div><span className="ad-eyebrow">ADMINISTRATION / LIVE OPERATIONS</span><h1>{page}</h1><p>Manage workers, connected safety devices and workplace incidents.</p></div><div className="ad-date">{new Date().toLocaleDateString('en-IN',{weekday:'short',day:'2-digit',month:'short',year:'numeric'})}</div></div>

          {page === 'Overview' && <>
            <div className="ad-stats">
              <article><span className="ad-stat-icon blue"><Users/></span><small>Active workers</small><strong>{workers.length}</strong><em>Registered worker records</em></article>
              <article><span className="ad-stat-icon violet"><Radio/></span><small>Devices online</small><strong>{onlineDevices.length}<i> / {devices.length}</i></strong><em>Contact within 2 minutes</em></article>
              <article><span className="ad-stat-icon amber"><AlertTriangle/></span><small>Open alerts</small><strong>{openAlerts.length}</strong><em>Require attention</em></article>
              <article><span className="ad-stat-icon green"><Activity/></span><small>Sensor readings</small><strong>{readings.length}</strong><em>Latest records loaded</em></article>
            </div>
            <div className="ad-panels">
              <section className="ad-panel"><div className="ad-panel-head"><div><h2>Worker status</h2><p>Latest sensor data for each active worker</p></div><button onClick={() => setPage('Workers')}>View workers <ChevronRight size={15}/></button></div>
                {workers.length ? <div className="ad-list">{workers.slice(0,5).map(worker => {
                  const reading = latestByWorker.get(worker.id);
                  const device = devices.find(item => item.worker_id === worker.id);
                  const online = device?.is_enabled && device.last_seen_at && Date.now() - new Date(device.last_seen_at).getTime() < 120000;
                  return <div className="ad-worker-row" key={worker.id}><span className="ad-worker-avatar">{worker.full_name.split(' ').map(x=>x[0]).slice(0,2).join('').toUpperCase()}</span><div className="ad-worker-name"><b>{worker.full_name}</b><small>{worker.worker_code} · {worker.sites?.name || 'No site assigned'}</small></div><div className="ad-reading"><Thermometer size={15}/>{reading?.ambient_temp_c ?? '—'}°C</div><div className="ad-reading"><Activity size={15}/>{reading?.relative_humidity ?? '—'}% RH</div><span className={online ? 'ad-status online' : 'ad-status offline'}>{online ? <Wifi size={13}/> : <WifiOff size={13}/>}{online ? 'Online' : 'Offline'}</span></div>;
                })}</div> : <div className="ad-empty"><Users/><b>No active workers yet</b><span>Create a worker record and assign a device to begin monitoring.</span></div>}
              </section>
              <section className="ad-panel"><div className="ad-panel-head"><div><h2>Recent alerts</h2><p>Latest incidents requiring review</p></div><button onClick={() => setPage('Alerts & incidents')}>View alerts <ChevronRight size={15}/></button></div>
                {alerts.length ? <div className="ad-alert-list">{alerts.slice(0,5).map(alert => <div className="ad-alert-row" key={alert.id}><span className={'ad-alert-mark '+alert.severity}><AlertTriangle size={16}/></span><div><b>{alert.title}</b><small>{alert.message || titleCase(alert.alert_type)} · {formatTime(alert.created_at)}</small></div><span className={'ad-status '+(alert.status === 'open' ? 'warning' : 'online')}>{titleCase(alert.status)}</span></div>)}</div> : <div className="ad-empty"><CheckCircle2/><b>No alerts recorded</b><span>New device alerts will appear here.</span></div>}
              </section>
            </div>
          </>}

          {page === 'Workers' && <section className="ad-panel ad-full"><div className="ad-panel-head"><div><h2>Worker directory</h2><p>{workers.length} active worker records from Supabase</p></div><label className="ad-search"><Search size={16}/><input value={search} onChange={e=>setSearch(e.target.value)} placeholder="Search workers..."/></label></div>
            <div className="ad-table-wrap"><table><thead><tr><th>WORKER</th><th>WORKER TYPE</th><th>WORK SITE</th><th>TEMPERATURE</th><th>HUMIDITY</th><th>DEVICE</th></tr></thead><tbody>{filteredWorkers.map(worker=>{const reading=latestByWorker.get(worker.id);const device=devices.find(item=>item.worker_id===worker.id);const online=device?.is_enabled&&device.last_seen_at&&Date.now()-new Date(device.last_seen_at).getTime()<120000;return <tr key={worker.id}><td><b>{worker.full_name}</b><small>{worker.worker_code}</small></td><td>{titleCase(worker.worker_type)}</td><td>{worker.sites?.name || '—'}</td><td>{reading?.ambient_temp_c ?? '—'} °C</td><td>{reading?.relative_humidity ?? '—'} %</td><td><span className={'ad-status '+(online?'online':'offline')}>{online?'Online':'Offline'}</span></td></tr>})}</tbody></table></div>
            {!filteredWorkers.length && <div className="ad-empty">No workers match your search.</div>}
          </section>}

          {page === 'Devices' && <section className="ad-panel ad-full"><div className="ad-panel-head"><div><h2>Connected devices</h2><p>Device inventory linked to registered workers</p></div></div>
            {devices.length ? <div className="ad-device-grid">{devices.map(device=>{const worker=workers.find(item=>item.id===device.worker_id);const online=device.is_enabled&&device.last_seen_at&&Date.now()-new Date(device.last_seen_at).getTime()<120000;return <article key={device.id}><span className="ad-device-icon"><Radio/></span><span className={'ad-status '+(online?'online':'offline')}>{online?'Online':'Offline'}</span><h3>{device.label || device.device_code}</h3><p>{device.device_code}</p><small>Assigned worker: {worker?.full_name || 'Unassigned'}</small><small>Last contact: {formatTime(device.last_seen_at)}</small></article>})}</div> : <div className="ad-empty"><Radio/><b>No devices registered</b><span>Register your ESP32 in the devices table and assign it to a worker.</span></div>}
          </section>}

          {page === 'Alerts & incidents' && <section className="ad-panel ad-full"><div className="ad-panel-head"><div><h2>Alerts & incidents</h2><p>Review and acknowledge real events received from WorkerCare devices</p></div><span className="ad-status warning">{openAlerts.length} open</span></div>
            {alerts.length ? <div className="ad-incident-list">{alerts.map(alert=>{const worker=workers.find(item=>item.id===alert.worker_id);return <article key={alert.id}><span className={'ad-alert-mark '+alert.severity}><AlertTriangle/></span><div className="ad-incident-copy"><b>{alert.title}</b><p>{worker?.full_name || 'Assigned worker'} · {alert.message || titleCase(alert.alert_type)}</p><small><Clock3 size={13}/> {formatTime(alert.created_at)}</small></div><span className={'ad-status '+(alert.status==='open'?'warning':'online')}>{titleCase(alert.status)}</span>{alert.status==='open'&&<button disabled={busyAlert===alert.id} onClick={()=>acknowledge(alert.id)}>{busyAlert===alert.id?'Saving…':'Acknowledge'}</button>}</article>})}</div> : <div className="ad-empty"><CheckCircle2/><b>No incidents recorded</b><span>Incoming SOS, fall and environmental alerts will appear here.</span></div>}
          </section>}
          <footer className="ad-footer">WorkerCare · Connected safety management · Data provided by your Supabase project</footer>
        </div>
      </section>
    </main>
  );
}
