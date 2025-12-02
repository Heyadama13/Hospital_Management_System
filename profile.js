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
    // placeholder avatar (SVG data URL) when no profile image exists
    const placeholder = 'data:image/svg+xml;utf8,' + encodeURIComponent(
      '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">'+
      '<rect width="100%" height="100%" fill="%23f1f5ff"/>'+
      '<g transform="translate(60,60)">'+
      '<circle r="36" fill="%233b82f6" opacity="0.12" />'+
      '<path d="M0-18a18 18 0 1 0 0 36 18 18 0 0 0 0-36z" fill="%23084fd6" opacity="0.15" />'+
      '<circle r="22" fill="%23084fd6" opacity="0.08" />'+
      '<text x="0" y="8" font-size="42" text-anchor="middle" fill="%23084fd6" font-family="Arial" opacity="0.9">👤</text>'+
      '</g></svg>'
    );
    if(profile.image){ preview.src = profile.image; } else { preview.src = placeholder; }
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
    nextBtn.addEventListener('click', ()=>{
      const user = JSON.parse(localStorage.getItem('user')||'null') || {};
      const role = (user && user.role) ? user.role : 'staff';
      // show loader then redirect
      try{ document.querySelector('.loader-overlay').classList.add('active'); }catch(e){}
      setTimeout(()=>{
        location.href = `dashboard-${role}.html`;
      }, 600);
    });
  }
});
