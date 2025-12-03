// dashboard.js - shared small helper to render user info and appointments
document.addEventListener('DOMContentLoaded', async ()=>{
  const user = JSON.parse(localStorage.getItem('user')||'null') || null;
  const token = localStorage.getItem('token');

  // render welcome name if element exists
  const welcome = document.querySelector('.js-welcome');
  if(welcome){ welcome.textContent = (user && (user.name || user.email)) || 'User'; }

  async function fetchAppointments(){
    try{
      const headers = token ? { 'Authorization': 'Bearer '+token } : {};
      const res = await fetch('/api/appointments', { headers });
      if(!res.ok) return null;
      const rows = await res.json();
      return rows;
    }catch(e){ console.warn('Could not fetch appointments', e); return null; }
  }

  async function loadAppointments(container){
    if(!container) return;
    container.innerHTML = '<div class="service-card">Loading appointments…</div>';
    const rows = await fetchAppointments();
    container.innerHTML = '';
    if(!rows){
      // network/server error: try local fallback or show message
      const local = JSON.parse(localStorage.getItem('appointments')||'null') || [];
      if(local.length===0){
        const el = document.createElement('div'); el.className='service-card';
        el.innerHTML = '<h3>Appointments unavailable</h3><p>Could not load appointments from the server. Try again later.</p><p><a class="btn btn-primary" href="appointments.html">Book an appointment</a></p>';
        container.appendChild(el);
        return;
      }
      rows = local;
    }

    // Filter appointments based on user role/email. Admins see all.
    let my = [];
    if(Array.isArray(rows)){
      if(user && user.role === 'admin'){
        my = rows;
      } else if(user && user.email){
        my = rows.filter(r => (r.email||'').toLowerCase() === (user.email||'').toLowerCase());
      } else {
        my = rows;
      }
    }

    if(!Array.isArray(my) || my.length === 0){
      const el = document.createElement('div'); el.className='service-card';
      el.innerHTML = '<h3>No appointments yet</h3><p>You have no appointments recorded.</p><p><a class="btn btn-primary" href="appointments.html">Book an appointment</a></p>';
      container.appendChild(el);
      return;
    }
    const list = document.createElement('div'); list.className='appointments-list';
    my.forEach(a=>{
      const item = document.createElement('article'); item.className='appointment';
      const title = document.createElement('h4'); title.textContent = a.patient_name || a.email || 'Appointment';
      const meta = document.createElement('div'); meta.className='meta';
      meta.textContent = `${a.department||'General'} — ${a.date||''} ${a.time||''}`;
      const note = document.createElement('p'); note.textContent = a.notes || a.message || '';
      item.appendChild(title); item.appendChild(meta); if(note.textContent) item.appendChild(note);
      list.appendChild(item);
    });
    container.appendChild(list);
  }

  // wire buttons
  document.querySelectorAll('.btn-view-appointments').forEach(btn => {
    btn.addEventListener('click', (e)=>{
      e.preventDefault();
      const container = document.getElementById('appointmentsContainer');
      if(container){ loadAppointments(container); container.scrollIntoView({behavior:'smooth'}); }
    });
  });

  // Render dashboard stats and sparkline chart if present
  (async function renderDashboard(){
    // gather basic counts
    let appointments = null; try{ appointments = await fetchAppointments(); }catch(e){appointments=null}
    let users = null; try{ const r=await fetch('/api/users'); if(r.ok) users=await r.json(); }catch(e){users=null}
    let patients = null; try{ const r=await fetch('/api/patients'); if(r.ok) patients=await r.json(); }catch(e){patients=null}

    // populate some stat tiles if present
    try{
      const elNewPatients = document.getElementById('stat-new-patients'); if(elNewPatients) elNewPatients.textContent = (patients && patients.length) ? String(patients.length) : '0';
      const elMyAppts = document.getElementById('stat-my-appointments'); if(elMyAppts){
        const myCount = (appointments && Array.isArray(appointments) && user && user.email) ? appointments.filter(a=> (a.email||'').toLowerCase() === (user.email||'').toLowerCase()).length : (appointments? appointments.length:0);
        elMyAppts.textContent = String(myCount);
      }
      const elTasks = document.getElementById('stat-tasks'); if(elTasks) elTasks.textContent = '—';
      const elPatients = document.getElementById('stat-patients'); if(elPatients) elPatients.textContent = (patients && patients.length)? String(patients.length): '—';
      const elTotalUsers = document.getElementById('stat-total-users'); if(elTotalUsers) elTotalUsers.textContent = (users && users.length)? String(users.length): '—';
      const elOpenAppts = document.getElementById('stat-open-appointments'); if(elOpenAppts) elOpenAppts.textContent = (appointments && appointments.length)? String(appointments.length): '0';
    }catch(e){/* ignore */}

    // render sparkline from appointment dates (fallback to random)
    const svg = document.getElementById('sparkline');
    if(svg){
      let points = [];
      if(Array.isArray(appointments) && appointments.length){
        // bucket counts by day (last 10 days)
        const counts = {};
        const now = new Date();
        for(let i=9;i>=0;i--){ const d = new Date(now); d.setDate(now.getDate()-i); counts[d.toDateString()] = 0; }
        appointments.forEach(a=>{
          const d = a.date ? new Date(a.date) : (a.created_at ? new Date(a.created_at) : null);
          if(d){ const key = d.toDateString(); if(key in counts) counts[key]++; }
        });
        points = Object.keys(counts).map(k=>counts[k]);
      } else {
        // fallback synthetic data
        points = Array.from({length:10}, ()=>Math.round(Math.random()*6));
      }

      // normalize to svg coordinates
      const w = 600, h = 140, pad = 8;
      const max = Math.max(...points,1);
      const step = (w-2*pad)/(points.length-1);
      const coords = points.map((v,i)=>`${pad + i*step},${h - pad - ((v/max)*(h-2*pad))}`);
      const poly = coords.join(' ');
      svg.innerHTML = `<polyline fill='none' stroke='${getComputedStyle(document.documentElement).getPropertyValue('--blue') || '#0b66ff'}' stroke-width='3' points='${poly}' stroke-linecap='round' stroke-linejoin='round' />`;
    }
  })();

});
