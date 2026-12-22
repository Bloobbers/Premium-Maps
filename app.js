(() => {
  const cfg = window.PREMIUM_MAPS_CONFIG || {};
  const $ = id => document.getElementById(id);
  const authDialog=$('authDialog'), placeDialog=$('placeDialog');
  let supabase=null, user=null, isAdmin=false, globalPlaces=[], myPlaces=[], markers=[];
  let authMode='signin', pendingGlobal=false, selectedCoords=null;
  const map=L.map('map',{worldCopyJump:true}).setView([25,0],2);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'}).addTo(map);
  const markerLayers={visited:L.layerGroup().addTo(map),bucket:L.layerGroup().addTo(map),park:L.layerGroup().addTo(map),other:L.layerGroup().addTo(map)};
  const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
  const fmt=(a,b)=>`${Number(a).toFixed(5)}°, ${Number(b).toFixed(5)}°`;
  map.on('mousemove',e=>$('coordinateReadout').textContent=`Coordinates: ${fmt(e.latlng.lat,e.latlng.lng)}`);
  map.on('mouseout',()=>$('coordinateReadout').textContent='Coordinates: move your pointer over the map');
  map.on('click',e=>{selectedCoords={lat:e.latlng.lat,lng:e.latlng.lng};if(placeDialog.open){$('placeLat').value=selectedCoords.lat.toFixed(6);$('placeLng').value=selectedCoords.lng.toFixed(6);}else if(user){$('coordinateReadout').textContent=`Selected: ${fmt(selectedCoords.lat,selectedCoords.lng)} · click + Add to use`;}});
  function icon(category){const kind=category==='visited'?'visited':category==='bucket'?'bucket':category==='park'?'park':'other';return L.divIcon({className:'',html:`<div class="pin pin-${kind}"></div>`,iconSize:[15,15],iconAnchor:[7,7]});}
  function popup(p,personal=false){return `<b>${esc(p.name)}</b><br><span>${esc(p.category||'place')}</span><br><small>${fmt(p.latitude,p.longitude)}</small>${p.description?`<p>${esc(p.description)}</p>`:''}${personal?'<small>Your personal place</small>':''}`;}
  function draw(){Object.values(markerLayers).forEach(l=>l.clearLayers());markers=[];
    const all=[...globalPlaces.map(p=>({...p,_personal:false})),...myPlaces.map(p=>({...p,_personal:true}))];
    all.forEach(p=>{const category=p.category||'other';const layer=category==='visited'?'visited':category==='bucket'?'bucket':category==='park'?'park':'other';const m=L.marker([p.latitude,p.longitude],{icon:icon(category)}).bindPopup(popup(p,p._personal));m.addTo(markerLayers[layer]);markers.push({p,m,layer});});
    ['visited','bucket'].forEach(k=>{const id=k==='visited'?'showVisited':'showBucket';$(id).checked?map.addLayer(markerLayers[k]):map.removeLayer(markerLayers[k]);});['park','other'].forEach(k=>{$('showParks').checked?map.addLayer(markerLayers[k]):map.removeLayer(markerLayers[k]);});
    $('visitedCount').textContent=myPlaces.filter(p=>p.category==='visited').length;
    $('bucketCount').textContent=myPlaces.filter(p=>p.category==='bucket').length;
    $('parkCount').textContent=globalPlaces.length;
    renderLists();
  }
  function renderLists(){const q=$('searchInput').value.trim().toLowerCase();const list=globalPlaces.filter(p=>p.name.toLowerCase().includes(q));$('placeResults').innerHTML=list.slice(0,12).map(p=>`<div class="result"><span>${esc(p.name)} <small class="muted">· ${esc(p.category)}</small></span><button data-global="${p.id}">View</button></div>`).join('')||'<span class="muted small-text">No matching shared places.</span>';
    $('myPlaces').innerHTML=myPlaces.slice(0,20).map(p=>`<div class="result"><span>${esc(p.name)} <small class="muted">· ${esc(p.category)}</small></span><button data-mine="${p.id}">View</button></div>`).join('')||'<span class="muted small-text">Sign in to add your places.</span>';
    document.querySelectorAll('[data-global]').forEach(b=>b.onclick=()=>focusPlace(globalPlaces.find(p=>p.id===b.dataset.global)));
    document.querySelectorAll('[data-mine]').forEach(b=>b.onclick=()=>focusPlace(myPlaces.find(p=>p.id===b.dataset.mine)));
  }
  function focusPlace(p){if(!p)return;map.setView([p.latitude,p.longitude],Math.max(map.getZoom(),8));const x=markers.find(v=>v.p.id===p.id);if(x)x.m.openPopup();}
  async function load(){if(!supabase)return;const {data:g,error:ge}=await supabase.from('map_places').select('*').order('name');if(ge)console.error(ge);globalPlaces=g||[];myPlaces=[];if(user){const {data:m,error:me}=await supabase.from('user_places').select('*').order('created_at',{ascending:false});if(me)console.error(me);myPlaces=m||[];}draw();}
  async function refreshAuth(){const {data}=await supabase.auth.getSession();user=data.session?.user||null;isAdmin=false;if(user){const {data:p}=await supabase.from('profiles').select('is_admin').eq('id',user.id).maybeSingle();isAdmin=!!p?.is_admin;}
    $('userLabel').textContent=user?(user.email||'Signed in'):'Not signed in';$('signInBtn').classList.toggle('hidden',!!user);$('signOutBtn').classList.toggle('hidden',!user);$('adminPanel').classList.toggle('hidden',!isAdmin);$('addPlaceBtn').disabled=!user;await load();}
  function openAuth(mode){authMode=mode;$('authTitle').textContent=mode==='signin'?'Sign in':'Create account';$('authSubmit').textContent=mode==='signin'?'Sign in':'Create account';$('authPassword').autocomplete=mode==='signin'?'current-password':'new-password';$('authMessage').textContent='';authDialog.showModal();}
  $('signInBtn').onclick=()=>openAuth('signin');$('signOutBtn').onclick=async()=>{await supabase.auth.signOut();await refreshAuth();};$('switchAuth').onclick=()=>openAuth(authMode==='signin'?'signup':'signin');
  $('authForm').onsubmit=async e=>{e.preventDefault();$('authMessage').textContent='Working...';const email=$('authEmail').value.trim(),password=$('authPassword').value;const result=authMode==='signin'?await supabase.auth.signInWithPassword({email,password}):await supabase.auth.signUp({email,password});if(result.error){$('authMessage').textContent=result.error.message;return;}if(authMode==='signup'&&!result.data.session){$('authMessage').textContent='Check your email to confirm your account, then sign in.';return;}authDialog.close();await refreshAuth();};
  function openPlace(global){pendingGlobal=global;$('placeDialogTitle').textContent=global?'Add shared map location':'Add a personal place';$('placeEyebrow').textContent=global?'ADMIN LOCATION':'PERSONAL PLACE';$('placeCategory').innerHTML=global?'<option value="park">National park</option><option value="landmark">Landmark</option><option value="city">City</option><option value="nature">Natural wonder</option><option value="other">Other</option>':'<option value="visited">I\\'ve been</option><option value="bucket">Bucket list</option>'; $('placeForm').reset();if(selectedCoords){$('placeLat').value=selectedCoords.lat.toFixed(6);$('placeLng').value=selectedCoords.lng.toFixed(6);} $('placeMessage').textContent='';placeDialog.showModal();}
  $('addPlaceBtn').onclick=()=>user?openPlace(false):openAuth('signin');$('addGlobalBtn').onclick=()=>openPlace(true);
  $('placeForm').onsubmit=async e=>{e.preventDefault();if(!user){$('placeMessage').textContent='Please sign in first.';return;}if(pendingGlobal&&!isAdmin){$('placeMessage').textContent='Admin access required.';return;}const row={name:$('placeName').value.trim(),category:$('placeCategory').value,latitude:Number($('placeLat').value),longitude:Number($('placeLng').value),description:$('placeDescription').value.trim()};const table=pendingGlobal?'map_places':'user_places';const {error}=await supabase.from(table).insert(row);if(error){$('placeMessage').textContent=error.message;return;}placeDialog.close();await load();};
  ['showVisited','showBucket','showParks'].forEach(id=>$(id).onchange=draw);$('searchInput').oninput=renderLists;
  $('themeToggle').onclick=()=>{const next=document.documentElement.dataset.theme==='light'?'dark':'light';document.documentElement.dataset.theme=next;localStorage.setItem('pm-theme',next);};
  const saved=localStorage.getItem('pm-theme');document.documentElement.dataset.theme=saved||'dark';
  if(!cfg.supabaseUrl||!cfg.supabaseAnonKey||cfg.supabaseUrl.includes('YOUR-')){$('mapStatus').textContent='Map preview · connect Supabase in config.js';$('placeResults').innerHTML='<span class="muted small-text">Add your Supabase project details to config.js to enable accounts and cloud saving.</span>';draw();return;}
  if(!window.supabase){$('mapStatus').textContent='Supabase library failed to load';return;}
  supabase=window.supabase.createClient(cfg.supabaseUrl,cfg.supabaseAnonKey);supabase.auth.onAuthStateChange(()=>setTimeout(refreshAuth,0));refreshAuth();
})();