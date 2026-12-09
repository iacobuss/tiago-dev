/* Visita 3D do apartamento 181 (Edifício Ipê, empreendimento fictício).
   Dois modos: "planta" (maquete sem teto, gira com o dedo) e "andar" (primeira pessoa:
   arrastar olha em volta, tocar no chão anda até lá). Medidas em metros. */
import * as THREE from './three.module.min.js';
import {RoomEnvironment} from './RoomEnvironment.js';
import {RoundedBoxGeometry} from './RoundedBoxGeometry.js';
import {GLTFLoader} from './GLTFLoader.js';

const palco=document.getElementById('palco');
const rot=document.getElementById('rotulo');
const reduz=matchMedia('(prefers-reduced-motion:reduce)').matches;
const $=s=>palco.querySelector(s);
const OLHO=1.62,PE=2.8;

/* ---------- renderizador ---------- */
const r=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'});
r.setPixelRatio(Math.min(devicePixelRatio||1,1.75));
r.outputColorSpace=THREE.SRGBColorSpace;
r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.2;
r.shadowMap.enabled=true;r.shadowMap.type=THREE.PCFSoftShadowMap;r.shadowMap.autoUpdate=false;
const corte=new THREE.Plane(new THREE.Vector3(0,-1,0),1.5);
r.clippingPlanes=[corte];
palco.prepend(r.domElement);
r.domElement.setAttribute('aria-hidden','true');

const cena=new THREE.Scene();
const FUNDO=new THREE.Color(0x11161F);
cena.background=FUNDO.clone();
const pm=new THREE.PMREMGenerator(r);
cena.environment=pm.fromScene(new RoomEnvironment(r),.04).texture;

const cam=new THREE.PerspectiveCamera(35,1,.05,400);
cam.rotation.order='YXZ';

/* ---------- texturas feitas em código (dados, sem canvas) ---------- */
const hash=(x,y)=>{let h=Math.imul(x,374761393)+Math.imul(y,668265263)|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295};
function ruido(x,y,P){const xi=Math.floor(x),yi=Math.floor(y),xf=x-xi,yf=y-yi,s=t=>t*t*(3-2*t);
  const m=v=>((v%P)+P)%P;const a=hash(m(xi),m(yi)),b=hash(m(xi+1),m(yi)),c=hash(m(xi),m(yi+1)),d=hash(m(xi+1),m(yi+1));
  const u=s(xf),v=s(yf);return a+(b-a)*u+(c-a)*v+(a-b-c+d)*u*v}
function fbm(x,y,P,o=4){let t=0,a=.5,f=1;for(let i=0;i<o;i++){t+=a*ruido(x*f,y*f,P*f);f*=2;a*=.5}return t}
function textura(w,h,fn){const d=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const c=fn(x,y),i=(y*w+x)*4;d[i]=c[0];d[i+1]=c[1];d[i+2]=c[2];d[i+3]=255}
  const t=new THREE.DataTexture(d,w,h);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.colorSpace=THREE.SRGBColorSpace;
  t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;
  t.anisotropy=Math.min(8,r.capabilities.getMaxAnisotropy());t.needsUpdate=true;return t}
const cl=v=>Math.max(0,Math.min(255,v|0));
/* tábuas de carvalho: 512 px = 2,4 m, 16 tábuas de 15 cm, 1,2 m de comprimento */
const T_MADEIRA=textura(512,512,(x,y)=>{const k=x>>5,off=(hash(k,7)*256)|0,yy=(y+off)%512,j=(yy>>8),id=k*3+j;
  const base=.86+hash(id,3)*.22,veio=Math.sin((yy*.045)+fbm(x*.09,yy*.012,64)*7)*.5+.5,fino=fbm(x*.6,yy*.04,512,2);
  let l=base*(.9+veio*.07+fino*.08);if((x&31)===0||(yy&255)===0)l*=.62;
  return [cl(168*l),cl(122*l),cl(84*l)]});
/* porcelanato 90x90: 512 px = 1,8 m */
const T_PEDRA=textura(512,512,(x,y)=>{const n=fbm(x/64,y/64,8),v=Math.abs(Math.sin(x*.012+y*.02+fbm(x/90,y/90,6)*6));
  let l=.93+n*.06-(v<.05?.06*(1-v/.05):0);if((x&255)<2||(y&255)<2)l=.8;return [cl(226*l),cl(221*l),cl(213*l)]});
/* mármore das bancadas */
const T_MARMORE=textura(512,512,(x,y)=>{const n=fbm(x/80,y/80,6.4,5),v=Math.abs(Math.sin((x+y*.6)*.01+n*9));
  const veia=Math.pow(1-Math.min(1,v*6),3);const l=.97-veia*.34-fbm(x/20,y/20,25.6,2)*.03;return [cl(240*l),cl(237*l),cl(232*l)]});
/* tapete de lã */
const T_LA=textura(256,256,(x,y)=>{const n=fbm(x/6,y/6,42.6,3),b=(x<14||y<14||x>241||y>241)?.86:1;const l=(.9+n*.14)*b;return [cl(206*l),cl(196*l),cl(178*l)]});
/* quadros abstratos (formas grandes, cores da marca) */
function T_QUADRO(sem){const c1=[229,160,74],c2=[33,46,70],c3=[236,230,219],c4=[176,110,72];
  return textura(256,320,(x,y)=>{const u=x/256,v=y/320;let c=c3;
    if(sem===0){const d=Math.hypot(u-.42,v-.38);c=d<.27?c1:(v>.62?c2:c3);if(v>.62&&u>.7)c=c4}
    else if(sem===1){c=v<.5?c2:c3;if(Math.hypot(u-.6,v-.5)<.2)c=c1}
    else{c=(u+v*.4<.6)?c4:c3;if(u>.55&&v>.2&&v<.8)c=c2}
    const g=.94+hash(x,y)*.06;return [cl(c[0]*g),cl(c[1]*g),cl(c[2]*g)]})}

/* texturas fotográficas do Poly Haven (CC0): reboco, taco em espinha, porcelanato e deck */
const TL=new THREE.TextureLoader();
function tx(n,cor=true){const t=TL.load('tx/'+n+'.webp',()=>{sujo=true});t.wrapS=t.wrapT=THREE.RepeatWrapping;
  if(cor)t.colorSpace=THREE.SRGBColorSpace;t.anisotropy=Math.min(8,r.capabilities.getMaxAnisotropy());return t}
const pbr=(n,o={})=>new THREE.MeshStandardMaterial(Object.assign({map:tx(n+'_diff'),normalMap:tx(n+'_nor',false),roughnessMap:tx(n+'_rough',false),envMapIntensity:.6},o));
/* ---------- materiais ---------- */
const M=(c,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.8,envMapIntensity:.55},o));
const mt={
  parede:pbr('white_stucco',{color:0xF7F1E8,side:THREE.DoubleSide,envMapIntensity:.4,normalScale:new THREE.Vector2(.6,.6)}),
  teto:M(0xF6F3EE,{roughness:1,envMapIntensity:.3}),
  rodape:M(0xE6E0D6,{roughness:.7}),
  madeira:pbr('herringbone_parquet',{envMapIntensity:.75}),
  pedra:M(0xffffff,{map:T_PEDRA,roughness:.25,envMapIntensity:.8}),
  deck:pbr('wood_floor_deck',{color:0xC9B7A6}),
  marmore:M(0xffffff,{map:T_MARMORE,roughness:.18,envMapIntensity:.9}),
  la:M(0xffffff,{map:T_LA,roughness:1,envMapIntensity:.2}),
  carvalho:M(0xE9D2BC,{map:T_MADEIRA,roughness:.5}),nogueira:M(0x5A3E2B,{roughness:.5}),
  boucle:M(0xE8E2D7,{roughness:1,envMapIntensity:.25}),linho:M(0xD9D1C3,{roughness:1,envMapIntensity:.25}),
  couro:M(0x8A5232,{roughness:.5}),grafite:M(0x2A2826,{roughness:.6}),preto:M(0x141414,{roughness:.35}),
  latao:M(0xC9A36A,{metalness:.85,roughness:.32,envMapIntensity:1}),inox:M(0xBFC2C4,{metalness:.9,roughness:.28,envMapIntensity:1}),
  louca:M(0xF7F5F1,{roughness:.18,envMapIntensity:.9}),travertino:M(0xD8C7AE,{roughness:.6}),
  ceramica:M(0xCFC6B8,{roughness:.7}),terracota:M(0xB4673E,{roughness:.8}),
  folha:M(0x4F7A3F,{roughness:.75,side:THREE.DoubleSide}),folha2:M(0x3C6534,{roughness:.75,side:THREE.DoubleSide}),
  azul:M(0x2D3E5C,{roughness:1,envMapIntensity:.25}),ambarT:M(0xC98A3E,{roughness:1,envMapIntensity:.25}),
  verde:M(0xA3AE96,{roughness:1,envMapIntensity:.25}),
  vidro:new THREE.MeshStandardMaterial({color:0xDCEBF2,transparent:true,opacity:.14,roughness:.04,metalness:0,envMapIntensity:1.2,depthWrite:false}),
  espelho:M(0xD8DDE0,{metalness:1,roughness:.04,envMapIntensity:1.3}),
  caixilho:M(0x2B2A29,{roughness:.45,metalness:.3}),
  luz:new THREE.MeshBasicMaterial({color:0xFFF1D6}),
  cupula:M(0xFFE2B0,{emissive:0xFFD49A,emissiveIntensity:1.4,roughness:1}),
  tela:M(0x0C0C0D,{roughness:.15,envMapIntensity:1})
};

