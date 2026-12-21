/* Yulia Fit — поправки для 3D-фигуры (подключается перед figure3d.js).
   Проверено на пробной странице 3d-test: хват, путь штанги, выпады, стойка в приседе. 2D-анимация не меняется. */
(function(){
const F=window.Fig;if(!F)return;
window.YANATV=10;
/* Упражнения, у которых 3D проверено. Остальные пока показываются прежней 2D-анимацией */
window.Y3D_OK={squat:1,rdl:1,lunge:1,plank:1,biceps:1,dbBench:1,incline:1,shoulder:1,lateral:1,pulldown:1,row:1,triceps:1,legExt:1,legPress:1,calf:1,
  abductor:1,sideLegRaise:1,cardio:1,chairStand:1,seatMarch:1,legExtChair:1,calfChair:1,balance:1,wallPush:1};
/* Куда смотрит ладонь: s- прямой хват (ладонь к телу у опущенной руки), s+ ладонь вперёд/вверх, med ладони друг к другу */
window.YGRIP={squat:'s-',rdl:'s-',lunge:'med',plank:'med',biceps:'s+',lateral:'lat',calf:'med',pulldown:'s-',row:'med',triceps:'s-',
  legExt:'med',abductor:'med',legPress:'med',calfChair:'s-',balance:'s-',wallPush:'wall',dbRow:'med',facePull:'med',hipThrust:'s-',legRaise:'s-'};
/* Снаряды, которых нет в анимации: ручки тренажёров, стул, стена */
window.Y3DX={legExt:{handles:1},abductor:{handles:1},legPress:{handles:1},
  chairStand:{chair:'seat'},seatMarch:{chair:'seat'},legExtChair:{chair:'seat'},calfChair:{chair:'front'},balance:{chair:'front'}};
window.YOPEN={wallPush:1};
/* Присед: гриф на верху спины, наклон корпуса для ровного пути штанги */
const FIX={squat:{A:{ua:94,fa:-109,t:-79},B:{t:-50,sh:118,th:8.5}}};
for(const id in FIX){const e=F.EXD[id];if(!e)continue;if(FIX[id].A)e.A=Object.assign({},e.A,FIX[id].A);if(FIX[id].B)e.B=Object.assign({},e.B,FIX[id].B)}
const tab=(t,k)=>{const x=Math.max(0,Math.min(1,k))*(t.length-1),i=Math.min(t.length-2,Math.floor(x)),u=x-i;return Array.isArray(t[0])?t[i].map((v,j)=>v+(t[i+1][j]-v)*u):t[i]+(t[i+1]-t[i])*u};
/* Румынская тяга: прямые руки, гриф скользит в 1–2 см перед ногами */
const RDL_ARM=[78.75,83,87,90.75,94,96.75,99.5,101.5,103.5,103.25,104];
/* Присед: поправка наклона, чтобы гриф шёл вертикально над серединой стопы */
const SQ_T=[0,1.9,3.6,5.2,6.4,7.2,7.4,6.9,5.6,3.3,0];
/* Выпад: задняя нога ровно назад, носок на полу, колено под таз */
const LUNGE_BACK=[[90,90,25],[90.5,104.55,28.5],[91,114.15,32],[91.5,123.45,35.5],[92,132.65,39],[92.5,141.85,42.5],[93,151.05,46],[93.5,160.35,49.5],[94,169.75,53],[94.5,179.3,56.5],[95,189,60]];
const holdChair=P=>{P.ua=P.fua=50;P.fa=P.ffa=40};
const POSE={
  calfChair:(P,k)=>holdChair(P),
  balance:(P,k)=>holdChair(P),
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
window.YPOSE=POSE;
window.Fig=Object.assign({},F,{poseAt:(id,k)=>{const P=F.poseAt(id,k);if(POSE[id])POSE[id](P,k);return P}});
/* Стойка: стопы на ширине плеч, носки наружу, колени по линии носков */
const STANCE={squat:1};
window.YLEGS=(id,s)=>{if(!STANCE[id])return;[['N',1],['F',-1]].forEach(([R,m])=>{const h=s['hip'+R],k=s['knee'+R],a=s['ankle'+R],t=s['toe'+R];a.z+=m*.065;t.z+=m*.1;
  const line=a.z+(k.x-a.x)*(t.z-a.z)/(t.x-a.x),mid=(h.z+a.z)/2,b=Math.min(1,2*Math.max(0,1-(h.y-a.y)/.938));k.z=mid+(line-mid)*b})};
})();
