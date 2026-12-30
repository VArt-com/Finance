const LANG_OPTS=[['he','עברית'],['ar','العربية'],['ru','Русский'],['en','English']];
const $=id=>document.getElementById(id),Q=new URLSearchParams(location.search);
let slug='',D,sub,user,tab='tabPage',cl=getLang();
function toast(x){const m=el('div',{class:'msg'},x);document.body.append(m);setTimeout(()=>m.remove(),2500)}
function blank(){const p=PROFS.find(p=>p.id===Q.get('prof'))||PROFS[0];return{prof:p.id,color:'#7c3aed',name:{},about:{},address:{},phone:'',insta:'',tiktok:'',services:p.services.map(n=>({n:{...n},p:''})),slots:[],photos:[],logo:'',deal:{text:{},until:''}}}
async function start(){
 $('demoBar').hidden=!DEMO;user=await DB.user();$('auth').hidden=!!user;$('dash').hidden=!user;$('out').hidden=!user;if(!user)return;
 const pg=await DB.myPage();slug=pg?pg.slug:'';D=Object.assign(blank(),pg?pg.data:{});sub=await DB.mySub();render()}
async function authDo(signup){if(!$('auth').reportValidity())return;try{
 if(signup){const ready=await DB.signup($('em').value.trim(),$('pw').value);if(!ready){toast(t('confirmMail'));return}}else await DB.login($('em').value.trim(),$('pw').value);await start()}catch(e){toast(e.message||t('err'))}}
$('auth').onsubmit=e=>{e.preventDefault();authDo(false)};$('upBtn').onclick=()=>authDo(true);$('out').onclick=async()=>{await DB.logout();location.href='app.html'};
async function save(){
 D.slots=futureSlots(D);
 if(!/^[a-z0-9][a-z0-9-]{1,28}[a-z0-9]$/.test(slug)||slug==='example'){toast(t('slugBad'));return false}
 if(new Blob([JSON.stringify(D)]).size>600000){toast(t('tooBig'));return false}
 try{await DB.savePage(slug,D);toast(t('saved'));return true}catch(e){toast(e.code==='23505'?t('slugTaken'):(e.message||t('err')));return false}}
