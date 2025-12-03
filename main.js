// Main JS for small interactive behavior: mobile menu toggle
	document.addEventListener('DOMContentLoaded', function () {
	// create a global loader overlay element
	const _loader = document.createElement('div');
	_loader.className = 'loader-overlay';
	_loader.innerHTML = '<div style="text-align:center"><div class="loader" role="status" aria-label="Loading"></div><div class="loader-caption">Loading…</div></div>';
	document.body.appendChild(_loader);
	function showLoader(ms){ _loader.classList.add('active'); if(ms) setTimeout(()=>_loader.classList.remove('active'), ms); }
	function hideLoader(){ _loader.classList.remove('active'); }

	// Inject back/forward buttons into header left side
	(function addNavControls(){
		const navContainer = document.querySelector('.nav-container');
		if(!navContainer) return;
		let controls = navContainer.querySelector('.nav-controls');
		if(controls) return;
		controls = document.createElement('div');
		controls.className = 'nav-controls';
		controls.innerHTML = `
			<button id="btn-back" title="Back" aria-label="Back"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M15 18l-6-6 6-6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
			<button id="btn-forward" title="Forward" aria-label="Forward"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor"><path d="M9 6l6 6-6 6" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button>
		`;
		// insert before the brand link
		const brand = navContainer.querySelector('.brand');
		if(brand) navContainer.insertBefore(controls, brand);
		const btnBack = controls.querySelector('#btn-back');
		const btnForward = controls.querySelector('#btn-forward');
		btnBack.addEventListener('click', ()=>{ try{ history.back(); }catch(e){} });
		btnForward.addEventListener('click', ()=>{ try{ history.forward(); }catch(e){} });
	})();

	// If user already logged in and is on login/register page, send them to profile
	(function autoRedirectIfLoggedIn(){
		try{
			const user = JSON.parse(localStorage.getItem('user')||'null');
			const path = location.pathname.split('/').pop();
			// Allow admin users to access the register page to create new users.
			if (user && user.email && (path === 'login.html' || (path === 'register.html' && user.role !== 'admin') || path === '')) {
				showLoader(600);
				setTimeout(()=> location.href = 'profile.html', 600);
			}
		}catch(e){/* ignore */}
	})();

	const toggle = document.querySelector('.nav-toggle');
	const nav = document.getElementById('primary-navigation');

	if (!toggle || !nav) return;

	toggle.addEventListener('click', function () {
		const expanded = this.getAttribute('aria-expanded') === 'true' || false;
		this.setAttribute('aria-expanded', String(!expanded));
		nav.classList.toggle('open');
		this.classList.toggle('open');
	});

	// Generic AJAX form handler for forms with `data-api` attribute
	const ajaxForms = document.querySelectorAll('form[data-api]');

	ajaxForms.forEach(form => {
		form.addEventListener('submit', async (e) => {
			e.preventDefault();
			const url = form.getAttribute('data-api');
			const submitBtn = form.querySelector('button[type="submit"]');
			if (submitBtn) submitBtn.disabled = true;

			const formData = new FormData(form);
			const payload = {};
			for (const [k, v] of formData.entries()) payload[k] = v;

			try {
				const res = await fetch(url, {
					method: 'POST',
					headers: { 'Content-Type': 'application/json' },
					body: JSON.stringify(payload)
				});
				const data = await res.json().catch(()=>null);

				// If this was a login attempt, try to redirect to role dashboard.
				if (url && url.endsWith('/login')) {
					// Prefer server response if it includes user info
					let role = null;
					if (data && data.user && data.user.email) {
						// attempt to lookup role from static users.json by email
						try{
							const r = await fetch('data/users.json');
							const users = await r.json();
							const found = users.find(u=>u.email.toLowerCase()===data.user.email.toLowerCase());
							if(found) role = found.role;
						}catch(e){/* ignore */}
					}

					// If server didn't return role or server failed, try local users.json auth
					if (!role) {
						try{
							const r2 = await fetch('data/users.json');
							const users = await r2.json();
							const local = users.find(u=>u.email.toLowerCase()===String(payload.email).toLowerCase() && u.password===String(payload.password));
							if(local) role = local.role;
						}catch(e){/* ignore */}
					}

					if (role) {
						// If server returned a token, store it
						if (data && data.token) {
							try{ localStorage.setItem('token', data.token); }catch(e){}
						}
						// store a normalized user object so profile and nav work
						const userObj = (data && data.user) ? data.user : { email: payload.email, role };
						try{ localStorage.setItem('user', JSON.stringify(userObj)); }catch(e){}
						// show loader briefly then redirect to profile page so user can edit their info
						showLoader(700);
						setTimeout(()=> window.location.href = 'profile.html', 700);
						return;
					} else {
						alert('Login failed: invalid credentials or no matching local user.');
					}
					if (submitBtn) submitBtn.disabled = false;
					return;
				}

				// If this was a register attempt, try to auto-login the new user then redirect to profile
				if (url && url.endsWith('/register')) {
					// If server returned success, attempt to login using the same credentials
					try {
						const loginRes = await fetch('/api/login', {
							method: 'POST',
							headers: { 'Content-Type': 'application/json' },
							body: JSON.stringify({ email: payload.email, password: payload.password })
						});
						const loginData = await loginRes.json().catch(()=>null);
						if (loginRes.ok && loginData && loginData.user) {
							if (loginData.token) try{ localStorage.setItem('token', loginData.token); }catch(e){}
							try{ localStorage.setItem('user', JSON.stringify(loginData.user)); }catch(e){}
							showLoader(700);
							setTimeout(()=> window.location.href = 'profile.html', 700);
							if (submitBtn) submitBtn.disabled = false;
							return;
						}
					} catch (e) {
						// login attempt failed - will fall back to client-only fallback below
					}
					// Fallback: persist a minimal user object to localStorage so UI can continue
					try{
						const role = payload.role || 'patient';
						const userObj = { name: payload.name, email: payload.email, role };
						localStorage.setItem('user', JSON.stringify(userObj));
						localStorage.setItem('token', '');
						showLoader(700);
						setTimeout(()=> window.location.href = 'profile.html', 700);
						if (submitBtn) submitBtn.disabled = false;
						return;
					}catch(e){/* ignore */}
				}

				// Non-login form submissions
				if (res && res.ok) {
					form.reset();
					alert((data && data.success) ? 'Submitted successfully.' : 'Submitted.');
				} else {
					alert(data && data.error ? data.error : 'Submission failed.');
				}
			} catch (err) {
				console.error(err);
				// Fallback for login when backend is unreachable: try static users.json
				if (url && url.endsWith('/login')) {
					try{
						const r = await fetch('data/users.json');
						const users = await r.json();
						const local = users.find(u=>u.email.toLowerCase()===String(payload.email).toLowerCase() && u.password===String(payload.password));
						if(local){
							// store local user and redirect to profile page
							try{ localStorage.setItem('user', JSON.stringify(local)); }catch(e){}
							showLoader(700);
							setTimeout(()=>window.location.href = 'profile.html',700);
							return;
						}
						alert('Login failed: network error and no local match.');
					}catch(e){
						console.error(e);
						alert('Network error');
					}
				} else {
					alert('Network error');
				}
			} finally {
				if (submitBtn) submitBtn.disabled = false;
			}
		});
	});

	// Close menu when focus leaves (accessibility nicety)
	nav.addEventListener('focusout', (e) => {
		// if focus moves outside the nav entirely, close it
		setTimeout(() => {
			if (!nav.contains(document.activeElement)) {
				nav.classList.remove('open');
				toggle.setAttribute('aria-expanded', 'false');
				toggle.classList.remove('open');
			}
		}, 10);
	});

	// Dropdown toggles (for About and any other dropdowns)
	const dropdownToggles = document.querySelectorAll('.dropdown-toggle');

	dropdownToggles.forEach(btn => {
		const parent = btn.closest('.has-dropdown');
		const menu = parent ? parent.querySelector('.dropdown') : null;
		if (!menu) return;

		btn.addEventListener('click', (e) => {
			// on small screens toggle open class so CSS shows it
			const expanded = btn.getAttribute('aria-expanded') === 'true' || false;
			btn.setAttribute('aria-expanded', String(!expanded));
			parent.classList.toggle('open');
			// Prevent page jump when button used
			e.preventDefault();
		});

		// Close dropdown when clicking outside
		document.addEventListener('click', (ev) => {
			if (!parent.contains(ev.target)) {
				parent.classList.remove('open');
				btn.setAttribute('aria-expanded', 'false');
			}
		});
	});

	/* mark current nav link active based on path */
	(function markActiveNav(){
		const path = location.pathname.split('/').pop() || 'index.html';
		const links = document.querySelectorAll('.nav-list a');
		links.forEach(a=>{
			const href = a.getAttribute('href');
			if (!href) return;
			if (href === path || (href === 'index.html' && path === '')) a.classList.add('active');
			if (href === path) a.classList.add('active');
		});
	})();

	/* Simple slider for hero and reviews */
	(function simpleSliders(){
		function initSlider(containerSelector){
			const container = document.querySelector(containerSelector);
			if(!container) return;
			const slides = Array.from(container.querySelectorAll('.slide')) || Array.from(container.querySelectorAll('.review'));
			let current = slides.findIndex(s=>s.classList.contains('current'));
			if(current<0) current = 0; slides.forEach((s,i)=>s.classList.toggle('current', i===current));

			const dotsWrap = container.querySelector('.slider-dots');
			if(dotsWrap){
				slides.forEach((s,i)=>{
					const btn = document.createElement('button');
					btn.setAttribute('aria-label', 'Go to slide '+(i+1));
					btn.addEventListener('click', ()=>{ go(i); });
					dotsWrap.appendChild(btn);
				});
			}

			function update(){
				slides.forEach((s,i)=>s.classList.toggle('current', i===current));
				if(dotsWrap){
					Array.from(dotsWrap.children).forEach((d,i)=>d.classList.toggle('active', i===current));
				}
			}

			function go(next){ current = (next+slides.length)%slides.length; update(); }

			const prev = container.querySelector('.slider-nav.prev');
			const nextBtn = container.querySelector('.slider-nav.next');
			if(prev) prev.addEventListener('click', ()=>go(current-1));
			if(nextBtn) nextBtn.addEventListener('click', ()=>go(current+1));

			const autoplay = container.getAttribute('data-autoplay')==='true' || container.querySelectorAll('.review').length>0;
			let interval = parseInt(container.getAttribute('data-interval')||6000,10);
			let timer = null;
			if(autoplay){ timer = setInterval(()=>go(current+1), interval); container.addEventListener('mouseenter', ()=>clearInterval(timer)); container.addEventListener('mouseleave', ()=>timer=setInterval(()=>go(current+1), interval)); }
		}

		initSlider('.hero-slider');
		const reviews = document.querySelector('.review-slider');
		if(reviews){
			// reuse simple logic: convert review-slider to expected structure
			reviews.classList.add('hero-slider');
			reviews.setAttribute('data-autoplay','true');
			reviews.querySelectorAll('.review').forEach(r=>r.classList.add('slide'));
			const navPrev = document.createElement('button'); navPrev.className='slider-nav prev'; navPrev.textContent='‹';
			const navNext = document.createElement('button'); navNext.className='slider-nav next'; navNext.textContent='›';
			reviews.appendChild(navPrev); reviews.appendChild(navNext);
			const dots = document.createElement('div'); dots.className='slider-dots'; reviews.appendChild(dots);
			initSlider('.review-slider');
		}
	})();

	/* auth nav state: show profile/logout when logged in */
	(function authNavState(){
		const navActions = document.querySelector('.nav-actions');
		if(!navActions) return;
		function render(){
			navActions.innerHTML = '';
			let user = null;
			try{ user = JSON.parse(localStorage.getItem('user')||'null'); }catch(e){user=null}
			if(user && user.email){
					// show profile link
					const prof = document.createElement('a'); prof.className='btn btn-secondary'; prof.href='profile.html'; prof.textContent='My Profile';
				const logout = document.createElement('button'); logout.className='btn btn-primary'; logout.textContent='Logout'; logout.addEventListener('click', ()=>{ localStorage.removeItem('user'); localStorage.removeItem('token'); render(); location.href='index.html'; });
				navActions.appendChild(prof); navActions.appendChild(logout);
			} else {
				const reg = document.createElement('a'); reg.className='btn btn-secondary'; reg.href='register.html'; reg.textContent='Register';
				const login = document.createElement('a'); login.className='btn btn-primary'; login.href='login.html'; login.textContent='Login';
				navActions.appendChild(reg); navActions.appendChild(login);
			}
		}
		render();
		// Re-render when storage changes in other tabs
		window.addEventListener('storage', render);
	})();
});