/* ---------- ajudantes de modelagem ---------- */
const apto=new THREE.Group();cena.add(apto);
const bloq=[];               // pegadas dos móveis grandes (não dá para parar dentro)
const ignora=new Set();      // o que o toque atravessa (vidro, luzes)
function malha(geo,m,par=apto,sombra=true){const o=new THREE.Mesh(geo,m);o.castShadow=sombra;o.receiveShadow=true;par.add(o);return o}
/* caixa com base em y0; r = raio do arredondado */
function B(w,h,d,x,y0,z,m,o={}){const rr=o.r?Math.min(o.r,w/2-.001,h/2-.001,d/2-.001):0;
  const geo=rr>0?new RoundedBoxGeometry(w,h,d,3,rr):new THREE.BoxGeometry(w,h,d);
  const me=malha(geo,m,o.par||apto,o.sombra!==false);me.position.set(x,y0+h/2,z);
  if(o.rx)me.rotation.x=o.rx;if(o.ry)me.rotation.y=o.ry;if(o.rz)me.rotation.z=o.rz;
  if(m===mt.parede){const P=geo.attributes.position,N=geo.attributes.normal,U=geo.attributes.uv,e=1.8;
    for(let i=0;i<P.count;i++){const X=P.getX(i)+me.position.x,Y=P.getY(i)+me.position.y,Z=P.getZ(i)+me.position.z;
      const nx=Math.abs(N.getX(i)),ny=Math.abs(N.getY(i));U.setXY(i,(nx>.5?Z:X)/e,(ny>.5?Z:Y)/e)}}
  return me}
function Cil(rt,rb,h,x,y0,z,m,o={}){const me=malha(new THREE.CylinderGeometry(rt,rb,h,o.s||32,1,!!o.aberto),m,o.par||apto,o.sombra!==false);
  me.position.set(x,y0+h/2,z);return me}
function grupo(x,z,ry=0){const g=new THREE.Group();g.position.set(x,0,z);g.rotation.y=ry;apto.add(g);return g}
function bloqueia(g,folga=0){g.updateMatrixWorld(true);const b=new THREE.Box3().setFromObject(g);bloq.push([b.min.x-folga,b.min.z-folga,b.max.x+folga,b.max.z+folga])}

/* ---------- planta ---------- */
const SALAS={
  hall:{n:'Hall de entrada',r:[[5,0,7.4,4.4]],p:[6.2,1.0],y:Math.PI,piso:'pedra'},
  cozinha:{n:'Cozinha',r:[[0,0,5,4.4]],p:[4.55,1.7],y:Math.PI/2+.42,piso:'pedra',t:1},
  living:{n:'Living e jantar',r:[[0,4.4,10,11]],p:[8.9,5.3],y:2.45,piso:'madeira',t:0},
  corredor:{n:'Circulação',r:[[10,4.4,16,5.6]],p:[10.5,5],y:-Math.PI/2,piso:'madeira'},
  suite2:{n:'Suíte 2',r:[[7.4,0,11.2,4.4]],p:[10.5,3.6],y:Math.PI/4+.15,piso:'madeira'},
  suite3:{n:'Suíte 3',r:[[11.2,0,14,4.4]],p:[11.9,3.8],y:-Math.PI/4-.2,piso:'madeira'},
  banho:{n:'Banho social',r:[[14,0,16,4.4]],p:[15,3.9],y:0,piso:'pedra'},
  master:{n:'Suíte master',r:[[12.8,5.6,16,8.2],[10,8.2,16,11]],p:[11.1,8.8],y:-Math.PI/2-.3,piso:'madeira',t:2},
  banhoM:{n:'Banho master',r:[[10,5.6,12.8,8.2]],p:[12.3,7.5],y:Math.PI/4+.1,piso:'pedra',t:3},
  varanda:{n:'Varanda gourmet',r:[[0,11,16,13.2]],p:[5.4,11.5],y:-Math.PI*.78,piso:'deck',t:4}
};
const ORDEM=['hall','living','cozinha','varanda','suite2','suite3','banho','master','banhoM'];
/* nós de navegação: cada retângulo vira um nó */
const NOS=[];for(const k in SALAS)SALAS[k].r.forEach((q,i)=>NOS.push({k,i,q}));
const no=(k,i=0)=>NOS.findIndex(n=>n.k===k&&n.i===i);
/* passagens: [nó A, nó B, x, z, eixo que se cruza] */
const PASSA=[[no('cozinha'),no('living'),2.6,4.4,'z'],[no('hall'),no('living'),6.2,4.4,'z'],[no('cozinha'),no('hall'),5,3.8,'x'],
  [no('living'),no('corredor'),10,5,'x'],[no('corredor'),no('suite2'),10.65,4.4,'z'],[no('corredor'),no('suite3'),12.6,4.4,'z'],
  [no('corredor'),no('banho'),14.9,4.4,'z'],[no('corredor'),no('master',0),14.8,5.6,'z'],[no('master',0),no('master',1),14.4,8.2,'z'],
  [no('master',0),no('banhoM'),12.8,7.6,'x'],[no('living'),no('varanda'),7.85,11,'z'],[no('master',1),no('varanda'),14.7,11,'z']];

/* paredes: [x1,z1,x2,z2,espessura,[[a,b,tipo,lado]]]
   tipos: p porta aberta, pf porta de entrada fechada, a vão livre, j janela, jb janela alta, v vidro do piso ao teto, c porta de correr aberta */
const PAR=[
  [0,0,16,0,.22,[[1.3,3.7,'j'],[5.7,6.7,'pf'],[8.4,10.2,'j'],[11.9,13.4,'j'],[14.7,15.5,'jb']]],
  [0,0,0,11,.22,[]],[16,0,16,11,.22,[[1.1,1.9,'jb']]],
  [0,11,16,11,.18,[[.15,6.85,'v'],[6.85,8.85,'c'],[8.85,9.92,'v'],[10.08,13.95,'v'],[13.95,15.45,'c'],[15.45,15.85,'v']]],
  [0,11,0,13.2,.22,[]],[16,11,16,13.2,.22,[]],
  [5,0,5,3.2,.12,[]],[5,4.4,7.4,4.4,.12,[[5.2,7.2,'a']]],[7.4,0,7.4,4.4,.12,[]],
  [7.4,4.4,16,4.4,.12,[[10.25,11.05,'p',-1],[12.2,13,'p',-1],[14.5,15.3,'p',-1]]],
  [11.2,0,11.2,4.4,.12,[]],[14,0,14,4.4,.12,[]],
  [10,5.6,10,11,.12,[]],[10,5.6,16,5.6,.12,[[14.4,15.2,'p',1]]],
  [12.8,5.6,12.8,8.2,.12,[[7.2,8,'p',1]]],[10,8.2,12.8,8.2,.12,[]]
];
const SOLIDO=[];   // segmentos 2D que barram o caminho
function peca(hz,c,a,b,esp,y0,y1,m){const L=b-a;if(L<=0||y1<=y0)return;
  const w=hz?L:esp,d=hz?esp:L,x=hz?(a+b)/2:c,z=hz?c:(a+b)/2;B(w,y1-y0,d,x,y0,z,m)}
