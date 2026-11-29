import React, { useMemo, useState } from 'react';
import {
  Activity, AlertTriangle, Bell, CheckCircle2, ChevronRight,
  Clock3, Download, Droplets, HardHat, LayoutDashboard, LogOut, Radio, Search,
  ShieldCheck, Thermometer, Users, Wifi, WifiOff
} from 'lucide-react';
import {
  Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis
} from 'recharts';
import './admin-dashboard.css';

function formatTime(value) {
  if (!value) return 'No contact yet';
  return new Date(value).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' });
}

function titleCase(value = '') {
  return value.replaceAll('_', ' ').replace(/\\b\\w/g, letter => letter.toUpperCase());
}

export default function AdminDashboard({ profile, session, workers, devices, readings, alerts, hydrationEvents = [], onExportReadings, onAcknowledge, onSignOut }) {
  const [page, setPage] = useState('Overview');
  const [search, setSearch] = useState('');
  const [busyAlert, setBusyAlert] = useState(null);
  const [exporting, setExporting] = useState(false);
  const [exportStatus, setExportStatus] = useState('');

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

  // Build the graph from actual Supabase readings, oldest to newest.
  const temperatureData = useMemo(() => [...readings]
    .filter(reading => reading.ambient_temp_c !== null && reading.ambient_temp_c !== undefined)
    .sort((a, b) => new Date(a.recorded_at) - new Date(b.recorded_at))
    .slice(-36)
    .map(reading => ({
      time: new Date(reading.recorded_at).toLocaleTimeString('en-IN', {
        hour: '2-digit',
        minute: '2-digit'
      }),
      temperature: Number(reading.ambient_temp_c),
      recordedAt: reading.recorded_at
    })), [readings]);

  async function exportReadings() {
    if (!onExportReadings || exporting) return;

    setExporting(true);
    setExportStatus('');

    try {
      const allReadings = await onExportReadings();
      if (!allReadings.length) {
        setExportStatus('There are no readings to export yet.');
        return;
      }

      const workerById = new Map(workers.map(worker => [worker.id, worker]));
      const deviceById = new Map(devices.map(device => [device.id, device]));
      const cell = (value, protectFormula = false) => {
        let text = value === null || value === undefined ? '' : String(value);
        if (protectFormula && /^[=+\-@\t\r]/.test(text)) text = "'" + text;
        return `"${text.replace(/"/g, '""')}"`;
      };

      const headers = [
        'Recorded At (ISO 8601)',
        'Recorded At (India time)',
        'Worker Name',
        'Worker Code',
        'Device Code',
        'Ambient Temperature (°C)',
        'Relative Humidity (%)'
      ];

      const rows = allReadings.map(reading => {
        const worker = workerById.get(reading.worker_id);
        const device = deviceById.get(reading.device_id);
        const date = reading.recorded_at ? new Date(reading.recorded_at) : null;
        return [
          cell(date && !Number.isNaN(date.getTime()) ? date.toISOString() : ''),
          cell(date && !Number.isNaN(date.getTime()) ? date.toLocaleString('en-IN') : ''),
          cell(worker?.full_name || reading.worker_id || '', true),
          cell(worker?.worker_code || '', true),
          cell(device?.device_code || reading.device_id || '', true),
          cell(reading.ambient_temp_c),
          cell(reading.relative_humidity)
        ];
      });

      const csv = '\uFEFF' + [headers.map(value => cell(value, true)).join(','), ...rows.map(row => row.join(','))].join('\r\n');
      const blob = new Blob([csv], { type: 'text/csv;charset=utf-8;' });
      const url = window.URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `workercare-readings-${new Date().toISOString().slice(0, 10)}.csv`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      window.setTimeout(() => window.URL.revokeObjectURL(url), 1000);

      setExportStatus(`Exported ${allReadings.length.toLocaleString('en-IN')} readings to CSV.`);
    } catch (error) {
      setExportStatus(error?.message || 'Could not export readings. Please try again.');
    } finally {
      setExporting(false);
    }
  }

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
            <section className="ad-panel ad-chart-panel">
              <div className="ad-panel-head">
                <div>
                  <h2>Temperature trend</h2>
                  <p>Ambient temperature from your connected ESP32 · Latest 36 readings</p>
                </div>
                <div className="ad-chart-actions">
                  <button type="button" className="ad-export-button" onClick={exportReadings} disabled={exporting || !onExportReadings}>
                    <Download size={15}/>{exporting ? 'Exporting…' : 'Export readings'}
                  </button>
                  <span className="ad-chart-unit"><Thermometer size={15}/> °C</span>
                </div>
              </div>
              {exportStatus && <p className="ad-export-status" role="status">{exportStatus}</p>}
              {temperatureData.length ? (
                <div className="ad-temperature-chart">
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={temperatureData} margin={{ top: 10, right: 12, left: -16, bottom: 2 }}>
                      <defs>
                        <linearGradient id="adTemperatureFill" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="#d9944d" stopOpacity={0.25}/>
                          <stop offset="95%" stopColor="#d9944d" stopOpacity={0.02}/>
                        </linearGradient>
                      </defs>
                      <CartesianGrid stroke="#edf0f4" strokeDasharray="3 5" vertical={false}/>
                      <XAxis dataKey="time" tick={{ fontSize: 10, fill: '#8995a4' }} axisLine={false} tickLine={false} minTickGap={24}/>
                      <YAxis domain={['auto', 'auto']} tick={{ fontSize: 10, fill: '#8995a4' }} axisLine={false} tickLine={false} tickFormatter={value => `${value}°`}/>
                      <Tooltip
                        labelFormatter={(label, payload) => payload?.[0]?.payload?.recordedAt ? new Date(payload[0].payload.recordedAt).toLocaleString('en-IN', { dateStyle: 'medium', timeStyle: 'short' }) : label}
                        formatter={value => [`${value.toFixed(1)} °C`, 'Temperature']}
                        contentStyle={{ border: '1px solid #e8edf2', borderRadius: 9, fontSize: 11 }}
                      />
                      <Area type="monotone" dataKey="temperature" stroke="#d9944d" strokeWidth={2.5} fill="url(#adTemperatureFill)" activeDot={{ r: 4 }} />
                    </AreaChart>
                  </ResponsiveContainer>
                </div>
              ) : (
                <div className="ad-empty ad-chart-empty"><Thermometer/><b>No temperature readings yet</b><span>New readings from the ESP32 will appear here automatically.</span></div>
              )}
            </section>
            <section className="ad-panel ad-hydration-panel">
              <div className="ad-panel-head">
                <div>
                  <h2>Hydration break</h2>
                  <p>Wearable reminder schedule and device-confirmed reminder history</p>
                </div>
                <span className="ad-hydration-interval"><Droplets size={15}/> Every 2 minutes</span>
              </div>
              <div className="ad-hydration-body">
                <div className="ad-hydration-summary">
                  <span className="ad-hydration-icon"><Droplets size={22}/></span>
                  <div>
                    <b>2-minute prototype reminder</b>
                    <small>ESP32 blinks its status LED and records each reminder in Supabase</small>
                  </div>
                </div>
                <div className="ad-hydration-history">
                  <b>Recent reminders</b>
                  {hydrationEvents.length ? hydrationEvents.slice(0, 5).map(event => (
                    <div className="ad-hydration-event" key={event.id}>
                      <span><Droplets size={14}/></span>
                      <div>
                        <b>{event.description || 'Hydration break reminder'}</b>
                        <small>{formatTime(event.created_at)}</small>
                      </div>
                    </div>
                  )) : (
                    <div className="ad-hydration-empty">No reminders recorded yet. The first record appears after the ESP32 firmware is updated and the 2-minute timer fires.</div>
                  )}
                </div>
              </div>
            </section>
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