const pageUrl=()=>new URL('p.html?u='+slug,location.href).href;
function field(label,value,on,attrs){const i=el(attrs&&attrs.rows?'textarea':'input',attrs||{});i.value=value||'';i.oninput=()=>on(i.value);return el('div',{},el('label',{},label),i)}
function select(label,opts,value,on){const s=el('select',{},...opts.map(([v,n])=>el('option',{value:v},n)));s.value=value;s.onchange=()=>on(s.value);return el('div',{},el('label',{},label),s)}
const btn=(text,fn,cls)=>el('button',{type:'button',class:cls||'btn wide',onclick:fn},text);
// сжатие фото в браузере
function shrink(file,max){return new Promise((res,rej)=>{const img=new Image(),u=URL.createObjectURL(file);img.onload=()=>{const k=Math.min(1,max/Math.max(img.width,img.height)),c=el('canvas');c.width=img.width*k;c.height=img.height*k;const x=c.getContext('2d');x.fillStyle='#fff';x.fillRect(0,0,c.width,c.height);x.drawImage(img,0,0,c.width,c.height);URL.revokeObjectURL(u);res(c.toDataURL('image/jpeg',.72))};img.onerror=rej;img.src=u})}
function filePick(label,multiple,on){const i=el('input',{type:'file',accept:'image/*'});if(multiple)i.multiple=true;i.onchange=async()=>{try{await on([...i.files])}catch(e){toast(t('err'))}render()};return el('div',{},el('label',{},label),i)}
const V={
tabPage(){
 const tx=(k,label,a)=>field(label,D[k][cl],v=>D[k][cl]=v,a);
 const rows=D.services.map((s,i)=>{const n=el('input',{placeholder:t('service'),maxlength:60});n.value=s.n[cl]||'';n.placeholder=pick(s.n,cl)||t('service');n.oninput=()=>s.n[cl]=n.value;
  const p=el('input',{class:'price',type:'number',min:0,placeholder:t('price')});p.value=s.p;p.oninput=()=>s.p=p.value;
  return el('div',{class:'row'},n,p,btn('✕',()=>{D.services.splice(i,1);render()},'btn ghost small fix'))});
 const th=el('div',{class:'thumbs'},...D.photos.filter(safeImg).map((src,i)=>el('div',{},el('img',{src,alt:''}),btn('✕',()=>{D.photos.splice(i,1);render()},'x'))));
 return[el('div',{class:'card'},
  select(t('prof'),PROFS.map(p=>[p.id,p.icon+' '+p.name[getLang()]]),D.prof,v=>D.prof=v),
  btn(t('applyTpl'),()=>{if(D.services.length&&!confirm(t('replaceQ')))return;D.services=PROFS.find(p=>p.id===D.prof).services.map(n=>({n:{...n},p:''}));render()},'btn ghost wide'),
  field(t('slug'),slug,v=>slug=v.trim().toLowerCase(),{dir:'ltr',maxlength:30}),
  select(t('contentLang'),LANG_OPTS,cl,v=>{cl=v;render()}),
  tx('name',t('name'),{maxlength:60}),tx('about',t('about'),{rows:3,maxlength:300}),tx('address',t('address'),{maxlength:120}),
  field(t('phone'),D.phone,v=>D.phone=v,{type:'tel',dir:'ltr'}),field(t('insta'),D.insta,v=>D.insta=v,{dir:'ltr'}),field(t('tiktok'),D.tiktok,v=>D.tiktok=v,{dir:'ltr'}),
  field(t('color'),D.color,v=>D.color=v,{type:'color'})),
 el('div',{class:'card'},el('h3',{},'🔥 '+t('deal')),field(t('dealText'),D.deal.text[cl],v=>D.deal.text[cl]=v,{maxlength:100}),field(t('dealUntil'),D.deal.until,v=>D.deal.until=v,{type:'date'})),
 el('div',{class:'card'},el('h3',{},t('services')),...rows,btn('+ '+t('add'),()=>{if(D.services.length<30){D.services.push({n:{},p:''});render()}},'btn ghost wide')),
 el('div',{class:'card'},filePick(t('logo'),false,async f=>{if(f[0])D.logo=await shrink(f[0],400)}),safeImg(D.logo)?el('div',{class:'thumbs'},el('div',{},el('img',{src:D.logo,alt:''}),btn('✕',()=>{D.logo='';render()},'x'))):null,
  filePick(t('photos'),true,async fs=>{for(const f of fs){if(D.photos.length>=6)break;D.photos.push(await shrink(f,800))}}),th),
 btn(t('save_'),save),btn(t('viewPage'),async()=>{if(await save())location.href=pageUrl()},'btn ghost wide'),
 btn(t('copy'),async()=>{if(await save()){await navigator.clipboard.writeText(pageUrl());toast(t('copied'))}},'btn ghost wide')]},
tabSlots(){
 const d=el('input',{type:'date',min:today()}),h=el('input',{type:'time'});d.value=today();
 const list=futureSlots(D);
 return[el('div',{class:'card'},el('div',{class:'row'},d,h),btn('+ '+t('add'),async()=>{if(!d.value||!h.value||(d.value+' '+h.value)<=nowKey()||list.length>=40)return;if(!list.some(s=>s.d===d.value&&s.t===h.value))D.slots=[...list,{d:d.value,t:h.value}];if(slug)await save();render()})),
 el('div',{class:'card'},...(list.length?list.map(s=>el('div',{class:'row'},el('span',{},fmtDate(s.d)+' · '+s.t),btn('✕',async()=>{D.slots=D.slots.filter(x=>!(x.d===s.d&&x.t===s.t));if(slug)await save();render()},'btn ghost small fix'))):[el('p',{class:'mu'},t('noSlots'))]))]},
tabStory(){
 let kind='slots',sl=cl;const cv=el('canvas',{class:'story',width:1080,height:1920});
 const paint=()=>drawStory(cv,kind,sl);paint();
 const blob=()=>new Promise(r=>cv.toBlob(r,'image/png'));
 const qr=el('div',{id:'qr',style:'background:#fff;padding:16px;width:fit-content;margin:10px auto'});
 if(slug&&window.QRCode)new QRCode(qr,{text:pageUrl(),width:220,height:220});
 return[el('div',{class:'card'},select(t('makeStory'),[['slots',t('freeSlots')],['prices',t('priceList')],['deal',t('deal')],['photo',t('photoStory')]],kind,v=>{kind=v;paint()}),
  select(t('contentLang'),LANG_OPTS,sl,v=>{sl=v;paint()}),cv,
  btn(t('download'),async()=>{const a=el('a',{href:URL.createObjectURL(await blob()),download:'story.png'});a.click()}),
  btn(t('share'),async()=>{const f=new File([await blob()],'story.png',{type:'image/png'});if(navigator.canShare&&navigator.canShare({files:[f]}))navigator.share({files:[f]}).catch(()=>{});else toast(t('download'))},'btn ghost wide')),
 slug?el('div',{class:'card center'},el('h3',{},t('poster')),qr,btn(t('poster'),()=>{const box=$('posterPrint'),c=qr.querySelector('canvas');if(!c)return;box.replaceChildren(el('h1',{},pick(D.name)),el('h2',{},t('scan')),el('img',{src:c.toDataURL(),style:'width:70%'}),el('p',{},pageUrl()));box.hidden=false;setTimeout(()=>{print();box.hidden=true},300)})):null]},
tabTools(){
 let kind='slots',l=cl;const out=el('textarea',{rows:9});
 const fill=()=>{out.value=caption(kind,l);out.dir=l==='he'||l==='ar'?'rtl':'ltr'};fill();
 const v=el('b',{},'…'),w=el('b',{},'…');DB.stats().then(r=>{v.textContent=r.views;w.textContent=r.wa}).catch(()=>{v.textContent=w.textContent='—'});
 return[el('div',{class:'card'},el('h3',{},'📊 '+t('stats')),el('p',{},t('views')+': ',v),el('p',{},t('waClicks')+': ',w)),
 el('div',{class:'card'},el('h3',{},'✍️ '+t('captions')),select(t('makeStory'),[['slots',t('freeSlots')],['deal',t('deal')],['work',t('newWork')]],kind,x=>{kind=x;fill()}),select(t('contentLang'),LANG_OPTS,l,x=>{l=x;fill()}),out,
  btn(t('copyText'),async()=>{await navigator.clipboard.writeText(out.value);toast(t('copied'))}))]},
tabClients(){
 const all=loadClients(),f={name:'',phone:'',last:today(),every:30,ok:false};
 const consent=el('input',{type:'checkbox',style:'width:auto'});consent.onchange=()=>f.ok=consent.checked;
 const put=list=>{storeClients(list);render()};
 const msg=(c,key)=>el('a',{class:'btn ghost small',target:'_blank',rel:'noopener',href:'https://wa.me/'+waNumber(c.phone)+'?text='+encodeURIComponent(I18N[key][LANGS.indexOf(cl)].replace('{n}',c.name).replace('{u}',slug?pageUrl():''))},t({mInvite:'invite',mRemind:'remind',mReview:'review'}[key]));
 const row=(c,i)=>el('div',{class:'card'},el('b',{},c.name),el('div',{class:'mu'},c.phone+' · '+t('cLast')+': '+c.last),
  c.ok?el('div',{},msg(c,'mInvite'),' ',msg(c,'mRemind'),' ',msg(c,'mReview')):null,
  btn(t('visited'),()=>{all[i].last=today();put(all)},'btn small'),' ',btn('✕',()=>{if(confirm(c.name+' ✕ ?')){all.splice(i,1);put(all)}},'btn ghost small'));
 const due=all.map((c,i)=>[c,i]).filter(([c])=>isDue(c,today()));
 const file=el('input',{type:'file',accept:'.json,application/json'});file.onchange=async()=>{try{const a=JSON.parse(await file.files[0].text());if(!Array.isArray(a))throw 0;put(a.filter(c=>c&&typeof c.name==='string'&&typeof c.phone==='string').slice(0,2000))}catch(e){toast(t('err'))}};
 return[el('p',{class:'banner'},t('localNote')),
 el('div',{class:'card'},field(t('cName'),'',v=>f.name=v,{maxlength:60}),field(t('cPhone'),'',v=>f.phone=v,{type:'tel',dir:'ltr'}),field(t('cLast'),f.last,v=>f.last=v,{type:'date'}),field(t('cEvery'),30,v=>f.every=+v,{type:'number',min:1}),
  el('label',{},consent,' '+t('cConsent')),btn('+ '+t('add'),()=>{if(f.name.trim()&&waNumber(f.phone).length>=9&&f.last&&f.every>0)put([...all,{...f}])})),
 select(t('contentLang'),LANG_OPTS,cl,v=>{cl=v;render()}),
 el('h3',{},'🔔 '+t('due')+' ('+due.length+')'),...due.map(([c,i])=>row(c,i)),
 el('details',{},el('summary',{},t('allClients')+' ('+all.length+')'),...all.map(row)),
 el('div',{class:'card'},btn(t('backup'),()=>{el('a',{href:URL.createObjectURL(new Blob([JSON.stringify(all)],{type:'application/json'})),download:'clients.json'}).click()},'btn ghost wide'),el('label',{},t('restore')),file)]},
tabSub(){
 const now=Date.now(),paid=sub.paid_until&&Date.parse(sub.paid_until)>now,tr=Date.parse(sub.trial_ends_at)>now;
 const day=x=>new Date(x).toLocaleDateString(LOC[getLang()]);
 const plan=(title,price,per,url)=>el('div',{class:'card center'},el('h3',{},title),el('div',{class:'big'},'$'+price),el('p',{class:'mu'},per),url?el('a',{class:'btn wide',href:url,target:'_blank',rel:'noopener'},t('pay')):el('p',{class:'banner'},t('paySoon')));
 return[el('div',{class:'banner'},paid?t('stPaid')+' '+day(sub.paid_until):tr?t('stTrial')+' '+day(sub.trial_ends_at):t('stOff')),
 el('p',{},t('payNote')),el('p',{dir:'ltr',class:'center'},el('b',{},user.email)),
 btn(t('paidRefresh'),async()=>{try{sub=await DB.mySub();render()}catch(e){toast(e.message||t('err'))}},'btn ghost wide'),
 ...(CFG.PRICE_MONTH?[plan(t('month'),CFG.PRICE_MONTH,t('perMonth'),CFG.KOFI_MONTH_URL)]:[]),plan(t('year')+' ⭐',CFG.PRICE_YEAR,t('perYear'),CFG.KOFI_YEAR_URL),el('p',{class:'mu center'},t('allTools')),...(CFG.PRICE_MONTH?[el('p',{class:'mu center'},t('cancelNote'))]:[])]}
};
// клиенты хранятся только на устройстве, отдельно для каждого аккаунта
const ck=()=>'vp_clients_'+user.id;
function loadClients(){try{return JSON.parse(localStorage.getItem(ck()))||[]}catch(e){return[]}}
function storeClients(a){try{localStorage.setItem(ck(),JSON.stringify(a))}catch(e){toast(t('err'))}}
function isDue(c,day){return c.ok&&(Date.parse(day)-Date.parse(c.last))/864e5>=c.every}
function caption(kind,l){
 const tr=k=>I18N[k][LANGS.indexOf(l)],prof=PROFS.find(p=>p.id===D.prof)||PROFS.at(-1),lines=[];
 if(kind==='slots'){lines.push(tr('capSlots'),...futureSlots(D).slice(0,6).map(s=>'🗓️ '+fmtDate(s.d,l)+' '+s.t))}
 else if(kind==='deal'){lines.push('🔥 '+(activeDeal(D)?pick(D.deal.text,l):tr('deal')),tr('bookLink'))}
 else lines.push(tr('capWork'));
 const tag=x=>'#'+x.trim().replace(/[^\p{L}\p{N}]+/gu,'_');
 lines.push('',[prof.name[l],...prof.services.slice(0,3).map(x=>x[l])].map(tag).join(' '));
 return lines.join('\n')}