PAR.forEach(([x1,z1,x2,z2,esp,abs])=>{
  const hz=z1===z2,c=hz?z1:x1,ini=hz?Math.min(x1,x2):Math.min(z1,z2),fim=hz?Math.max(x1,x2):Math.max(z1,z2);
  const seg=(a,b)=>SOLIDO.push(hz?[a,c,b,c,esp]:[c,a,c,b,esp]);
  let cur=ini-esp/2;const ord=abs.slice().sort((p,q)=>p[0]-q[0]);
  for(const [a,b,tp,lado] of ord){
    peca(hz,c,cur,a,esp,0,PE,mt.parede);seg(Math.max(ini,cur),a);
    const topo=tp==='a'?2.45:tp==='v'||tp==='c'?2.72:2.18;
    peca(hz,c,a,b,esp,topo,PE,mt.parede);
    if(tp==='j'||tp==='jb'){const s=tp==='j'?.92:1.5,t=tp==='j'?2.3:2.12;peca(hz,c,a,b,esp,0,s-.03,mt.parede);
      peca(hz,c,a,b,esp+.04,s-.03,s,mt.louca);
      const v=peca2(hz,c,a,b,.02,s,t,mt.vidro);
      peca(hz,c,a,a+.05,.07,s,t,mt.caixilho);peca(hz,c,b-.05,b,.07,s,t,mt.caixilho);peca(hz,c,a,b,.07,t-.05,t,mt.caixilho);
      if(b-a>1.4)peca(hz,c,(a+b)/2-.025,(a+b)/2+.025,.07,s,t,mt.caixilho);seg(a,b)}
    if(tp==='v'){peca2(hz,c,a,b,.02,0,topo,mt.vidro);peca(hz,c,a,b,.09,0,.06,mt.caixilho);peca(hz,c,a,b,.09,topo-.06,topo,mt.caixilho);
      const n=Math.max(1,Math.round((b-a)/1.35));for(let i=0;i<=n;i++){const p=a+(b-a)*i/n;peca(hz,c,p-.025,p+.025,.09,0,topo,mt.caixilho)}seg(a,b)}
    if(tp==='c'){peca(hz,c,a,b,.09,0,.03,mt.caixilho);peca(hz,c,a,b,.09,topo-.06,topo,mt.caixilho);
      /* folha de correr aberta, por trás do vidro vizinho */
      const L=b-a;peca2(hz,c-.07,b-.02,b+L-.06,.02,.03,topo-.06,mt.vidro);
      peca(hz,c-.07,b-.04,b,.06,.03,topo-.06,mt.caixilho);peca(hz,c-.07,b+L-.1,b+L-.06,.06,.03,topo-.06,mt.caixilho)}
    if(tp==='pf'){peca(hz,c,a,b,.06,0,2.18,mt.nogueira);
      B(.03,.36,.03,hz?a+.12:c+.05,1,hz?c+.05:a+.12,mt.latao);seg(a,b);
      /* batente */peca(hz,c,a-.012,a+.04,esp+.03,0,2.19,mt.carvalho);peca(hz,c,b-.04,b+.012,esp+.03,0,2.19,mt.carvalho);peca(hz,c,a-.012,b+.012,esp+.03,2.14,2.19,mt.carvalho)}
    if(tp==='p'){/* folha aberta 90° encostada na parede */
      const L=b-a,s=lado;const fx=hz?a+.065:c+s*(L/2+esp/2),fz=hz?c+s*(L/2+esp/2):a+.065;
      B(hz?.04:L-.04,2.1,hz?L-.04:.04,fx,.01,fz,mt.carvalho);
      peca(hz,c,a-.012,a+.04,esp+.03,0,2.19,mt.carvalho);peca(hz,c,b-.04,b+.012,esp+.03,0,2.19,mt.carvalho);peca(hz,c,a-.012,b+.012,esp+.03,2.14,2.19,mt.carvalho)}
    cur=b}
  peca(hz,c,cur,fim+esp/2,esp,0,PE,mt.parede);seg(cur,fim);
});
function peca2(hz,c,a,b,esp,y0,y1,m){const L=b-a,w=hz?L:esp,d=hz?esp:L;
  const me=malha(new THREE.BoxGeometry(w,y1-y0,d),m,apto,false);me.receiveShadow=false;
  me.position.set(hz?(a+b)/2:c,(y0+y1)/2,hz?c:(a+b)/2);ignora.add(me);return me}

/* pisos (UV no espaço do mundo para a madeira seguir de um cômodo para o outro) */
const pisos=[];
function piso(q,m,esc){const [x0,z0,x1,z1]=q,w=x1-x0,d=z1-z0,g=new THREE.PlaneGeometry(w,d);g.rotateX(-Math.PI/2);g.translate(x0+w/2,0,z0+d/2);
  const p=g.attributes.position,uv=g.attributes.uv;for(let i=0;i<p.count;i++)uv.setXY(i,p.getX(i)/esc,-p.getZ(i)/esc);
  const me=malha(g,m,apto,false);me.userData.piso=true;pisos.push(me);return me}
for(const k in SALAS){const s=SALAS[k];s.r.forEach(q=>piso(q,mt[s.piso],s.piso==='pedra'?1.8:2.4))}
/* laje, teto e rodapés */
B(16.5,.32,13.7,8,-.34,6.6,M(0x3A3E46,{roughness:.9}));
const teto=new THREE.Mesh(new THREE.PlaneGeometry(16.4,13.6),mt.teto);teto.rotation.x=Math.PI/2;teto.position.set(8,PE,6.6);teto.receiveShadow=true;apto.add(teto);
SOLIDO.forEach(([x1,z1,x2,z2,esp])=>{if(z2>11.01||z1>11.01||!esp)return;const hz=z1===z2,L=hz?x2-x1:z2-z1;if(L<.1)return;
  B(hz?L:esp+.03,.09,hz?esp+.03:L,(x1+x2)/2,0,(z1+z2)/2,mt.rodape,{sombra:false})});
/* luzes embutidas no teto */
const spots=new THREE.CircleGeometry(.065,20);spots.rotateX(Math.PI/2);
for(const k in SALAS){if(k==='varanda')continue;SALAS[k].r.forEach(([x0,z0,x1,z1])=>{
  const nx=Math.max(1,Math.round((x1-x0)/2)),nz=Math.max(1,Math.round((z1-z0)/2));
  for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){const m=malha(spots,mt.luz,apto,false);m.position.set(x0+(i+.5)*(x1-x0)/nx,PE-.005,z0+(j+.5)*(z1-z0)/nz);ignora.add(m)}})}

/* ---------- móveis ---------- */
function sofa(par,len){const n=3,cw=(len-.36)/n;
  B(len,.22,.96,0,.1,0,mt.boucle,{r:.05,par});
  for(let i=0;i<n;i++){const x=-len/2+.18+cw*(i+.5);
    B(cw-.02,.16,.66,x,.31,.1,mt.boucle,{r:.06,par});B(cw-.04,.44,.24,x,.33,-.31,mt.boucle,{r:.09,par,rx:-.12})}
  B(.18,.62,.96,-len/2+.09,.1,0,mt.boucle,{r:.07,par});B(.18,.62,.96,len/2-.09,.1,0,mt.boucle,{r:.07,par});
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>B(.05,.1,.05,a*(len/2-.1),0,b*.38,mt.nogueira,{par}));
  B(.4,.38,.14,-len/2+.5,.42,.0,mt.ambarT,{r:.06,par,rx:-.25,ry:.3});B(.38,.36,.13,len/2-.52,.42,.02,mt.azul,{r:.06,par,rx:-.25,ry:-.25})}
function poltrona(par){B(.78,.18,.8,0,.2,0,mt.couro,{r:.06,par});B(.74,.5,.14,0,.3,-.33,mt.couro,{r:.06,par,rx:-.15});
  B(.12,.36,.72,-.36,.2,0,mt.couro,{r:.05,par});B(.12,.36,.72,.36,.2,0,mt.couro,{r:.05,par});
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>B(.035,.2,.035,a*.33,0,b*.33,mt.nogueira,{par}))}
function cadeira(par){B(.46,.06,.46,0,.44,0,mt.linho,{r:.02,par});B(.44,.42,.04,0,.5,-.21,mt.carvalho,{r:.015,par});
  [[-1,-1],[1,-1],[-1,1],[1,1]].forEach(([a,b])=>B(.03,.44,.03,a*.2,0,b*.2,mt.carvalho,{par}))}
function cama(par,w,len,capa,manta){B(w+.12,.28,len+.04,0,.08,0,mt.linho,{r:.04,par});B(w,.24,len-.06,0,.34,.02,mt.louca,{r:.08,par});
  B(w+.06,.07,len*.64,0,.56,len*.17,capa,{r:.03,par});B(w+.1,.075,.5,0,.575,len*.36,manta,{r:.03,par});
  const np=w>1.7?2:w>1.3?2:1;for(let i=0;i<np;i++){const x=np===1?0:(i?1:-1)*w/4.2;
    B(w/np-.12,.16,.44,x,.6,-len/2+.32,mt.louca,{r:.07,par,rx:-.35});B(w/np-.22,.13,.36,x,.62,-len/2+.52,capa===mt.azul?mt.linho:mt.ambarT,{r:.06,par,rx:-.3})}
  B(w+.5,1.15,.12,0,0,-len/2-.06,mt.linho,{r:.05,par});
  for(let i=0;i<5;i++)B((w+.46)/5-.03,.9,.05,-((w+.46)/2)+(i+.5)*(w+.46)/5,.22,-len/2,mt.linho,{r:.02,par})}
