/* Entrada: a torre do Edifício Ipê inteira, ao entardecer, em 3D (empreendimento fictício).
   Janelas acesas, varandas com plantas, cidade ao fundo. Os botões .piso (andares 13 a 20)
   ficam em cima de cada andar e acendem o andar na torre. */
import * as THREE from './three.module.min.js';

const caixa=document.getElementById('torre'),tz=document.getElementById('tz');
const reduz=matchMedia('(prefers-reduced-motion:reduce)').matches;
let r;
try{r=new THREE.WebGLRenderer({antialias:true,powerPreference:'high-performance'})}catch(e){r=null}
if(r){
r.setPixelRatio(Math.min(devicePixelRatio||1,1.75));
r.outputColorSpace=THREE.SRGBColorSpace;r.toneMapping=THREE.ACESFilmicToneMapping;r.toneMappingExposure=1.05;
tz.prepend(r.domElement);r.domElement.className='torre-cv';r.domElement.setAttribute('aria-hidden','true');
caixa.classList.add('t3d');

const cena=new THREE.Scene();
const cam=new THREE.PerspectiveCamera(28,1,1,4000);

/* céu do entardecer: azul profundo em cima, faixa quente no horizonte */
const ceuMat=new THREE.ShaderMaterial({side:THREE.BackSide,depthWrite:false,uniforms:{},
  vertexShader:'varying vec3 p;void main(){p=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader:`varying vec3 p;void main(){float h=p.y;
    vec3 topo=vec3(.035,.09,.2),meio=vec3(.16,.33,.55),baixo=vec3(.55,.62,.68),quente=vec3(.98,.62,.36);
    vec3 c=mix(meio,topo,smoothstep(.08,.55,h));c=mix(baixo,c,smoothstep(-.02,.12,h));
    float faixa=exp(-pow((h-.01)/.035,2.));float lado=.55+.45*smoothstep(-.6,.9,-p.x);c=mix(c,quente,faixa*.75*lado);
    if(h<-.01)c=vec3(.03,.045,.06);gl_FragColor=vec4(c,1.);}`});
cena.add(new THREE.Mesh(new THREE.SphereGeometry(2000,32,16),ceuMat));
/* reflexo do céu nos vidros */
const pm=new THREE.PMREMGenerator(r);
{const s=new THREE.Scene();s.add(new THREE.Mesh(new THREE.SphereGeometry(50,32,16),ceuMat));cena.environment=pm.fromScene(s,.02).texture}
cena.fog=new THREE.Fog(0x2B4566,500,1900);

cena.add(new THREE.HemisphereLight(0x6F8DB8,0x141A1C,.9));
const sol=new THREE.DirectionalLight(0xFFB27A,1.6);sol.position.set(-300,80,120);cena.add(sol);
const contra=new THREE.DirectionalLight(0x9DB8E0,.5);contra.position.set(200,150,-100);cena.add(contra);

const M=(c,o={})=>new THREE.MeshStandardMaterial(Object.assign({color:c,roughness:.75},o));
const mt={laje:M(0xE7E1D6,{roughness:.6}),pedra:M(0xCFC5B4,{roughness:.85}),madeira:M(0x9C7656,{roughness:.6}),
  caix:M(0x23272C,{roughness:.4,metalness:.5}),vidro:M(0x31455E,{roughness:.04,metalness:.3,transparent:true,opacity:.3,envMapIntensity:1.8,depthWrite:false}),
  guarda:M(0x9FB4C6,{roughness:.05,transparent:true,opacity:.22,envMapIntensity:1.4,depthWrite:false}),
  folha:M(0x3E6236,{roughness:.9,flatShading:true}),folha2:M(0x557A44,{roughness:.9,flatShading:true}),
  copa:M(0x1C2A1E,{roughness:1,flatShading:true}),chao:M(0x0D1210,{roughness:1}),
  fita:new THREE.MeshBasicMaterial({color:0xFFD9A0})};
const torre=new THREE.Group();cena.add(torre);
const aleat=(a,b)=>{let h=Math.imul(a,374761393)+Math.imul(b,668265263)|0;h=Math.imul(h^(h>>>13),1274126177);return ((h^(h>>>16))>>>0)/4294967295};

function B(w,h,d,x,y,z,m,par=torre){const o=new THREE.Mesh(new THREE.BoxGeometry(w,h,d),m);o.position.set(x,y+h/2,z);par.add(o);return o}

/* medidas da torre (metros) */
const W=26,D=20,PIL=5,PE=3.3,N=20,TOPO=PIL+N*PE;
const andarY=n=>PIL+(n-1)*PE;
/* pilotis e núcleo */
B(W-4,PIL,D-4,0,0,0,mt.pedra);
B(W-1,.5,D-1,0,PIL-.5,0,mt.laje);
/* empenas laterais com ripas de madeira */
const ripa=new THREE.BoxGeometry(.18,TOPO-PIL,.22);
const lado=new THREE.MeshBasicMaterial({color:0xFFBE78,toneMapped:false}),apagado=new THREE.MeshBasicMaterial({color:0x4A3A2E,toneMapped:false});
for(const s of [-1,1]){B(.6,TOPO-PIL+.6,D-2,s*(W/2-.3),PIL,-.6,mt.pedra);
  for(let z=-D/2+1.2;z<-1;z+=.55){const m=new THREE.Mesh(ripa,mt.madeira);m.position.set(s*(W/2+.05),PIL+(TOPO-PIL)/2,z);torre.add(m)}
  for(let n=1;n<=N;n++)for(const z of [.6,3.4]){const w=new THREE.Mesh(new THREE.PlaneGeometry(1.6,PE-.9),aleat(n,z*10+s)<.25?apagado:lado);
    w.position.set(s*(W/2+.02),PIL+(n-1)*PE+.3+(PE-.9)/2,z);w.rotation.y=s*Math.PI/2;torre.add(w)}}
/* fundo da torre */
B(W-1.2,TOPO-PIL,.6,0,PIL,-D/2+.3,mt.pedra);

/* luz de dentro de cada vão: planos sem iluminação, cor por instância */
const VAOS=7,vw=(W-1.6)/VAOS;
const TI=(()=>{const w=64,h=64,d=new Uint8Array(w*h*4);
  for(let y=0;y<h;y++)for(let x=0;x<w;x++){const v=y/(h-1);/* v=0 em baixo */
    let l=.55+.45*Math.pow(v,1.4);if(v>.86)l=1.1;/* fita de luz no forro */
    const cortina=.9+.1*Math.sin(x*.9)*Math.sin(x*.23);l*=cortina;
    if(v<.3&&(x>10&&x<26))l*=.55+.25*v/.3;/* móvel contra a luz */
    if(v<.42&&v>.08&&x>40&&x<56)l*=.7;
    const i=(y*w+x)*4;d[i]=Math.min(255,l*255);d[i+1]=Math.min(255,l*235);d[i+2]=Math.min(255,l*205);d[i+3]=255}
  const t=new THREE.DataTexture(d,w,h);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearMipmapLinearFilter;t.generateMipmaps=true;t.needsUpdate=true;return t})();
const brilho=new THREE.InstancedMesh(new THREE.PlaneGeometry(vw-.12,PE-.5),new THREE.MeshBasicMaterial({color:0xffffff,map:TI,toneMapped:false}),N*VAOS);
const base=[],quente=[new THREE.Color(0xFFB873),new THREE.Color(0xFFC88E)];
const m4=new THREE.Matrix4();
for(let n=1;n<=N;n++)for(let v=0;v<VAOS;v++){const i=(n-1)*VAOS+v,y=andarY(n)+.25+(PE-.5)/2;
  m4.makeTranslation(-W/2+.8+vw*(v+.5),y,D/2-2.4);brilho.setMatrixAt(i,m4);
  const sala=v<2?0:v<5?1:2,ac=aleat(n,sala+3),c=ac<.16?new THREE.Color(0x5A4434):quente[(n+sala)%2].clone().multiplyScalar(.78+ac*.4);
  base.push(c);brilho.setColorAt(i,c)}
torre.add(brilho);
/* vidro, caixilhos, lajes com varanda, guarda-corpo e jardineiras */
const folhaG=new THREE.IcosahedronGeometry(.42,0);const folhas=[];
for(let n=1;n<=N;n++){const y=andarY(n);
  B(W-1.6,PE-.35,.06,0,y+.35,D/2-2.2,mt.vidro);
  for(let v=0;v<=VAOS;v++)B(.06,PE-.35,.1,-W/2+.8+vw*v,y+.35,D/2-2.18,mt.caix);
  /* laje que avança como varanda, com fita de luz por baixo */
  B(W-.6,.34,2.9,0,y,D/2-1.2,mt.laje);
  const f=new THREE.Mesh(new THREE.PlaneGeometry(W-1.4,.05),mt.fita);f.position.set(0,y-.005,D/2+.18);f.rotation.x=Math.PI/2;torre.add(f);
  /* guarda-corpo de vidro */
  B(W-1,1.05,.03,0,y+.34,D/2+.2,mt.guarda);B(W-1,.05,.07,0,y+1.39,D/2+.2,mt.caix);
  /* jardineiras com plantas pendendo nas pontas e no meio */
  for(const x of [-W/2+1.6,W/2-1.6,(n%3===0?-2:3)]){B(2.2,.6,.7,x,y+.34,D/2-.3,mt.pedra);
    const k=10+((n*7+x*3)&3);for(let i=0;i<k;i++)folhas.push([x+(aleat(n,i)-.5)*2.2,y+.8+aleat(i,n)*.9-(i%3===0?1.2:0),D/2-.2+(aleat(n+9,i)-.3)*.9,.6+aleat(i,n+3)*.9,i%2])}}
/* cobertura: pergolado e jardim */
const yt=TOPO;B(W-.6,.4,D-.6,0,yt,0,mt.laje);
for(let x=-W/2+1;x<=W/2-1;x+=1.1)B(.16,.3,D-3,x,yt+3.4,-.5,mt.madeira);
for(const x of [-W/2+1,W/2-1])for(const z of [-D/2+2,D/2-2])B(.3,3.4,.3,x,yt+.4,z,mt.caix);
B(W-6,2.6,D-8,0,yt+.4,-1,mt.vidro);
{const g=new THREE.Mesh(new THREE.PlaneGeometry(W-6.2,2.3),new THREE.MeshBasicMaterial({color:0xFFC27E,toneMapped:false}));g.position.set(0,yt+1.7,D/2-5.1);torre.add(g)}
for(let i=0;i<46;i++)folhas.push([(aleat(i,77)-.5)*(W-2),yt+.6+aleat(i,5)*2.4,(aleat(i,13)-.5)*(D-2),.7+aleat(i,2)*1.4,i%2]);
/* folhagem em instâncias */
for(const [mi,mat] of [[0,mt.folha],[1,mt.folha2]]){const ls=folhas.filter(f=>f[4]===mi);
  const im=new THREE.InstancedMesh(folhaG,mat,ls.length);const q=new THREE.Quaternion(),e=new THREE.Euler(),s=new THREE.Vector3(),p=new THREE.Vector3();
  ls.forEach((f,i)=>{e.set(f[0],f[1],f[2]);q.setFromEuler(e);s.set(f[3]*1.2,f[3]*.8,f[3]);p.set(f[0],f[1],f[2]);im.setMatrixAt(i,m4.compose(p,q,s))});torre.add(im)}

/* chão, copas das árvores em volta e luzes da cidade */
const chao=new THREE.Mesh(new THREE.CircleGeometry(1800,48),mt.chao);chao.rotation.x=-Math.PI/2;cena.add(chao);
{const g=new THREE.IcosahedronGeometry(1,1),n=420,im=new THREE.InstancedMesh(g,mt.copa,n),q=new THREE.Quaternion(),s=new THREE.Vector3(),p=new THREE.Vector3();
  for(let i=0;i<n;i++){const a=aleat(i,1)*Math.PI*2,d=16+Math.pow(aleat(i,2),.7)*260,h=5+aleat(i,3)*7;
    p.set(Math.cos(a)*d,h*.55,Math.sin(a)*d);s.set(h*.8,h*.6,h*.8);im.setMatrixAt(i,m4.compose(p,q,s))}cena.add(im)}
{const n=2600,pos=new Float32Array(n*3),cor=new Float32Array(n*3),c=new THREE.Color();
  for(let i=0;i<n;i++){const a=aleat(i,31)*Math.PI*2,d=300+Math.pow(aleat(i,32),.8)*1300;
    pos.set([Math.cos(a)*d,1+aleat(i,33)*(aleat(i,35)<.08?40:8),Math.sin(a)*d],i*3);
    c.set(aleat(i,34)<.7?0xFFC27A:0xE8EEF6);cor.set([c.r,c.g,c.b],i*3)}
  const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.BufferAttribute(pos,3));g.setAttribute('color',new THREE.BufferAttribute(cor,3));
  cena.add(new THREE.Points(g,new THREE.PointsMaterial({size:2.2,sizeAttenuation:false,vertexColors:true,transparent:true,opacity:.85,fog:false,toneMapped:false})))}
/* luz de destaque subindo pela fachada (como iluminação de fachada) */
const up=new THREE.SpotLight(0xFFD2A0,3000,140,.35,.8,1.6);up.position.set(0,2,60);up.target.position.set(0,40,0);cena.add(up,up.target);

/* ---------- câmera e enquadramento ---------- */
const alvo=new THREE.Vector3(0,(TOPO+4)/2+1,0);
let az=-.32,azAlvo=-.32,px=0;
function enquadra(){const w=caixa.clientWidth,h=caixa.clientHeight;if(!w||!h)return;cam.aspect=w/h;
  const alt=TOPO+8,vf=THREE.MathUtils.degToRad(cam.fov),hf=2*Math.atan(Math.tan(vf/2)*cam.aspect);
  const precisaV=alt*(w<900?1.28:1.08),precisaH=(W+10)*1.05;
  cam.userData.dist=Math.max(precisaV/2/Math.tan(vf/2),precisaH/2/Math.tan(hf/2));
  /* no PC a torre fica um pouco à direita do meio, como no vídeo */
  if(w>=900)cam.setViewOffset(w,h,-w*.06,0,w,h);else cam.setViewOffset(w,h,-w*.1,-h*.09,w,h);
  cam.updateProjectionMatrix();r.setSize(w,h,false)}
addEventListener('resize',enquadra);
addEventListener('pointermove',e=>{if(e.pointerType==='mouse')px=(e.clientX/innerWidth-.5)});

/* ---------- andares tocáveis ---------- */
const pisos=()=>[...tz.querySelectorAll('.piso')];
const nDo=b=>parseInt(b.dataset.n,10);
const v3=new THREE.Vector3();
function posiciona(){const w=caixa.clientWidth,h=caixa.clientHeight;
  pisos().forEach(b=>{const n=nDo(b),y0=n===20?TOPO:andarY(n),y1=n===20?TOPO+3.6:andarY(n)+PE;let x0=1e9,x1=-1e9,ya=1e9,yb=-1e9;
    for(const [x,y,z] of [[-W/2,y0,D/2+.3],[W/2,y0,D/2+.3],[-W/2,y1,D/2+.3],[W/2,y1,D/2+.3]]){v3.set(x,y,z).applyMatrix4(torre.matrixWorld).project(cam);
      const sx=(v3.x+1)/2*w,sy=(1-v3.y)/2*h;x0=Math.min(x0,sx);x1=Math.max(x1,sx);ya=Math.min(ya,sy);yb=Math.max(yb,sy)}
    let xe=x0,xd=x1;for(const sx0 of [-1,1]){v3.set(sx0*W/2,y0,-D/2).applyMatrix4(torre.matrixWorld).project(cam);const sx=(v3.x+1)/2*w;xe=Math.min(xe,sx);xd=Math.max(xd,sx)}
    Object.assign(b.style,{left:x0+'px',right:'auto',width:(x1-x0)+'px',top:ya+'px',height:Math.max(18,yb-ya)+'px'});
    b.style.setProperty('--fe',(x0-xe)+'px');b.style.setProperty('--fd',(xd-x1)+'px')})}
let aceso=-1;
function acende(){let n=-1;for(const b of pisos())if(b.getAttribute('aria-pressed')==='true'||b.matches(':hover')||b.classList.contains('demo-on')){n=nDo(b);break}
  if(n===aceso)return;aceso=n;const c=new THREE.Color();
  for(let k=1;k<=N;k++)for(let v=0;v<VAOS;v++){const i=(k-1)*VAOS+v;
    if(n<0)c.copy(base[i]);else if(k===n)c.set(0xFFE2B4).multiplyScalar(1.6);else c.copy(base[i]).multiplyScalar(.45);
    brilho.setColorAt(i,c)}
  brilho.instanceColor.needsUpdate=true}

/* ---------- laço ---------- */
let vivo=true,t0=performance.now();
new IntersectionObserver(es=>{vivo=es[0].isIntersecting;if(vivo)requestAnimationFrame(passo)}).observe(caixa);
let ult=0;
function passo(t){if(!vivo)return;requestAnimationFrame(passo);if(t-ult<30)return;ult=t;
  const s=(t-t0)/1000;
  if(!reduz&&aceso<0)azAlvo=-.32+Math.sin(s*.08)*.1+px*.12;
  az+=(azAlvo-az)*.04;
  const d=cam.userData.dist||200,intro=reduz?1:Math.min(1,s/3.2),e=1-Math.pow(1-intro,3);
  const dd=d*(1.18-.18*e),alt=alvo.y-12+(1-e)*-6;
  cam.position.set(Math.sin(az)*dd,alt,Math.cos(az)*dd);cam.lookAt(alvo.x,alvo.y+(1-e)*-4,alvo.z);
  torre.updateMatrixWorld();posiciona();acende();r.render(cena,cam)}
enquadra();requestAnimationFrame(passo);
window.torre3d={enquadra};
}
