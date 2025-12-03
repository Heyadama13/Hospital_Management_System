// profile.js - client-side demo profile editor (stores profile in localStorage)
document.addEventListener('DOMContentLoaded', ()=>{
  const profileForm = document.getElementById('profileForm');
  const inputImage = document.getElementById('profileImageInput');
  const preview = document.getElementById('profileImagePreview');
  const logoutBtn = document.getElementById('logoutBtn');

  function loadProfile(){
    let user = null;
    try{ user = JSON.parse(localStorage.getItem('user')||'null'); }catch(e){user=null}
    const profile = JSON.parse(localStorage.getItem('profile')||'null') || {};
    if(user){
      document.getElementById('profileName').value = profile.name || user.name || '';
      document.getElementById('profileEmail').value = profile.email || user.email || '';
      document.getElementById('profilePhone').value = profile.phone || profile.phone || '';
      document.getElementById('profileBio').value = profile.bio || '';
    }
    // placeholder avatar (base64-encoded SVG) when no profile image exists -- avoids emoji/color issues
    const svg = `<?xml version="1.0" encoding="UTF-8"?>
      <svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 120 120'>
        <rect width='120' height='120' fill='#f1f5ff'/>
        <circle cx='60' cy='40' r='28' fill='#0b66ff'/>
        <circle cx='60' cy='40' r='14' fill='#ffffff'/>
        <path d='M30 96c0-18 24-26 30-26s30 8 30 26H30z' fill='#0b66ff'/>
        <path d='M36 94c0-14 18-20 24-20s24 6 24 20H36z' fill='#ffffff'/>
      </svg>`;
    const base64 = btoa(unescape(encodeURIComponent(svg)));
    const placeholder = 'data:image/svg+xml;base64,' + base64;
    // If stored profile image is an SVG data URI, some browsers render emoji/color incorrectly.
    // Prefer our safe base64 SVG placeholder unless the stored image is a raster (png/jpg) or explicitly provided.
    if (profile.image && !profile.image.startsWith('data:image/svg')) {
      preview.src = profile.image;
    } else {
      preview.src = placeholder;
    }
  }

  loadProfile();

  inputImage.addEventListener('change', (e)=>{
    const file = e.target.files && e.target.files[0];
    if(!file) return;
    const reader = new FileReader();
    reader.onload = ()=>{
      preview.src = reader.result;
      // save immediately to profile storage
      const profile = JSON.parse(localStorage.getItem('profile')||'null') || {};
      profile.image = reader.result;
      localStorage.setItem('profile', JSON.stringify(profile));
    };
    reader.readAsDataURL(file);
  });

  // Reset avatar button: clear stored image and restore placeholder
  const resetBtn = document.getElementById('resetAvatar');
  if (resetBtn){
    resetBtn.addEventListener('click', ()=>{
      const profile = JSON.parse(localStorage.getItem('profile')||'null') || {};
      delete profile.image;
      localStorage.setItem('profile', JSON.stringify(profile));
      // reload placeholder
      loadProfile();
    });
  }

  profileForm.addEventListener('submit', (e)=>{
    e.preventDefault();
    const profile = JSON.parse(localStorage.getItem('profile')||'null') || {};
    profile.name = document.getElementById('profileName').value.trim();
    profile.email = document.getElementById('profileEmail').value.trim();
    profile.phone = document.getElementById('profilePhone').value.trim();
    profile.bio = document.getElementById('profileBio').value.trim();
    // merge into localStorage user as demo convenience
    try{
      const user = JSON.parse(localStorage.getItem('user')||'null') || {};
      user.name = profile.name; if(profile.email) user.email = profile.email;
      localStorage.setItem('user', JSON.stringify(user));
    }catch(e){}
    localStorage.setItem('profile', JSON.stringify(profile));
    alert('Profile saved locally. For production, this would be saved on the server.');
  });

  logoutBtn.addEventListener('click', ()=>{
    localStorage.removeItem('user'); localStorage.removeItem('token');
    location.href = 'index.html';
  });
  // Next button: go to dashboard based on role
  const nextBtn = document.getElementById('nextBtn');
  if(nextBtn){
    // If user role is 'patient', hide the dashboard button (patients shouldn't go to staff dashboards)
    (function(){
      const user = JSON.parse(localStorage.getItem('user')||'null') || {};
      const role = (user && user.role) ? user.role : 'staff';
      if(role === 'patient'){
        // hide the button visually and from assistive tech
        nextBtn.style.display = 'none';
        nextBtn.setAttribute('aria-hidden','true');
        return;
      }
      // otherwise wire the click to go to role-specific dashboard
      nextBtn.addEventListener('click', ()=>{
        // show loader then redirect
        try{ document.querySelector('.loader-overlay').classList.add('active'); }catch(e){}
        setTimeout(()=>{
          location.href = `dashboard-${role}.html`;
        }, 600);
      });
    })();
  }
});