function criado(par,x,z){B(.5,.42,.4,x,.06,z,mt.nogueira,{r:.02,par});B(.46,.04,.36,x,.48,z,mt.carvalho,{par});
  Cil(.06,.08,.3,x,.52,z,mt.ceramica,{par});Cil(.11,.15,.2,x,.82,z,mt.cupula,{par,aberto:true,sombra:false})}
function armario(par,w,h=2.55,d=.6){B(w,h,d,0,0,0,mt.carvalho,{par});const n=Math.max(2,Math.round(w/.55));
  for(let i=1;i<n;i++)B(.006,h-.04,.004,-w/2+w*i/n,.02,d/2+.002,mt.nogueira,{par,sombra:false});
  for(let i=0;i<n;i++)B(.02,.6,.025,-w/2+w*(i+.5)/n+(i%2?-.18:.18)*w/n*1.5,1,d/2+.015,mt.latao,{par,sombra:false})}
function planta(x,z,h=1.4,vaso=mt.ceramica){Cil(.2,.16,.44,x,0,z,vaso);Cil(.012,.012,h-.4,x,.44,z,mt.nogueira,{s:6});
  const n=Math.round(h*18);for(let i=0;i<n;i++){const a=hash(i,(x*10)|0)*6.28,y=.65+(h-.6)*(i/n)+hash(i,3)*.15,rr=.12+hash(i,9)*.3;
    const f=malha(new THREE.SphereGeometry(.1,12,8),i%3?mt.folha:mt.folha2);f.scale.set(1.5,.22,.7);
    f.position.set(x+Math.cos(a)*rr,y,z+Math.sin(a)*rr);f.rotation.set(hash(i,4)-.5,-a,(hash(i,5)-.5)*.8)}}
function quadro(x,y,z,w,h,ry,sem){const g=grupo(x,z,ry);B(w+.06,h+.06,.035,0,y-h/2-.03,0,mt.preto,{par:g,sombra:false});
  const q=new THREE.Mesh(new THREE.PlaneGeometry(w,h),M(0xffffff,{map:T_QUADRO(sem),roughness:.9}));q.position.set(0,y,.02);g.add(q)}
function pendente(x,z,y=1.85,rr=.22){Cil(.004,.004,PE-y,x,y,z,mt.preto,{s:6,sombra:false});
  Cil(.03,rr,.2,x,y-.2,z,mt.grafite,{aberto:true,sombra:false});const d=new THREE.Mesh(new THREE.CircleGeometry(rr*.96,24),mt.cupula);
  d.rotation.x=Math.PI/2;d.position.set(x,y-.195,z);apto.add(d);ignora.add(d)}

/* hall */
B(1.1,.08,.36,7.15,.82,2.1,mt.nogueira,{ry:Math.PI/2});B(.04,.82,.3,7.15,0,1.6,mt.latao);B(.04,.82,.3,7.15,0,2.6,mt.latao);
{const e=Cil(.34,.34,.02,7.33,1.2,2.1,mt.espelho,{s:40});e.rotation.z=Math.PI/2;e.position.y=1.62;
 const a=Cil(.37,.37,.015,7.335,1.2,2.1,mt.latao,{s:40});a.rotation.z=Math.PI/2;a.position.y=1.62}

/* living: parede da TV em ripas */
for(let z=5.9;z<10.2;z+=.075)B(.045,PE-.02,.05,.13,0,z,mt.nogueira,{sombra:false});
B(.05,.92,1.62,.19,1.12,8.05,mt.tela);bloq.push([.1,7,.7,9.1]);
B(4.2,.015,3.3,2.7,0,8.05,mt.la,{sombra:false});
bloq.push([3.2,6.6,4.3,9.5],[1.0,9.6,2.1,10.7]);
bloq.push([1.7,7.5,2.8,8.6]);
/* luminária de piso */
Cil(.14,.16,.02,4.0,0,6.25,mt.preto);Cil(.01,.01,1.5,4.0,0,6.25,mt.preto,{s:6});Cil(.12,.2,.24,4.0,1.42,6.25,mt.cupula,{aberto:true,sombra:false});
/* jantar */
B(2.4,.05,1.0,7.2,.72,7.4,mt.carvalho,{r:.02});B(.08,.7,.7,6.35,.02,7.4,mt.carvalho);B(.08,.7,.7,8.05,.02,7.4,mt.carvalho);
B(1.8,.02,.08,7.2,.3,7.4,mt.carvalho);

bloq.push([5.8,6.4,8.6,8.4]);

Cil(.09,.07,.22,7.2,.77,7.4,mt.ceramica);
/* aparador e quadro na parede da suíte */
B(2.0,.6,.42,8.7,.1,4.71,mt.nogueira,{r:.02});B(2.0,.03,.44,8.7,.7,4.71,mt.travertino);quadro(8.7,1.65,4.47,1.1,1.3,0,0);


/* cortinas de voal nas pontas da fachada */
const voal=M(0xF4F1EA,{roughness:1,transparent:true,opacity:.82,side:THREE.DoubleSide,envMapIntensity:.2});
[[.35,.5],[9.4,.6],[10.4,.5],[15.5,.6]].forEach(([x,w])=>{for(let i=0;i<5;i++){const m=malha(new THREE.CylinderGeometry(.07,.07,PE-.06,10,1,true,0,Math.PI),voal,apto,false);
  m.position.set(x-w/2+i*w/4,(PE-.06)/2,10.82);m.rotation.y=i%2?0:Math.PI;ignora.add(m)}});
/* cozinha */
B(5,.86,.62,2.5,.08,.31,mt.grafite);B(5,.04,.66,2.5,.9,.33,mt.marmore);B(5,.08,.58,2.5,0,.29,mt.preto,{sombra:false});
for(let i=1;i<8;i++)B(.005,.8,.004,i*5/8,.1,.623,mt.preto,{sombra:false});
B(.8,.02,.46,2.5,.94,.33,mt.inox);Cil(.012,.012,.32,2.5,.94,.12,mt.inox,{s:8});
B(.62,.01,.5,4.1,.94,.33,mt.preto);
B(.66,2.5,1.9,.35,0,1.6,mt.grafite);B(.004,2.4,.004,.685,.06,1.6,mt.preto,{sombra:false});B(.02,.9,.02,.69,1.1,1.5,mt.latao);B(.02,.9,.02,.69,1.1,1.7,mt.latao);
B(.66,.6,1.9,.35,2.2,1.6,mt.grafite);
/* ilha com cascata de mármore */
B(2.4,.86,.9,2.6,0,3.1,mt.carvalho);B(2.72,.05,1.05,2.6,.86,3.1,mt.marmore);B(.05,.91,1.05,1.24,0,3.1,mt.marmore);B(.05,.91,1.05,3.96,0,3.1,mt.marmore);
[1.85,2.6,3.35].forEach(x=>{Cil(.19,.19,.05,x,.68,3.88,mt.couro);Cil(.012,.012,.68,x,0,3.88,mt.latao,{s:8});Cil(.18,.18,.012,x,.25,3.88,mt.latao,{s:24,aberto:true})});
bloq.push([1.2,2.5,4.0,3.7]);

