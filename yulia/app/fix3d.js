/*! Yulia Fit © 2025-2026 VArt Tools, org-va.com. Все права защищены / כל הזכויות שמורות. Копирование, продажа и публикация без письменного разрешения запрещены. Сторонние материалы (BodyParts3D, three.js, шрифты) — по своим лицензиям, см. ../legal.html */
/* Yulia Fit — поправки для 3D-фигуры (подключается перед figure3d.js).
   Проверено на пробной странице 3d-test: хват, путь штанги, выпады, стойка в приседе. 2D-анимация не меняется. */
(function(){
const F=window.Fig;if(!F)return;
window.YANATV=10;
/* Упражнения с проверенным 3D (все 34). Если убрать упражнение из списка, оно покажется прежней 2D-анимацией */
window.Y3D_OK={squat:1,goblet:1,legPress:1,rdl:1,hipThrust:1,lunge:1,legCurl:1,legExt:1,calf:1,dbBench:1,incline:1,shoulder:1,lateral:1,pulldown:1,row:1,dbRow:1,facePull:1,biceps:1,triceps:1,plank:1,crunch:1,legRaise:1,abductor:1,backExt:1,chairStand:1,wallPush:1,calfChair:1,seatMarch:1,legExtChair:1,bridge:1,balance:1,sideLegRaise:1,lyingBreath:1,cardio:1};
/* Куда смотрит ладонь: s- прямой хват (ладонь к телу у опущенной руки), s+ ладонь вперёд/вверх, med ладони друг к другу */
window.YGRIP={squat:'s-',rdl:'s-',lunge:'med',plank:'med',biceps:'s+',lateral:'lat',calf:'med',pulldown:'s-',row:'med',triceps:'s-',
  legExt:'med',abductor:'med',legPress:'med',calfChair:'s-',balance:'s-',wallPush:'wall',dbRow:'med',facePull:'med',hipThrust:'s-',legRaise:'s-',goblet:'med',dbBench:'s-',incline:'s-',shoulder:'s-',sideLegRaise:'s-'};
/* Снаряды, которых нет в анимации: ручки тренажёров, стул, стена */
window.Y3DX={legCurl:{handles:1},legExt:{handles:1},abductor:{handles:1},legPress:{handles:1},
  chairStand:{chair:'seat'},seatMarch:{chair:'seat'},legExtChair:{chair:'seat'},calfChair:{chair:'front'},balance:{chair:'front'},sideLegRaise:{chair:'front'}};
window.YOPEN={wallPush:1,chairStand:1,backExt:1,lyingBreath:1};
/* Присед: гриф на верху спины, наклон корпуса для ровного пути штанги */
/* Жим ногами: вверху колени остаются чуть согнутыми, без «замка» */
const FIX={squat:{A:{ua:94,fa:-109,t:-79},B:{t:-50,sh:118,th:8.5}},legPress:{A:{th:-62,sh:-38,ft:-107},B:{ft:-107}},
  /* сверено с источниками (NASM, NSCA, ACE, NHS): */
  calf:{A:{ft:8}},                                             // пятки ниже ступеньки
  triceps:{A:{t:-76,ua:88},B:{ua:86,fa:80}},                    // рукоять перед бёдрами
  row:{B:{ua:138,fa:10}},                                       // рукоять к низу живота
  dbBench:{A:{th:8,sh:107,ft:5}},incline:{A:{th:8,sh:100,ft:5}},        // стопы стоят на полу
  crunch:{B:{t:192}},                                           // отрываются только лопатки
  legExtChair:{A:{fth:2,fsh:92,fft:5}},                         // работает одна нога
  cardio:{A:{ua:68,fa:0,fua:118,ffa:50},B:{ua:118,fa:50,fua:68,ffa:0}}};
for(const id in FIX){const e=F.EXD[id];if(!e)continue;if(FIX[id].A)e.A=Object.assign({},e.A,FIX[id].A);if(FIX[id].B)e.B=Object.assign({},e.B,FIX[id].B)}
const tab=(t,k)=>{const x=Math.max(0,Math.min(1,k))*(t.length-1),i=Math.min(t.length-2,Math.floor(x)),u=x-i;return Array.isArray(t[0])?t[i].map((v,j)=>v+(t[i+1][j]-v)*u):t[i]+(t[i+1]-t[i])*u};
/* Румынская тяга: прямые руки, гриф скользит в 1–2 см перед ногами */
const RDL_ARM=[78.75,83,87,90.75,94,96.75,99.5,101.5,103.5,103.25,104];
/* Присед: поправка наклона, чтобы гриф шёл вертикально над серединой стопы */
const SQ_T=[0,1.9,3.6,5.2,6.4,7.2,7.4,6.9,5.6,3.3,0];
/* Выпад: задняя нога ровно назад, носок на полу, колено под таз */
const LUNGE_BACK=[[90,90,25],[90.5,104.55,28.5],[91,114.15,32],[91.5,123.45,35.5],[92,132.65,39],[92.5,141.85,42.5],[93,151.05,46],[93.5,160.35,49.5],[94,169.75,53],[94.5,179.3,56.5],[95,189,60]];
const POSE={
  rdl:(P,k)=>{const a=tab(RDL_ARM,k);P.ua=P.fa=P.fua=P.ffa=a},
  squat:(P,k)=>{P.t+=tab(SQ_T,k)},
  lunge:(P,k)=>{const v=tab(LUNGE_BACK,k);P.fth=v[0];P.fsh=v[1];P.fft=v[2]}
};
/* Отжимания от стены: ладони стоят на стене в одной точке, сгибаются локти, тело качается на носках */
(function(){const ex=F.EXD.wallPush;if(!ex)return;const P1=F.poseAt('wallPush',1),J1=F.solve(P1,ex),W=J1.wrist;
  const L1=Math.hypot(J1.elbow[0]-J1.sh[0],J1.elbow[1]-J1.sh[1]),L2=Math.hypot(W[0]-J1.elbow[0],W[1]-J1.elbow[1]),R=180/Math.PI;
  POSE.wallPush=(P,k)=>{const S=F.solve(P,ex).sh,dx=W[0]-S[0],dy=W[1]-S[1],d=Math.min(L1+L2-1e-3,Math.hypot(dx,dy));
    const a=Math.acos(Math.max(-1,Math.min(1,(L1*L1+d*d-L2*L2)/(2*L1*d)))),ua=Math.atan2(dy,dx)*R+a*R,E=[S[0]+Math.cos(ua/R)*L1,S[1]+Math.sin(ua/R)*L1];
    P.ua=P.fua=ua;P.fa=P.ffa=Math.atan2(W[1]-E[1],W[0]-E[0])*R;P.rel=0};
  window.Y3DX.wallPush={wall:(W[0]-200)/130+.045};})();
/* Рука в точку: углы плеча и предплечья, чтобы кисть пришла в нужное место (локоть с выбранной стороны) */
const R=180/Math.PI,LU=44,LF=40;
function arm(S,W,side){const dx=W[0]-S[0],dy=W[1]-S[1],d=Math.max(1,Math.min(LU+LF-.5,Math.hypot(dx,dy)));
  const a=Math.acos(Math.max(-1,Math.min(1,(LU*LU+d*d-LF*LF)/(2*LU*d)))),ua=Math.atan2(dy,dx)*R+side*a*R,E=[S[0]+Math.cos(ua/R)*LU,S[1]+Math.sin(ua/R)*LU];
  return [ua,Math.atan2(W[1]-E[1],W[0]-E[0])*R]}
const nrm=(H,S)=>{const x=S[0]-H[0],y=S[1]-H[1],l=Math.hypot(x,y);return [x/l,y/l]};
const up=u=>{const n=[u[1],-u[0]];return n[1]<=0?n:[-n[0],-n[1]]};
function setArms(P,ex,fn){P.rel=0;const J=F.solve(P,ex);const o=fn(J);const a=arm(J.sh,o.N,o.side),b=arm([J.sh[0]-3,J.sh[1]],o.F||o.N,o.sideF!==undefined?o.sideF:o.side);
  P.ua=a[0];P.fa=a[1];P.fua=b[0];P.ffa=b[1]}
/* Тяга к лицу: кисти идут по прямой от вытянутых рук к ушам, локти уходят назад-вверх, а не над головой */
/* (тяга к лицу — в 3D-поправке ниже, локти разводятся в стороны) */
/* У стула: кисти всё время лежат на спинке, даже когда тело поднимается или наклоняется */
['calfChair','balance'].forEach(id=>{const ex=F.EXD[id],P0=F.poseAt(id,0);P0.ua=P0.fua=50;P0.fa=P0.ffa=40;const W=F.solve(P0,ex).wrist;
  POSE[id]=(P,k)=>setArms(P,ex,()=>({N:W,side:1}))});
/* Ягодичный мостик: лопатки и голова остаются на полу, таз поднимается до прямой линии плечи–колени, колени уходят вперёд над стопами; руки лежат вдоль тела */
(function(){const ex=F.EXD.bridge;if(!ex)return;const J0=F.solve(F.poseAt('bridge',0),ex),S0=J0.sh,A=J0.ankle,K0=J0.knee,H0=J0.hip,LT=68,LTh=62,LS=60;
  const cc=(c1,r1,c2,r2)=>{const dx=c2[0]-c1[0],dy=c2[1]-c1[1],d=Math.hypot(dx,dy),a=(r1*r1-r2*r2+d*d)/(2*d),h=Math.sqrt(Math.max(0,r1*r1-a*a)),mx=c1[0]+dx*a/d,my=c1[1]+dy*a/d;
    return [[mx+h*dy/d,my-h*dx/d],[mx-h*dy/d,my+h*dx/d]]};
  const KT=cc(A,LS,S0,LT+LTh).sort((p,q)=>p[1]-q[1])[0],HT=[S0[0]+(KT[0]-S0[0])*LT/(LT+LTh),S0[1]+(KT[1]-S0[1])*LT/(LT+LTh)];
  const a0=Math.atan2(K0[1]-A[1],K0[0]-A[0]),aT=Math.atan2(KT[1]-A[1],KT[0]-A[0]);
  POSE.bridge=(P,k)=>{const an=a0+(aT-a0)*k,K=[A[0]+Math.cos(an)*LS,A[1]+Math.sin(an)*LS],HL=[H0[0]+(HT[0]-H0[0])*k,H0[1]+(HT[1]-H0[1])*k];
    const H=cc(S0,LT,K,LTh).sort((p,q)=>Math.hypot(p[0]-HL[0],p[1]-HL[1])-Math.hypot(q[0]-HL[0],q[1]-HL[1]))[0];
    P.sh=P.fsh=Math.atan2(A[1]-K[1],A[0]-K[0])*R;P.th=P.fth=Math.atan2(K[1]-H[1],K[0]-H[0])*R;P.t=Math.atan2(S0[1]-H[1],S0[0]-H[0])*R;P.hd=180-P.t;
    P.rel=0;P.ua=P.fua=4;P.fa=P.ffa=2}})();
/* Скручивания: пальцы у висков, локти в стороны. Дыхание лёжа: одна ладонь на животе, другая на груди */
(function(){const exC=F.EXD.crunch,exB=F.EXD.lyingBreath;
  if(exC)POSE.crunch=(P,k)=>setArms(P,exC,J=>{const u=nrm(J.hip,J.sh),n=up(u);return {N:[J.sh[0]+u[0]*16+n[0]*6,J.sh[1]+u[1]*16+n[1]*6],side:1}});
  if(exB)POSE.lyingBreath=(P,k)=>setArms(P,exB,J=>{const u=nrm(J.hip,J.sh),n=up(u),L=Math.hypot(J.sh[0]-J.hip[0],J.sh[1]-J.hip[1]);
    return {N:[J.hip[0]+u[0]*L*.32+n[0]*13,J.hip[1]+u[1]*L*.32+n[1]*13],F:[J.hip[0]+u[0]*L*.72+n[0]*14,J.hip[1]+u[1]*L*.72+n[1]*14],side:-1}})})();
/* Сгибание ног лёжа: руки держат ручки у края скамьи */
(function(){const ex=F.EXD.legCurl;if(!ex)return;POSE.legCurl=(P,k)=>setArms(P,ex,J=>({N:[J.sh[0]+26,J.sh[1]+20],side:1}))})();
/* Ягодичный мост со штангой: гриф лежит на тазу, руки держат его */
(function(){const ex=F.EXD.hipThrust;if(!ex)return;POSE.hipThrust=(P,k)=>{P.hd=12+24*k;setArms(P,ex,J=>{const u=nrm(J.hip,J.sh),n=up(u);return {N:[J.hip[0]+n[0]*15-u[0]*9,J.hip[1]+n[1]*15-u[1]*9],side:1}})}})();
window.YPOSE=POSE;
const EXD3=Object.assign({},F.EXD);if(EXD3.legRaise)EXD3.legRaise=Object.assign({},EXD3.legRaise,{anchor:{type:'wrist',p:[200,-28]}});
/* ───── Режим «ошибка»: те же суставы, но с изменёнными углами. Y3DERR.mix: 0 = правильно, 1 = ошибка (плавный переход).
   A/B — углы ошибочной позы, post — поправка после расчёта, knees — на сколько колени сходятся внутрь (3D) */
const RDL_ERR=[78.75,80,81,81.25,81.5,80.25,79.75,77,75.5,78.5,83.5];
const ERR={
  squat:{B:{t:-30,th:14},post:null},
  rdl:{B:{t:-46,th:22,sh:124},post:(P,k)=>{const a=tab(RDL_ERR,k);P.ua=P.fa=P.fua=P.ffa=a}},
  lunge:{B:{t:-86,th:24,sh:124},post:(P,k)=>{P.fth=90+14*k;P.fsh=90+88*k;P.fft=25+35*k}},
  plank:{A:{t:-34,th:178,sh:178},B:{t:-35,th:179,sh:179}},
  biceps:{A:{t:-83},B:{t:-108,th:84,sh:96}},
  goblet:{knees:.15},chairStand:{knees:.07},bridge:{knees:-.17},
  legPress:{A:{th:-44,sh:-58}},
  row:{A:{t:-48},B:{t:-116}},
  pulldown:{B:{t:-138,ua:95,fa:-60}},
  wallPush:{A:{t:-84,th:133,sh:122},B:{t:-92,th:116,sh:108}},
  hipThrust:{B:{th:16,t:-206,sh:89}},
  calf:{A:{th:76,sh:106},B:{th:72,sh:110}},
  dbRow:{B:{t:-40}},
  facePull:{B:{t:-114,th:86,sh:94}},
  triceps:{A:{t:-58,ua:96},B:{t:-48,ua:92,fa:88}},
  crunch:{B:{t:226}},
  legRaise:{A:{ua:-101,fa:-101,t:-104,th:74,sh:80},B:{ua:-76,fa:-76,t:-66,th:4,sh:36}},
  backExt:{B:{t:-52}},
  calfChair:{A:{t:-64,th:99,sh:99},B:{t:-64,th:99,sh:99}},
  balance:{A:{t:-62},B:{t:-62}},
  seatMarch:{A:{t:-112},B:{t:-112}},
  legExtChair:{B:{t:-112}},
  cardio:{A:{t:-64},B:{t:-64}},
  /* эти ошибки строятся сразу в 3D, см. H3 */
  legCurl:{},legExt:{},dbBench:{},incline:{},shoulder:{},lateral:{},abductor:{},sideLegRaise:{},lyingBreath:{}
};
const ES=window.Y3DERR={id:null,mix:0,has:id=>!!ERR[id]};
function errPose(id,k){const e=ERR[id],ex=F.EXD[id],A0=ex.A,B0=ex.B;
  ex.B=Object.assign({},A0,B0,e.B||{});ex.A=Object.assign({},A0,e.A||{});
  let P;try{P=F.poseAt(id,k)}finally{ex.A=A0;ex.B=B0}
  const post=e.post!==undefined?e.post:POSE[id];if(post)post(P,k);return P}
const mixOf=id=>ES.id===id&&ERR[id]?ES.mix:0;
window.Fig=Object.assign({},F,{EXD:EXD3,poseAt:(id,k)=>{const P=F.poseAt(id,k);if(POSE[id])POSE[id](P,k);
  const m=mixOf(id);if(m>.001){const Q=errPose(id,k);for(const n in P)if(typeof P[n]==='number'&&typeof Q[n]==='number'&&n!=='rel')P[n]+=(Q[n]-P[n])*m}
  return P}});
/* Стойка: стопы на ширине плеч, носки наружу, колени по линии носков */
const STANCE={squat:1,goblet:1};
/* Поправки прямо в 3D: тяга к лицу — кисти по прямой к ушам, локти разводятся в стороны на уровне плеч */
const V=(x,y,z)=>({x,y,z}),sub=(a,b)=>V(a.x-b.x,a.y-b.y,a.z-b.z),len=a=>Math.hypot(a.x,a.y,a.z),add=(a,b,k)=>V(a.x+b.x*k,a.y+b.y*k,a.z+b.z*k);
function ik3(S,W,pole,LU,LF){let u=sub(W,S),d=Math.min(LU+LF-1e-3,len(u));u=V(u.x/len(u),u.y/len(u),u.z/len(u));const a=(LU*LU+d*d-LF*LF)/(2*d),h=Math.sqrt(Math.max(0,LU*LU-a*a));
  const pd=pole.x*u.x+pole.y*u.y+pole.z*u.z;let v=V(pole.x-u.x*pd,pole.y-u.y*pd,pole.z-u.z*pd);const lv=len(v)||1;v=V(v.x/lv,v.y/lv,v.z/lv);
  const E=add(add(S,u,a),v,h);return {E,W:add(S,u,d)}}
const lerp3=(a,b,k)=>V(a.x+(b.x-a.x)*k,a.y+(b.y-a.y)*k,a.z+(b.z-a.z)*k);
const HOOK3={
  crunch:s=>{[['N',1],['F',-1]].forEach(([R,m])=>{const S=s['sh'+R],H=s.head,W=V(H.x+(S.x-H.x)*.15,H.y+(S.y-H.y)*.15+.03,m*.11),r=ik3(S,W,V(0,.15,m),44/130,40/130);
    Object.assign(s['elbow'+R],r.E);Object.assign(s['wrist'+R],r.W)})},
  lyingBreath:s=>{const h=s.hipC,c=s.shC;[['N',1,.3,.05],['F',-1,.72,.06]].forEach(([R,m,f,z])=>{const P=lerp3(h,c,f),W=V(P.x,P.y+.13,m*z),r=ik3(s['sh'+R],W,V(0,-.4,m),44/130,40/130);
    Object.assign(s['elbow'+R],r.E);Object.assign(s['wrist'+R],r.W)})},
  goblet:s=>{const h=s.hipC,c=s.shC,l=Math.hypot(c.x-h.x,c.y-h.y),u=V((c.x-h.x)/l,(c.y-h.y)/l,0),f=V(-u.y,u.x,0),fw=f.x>0?f:V(-f.x,-f.y,0);
    [['N',1],['F',-1]].forEach(([R,m])=>{const W=V(c.x-u.x*.2+fw.x*.24,c.y-u.y*.2+fw.y*.24,m*.045),r=ik3(s['sh'+R],W,V(0,-1,m*.4),44/130,40/130);
    Object.assign(s['elbow'+R],r.E);Object.assign(s['wrist'+R],r.W)})},
  facePull:s=>{const k=s.k||0;[['N',1],['F',-1]].forEach(([R,m])=>{const S=s['sh'+R],W0=V(S.x+.64,S.y,m*.265),W1=V(S.x-.02,S.y+.15,m*.15);
  const W=V(W0.x+(W1.x-W0.x)*k,W0.y+(W1.y-W0.y)*k,W0.z+(W1.z-W0.z)*k),r=ik3(S,W,V(-.2,.25,m),44/130,40/130);
  Object.assign(s['elbow'+R],r.E);Object.assign(s['wrist'+R],r.W)})}};
/* Жимы: локти разведены под углом к корпусу, предплечья вертикально, внизу локоть чуть ниже плеча */
const LUa=44/130,LFa=40/130,UPV=V(0,1,0),nz=v=>{const l=len(v)||1;return V(v.x/l,v.y/l,v.z/l)};
const put=(s,R,W,pole)=>{const r=ik3(s['sh'+R],W,pole,LUa,LFa);Object.assign(s['elbow'+R],r.E);Object.assign(s['wrist'+R],r.W)};
const sides=f=>{f('N',1);f('F',-1)};
const shift=(s,names,x,y,z)=>names.forEach(n=>{const p=s[n];if(p){p.x+=x;p.y+=y;p.z+=z||0}});
const HIPS=['hipN','hipF','hipC'],TOPS=['shN','shF','shC','head'],ARMS=['elbowN','elbowF','wristN','wristF'],LEGS=['kneeN','kneeF','ankleN','ankleF','toeN','toeF'];
function press(s,k,dirOf){sides((R,g)=>{const S=s['sh'+R],d=nz(dirOf(g)),A=add(add(S,d,LUa),UPV,LFa),B=V(S.x,S.y+LUa+LFa-.012,S.z-g*.03);put(s,R,lerp3(A,B,k),d)})}
const benchDir=(s,ab)=>{const u=nz(sub(s.hipC,s.shC)),a=ab*Math.PI/180;return g=>V(u.x*Math.cos(a),u.y*Math.cos(a)-.2,g*Math.sin(a))};
const face=s=>{const u=nz(sub(s.shC,s.hipC));return {u,f:V(u.y,-u.x,0)}};
/* руки скрещены на груди, ладони на плечах */
const cross=s=>{const {u,f}=face(s);[['N',1,.09,.15],['F',-1,.15,.19]].forEach(([R,g,d,o])=>{const W=add(add(s.shC,u,-d),f,o);W.z=-g*.07;put(s,R,W,V(-u.x+f.x*.5,-u.y+f.y*.5,g*.8))})};
const palmIn=s=>{const {f}=face(s);return V(-f.x,-f.y,0)};
window.YPALM={chairStand:palmIn,backExt:palmIn,lyingBreath:()=>V(0,-1,0)};
const H3={
  chairStand:cross,backExt:cross,
  dbBench:(s,m,k)=>press(s,k,benchDir(s,52+38*m)),
  incline:(s,m,k)=>{shift(s,HIPS,.03*m,.13*m);press(s,k,benchDir(s,52))},
  shoulder:(s,m,k)=>{shift(s,HIPS.concat(LEGS),.17*m,0);press(s,k,g=>V(.4,-.6,g*.75))},
  legCurl:(s,m,k)=>shift(s,HIPS,0,.15*m*k),
  legExt:(s,m,k)=>shift(s,HIPS,.05*m*k,.13*m*k),
  lateral:(s,m,k)=>{shift(s,['shN','shF'],0,.075*m*k);shift(s,['elbowN','elbowF'],0,(.075+.09)*m*k);shift(s,['wristN','wristF'],0,(.075+.2)*m*k)},
  abductor:(s,m,k)=>{shift(s,TOPS.concat(ARMS),0,-.03*m,.2*m*(1-2*k))},
  sideLegRaise:(s,m,k)=>{const y=s.shC.y,x=s.shC.x;shift(s,TOPS,0,-.05*m*k,-.24*m*k);
    if(m)[['kneeN',.10,.05],['ankleN',.2,.13],['toeN',.2,.13]].forEach(([n,z,h])=>{s[n].z+=z*m*k;s[n].y+=h*m*k});
    sides((R,g)=>put(s,R,V(x+.36,y-.47,g*.17),V(-.3,-.6,g)))},
  /* дыхание: правильно поднимается ладонь на животе, ошибка — ладонь на груди */
  lyingBreath:(s,m,k)=>{const h=s.hipC,c=s.shC;[['N',1,.3,(1-m)],['F',-1,.74,m]].forEach(([R,g,f,r])=>{const P=lerp3(h,c,f);put(s,R,V(P.x,P.y+.125+.035*k*r,g*.03),V(0,-.35,g))})}
};
/* Ошибка «колени внутрь»: чем глубже сгиб, тем сильнее колени уходят друг к другу */
const kneesIn=(id,s)=>{const m=mixOf(id),e=ERR[id];if(!(m>0)||!e.knees)return;[['N',1],['F',-1]].forEach(([R,g])=>{const h=s['hip'+R],k=s['knee'+R],a=s['ankle'+R];
  k.z-=g*e.knees*m*Math.min(1,2*Math.max(0,1-(h.y-a.y)/.938))})};
window.YLEGS=(id,s)=>{legs(id,s);kneesIn(id,s);if(H3[id])H3[id](s,mixOf(id),s.k||0)};
const legs=(id,s)=>{if(HOOK3[id])HOOK3[id](s);if(!STANCE[id])return;[['N',1],['F',-1]].forEach(([R,m])=>{const h=s['hip'+R],k=s['knee'+R],a=s['ankle'+R],t=s['toe'+R];a.z+=m*.065;t.z+=m*.1;
  const line=a.z+(k.x-a.x)*(t.z-a.z)/(t.x-a.x),mid=(h.z+a.z)/2,b=Math.min(1,2*Math.max(0,1-(h.y-a.y)/.938));k.z=mid+(line-mid)*b})};
})();
