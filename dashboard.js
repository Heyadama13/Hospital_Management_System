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

});