Cil(.13,.1,.12,2.9,.91,3.0,mt.ceramica);for(let i=0;i<3;i++)malha(new THREE.SphereGeometry(.05,10,8),mt.terracota).position.set(2.85+i*.06,1.0,3.0);
/* suíte 2 */
{const g=grupo(7.46+1.05,2.2,-Math.PI/2);cama(g,1.6,2.05,mt.verde,mt.linho);bloqueia(g)}
criado(apto,7.75,1.0);criado(apto,7.75,3.4);
{const g=grupo(10.9,1.6,-Math.PI/2);armario(g,2.9);bloqueia(g)}
B(1.6,.015,2.2,9.3,0,2.2,mt.la,{sombra:false});
/* suíte 3 */
{const g=grupo(13.94-1.0,2.6,Math.PI/2);cama(g,1.4,2.0,mt.azul,mt.ambarT);bloqueia(g)}
criado(apto,13.7,1.35);
B(1.2,.04,.55,12.4,.74,.4,mt.carvalho);B(.04,.74,.5,11.82,0,.4,mt.carvalho);B(.04,.74,.5,12.98,0,.4,mt.carvalho);
{const g=grupo(12.4,.95,Math.PI);cadeira(g)}
/* banho social */
B(.5,.04,1.1,15.72,.82,3.0,mt.marmore);B(.46,.4,1.06,15.74,.42,3.0,mt.nogueira);
B(.02,.9,.7,15.88,1.1,3.0,mt.espelho);Cil(.17,.15,.12,15.68,.86,3.0,mt.louca);
B(.38,.42,.56,15.6,0,1.75,mt.louca,{r:.1});B(.38,.32,.18,15.8,.4,1.75,mt.louca,{r:.04});
peca2(false,14.9,0,1.15,.02,0,2.1,mt.vidro);B(.9,.02,1.05,15.5,0,.6,mt.pedra,{sombra:false});Cil(.11,.11,.015,15.5,2.15,.55,mt.inox);
bloq.push([15.3,1.3,16,3.6]);
/* suíte master */
{const g=grupo(16-.12-1.1,9.0,-Math.PI/2);cama(g,1.95,2.15,mt.linho,mt.azul);bloqueia(g)}
criado(apto,15.62,7.7);criado(apto,15.62,10.3);

B(2.9,.015,3.2,14.2,0,9.0,mt.la,{sombra:false});
{const g=grupo(10.33,9.6,Math.PI/2);armario(g,2.4);bloqueia(g)}

quadro(14.2,1.75,5.67,1.5,.9,0,1);

/* banho master */
B(1.6,.04,.52,11.0,.84,7.9,mt.marmore);B(1.6,.42,.5,11.0,.42,7.9,mt.nogueira);
B(1.3,.8,.02,11.0,1.1,8.13,mt.espelho);[10.6,11.4].forEach(x=>Cil(.17,.15,.13,x,.88,7.9,mt.louca));
B(1.72,.56,.8,11.25,0,6.05,mt.louca,{r:.26});B(1.5,.05,.6,11.25,.5,6.05,M(0xBFD3DC,{roughness:.05,envMapIntensity:1.2}),{r:.02});
B(.38,.42,.56,12.42,0,6.15,mt.louca,{r:.1});
bloq.push([10.3,5.6,12.2,6.5],[10.2,7.6,11.8,8.2]);
/* banho: banco de madeira */
/* varanda gourmet */
B(.62,.9,2.6,.36,0,12.0,mt.grafite);B(.66,.04,2.64,.36,.9,12.0,mt.marmore);B(.5,.02,.7,.36,.94,11.7,mt.preto);

B(1.2,.3,.6,3.2,0,12.5,mt.travertino,{r:.03});
B(1.6,.05,.9,7.6,.72,12.3,mt.carvalho,{r:.02});B(.06,.7,.6,7.0,.02,12.3,mt.carvalho);B(.06,.7,.6,8.2,.02,12.3,mt.carvalho);
[[7.2,11.72,0],[8.0,11.72,0],[7.2,12.88,Math.PI],[8.0,12.88,Math.PI]].forEach(([x,z,ry])=>cadeira(grupo(x,z,ry)));
bloq.push([2,11.1,4.4,12.9],[6.6,11.6,8.6,13]);
[[12.0,12.3],[13.2,12.3]].forEach(([x,z])=>{B(.7,.3,1.8,x,0,z,mt.carvalho,{r:.04});B(.62,.12,1.6,x,.3,z+.05,mt.linho,{r:.05});B(.6,.35,.12,x,.38,z-.72,mt.linho,{r:.05,rx:-.4})});

/* ---------- modelos prontos (Poly Haven CC0 e Khronos CC BY 4.0), carregados sob demanda ---------- */
const carregador=new GLTFLoader();const cache={};let faltam=0;
const glb=n=>cache[n]||(cache[n]=new Promise((ok,erro)=>carregador.load('m3d/'+n+'.json',g=>ok(g.scene),undefined,erro)));
function poe(n,x,z,ry=0,o={}){faltam++;glb(n).then(src=>{const m=src.clone(true);m.rotation.y=ry;if(o.esc)m.scale.setScalar(o.esc);
  m.updateMatrixWorld(true);let b=new THREE.Box3().setFromObject(m);
  m.position.set(x-(b.min.x+b.max.x)/2,o.topo!=null?o.topo-b.max.y:(o.y||0)-b.min.y,z-(b.min.z+b.max.z)/2);
  m.traverse(c=>{if(c.isMesh){c.castShadow=o.sombra!==false;c.receiveShadow=true;alvos.push(c);if(c.material&&c.material.envMapIntensity!=null)c.material.envMapIntensity=.8}});
  apto.add(m);if(--faltam===0)r.shadowMap.needsUpdate=true;sujo=true}).catch(()=>{faltam--})}
let mobiliado=false;
function mobilia(){if(mobiliado)return;mobiliado=true;
  poe('SheenWoodLeatherSofa',3.75,8.05,-Math.PI/2);
  poe('mid_century_lounge_chair',1.55,10.15,Math.PI*.78);
  poe('coffee_table_round_01',2.3,8.05);
  poe('modern_wooden_cabinet',.42,8.05,Math.PI/2);
  [-.75,0,.75].forEach(dx=>{poe('dining_chair_02',7.2+dx,6.7,0);poe('dining_chair_02',7.2+dx,8.1,Math.PI)});
  [[6.75,7.4],[7.65,7.4],[2.0,3.1],[3.2,3.1]].forEach(([x,z])=>poe('modern_ceiling_lamp_01',x,z,0,{topo:PE,sombra:false}));
  poe('potted_plant_02',.6,10.35,0,{esc:1.8});poe('potted_plant_02',9.35,10.4,1,{esc:1.6});poe('potted_plant_02',5.55,.75,2,{esc:1.5});poe('potted_plant_02',12.9,10.5,.5,{esc:1.7});
  poe('ceramic_vase_01',8.05,4.7,0,{y:.73});poe('ceramic_vase_02',7.15,1.7,0,{y:.9});
  poe('modern_arm_chair_01',11.2,10.3,Math.PI*.8);poe('Ottoman_01',13.3,9.0,Math.PI/2);
  poe('GlamVelvetSofa',3.2,11.7,0);
  poe('potted_plant_02',9.3,12.75,0,{esc:1.6});poe('potted_plant_02',15.45,12.75,1,{esc:1.7});poe('potted_plant_04',2.3,12.5,0,{y:.3,esc:1.2})}

/* guarda-corpo de vidro */
peca2(true,13.2,0,16,.02,.03,1.08,mt.vidro);B(16,.04,.07,8,1.08,13.2,mt.inox);B(16,.03,.07,8,0,13.2,mt.inox);
SOLIDO.push([0,13.2,16,13.2]);

/* luzes */
cena.add(new THREE.HemisphereLight(0xFFF6EA,0xA89C8C,1.15));
const sol=new THREE.DirectionalLight(0xFFEBD0,3.2);sol.position.set(-6,11,30);sol.target.position.set(8,0,5);cena.add(sol.target);
sol.castShadow=true;sol.shadow.mapSize.set(2048,2048);Object.assign(sol.shadow.camera,{left:-12,right:12,top:12,bottom:-12,near:2,far:60});
sol.shadow.bias=-.0004;sol.shadow.normalBias=.02;cena.add(sol);
const quente=new THREE.PointLight(0xFFC98A,4,7,1.6);quente.position.set(7.2,1.6,7.4);cena.add(quente);
const quente2=new THREE.PointLight(0xFFC98A,3,6,1.6);quente2.position.set(2.6,1.6,3.1);cena.add(quente2);
apto.traverse(o=>{if(o.isMesh&&o.material===mt.vidro)o.castShadow=false});

/* céu e cidade lá fora (só no modo andar) */
const fora=new THREE.Group();fora.visible=false;cena.add(fora);
const ceu=new THREE.Mesh(new THREE.SphereGeometry(150,24,12),new THREE.MeshBasicMaterial({color:0x55A1DD,side:THREE.BackSide,toneMapped:false,fog:false,depthWrite:false}));
ceu.position.set(8,0,6.6);ceu.renderOrder=-2;fora.add(ceu);
new THREE.TextureLoader().load('fotos/vista.webp',t=>{t.colorSpace=THREE.SRGBColorSpace;t.wrapS=THREE.MirroredRepeatWrapping;t.repeat.set(3,1);
  t.anisotropy=4;const R=70,h=2*Math.PI*R/3/1.5,g=new THREE.CylinderGeometry(R,R,h,72,1,true);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({map:t,side:THREE.BackSide,toneMapped:false,depthWrite:false}));
  m.position.set(8,.2+h*.01,6.6);m.renderOrder=-1;fora.add(m);sujo=true});

