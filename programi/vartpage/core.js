// общие функции: безопасный DOM, хранилище (Supabase или демо)
(function(){
window.el=(tag,props,...kids)=>{const e=document.createElement(tag);for(const[k,v]of Object.entries(props||{})){if(k==='class')e.className=v;else if(k.startsWith('on'))e[k]=v;else e.setAttribute(k,v)}e.append(...kids.filter(x=>x!=null));return e};
window.pick=(o,l)=>(o&&(o[l||getLang()]||o.he||o.ar||o.ru||o.en))||'';
window.waNumber=p=>{let d=String(p||'').replace(/\D/g,'');if(d.startsWith('00'))d=d.slice(2);if(d.startsWith('0'))d='972'+d.slice(1);return d};
window.safeImg=s=>typeof s==='string'&&/^data:image\/(jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(s)?s:'';
window.safeColor=c=>/^#[0-9a-f]{6}$/i.test(c)?c:'#7c3aed';
window.activeDeal=d=>!!(d.deal&&Object.values(d.deal.text||{}).some(Boolean)&&(!d.deal.until||d.deal.until>=today()));
window.today=()=>new Date().toLocaleDateString('sv-SE',{timeZone:'Asia/Jerusalem'});
window.nowKey=()=>new Date().toLocaleString('sv-SE',{timeZone:'Asia/Jerusalem'}).slice(0,16);
window.futureSlots=d=>(d.slots||[]).filter(s=>(s.d+' '+s.t)>nowKey()).sort((a,b)=>(a.d+a.t).localeCompare(b.d+b.t));
window.fmtDate=(iso,l)=>new Date(iso+'T12:00:00').toLocaleDateString(LOC[l||getLang()],{weekday:'short',day:'numeric',month:'short'});
window.LOC={he:'he-IL',ru:'ru-RU',en:'en-GB',ar:'ar-IL-u-nu-latn-ca-gregory'};
window.DEMO=!CFG.SUPABASE_URL;
const sb=DEMO?null:supabase.createClient(CFG.SUPABASE_URL,CFG.SUPABASE_ANON_KEY);window.sb=sb;
const ls={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){localStorage.setItem(k,JSON.stringify(v))}};
const ok=r=>{if(r.error)throw r.error;return r.data};
window.DB={
 async user(){if(DEMO)return ls.get('vp_user');return (await sb.auth.getUser()).data.user},
 async signup(email,password){if(DEMO){ls.set('vp_user',{id:'demo',email});return true}const d=ok(await sb.auth.signUp({email,password,options:{emailRedirectTo:new URL('app.html',location.href).href}}));return !!d.session},
 async login(email,password){if(DEMO){ls.set('vp_user',{id:'demo',email});return}ok(await sb.auth.signInWithPassword({email,password}))},
 async logout(){if(DEMO){localStorage.removeItem('vp_user');return}await sb.auth.signOut()},
 async myPage(){if(DEMO)return ls.get('vp_page');const u=await this.user();return ok(await sb.from('vp_pages').select('slug,data').eq('owner',u.id).maybeSingle())},
 async savePage(slug,data){if(DEMO){ls.set('vp_page',{slug,data});return}const u=await this.user();ok(await sb.from('vp_pages').upsert({owner:u.id,slug,data},{onConflict:'owner'}))},
 async mySub(){if(DEMO){let s=ls.get('vp_sub');if(!s){s={trial_ends_at:new Date(Date.now()+CFG.TRIAL_DAYS*864e5).toISOString(),paid_until:null};ls.set('vp_sub',s)}return s}return ok(await sb.rpc('vp_my_subscription'))},
 async hit(slug,kind){try{if(DEMO){const s=ls.get('vp_stats')||{views:0,wa:0};s[kind==='wa'?'wa':'views']++;ls.set('vp_stats',s);return}await sb.rpc('vp_hit',{p_slug:slug,p_kind:kind})}catch(e){}},
 async stats(){if(DEMO)return ls.get('vp_stats')||{views:0,wa:0};return ok(await sb.rpc('vp_my_stats'))},
 async publicPage(slug){if(DEMO){const p=ls.get('vp_page');return p&&p.slug===slug?p.data:null}return ok(await sb.rpc('vp_public_page',{p_slug:slug}))}
};
})();