function wrapText(x,text,maxW,max=2){const out=[];let line='';for(const w of String(text).split(/\s+/)){const n=line?line+' '+w:w;if(x.measureText(n).width>maxW&&line){out.push(line);line=w}else line=n}if(line)out.push(line);return out.slice(0,max)}
function drawStory(cv,kind,l){
 const x=cv.getContext('2d'),tr=k=>I18N[k][LANGS.indexOf(l)],rtl=l==='he'||l==='ar';
 const g=x.createLinearGradient(0,0,1080,1920);g.addColorStop(0,safeColor(D.color));g.addColorStop(1,'#0f0d17');x.fillStyle=g;x.fillRect(0,0,1080,1920);
 x.direction=rtl?'rtl':'ltr';x.textAlign='center';x.fillStyle='#fff';
 const put=(s,y,size,bold)=>{x.font=(bold?'800 ':'500 ')+size+'px system-ui,Arial';x.fillText(s,540,y,940)};
 const prof=PROFS.find(p=>p.id===D.prof)||PROFS.at(-1);put(prof.icon,260,120);
 x.font='800 76px system-ui,Arial';let y=390;for(const ln of wrapText(x,pick(D.name,l)||prof.name[l],940)){x.fillText(ln,540,y,940);y+=90}
 put(tr({slots:'freeSlots',prices:'priceList',deal:'deal',photo:'newWork'}[kind]),y+50,56);y+=130;
 const foot=()=>{put(tr('bookLink'),1740,50,true);put('VArt Page',1840,30)};
 if(kind==='deal'){x.font='800 82px system-ui,Arial';let dy=y+240;for(const ln of wrapText(x,activeDeal(D)?pick(D.deal.text,l):'—',900,5)){x.fillText(ln,540,dy,940);dy+=105}if(activeDeal(D)&&D.deal.until)put(tr('until')+' '+fmtDate(D.deal.until,l),dy+60,48);foot();return}
 if(kind==='photo'){const src=safeImg(D.photos.at(-1));if(src){const im=new Image();im.onload=()=>{const k=Math.max(940/im.width,940/im.height),w=940/k,h=940/k;x.drawImage(im,(im.width-w)/2,(im.height-h)/2,w,h,70,y,940,940)};im.src=src}foot();return}
 const items=kind==='slots'?futureSlots(D).slice(0,8).map(s=>fmtDate(s.d,l)+'  ·  '+s.t):D.services.filter(s=>pick(s.n,l)).slice(0,8).map(s=>pick(s.n,l)+(s.p?'  —  ₪'+s.p:''));
 if(!items.length)put(tr('noSlots'),y+150,48);
 for(const it of items){x.fillStyle='rgba(255,255,255,.14)';x.beginPath();x.roundRect?x.roundRect(70,y,940,104,30):x.rect(70,y,940,104);x.fill();x.fillStyle='#fff';put(it,y+69,48);y+=124}
 foot();
}
function render(){if(!user||!D)return;
 $('tabs').replaceChildren(...Object.keys(V).map(k=>el('button',{type:'button',class:k===tab?'on':'',onclick:()=>{tab=k;render()}},t(k))));
 $('view').replaceChildren(...V[tab]().filter(Boolean))}
document.addEventListener('lang',()=>{cl=getLang();render()});
if(Q.get('signup'))$('inBtn').className='btn ghost wide';
start().catch(e=>toast(e.message||'Error'));