/* realce de cômodo na maquete e anel do chão */
const realces=NOS.map(n=>{const [x0,z0,x1,z1]=n.q,g=new THREE.PlaneGeometry(x1-x0-.06,z1-z0-.06);g.rotateX(-Math.PI/2);
  const m=new THREE.Mesh(g,new THREE.MeshBasicMaterial({color:0xE5A04A,transparent:true,opacity:0,depthWrite:false}));
  m.position.set((x0+x1)/2,.015,(z0+z1)/2);apto.add(m);ignora.add(m);return m});
const anel=new THREE.Group();anel.visible=false;cena.add(anel);
{const a=new THREE.Mesh(new THREE.RingGeometry(.2,.245,48),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.95,depthWrite:false}));
 const d=new THREE.Mesh(new THREE.CircleGeometry(.2,48),new THREE.MeshBasicMaterial({color:0xffffff,transparent:true,opacity:.22,depthWrite:false}));
 [a,d].forEach(m=>{m.rotation.x=-Math.PI/2;anel.add(m)})}

/* ---------- navegação ---------- */
const dentro=(q,x,z,f=0)=>x>=q[0]-f&&x<=q[2]+f&&z>=q[1]-f&&z<=q[3]+f;
const noDe=(x,z)=>{let i=NOS.findIndex(n=>dentro(n.q,x,z,-.001));if(i<0)i=NOS.findIndex(n=>dentro(n.q,x,z,.05));return i};
function cruza(ax,az,bx,bz){/* o segmento cruza alguma parede sólida? */
  for(const [x1,z1,x2,z2] of SOLIDO){const d=(bx-ax)*(z2-z1)-(bz-az)*(x2-x1);if(Math.abs(d)<1e-9)continue;
    const t=((x1-ax)*(z2-z1)-(z1-az)*(x2-x1))/d,u=((x1-ax)*(bz-az)-(z1-az)*(bx-ax))/d;if(t>.001&&t<.999&&u>=-.02&&u<=1.02)return true}return false}
function ajusta(x,z){/* leva o alvo para um ponto livre dentro do cômodo */
  const i=noDe(x,z);if(i<0)return null;const q=NOS[i].q,f=.32;
  x=Math.min(q[2]-f,Math.max(q[0]+f,x));z=Math.min(q[3]-f,Math.max(q[1]+f,z));
  for(const b of bloq){if(x>b[0]-.25&&x<b[2]+.25&&z>b[1]-.25&&z<b[3]+.25){
    const op=[[b[0]-.3,z],[b[2]+.3,z],[x,b[1]-.3],[x,b[3]+.3]].filter(([a,c])=>dentro(q,a,c,-.25))
      .sort((p,s)=>Math.hypot(p[0]-x,p[1]-z)-Math.hypot(s[0]-x,s[1]-z));if(op[0]){x=op[0][0];z=op[0][1]}}}
  return [x,z]}
function rota(ax,az,bx,bz){const a=noDe(ax,az),b=noDe(bx,bz);if(a<0||b<0)return null;
  if(a===b||!cruza(ax,az,bx,bz))return [[ax,az],[bx,bz]];
  const ant=new Map([[a,null]]),fila=[a];while(fila.length){const n=fila.shift();if(n===b)break;
    PASSA.forEach((p,pi)=>{const o=p[0]===n?p[1]:p[1]===n?p[0]:-1;if(o>=0&&!ant.has(o)){ant.set(o,[n,pi]);fila.push(o)}})}
  if(!ant.has(b))return null;const pass=[];let n=b;while(ant.get(n)){const [m,pi]=ant.get(n);pass.unshift([pi,m,n]);n=m}
  const pts=[[ax,az]];pass.forEach(([pi,de,para])=>{const p=PASSA[pi],c=NOS[para].q,cx=(c[0]+c[2])/2,cz=(c[1]+c[3])/2;
    if(p[4]==='z'){const s=Math.sign(cz-p[3])||1;pts.push([p[2],p[3]-s*.45],[p[2],p[3]+s*.45])}
    else{const s=Math.sign(cx-p[2])||1;pts.push([p[2]-s*.45,p[3]],[p[2]+s*.45,p[3]])}});
  pts.push([bx,bz]);
  /* encurta: pula pontos quando a linha reta não cruza parede */
  const out=[pts[0]];let i=0;while(i<pts.length-1){let j=pts.length-1;while(j>i+1&&cruza(pts[i][0],pts[i][1],pts[j][0],pts[j][1]))j--;out.push(pts[j]);i=j}
  return out}

/* ---------- estado da câmera ---------- */
const est={modo:'planta',imersivo:false,yaw:Math.PI,pitch:-.05,alvoYaw:Math.PI,alvoPitch:-.05,pos:new THREE.Vector3(6.2,OLHO,1),
  orb:{th:-.65,ph:.95,alvoTh:-.65,alvoPh:.95,zoom:1,alvoZoom:1},anim:null,sala:'hall'};
const CENTRO=new THREE.Vector3(8,.2,6.6);
function fovAndar(){const a=cam.aspect;return a<1?78:64}
function poseOrbita(){const o=est.orb,a=cam.aspect,v=THREE.MathUtils.degToRad(36),hf=2*Math.atan(Math.tan(v/2)*a);
  const raio=9.4,d=raio/Math.sin(Math.min(v,hf)/2)*(est.imersivo?.82:.95)*o.zoom;
  const p=new THREE.Vector3(CENTRO.x+d*Math.sin(o.ph)*Math.sin(o.th),CENTRO.y+d*Math.cos(o.ph),CENTRO.z+d*Math.sin(o.ph)*Math.cos(o.th));
  const m=new THREE.Matrix4().lookAt(p,CENTRO,new THREE.Vector3(0,1,0));return {p,q:new THREE.Quaternion().setFromRotationMatrix(m),fov:36}}
function quatAndar(y,p){return new THREE.Quaternion().setFromEuler(new THREE.Euler(p,y,0,'YXZ'))}
const ease=t=>t<.5?4*t*t*t:1-Math.pow(-2*t+2,3)/2;

function tamanho(){const w=palco.clientWidth,h=palco.clientHeight;if(!w||!h)return;cam.aspect=w/h;
  if(est.modo==='andar'&&!est.anim)cam.fov=fovAndar();cam.updateProjectionMatrix();r.setSize(w,h,false);sujo=true}
addEventListener('resize',tamanho);

function sombra(){teto.castShadow=est.modo==='andar';r.shadowMap.needsUpdate=true}

/* da maquete para dentro do apartamento */
function entrar(k,voar=true){const s=SALAS[k];est.sala=k;const de=poseOrbita();
  est.pos.set(s.p[0],OLHO,s.p[1]);est.yaw=est.alvoYaw=s.y;est.pitch=est.alvoPitch=-.06;
  const ate={p:est.pos.clone(),q:quatAndar(s.y,-.06),fov:fovAndar()};
  est.modo='andar';fora.visible=true;anel.visible=false;realces.forEach(m=>m.material.opacity=0);rot&&rot.classList.remove('on');ui();
  if(!voar||reduz){corte.constant=1e4;sombra();cena.background=null;return}
  /* começa no alto e desce */
  const alto={p:new THREE.Vector3(s.p[0]+1.5*Math.sin(s.y),9,s.p[1]+1.5*Math.cos(s.y)),q:null,fov:50};
  alto.q=new THREE.Quaternion().setFromRotationMatrix(new THREE.Matrix4().lookAt(alto.p,new THREE.Vector3(s.p[0],0,s.p[1]),new THREE.Vector3(0,1,0)));
  const ini={p:cam.position.clone(),q:cam.quaternion.clone(),fov:cam.fov};
  est.anim={voo:true,t0:performance.now(),dur:1700,f:t=>{const e=ease(t);
    if(t<.5){const u=ease(t/.5);cam.position.lerpVectors(ini.p,alto.p,u);cam.quaternion.slerpQuaternions(ini.q,alto.q,u);cam.fov=ini.fov+(alto.fov-ini.fov)*u}
    else{const u=ease((t-.5)/.5);cam.position.lerpVectors(alto.p,ate.p,u);cam.quaternion.slerpQuaternions(alto.q,ate.q,u);cam.fov=alto.fov+(ate.fov-alto.fov)*u}
    corte.constant=t<.45?1.5:1.5+(PE+.6-1.5)*Math.min(1,(t-.45)/.45);
    cena.background=FUNDO.clone().lerp(new THREE.Color(0x55A1DD),Math.min(1,Math.max(0,(t-.6)/.4)));
    cam.updateProjectionMatrix()},fim:()=>{corte.constant=1e4;cena.background=null;sombra()}};sombra()}
