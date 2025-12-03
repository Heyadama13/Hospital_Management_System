// Reusable users widget: load users into a grid container by id.
async function loadUsersTo(containerId){
  const grid = document.getElementById(containerId);
  if(!grid) return;
  grid.innerHTML = '';
  // Try protected server endpoint first (requires admin JWT)
  try{
    const token = localStorage.getItem('token');
    if (token) {
      const r = await fetch('/api/users', { headers: { 'Authorization': 'Bearer ' + token } });
      if (r.ok) {
        const users = await r.json();
        users.forEach(u=>{ grid.appendChild(renderUserCard(u)); });
        updateStatsCount && updateStatsCount('stat-total-users', users.length);
        return;
      }
    }
  }catch(e){ console.warn('Server users fetch failed, falling back to local', e); }

  // Fallback to local demo users file
  try{
    const res = await fetch('data/users.json');
    const users = await res.json();
    users.forEach(u=>{ grid.appendChild(renderUserCard(u)); });
    updateStatsCount && updateStatsCount('stat-total-users', users.length);
  }catch(e){console.error(e);} 
}

function renderUserCard(u){
  const div = document.createElement('div'); div.className='user-card';
  const avatar = document.createElement('div'); avatar.className='user-avatar';
  avatar.innerHTML = '<svg viewBox="0 0 24 24" width="28" height="28" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M20 21v-2a4 4 0 0 0-3-3.87" stroke-linecap="round" stroke-linejoin="round"></path><path d="M4 21v-2a4 4 0 0 1 3-3.87" stroke-linecap="round" stroke-linejoin="round"></path><circle cx="12" cy="7" r="4" stroke-linecap="round" stroke-linejoin="round"></circle></svg>';
  const body = document.createElement('div'); body.className='user-body';
  body.innerHTML = `<h4>${escapeHtml(u.name||u.email||'User')}</h4><p>${escapeHtml(u.email||'')}</p><p class="muted">${escapeHtml(u.role||'staff')}</p>`;
  const actions = document.createElement('div'); actions.style.marginLeft='auto';
  const btn = document.createElement('a'); btn.className='btn btn-secondary'; btn.href='#'; btn.textContent='View'; btn.addEventListener('click',(e)=>{e.preventDefault();
    const email = encodeURIComponent(u.email||u.name||'');
    if(email) window.location.href = 'profile.html?u='+email; else alert('Profile view: '+(u.email||u.name));
  });
  actions.appendChild(btn);
  div.appendChild(avatar); div.appendChild(body); div.appendChild(actions);
  return div;
}

function escapeHtml(s){
  return String(s||'').replace(/[&<>"']/g, function(c){ return ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]); });
}

// Helper to optionally update a numeric stat by id
function updateStatsCount(statId, value){
  try{ const el = document.getElementById(statId); if(el) el.textContent = String(value); }catch(e){}
}

// Auto-init if a container named 'usersGrid' exists on the page
document.addEventListener('DOMContentLoaded', ()=>{ if(document.getElementById('usersGrid')) loadUsersTo('usersGrid'); });