function paraPlanta(){if(est.modo==='planta')return;const de={p:cam.position.clone(),q:cam.quaternion.clone(),fov:cam.fov};
  est.modo='planta';ui();const ate=poseOrbita();teto.castShadow=false;r.shadowMap.needsUpdate=true;
  if(reduz){fora.visible=false;corte.constant=1.5;cena.background=FUNDO.clone();return}
  est.anim={t0:performance.now(),dur:1300,f:t=>{const e=ease(t);cam.position.lerpVectors(de.p,ate.p,e);cam.quaternion.slerpQuaternions(de.q,ate.q,e);
    cam.fov=de.fov+(ate.fov-de.fov)*e;cam.updateProjectionMatrix();corte.constant=Math.max(1.5,PE+.6-(PE+.6-1.5)*Math.min(1,t/.5));
    cena.background=new THREE.Color(0x55A1DD).lerp(FUNDO,Math.min(1,t/.5));if(t>.5)fora.visible=false},fim:()=>{fora.visible=false;cena.background=FUNDO.clone()}}}
/* anda até um ponto, pelas portas */
function anda(x,z,yawFinal){const a=ajusta(x,z);if(!a)return false;const pts=rota(est.pos.x,est.pos.z,a[0],a[1]);if(!pts)return false;
  let L=0;const seg=[];for(let i=1;i<pts.length;i++){const l=Math.hypot(pts[i][0]-pts[i-1][0],pts[i][1]-pts[i-1][1]);seg.push(l);L+=l}
  if(L<.05)return false;const y0=est.yaw;
  const dur=reduz?1:Math.min(2600,Math.max(520,L/3.2*1000));const longo=pts.length>2;
  est.anim={t0:performance.now(),dur,f:t=>{const e=ease(t);let d=e*L,i=0;while(i<seg.length-1&&d>seg[i]){d-=seg[i];i++}
      const k=seg[i]?Math.min(1,d/seg[i]):1,px=pts[i][0]+(pts[i+1][0]-pts[i][0])*k,pz=pts[i][1]+(pts[i+1][1]-pts[i][1])*k;
      est.pos.set(px,OLHO+Math.sin(e*Math.PI*Math.max(1,L/1.4))*(reduz?0:.012),pz);
      if(longo||yawFinal!=null){const alvo=yawFinal!=null&&t>.55?yawFinal:Math.atan2(-(pts[i+1][0]-pts[i][0]),-(pts[i+1][1]-pts[i][1]));
        est.alvoYaw=perto(est.alvoYaw,alvo)}},
    fim:()=>{est.pos.y=OLHO;atualizaSala()}};
  marca(a[0],a[1]);return true}
const perto=(de,para)=>{let d=para-de;while(d>Math.PI)d-=2*Math.PI;while(d<-Math.PI)d+=2*Math.PI;return de+d};
function vaiSala(k){const s=SALAS[k];if(est.modo!=='andar'){entrar(k);return}
  if(!anda(s.p[0],s.p[1],s.y)){est.alvoYaw=perto(est.yaw,s.y)}}
function marca(x,z){anel.visible=true;anel.position.set(x,.012,z);anel.userData.t=performance.now()}
function atualizaSala(){const i=noDe(est.pos.x,est.pos.z);if(i>=0&&NOS[i].k!==est.sala){est.sala=NOS[i].k;ui()}}

/* ---------- toque e mouse ---------- */
const ray=new THREE.Raycaster(),ptr=new THREE.Vector2();
const alvos=[];apto.traverse(o=>{if(o.isMesh&&!ignora.has(o))alvos.push(o)});
function acerto(e){const b=r.domElement.getBoundingClientRect();ptr.set((e.clientX-b.left)/b.width*2-1,-(e.clientY-b.top)/b.height*2+1);
  ray.setFromCamera(ptr,cam);const hs=ray.intersectObjects(alvos,false);
  for(const h of hs){if(est.modo==='planta'&&h.point.y>corte.constant+.01)continue;return h}return null}
function pontoChao(h){if(!h)return null;if(h.object.userData.piso)return [h.point.x,h.point.z,true];
  const n=h.face?h.face.normal.clone().transformDirection(h.object.matrixWorld):null;
  if(n&&n.y>.6)return [h.point.x,h.point.z,false];
  const v=ray.ray.direction.clone().multiplyScalar(-.45);return [h.point.x+v.x,h.point.z+v.z,false]}
function salaPlanta(e){const h=acerto(e);if(!h)return -1;return noDe(h.point.x,h.point.z)}
let sobre=-1;
function realca(i){sobre=i;realces.forEach((m,k)=>m.material.opacity=(i>=0&&NOS[k].k===NOS[i].k)?.32:0);
  if(!rot)return;if(i<0){rot.classList.remove('on');return}
  const q=NOS[i].q,v=new THREE.Vector3((q[0]+q[2])/2,.3,(q[1]+q[3])/2).project(cam);
  rot.style.left=((v.x+1)/2*palco.clientWidth)+'px';rot.style.top=((1-v.y)/2*palco.clientHeight)+'px';
  rot.textContent=SALAS[NOS[i].k].n+' · entrar';rot.classList.add('on')}
window.realca=t=>{const k=Object.keys(SALAS).find(k=>SALAS[k].t===t);realca(k?no(k):-1)};

const toques=new Map();let arrasto=null,pinca=0;
const cv=r.domElement;
cv.addEventListener('pointerdown',e=>{toques.set(e.pointerId,[e.clientX,e.clientY]);
  if(toques.size===2){const [a,b]=[...toques.values()];pinca=Math.hypot(a[0]-b[0],a[1]-b[1]);arrasto=null;return}
  arrasto={x:e.clientX,y:e.clientY,lx:e.clientX,ly:e.clientY,t:performance.now(),moveu:false,id:e.pointerId};
  if(e.pointerType!=='touch'||est.imersivo)cv.setPointerCapture(e.pointerId);dica(false)});
cv.addEventListener('pointermove',e=>{if(toques.has(e.pointerId))toques.set(e.pointerId,[e.clientX,e.clientY]);
  if(toques.size===2&&pinca){const [a,b]=[...toques.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]);
    if(est.modo==='planta')est.orb.alvoZoom=Math.min(1.5,Math.max(.55,est.orb.alvoZoom*pinca/d));else{cam.fov=Math.min(90,Math.max(40,cam.fov*pinca/d));cam.updateProjectionMatrix()}
    pinca=d;return}
  if(arrasto&&arrasto.id===e.pointerId){const dx=e.clientX-arrasto.lx,dy=e.clientY-arrasto.ly;
    if(Math.hypot(e.clientX-arrasto.x,e.clientY-arrasto.y)>7)arrasto.moveu=true;
    arrasto.lx=e.clientX;arrasto.ly=e.clientY;if(!arrasto.moveu)return;
    const W=palco.clientWidth;
    if(est.modo==='andar'){const k=THREE.MathUtils.degToRad(cam.fov)*cam.aspect/W*1.1;est.alvoYaw+=dx*k;est.alvoPitch=Math.max(-1.1,Math.min(1,est.alvoPitch+dy*k))}
    else{est.orb.alvoTh-=dx/W*3;if(est.imersivo||e.pointerType==='mouse')est.orb.alvoPh=Math.max(.35,Math.min(1.25,est.orb.alvoPh-dy/W*2))}
    if(realca&&sobre>=0)realca(-1);return}
  if(e.pointerType==='mouse'&&!est.anim){
    if(est.modo==='andar'){const p=pontoChao(acerto(e));const a=p&&ajusta(p[0],p[1]);
      if(a&&p[2]){anel.visible=true;anel.position.set(p[0],.012,p[1]);anel.userData.t=0}else anel.visible=false}
    else{const i=salaPlanta(e);if(i!==sobre)realca(i);cv.style.cursor=i>=0?'pointer':'grab'}}});
function solta(e){toques.delete(e.pointerId);if(toques.size<2)pinca=0;
  if(!arrasto||arrasto.id!==e.pointerId)return;const a=arrasto;arrasto=null;
  if(a.moveu||performance.now()-a.t>600||e.type==='pointercancel')return;
  if(est.modo==='andar'){const p=pontoChao(acerto(e));if(p)anda(p[0],p[1])}
  else{const i=salaPlanta(e);if(i>=0){realca(i);const k=NOS[i].k;setTimeout(()=>{realca(-1);abrir(k)},e.pointerType==='mouse'?60:280)}}}
cv.addEventListener('pointerup',solta);cv.addEventListener('pointercancel',solta);
cv.addEventListener('pointerleave',e=>{if(e.pointerType==='mouse'){if(est.modo==='planta'&&sobre>=0)realca(-1);if(est.modo==='andar')anel.visible=false}});
cv.addEventListener('wheel',e=>{if(!est.imersivo)return;e.preventDefault();
  if(est.modo==='planta')est.orb.alvoZoom=Math.min(1.5,Math.max(.55,est.orb.alvoZoom*(1+e.deltaY*.001)));
  else{cam.fov=Math.min(90,Math.max(40,cam.fov+e.deltaY*.03));cam.updateProjectionMatrix()}},{passive:false});
addEventListener('keydown',e=>{if(!est.imersivo)return;const k=e.key;
  if(k==='Escape'){sair();return}
  if(est.modo!=='andar'||est.anim)return;
  if(k==='ArrowLeft'||k==='a'){est.alvoYaw+=.35;e.preventDefault()}
  else if(k==='ArrowRight'||k==='d'){est.alvoYaw-=.35;e.preventDefault()}
  else if(k==='ArrowUp'||k==='w'||k==='ArrowDown'||k==='s'){const s=(k==='ArrowUp'||k==='w')?1:-1,fx=-Math.sin(est.yaw)*s,fz=-Math.cos(est.yaw)*s;
    const nx=est.pos.x+fx*1.1,nz=est.pos.z+fz*1.1;if(!cruza(est.pos.x,est.pos.z,nx,nz))anda(nx,nz);e.preventDefault()}});

/* ---------- interface ---------- */
const elSala=$('#t3-sala'),elSalas=$('#t3-salas'),elMapa=$('#t3-mapa'),elDica=$('#t3-dica'),elFoto=$('#t3-foto');
ORDEM.forEach(k=>{const b=document.createElement('button');b.type='button';b.textContent=SALAS[k].n;b.dataset.k=k;b.onclick=()=>vaiSala(k);elSalas.appendChild(b)});
/* mini planta */
{const ns='http://www.w3.org/2000/svg';let h='';
  NOS.forEach((n,i)=>{const [x0,z0,x1,z1]=n.q;h+=`<rect data-n="${i}" x="${x0}" y="${z0}" width="${x1-x0}" height="${z1-z0}"/>`});
  SOLIDO.forEach(([x1,z1,x2,z2])=>{h+=`<line x1="${x1}" y1="${z1}" x2="${x2}" y2="${z2}"/>`});
  h+='<g id="t3-eu"><path d="M0 0 L2.6 -1.5 A3 3 0 0 1 2.6 1.5 Z" class="cone"/><circle r=".42"/></g>';
  elMapa.setAttribute('viewBox','-.4 -.4 16.8 14');elMapa.innerHTML=h;
  elMapa.addEventListener('click',e=>{const t=e.target.closest('rect');if(!t)return;vaiSala(NOS[+t.dataset.n].k)})}
const eu=elMapa.querySelector('#t3-eu');
function ui(){palco.classList.toggle('andando',est.modo==='andar');
  const s=SALAS[est.sala];elSala.textContent=est.modo==='andar'?s.n:'Planta 3D';
  [...elSalas.children].forEach(b=>b.classList.toggle('on',est.modo==='andar'&&b.dataset.k===est.sala));
  elMapa.querySelectorAll('rect').forEach(r=>r.classList.toggle('on',NOS[+r.dataset.n].k===est.sala));
  elFoto.hidden=!(est.modo==='andar'&&s.t!=null);
  $('#t3-planta').setAttribute('aria-pressed',est.modo==='planta');$('#t3-andar').setAttribute('aria-pressed',est.modo==='andar');
  const on=[...elSalas.children].find(b=>b.classList.contains('on'));if(on)elSalas.scrollTo({left:on.offsetLeft-60,behavior:reduz?'auto':'smooth'})}
let dicaVista=false;
function dica(mostra){if(!elDica)return;if(mostra&&!dicaVista){elDica.classList.add('on');clearTimeout(dica.t);dica.t=setTimeout(()=>dica(false),4200)}else{elDica.classList.remove('on');if(!mostra&&est.imersivo)dicaVista=true}}
$('#t3-planta').onclick=()=>paraPlanta();
$('#t3-andar').onclick=()=>entrar(est.sala==='hall'?'hall':est.sala);
$('#t3-sair').onclick=()=>sair();
elFoto.onclick=()=>{const t=SALAS[est.sala].t;sair();if(t!=null&&window.vaiAmb)setTimeout(()=>window.vaiAmb(t),60)};
$('#t3-entrar').onclick=()=>abrir('hall');

let rolagem=0;
function abrir(k='hall'){est.imersivoAntes=true;if(!est.imersivo){est.imersivo=true;rolagem=scrollY;palco.classList.add('imersivo');document.documentElement.classList.add('t3-trava');
  tamanho()}
  mobilia();entrar(k);est.imersivoAntes=false;dica(true);ativa();
  setTimeout(()=>$('#t3-sair').focus({preventScroll:true}),50)}
function sair(volta=true){if(!est.imersivo)return;est.imersivo=false;palco.classList.remove('imersivo');document.documentElement.classList.remove('t3-trava');
  est.anim=null;est.modo='planta';ui();fora.visible=false;corte.constant=1.5;cena.background=FUNDO.clone();
  est.orb.alvoZoom=est.orb.zoom=1;tamanho();const p=poseOrbita();cam.position.copy(p.p);cam.quaternion.copy(p.q);cam.fov=36;cam.updateProjectionMatrix();
  palco.scrollIntoView({behavior:'instant',block:'center'});dica(false)}
window.tour={abrir,sair,entrar:k=>abrir(k)};

/* ---------- laço ---------- */
let vivo=false,rodando=false,sujo=true,ult=performance.now();
function passo(t){if(!(vivo||est.imersivo)){rodando=false;return}
  const dt=Math.min(.05,(t-ult)/1000);ult=t;
  if(est.anim){const a=est.anim,u=Math.min(1,(t-a.t0)/a.dur);a.f(u);if(u>=1){est.anim=null;a.fim&&a.fim()}}
  if(est.modo==='andar'){const k=1-Math.pow(.0009,dt);est.yaw+=(est.alvoYaw-est.yaw)*k;est.pitch+=(est.alvoPitch-est.pitch)*k;
  }
  if(est.modo==='andar'&&!(est.anim&&est.anim.voo)){cam.position.copy(est.pos);cam.quaternion.copy(quatAndar(est.yaw,est.pitch))}
  if(est.modo==='planta'&&!est.anim){const o=est.orb;if(!reduz&&!arrasto&&!est.imersivo&&sobre<0)o.alvoTh+=dt*.05;
    const k=1-Math.pow(.002,dt);o.th+=(o.alvoTh-o.th)*k;o.ph+=(o.alvoPh-o.ph)*k;o.zoom+=(o.alvoZoom-o.zoom)*k;
    const p=poseOrbita();cam.position.copy(p.p);cam.quaternion.copy(p.q);if(cam.fov!==36){cam.fov=36;cam.updateProjectionMatrix()}}
  if(anel.visible&&anel.userData.t){const u=(t-anel.userData.t)/700;anel.scale.setScalar(1+u*.4);anel.children.forEach(m=>m.material.opacity=Math.max(0,(m.geometry.type==='RingGeometry'?.95:.22)*(1-u)));if(u>=1){anel.visible=false;anel.scale.setScalar(1);anel.children[0].material.opacity=.95;anel.children[1].material.opacity=.22}}
  /* mini planta */
  if(est.imersivo){const yaw=est.modo==='andar'?est.yaw:0;eu.setAttribute('transform',`translate(${cam.position.x.toFixed(2)} ${cam.position.z.toFixed(2)}) rotate(${(Math.atan2(-Math.cos(yaw),-Math.sin(yaw))*180/Math.PI).toFixed(1)})`)}
  r.render(cena,cam);sujo=false;requestAnimationFrame(passo)}
function ativa(){if(!rodando){rodando=true;ult=performance.now();requestAnimationFrame(passo)}}
new IntersectionObserver(es=>{vivo=es[0].isIntersecting;if(vivo){mobilia();ativa()}},{rootMargin:'600px'}).observe(palco);
tamanho();{const p=poseOrbita();cam.position.copy(p.p);cam.quaternion.copy(p.q);cam.fov=36;cam.updateProjectionMatrix()}
sombra();ui();r.render(cena,cam);
if(location.hash==='#visita')try{history.replaceState(null,'',location.pathname+location.search)}catch(e){}
