// Fusion Ascent combat sample: Fern and two Lichen Moths in Mothlight Glade.
// The move is a pure function of t, so scrubbing, slow motion and replays always match.
// T is wall-clock time and only drives ambient motion (breathing, wings, motes).
{
const $ = i => document.getElementById(i);
const W = 1920, H = 1080, TAU = Math.PI * 2;
const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const k = (t, a, b) => clamp((t - a) / (b - a));
const lerp = (a, b, x) => a + (b - a) * x;
const out = x => 1 - (1 - x) ** 3, inn = x => x ** 3, io = x => x * x * (3 - 2 * x);
const back = x => 1 + 2.7 * (x - 1) ** 3 + 1.7 * (x - 1) ** 2;
const rnd = i => { const s = Math.sin(i * 127.1 + 11.7) * 43758.5453; return s - Math.floor(s); };
const bump = (t, a, b, c, d) => k(t, a, b) * (1 - k(t, c, d));
const mix3 = (a, b, x) => [lerp(a[0],b[0],x), lerp(a[1],b[1],x), lerp(a[2],b[2],x)];

// ---------- timing ----------
const K = { lift:.45, clash:1.28, burst:1.44, show:2.5, land:2.92, grown:3.5, draw:3.52, fire:4.1, hit:4.17, stop:.1, crumble:5.15, end:6.3 };
const BEATS = [['Lift',K.lift],['Orbit',K.clash-K.lift],['Hush',K.burst-K.clash],['Fuse',K.show-K.burst,1],['Root',K.draw-K.show],['Draw',K.fire-K.draw],['Strike',K.crumble-K.fire,1],['Banish',K.end-K.crumble]];
const C = [960, 395];                       // where cards fuse, in front of the moon
const FERN = [385, 672], BAL = [690, 676], M1 = [1255, 676], M2 = [1610, 655], HITP = [1165, 520];
const GREEN = [.45,1,.4], VIOLET = [.62,.42,1], GOLD = [1,.78,.36];
const set = { t:0, on:false, fused:false, slow:false, snd:true, calm:matchMedia('(prefers-reduced-motion:reduce)').matches, shake:1, glow:1 };

// ---------- cards ----------
const CARDS = [
  { id:'razor', name:'Razor Leaf', cost:1, art:'a_razor', kind:'Attack', text:'Deal 8 damage. Apply 2 *Poison.* If you have 3 or more *Thorns,* apply 2 more *Poison.*' },
  { id:'jab', name:'Briar Jab', cost:1, art:'a_jab', kind:'Attack', text:'Deal 5 damage. If target enemy is *Rooted,* deal 3 more.' },
  { id:'root', name:'Rootguard', cost:1, art:'a_root', kind:'Skill', text:'Gain 7 *Block.* Apply 1 *Rooted.*' },
  { id:'vines', name:'Impaling Vines', cost:2, art:'a_vines', kind:'Attack', text:'Deal 12 damage to all enemies. 1 *Rooted* to all.' },
  { id:'defend', name:'Defend', cost:1, art:'a_defend', kind:'Skill', plain:1, text:'Gain 4 *Block.*' },
];
const BALLISTA = { id:'ballista', name:'Briar Ballista', cost:1, kind:'Attack', fused:1, text:'Deal 9 damage, plus your *Thorns* up to 4 bonus damage. Gain 1 *Thorns. Banish.*' };
const CW = 480, CH = 690, CS = 232;          // card canvas, and width in the hand
const slot = (i, n = 5) => { const q = i - (n - 1) / 2; return { x:960 + q * 218, y:892 + q * q * 7, r:q * .036 }; };

// ---------- art loading ----------
const img = {}, drag = { i:-1, x:0, y:0, moved:false, hover:-1 }, from = {};
const load = Promise.all(Object.entries(ART).map(([n, s]) => new Promise(r => { const i = new Image; i.onload = i.onerror = r; i.src = s; img[n] = i; })));
const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const rr = (x, X, Y, w, h, r) => { x.beginPath(); x.roundRect(X, Y, w, h, r); };

function sprig(x, X, Y, s, r, col) {         // small leaf filigree used on frames
  x.save(); x.translate(X, Y); x.rotate(r); x.scale(s, s); x.strokeStyle = x.fillStyle = col; x.lineWidth = 3; x.lineCap = 'round';
  x.beginPath(); x.moveTo(0,0); x.quadraticCurveTo(26,-14,58,-4); x.stroke();
  for (const [a,b,q] of [[14,-7,-.9],[24,-10,.7],[36,-10,-.8],[46,-7,.6],[60,-3,0]]) { x.save(); x.translate(a,b); x.rotate(q); x.beginPath(); x.moveTo(0,0); x.quadraticCurveTo(8,-8,18,0); x.quadraticCurveTo(8,8,0,0); x.fill(); x.restore(); }
  x.restore();
}
function paintBallista(x, X, Y, w, h) {      // the fused card's picture, built from the scene's own art
  x.save(); x.translate(X, Y); x.drawImage(img.sky, 560, 130, 1050, 1050 * h / w, 0, 0, w, h);
  const g = x.createLinearGradient(0,0,0,h); g.addColorStop(0,'#1a3b2200'); g.addColorStop(.7,'#0d2a2266'); g.addColorStop(1,'#06161af0'); x.fillStyle = g; x.fillRect(0,0,w,h);
  x.fillStyle = '#0a2226'; x.beginPath(); x.moveTo(0,h*.84); for (let i = 0; i <= 40; i++) { x.lineTo(i*w/40, h*.84 - rnd(i)*16); x.lineTo((i+.5)*w/40, h*.86); } x.lineTo(w,h); x.lineTo(0,h); x.fill();
  const s = w / 640; x.translate(w*.06, h*.17); x.scale(s, s); x.rotate(-.1);
  x.strokeStyle = '#e8ffd0'; x.lineWidth = 3; x.beginPath(); x.moveTo(470,-10); x.lineTo(160,222); x.lineTo(470,440); x.stroke();
  x.save(); x.shadowColor = '#9dff7a'; x.shadowBlur = 40; x.drawImage(img.bolt, 130, 160); x.restore();
  x.drawImage(img.bal, 0, 0);
  x.save(); x.translate(520,212); x.rotate(-.35); x.drawImage(img.arm,-50,-300,110,310); x.restore();
  x.save(); x.translate(520,222); x.scale(1,-1); x.rotate(-.35); x.drawImage(img.arm,-50,-300,110,310); x.restore();
  x.restore();
}
function drawCard(c) {
  const e = mk(CW, CH), x = e.getContext('2d'), gold = c.plain ? '#c3ccd0' : c.fused ? '#ffe39a' : '#e3bd6c', dk = c.plain ? '#56626a' : '#8a5f2a';
  const body = c.plain ? ['#3d4a54','#1b242c'] : c.fused ? ['#3e6b35','#123024'] : c.kind == 'Skill' ? ['#2c5a5c','#10282f'] : ['#3c5c33','#14281f'];
  // frame: dark carved bark, gold inlay
  rr(x, 6, 6, CW-12, CH-12, 34); x.fillStyle = '#0c0f12'; x.fill();
  let g = x.createLinearGradient(0,0,CW,CH); g.addColorStop(0,body[0]); g.addColorStop(1,body[1]); rr(x, 13, 13, CW-26, CH-26, 28); x.fillStyle = g; x.fill();
  x.save(); x.clip(); x.globalAlpha = .28; for (let i = 0; i < 70; i++) { x.strokeStyle = i % 2 ? '#000' : '#fff8'; x.lineWidth = .6 + rnd(i)*1.8; const X = rnd(i+5)*CW; x.beginPath(); x.moveTo(X, 0); x.bezierCurveTo(X+20*rnd(i+1), CH*.3, X-24*rnd(i+2), CH*.6, X+10, CH); x.stroke(); } x.restore();
  g = x.createLinearGradient(0,0,CW*.6,CH); g.addColorStop(0,'#fff3c9'); g.addColorStop(.25,gold); g.addColorStop(.6,dk); g.addColorStop(1,gold);
  x.strokeStyle = g; x.lineWidth = 6; rr(x, 15, 15, CW-30, CH-30, 26); x.stroke();
  // art window with an arched top
  const ax = 30, ay = 32, aw = CW-60, ah = 330, arch = () => { x.beginPath(); x.moveTo(ax, ay+ah); x.lineTo(ax, ay+70); x.quadraticCurveTo(ax, ay+14, ax+70, ay+8); x.quadraticCurveTo(CW/2, ay-10, ax+aw-70, ay+8); x.quadraticCurveTo(ax+aw, ay+14, ax+aw, ay+70); x.lineTo(ax+aw, ay+ah); x.closePath(); };
  x.save(); arch(); x.clip();
  if (c.fused) paintBallista(x, ax, ay, aw, ah);
  else { const i = img[c.art], s = ah / i.height, w = i.width * s; x.drawImage(i, ax+(aw-w)/2-(c.id=='razor'?28:c.id=='vines'||c.plain?-14:0), ay, w, ah); }
  g = x.createLinearGradient(0,ay,0,ay+ah); g.addColorStop(0,'#05101455'); g.addColorStop(.25,'#05101400'); g.addColorStop(.72,'#05101400'); g.addColorStop(1,'#051014d0'); x.fillStyle = g; x.fillRect(ax,ay,aw,ah); x.restore();
  arch(); x.strokeStyle = '#0a0d10'; x.lineWidth = 11; x.stroke(); g = x.createLinearGradient(0,ay,0,ay+ah); g.addColorStop(0,'#fff0bd'); g.addColorStop(1,dk); x.strokeStyle = g; x.lineWidth = 5; x.stroke();
  // text panel
  rr(x, 30, 410, CW-60, CH-442, 16); x.fillStyle = '#0b1a1cee'; x.fill(); x.strokeStyle = gold+'66'; x.lineWidth = 2.5; x.stroke();
  // name ribbon
  const ry = 352, ribbon = o => { x.beginPath(); x.moveTo(16-o, ry+10); x.quadraticCurveTo(CW/2, ry-14, CW-16+o, ry+10); x.lineTo(CW-28+o, ry+39); x.lineTo(CW-16+o, ry+70); x.quadraticCurveTo(CW/2, ry+48, 16-o, ry+70); x.lineTo(28-o, ry+39); x.closePath(); };
  x.save(); x.shadowColor = '#000b'; x.shadowBlur = 14; x.shadowOffsetY = 6; ribbon(8); x.fillStyle = '#0a0d10'; x.fill(); x.restore();
  ribbon(4); g = x.createLinearGradient(0,ry,0,ry+70); const rb = c.plain ? ['#8b99a3','#4b5862'] : c.fused ? ['#ffd879','#b7772a'] : c.kind=='Skill' ? ['#4fa39a','#1f5f63'] : ['#8fb35a','#4a6e2f']; g.addColorStop(0,rb[0]); g.addColorStop(1,rb[1]); x.fillStyle = g; x.fill(); x.strokeStyle = '#fff6'; x.lineWidth = 2; x.stroke();
  let fs = 54; x.textAlign = 'center'; do { x.font = `700 ${fs--}px Alegreya,Georgia,serif`; } while (x.measureText(c.name).width > CW-96);
  x.lineJoin = 'round'; x.lineWidth = 7; x.strokeStyle = c.fused ? '#3a1d08cc' : '#0d1a14cc'; x.strokeText(c.name, CW/2, ry+49); x.fillStyle = '#fffbe9'; x.fillText(c.name, CW/2, ry+49);
  // rules text, keywords in green, sized to fill the panel
  const words = c.text.split(' '); let on = false; const toks = words.map(w => { const a = w.startsWith('*'); if (a) on = true; const o = { w:w.replace(/\*/g,''), k:on }; if (w.endsWith('*')) on = false; return o; });
  let lines, f = 52; for (;; f--) { x.font = `500 ${f}px "Alegreya Sans",sans-serif`; const sp = x.measureText(' ').width; lines = [[]]; let w = 0; for (const o of toks) { o.l = x.measureText(o.w).width; if (w + o.l > CW-84) { lines.push([]); w = 0; } lines.at(-1).push(o); w += o.l + sp; } if (lines.length * f * 1.06 < 200) break; }
  const sp = x.measureText(' ').width, lh = f * 1.06, y0 = 528 - lines.length * lh / 2 + f * .78; x.textAlign = 'left';
  lines.forEach((l, i) => { let X = CW/2 - (l.reduce((a, o) => a + o.l + sp, -sp)) / 2; for (const o of l) { x.fillStyle = o.k ? '#8ff0b4' : '#f6f0df'; x.fillText(o.w, X, y0 + i * lh); X += o.l + sp; } });
  x.textAlign = 'center'; x.font = '700 27px "Alegreya Sans",sans-serif'; x.fillStyle = gold; x.fillText(c.kind, CW/2, CH-41);
  sprig(x, CW/2+56, CH-46, .9, 0, gold); x.save(); x.translate(CW/2-56, CH-46); x.scale(-1,1); sprig(x, 0, 0, .9, 0, gold); x.restore();
  for (const [X,Y,sx,sy] of [[CW-26,26,-1,1],[26,CH-26,1,-1],[CW-26,CH-26,-1,-1]]) { x.save(); x.translate(X,Y); x.scale(sx,sy); sprig(x,0,0,.8,.1,gold); sprig(x,0,0,.8,1.45,gold); x.restore(); }
  // cost: an amber seed held by leaves
  x.save(); x.translate(64, 66); for (let i = 0; i < 6; i++) { x.save(); x.rotate(i*TAU/6+.3); x.beginPath(); x.moveTo(26,0); x.quadraticCurveTo(46,-22,66,0); x.quadraticCurveTo(46,22,26,0); x.fillStyle = i%2 ? '#6fa34c' : '#8cc25a'; x.strokeStyle = '#0c130d'; x.lineWidth = 5; x.stroke(); x.fill(); x.restore(); }
  x.beginPath(); x.arc(0,0,45,0,TAU); x.fillStyle = '#0c0f12'; x.fill(); g = x.createRadialGradient(-12,-16,4,0,0,42); g.addColorStop(0,'#fff0b0'); g.addColorStop(.4,'#f5a93b'); g.addColorStop(1,'#8a3d12'); x.beginPath(); x.arc(0,0,39,0,TAU); x.fillStyle = g; x.fill();
  x.font = '700 62px Alegreya,Georgia,serif'; x.lineWidth = 9; x.strokeStyle = '#4a1c08'; x.strokeText(c.cost,0,19); x.fillStyle = '#fffdf0'; x.fillText(c.cost,0,19); x.restore();
  return e;
}
function cardBack() {
  const e = mk(CW, CH), x = e.getContext('2d'); rr(x,6,6,CW-12,CH-12,34); x.fillStyle = '#0c0f12'; x.fill(); rr(x,14,14,CW-28,CH-28,28); let g = x.createRadialGradient(CW/2,CH/2,20,CW/2,CH/2,400); g.addColorStop(0,'#3f7d6b'); g.addColorStop(1,'#0e2a30'); x.fillStyle = g; x.fill(); x.strokeStyle = '#e3bd6c'; x.lineWidth = 6; x.stroke();
  x.save(); x.translate(CW/2,CH/2); for (let i = 0; i < 12; i++) { x.rotate(TAU/12); sprig(x, 50, 0, i%2?2.2:1.5, 0, '#e3bd6c'); } x.restore(); return e;
}

// ---------- WebGL ----------
const gl = $('gl').getContext('webgl2', { antialias:false, alpha:false, preserveDrawingBuffer:true });
const NOISE = `float h(vec2 p){p=fract(p*vec2(123.34,345.45));p+=dot(p,p+34.345);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+1.),f.x),f.y);}
float fb(vec2 p){return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3+3.)*.15;}`;
const CAM = `uniform vec4 cam;uniform vec3 sh;uniform float par;
vec4 proj(vec2 p){vec2 q=p-vec2(960.,540.)-(cam.xy-vec2(960.,540.))*par;float z=1.+(cam.z-1.)*par;float c=cos(sh.z*par),s=sin(sh.z*par);q=mat2(c,s,-s,c)*q*z+sh.xy*par;return vec4(q.x/960.,-q.y/540.,0.,1.);}`;
const VS = `#version 300 es
layout(location=0) in vec2 a;layout(location=1) in vec2 b;out vec2 uv,p;${CAM}
void main(){uv=b;p=a;gl_Position=proj(a);}`;
const FS = `#version 300 es
precision highp float;in vec2 uv,p;out vec4 o;uniform sampler2D t;uniform vec3 amb,rimC,fl,dC;uniform vec2 rim,px;uniform float dis,disUp,flash,lit,shine,op,dim,T,nrm;uniform vec4 L[4];uniform vec3 LC[4];${NOISE}
void main(){vec4 c=texture(t,uv);float al=c.a;if(al<.003)discard;vec3 col=c.rgb/al;
 vec3 N=vec3(0.,0.,1.);if(nrm>0.){float e=10.;vec2 g=vec2(texture(t,uv+vec2(px.x*e,0.),3.5).a-texture(t,uv-vec2(px.x*e,0.),3.5).a,texture(t,uv+vec2(0.,px.y*e),3.5).a-texture(t,uv-vec2(0.,px.y*e),3.5).a);N=normalize(vec3(-g*1.6,.55));}
 vec3 s=amb;for(int i=0;i<4;i++){vec2 d=L[i].xy-p;float at=L[i].w/(1.+dot(d,d)/(L[i].z*L[i].z));float w=nrm>0.?.25+1.1*max(0.,dot(N,normalize(vec3(d,140.)))):1.;s+=LC[i]*at*w*lit;}
 vec3 r=col*s*dim;
 if(nrm>0.){float q=al*(1.-texture(t,uv+rim*px).a);r+=rimC*q*(.35+.65*dim);for(int i=0;i<4;i++){vec2 d=normalize(L[i].xy-p+.01);float at=L[i].w/(1.+dot(L[i].xy-p,L[i].xy-p)/(L[i].z*L[i].z));r+=LC[i]*al*(1.-texture(t,uv+d*px*7.).a)*at*.9*lit;}}
 if(shine>0.){float y=uv.x+uv.y*.45;float b=exp(-pow((y-shine*2.1+.35)/.07,2.));r+=vec3(1.,.93,.7)*b*.75;}
 r=mix(r,fl,flash);
 if(dis>0.){float q=mix(fb(uv*vec2(7.,9.)),uv.y,disUp);float th=dis*1.25-.1;if(q<th)discard;r+=dC*smoothstep(.1,.0,q-th)*2.2;}
 o=vec4(r*al,al)*op;}`;
const PV = `#version 300 es
layout(location=0) in vec2 a;layout(location=1) in vec2 b;layout(location=2) in vec4 c;layout(location=3) in float k;out vec2 u;out vec4 v;flat out float kk;${CAM}
void main(){u=b;v=c;kk=k;gl_Position=proj(a);}`;
const PF = `#version 300 es
precision highp float;in vec2 u;in vec4 v;flat in float kk;out vec4 o;uniform float T;${NOISE}
void main(){float s=1.;float r=length(u);
 if(kk<.5)s=pow(max(0.,1.-r),2.2);
 else if(kk<1.5){s=max(0.,1.-abs(u.y))*max(0.,1.-abs(u.x));s=s*s*1.6;}
 else if(kk<2.5)s=1.;
 else if(kk<3.5){float w=.5*(1.-u.x*u.x);s=smoothstep(.06,-.02,abs(u.y)-w);s*=1.-.35*smoothstep(.1,.0,abs(u.y))*step(0.,v.a);}
 else if(kk<4.5){float e=fb(vec2(u.x*3.-T*6.,u.y*1.6+u.x));float q=abs(u.y)+.45*(e-.5);s=exp(-q*q*5.)*.75+smoothstep(.34,.05,q)*1.1;s*=smoothstep(1.,.7,abs(u.y));}
 else if(kk<5.5){float a=atan(u.y,u.x);float sp=pow(abs(cos(a*4.)),14.)+.6*pow(abs(cos(a*6.5+1.)),22.);s=smoothstep(.0,.25,sp*(1.-r)-r*.18)+pow(max(0.,1.-r*1.7),2.)*1.5;}
 else if(kk<6.5){float e=fb(u*2.2+v.xy*3.+T*.15);s=smoothstep(1.,.1,r+.7*(e-.45));}
 else {s=(1.-abs(u.y))*smoothstep(1.,.0,u.x);s*=s;}
 if(s<=.001)discard;o=vec4(v.rgb*s,v.a*s);}`;
const QV = `#version 300 es
layout(location=0) in vec2 a;out vec2 v;void main(){v=a*.5+.5;gl_Position=vec4(a,0.,1.);}`;
const BF = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D t;uniform vec2 d;uniform float th;
void main(){if(th>0.){vec3 c=vec3(0.);for(int i=0;i<4;i++)c+=texture(t,v+d*(vec2(i&1,i>>1)*2.-1.)).rgb*.25;float l=max(c.r,max(c.g,c.b));o=vec4(min(c*smoothstep(th,th+.55,l),vec3(1.7)),1.);return;}
 vec3 c=texture(t,v).rgb*.227;c+=(texture(t,v+d*1.385).rgb+texture(t,v-d*1.385).rgb)*.316;c+=(texture(t,v+d*3.231).rgb+texture(t,v-d*3.231).rgb)*.0703;o=vec4(c,1.);}`;
const CF = `#version 300 es
precision highp float;in vec2 v;out vec4 o;uniform sampler2D t,b1,b2;uniform vec4 ring,ring2;uniform vec3 pull,ray,grade;uniform float drain,flash,glow,T,rayA,vig;${NOISE}
vec2 rg(vec4 r,vec2 p,inout float l){if(r.z<=0.||r.z>=1.)return vec2(0.);vec2 e=p-r.xy;float d=length(e)+1.;float g=exp(-pow((d-r.z*r.w)/(34.+60.*r.z),2.))*(1.-r.z);l+=g;return e/d*g*70.;}
void main(){vec2 p=vec2(v.x,1.-v.y)*vec2(1920.,1080.);float l=0.;vec2 f=rg(ring,p,l)+rg(ring2,p,l);vec2 d=pull.xy-p;float q=length(d)+1.;f-=d/q*pull.z*min(q*.5,30000./(q+160.));
 vec2 u=(p-f)/vec2(1920.,1080.);u=vec2(u.x,1.-u.y);vec2 ca=(v-.5)*(.0012+.006*l);
 vec3 c=vec3(texture(t,u+ca).r,texture(t,u).g,texture(t,u-ca).b);
 vec3 g=texture(b1,u).rgb*.55+texture(b2,u).rgb*.75;
 vec3 r=vec3(0.);vec2 s=vec2(ray.x/1920.,1.-ray.y/1080.),st=(s-u)/22.,w=u;float a=1.;for(int i=0;i<22;i++){w+=st;r+=texture(b1,w).rgb*a;a*=.93;}r=min(r/22.,vec3(.45));
 c+=g*glow+r*rayA*(.7+.3*n(v*6.+T*.2));
 c=mix(c,vec3(dot(c,vec3(.3,.59,.11)))*vec3(.72,.86,1.),drain);c*=1.-drain*.45;
 c+=vec3(.9,1.,.8)*l*.28;
 float m=max(c.r,max(c.g,c.b));if(m>.74){float e=.74+.26*(1.-exp(-(m-.74)*.85));c=mix(c*e/m,vec3(e)*vec3(1.,.99,.93),smoothstep(1.5,5.5,m)*.85);} // shoulder on the brightest channel keeps the glow coloured
 c=mix(c,c*c*(3.-2.*c),.22)*grade;
 c=mix(min(c*(1.+flash*.9),1.),vec3(1.,.99,.9),flash*flash*.8);vec2 z=v-.5;c*=1.-dot(z,z)*vig*(1.-flash);
 c+=(h(v*937.+fract(T))-.5)*.012;o=vec4(c,1.);}`;

let RS = 1; // render scale, lowered automatically when frames are slow
let P = {}, tex = {}, fb = {}, vbo, pvbo, qvao, mvao, pvao, RW = 0, RH = 0;
function prog(v, f) {
  const p = gl.createProgram(); for (const [y, s] of [[gl.VERTEX_SHADER,v],[gl.FRAGMENT_SHADER,f]]) { const q = gl.createShader(y); gl.shaderSource(q,s); gl.compileShader(q); if (!gl.getShaderParameter(q,gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(q)); gl.attachShader(p,q); }
  gl.linkProgram(p); const u = {}; for (let i = 0; i < gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS); i++) { const n = gl.getActiveUniform(p,i).name; u[n.replace('[0]','')] = gl.getUniformLocation(p,n); } return { p, u };
}
function texture(src, mip = true) {
  const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D,t); gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,true); gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,src);
  for (const [a,b] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D,a,b); gl.generateMipmap(gl.TEXTURE_2D); return { t, w:src.width, h:src.height };
}
let HF;
function target(w, h) {
  const t = gl.createTexture(), f = gl.createFramebuffer(); gl.bindTexture(gl.TEXTURE_2D,t); HF ? gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA16F,w,h,0,gl.RGBA,gl.HALF_FLOAT,null) : gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,w,h,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  for (const [a,b] of [[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE],[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR]]) gl.texParameteri(gl.TEXTURE_2D,a,b);
  gl.bindFramebuffer(gl.FRAMEBUFFER,f); gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,t,0); return { t, f, w, h };
}
function size() {
  const c = $('gl'), w = Math.min(1920, Math.round($('stage').offsetWidth * Math.min(devicePixelRatio||1, 2)))*RS & ~1 || 1280, h = Math.round(w*9/16); if (RW == w) return; RW = c.width = w; RH = c.height = h;
  for (const q of Object.values(fb)) { gl.deleteTexture(q.t); gl.deleteFramebuffer(q.f); }
  fb = { main:target(w,h), a:target(w>>2,h>>2), b:target(w>>2,h>>2), c:target(w>>4,h>>4), d:target(w>>4,h>>4) };
  const q = $('hud'); q.width = w; q.height = h;
}
function initGL() {
  HF = gl.getExtension('EXT_color_buffer_float') || gl.getExtension('EXT_color_buffer_half_float'); gl.getExtension('OES_texture_float_linear');
  P = { s:prog(VS,FS), p:prog(PV,PF), b:prog(QV,BF), c:prog(QV,CF) };
  const vao = (b, l, st) => { const v = gl.createVertexArray(); gl.bindVertexArray(v); gl.bindBuffer(gl.ARRAY_BUFFER,b); let o = 0; l.forEach((n,i) => { gl.enableVertexAttribArray(i); gl.vertexAttribPointer(i,n,gl.FLOAT,false,st*4,o*4); o += n; }); return v; };
  vbo = gl.createBuffer(); mvao = vao(vbo,[2,2],4); pvbo = gl.createBuffer(); pvao = vao(pvbo,[2,2,4,1],9); const q = gl.createBuffer(); qvao = vao(q,[2],2); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,3,-1,-1,3]),gl.STATIC_DRAW);
  for (const n of ['sky','trees','ground','front','fern','wingN','mbody','wingF','bal','arm','bolt']) tex[n] = texture(img[n]);
  cardTex(); gl.enable(gl.BLEND);
}
function cardTex() { for (const c of [...CARDS, BALLISTA]) { if (tex[c.id]) gl.deleteTexture(tex[c.id].t); tex[c.id] = texture(drawCard(c)); } if (!tex.backc) tex.backc = texture(cardBack()); }

// frame-wide state for the sprite shader
let cam, lights, amb, dim, TT = 0;
const common = (u, par) => { gl.uniform4f(u.cam, cam.x, cam.y, cam.z, 0); gl.uniform3f(u.sh, cam.sx, cam.sy, cam.r); gl.uniform1f(u.par, par); gl.uniform1f(u.T, TT); };
// mesh: pts(u,v) -> [x,y] in scene units
function mesh(tx, nx, ny, pts, o = {}) {
  const g = []; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const u = i/nx, v = j/ny, p = pts(u,v); g.push([p[0],p[1],u,v]); }
  const d = new Float32Array(nx*ny*24); let n = 0; const put = q => { d[n++]=q[0]; d[n++]=q[1]; d[n++]=q[2]; d[n++]=q[3]; };
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = g[j*(nx+1)+i], b = g[j*(nx+1)+i+1], c = g[(j+1)*(nx+1)+i], e = g[(j+1)*(nx+1)+i+1]; put(a);put(b);put(c);put(b);put(e);put(c); }
  gl.useProgram(P.s.p); const u = P.s.u; gl.bindVertexArray(mvao); gl.bindBuffer(gl.ARRAY_BUFFER,vbo); gl.bufferData(gl.ARRAY_BUFFER,d,gl.DYNAMIC_DRAW);
  gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,tx.t); gl.uniform1i(u.t,0); common(u, o.par ?? 1);
  gl.uniform3fv(u.amb, o.amb || amb); gl.uniform1f(u.dim, o.dim ?? dim); gl.uniform1f(u.lit, o.lit ?? 1); gl.uniform1f(u.nrm, o.nrm ? 1 : 0); gl.uniform2f(u.px, 1/tx.w, 1/tx.h);
  const rx = o.rim || [0,0]; gl.uniform2f(u.rim, rx[0], rx[1]); gl.uniform3fv(u.rimC, o.rimC || [0,0,0]); gl.uniform1f(u.flash, o.flash||0); gl.uniform3fv(u.fl, o.fl || [1,1,.9]); gl.uniform1f(u.dis, o.dis||0); gl.uniform1f(u.disUp, o.disUp||0); gl.uniform3fv(u.dC, o.dC || GREEN);
  gl.uniform1f(u.shine, o.shine||0); gl.uniform1f(u.op, o.op ?? 1); gl.uniform4fv(u.L, lights.flatMap(l => l.p)); gl.uniform3fv(u.LC, lights.flatMap(l => l.c));
  gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES,0,d.length/4);
}
const rect = (x,y,w,h) => (u,v) => [x+u*w, y+v*h];
const rot = (px,py,r,s=1) => { const c = Math.cos(r)*s, d = Math.sin(r)*s; return (x,y) => [px+x*c-y*d, py+x*d+y*c]; };
// particles and ribbons
let PB = [];
const quad = (x, y, w, h, r, c, a, kind) => { const q = rot(x,y,r), A = q(-w,-h), B = q(w,-h), D = q(-w,h), E = q(w,h), f = (p,u,v) => PB.push(p[0],p[1],u,v,c[0],c[1],c[2],a,kind); f(A,-1,-1);f(B,1,-1);f(D,-1,1);f(B,1,-1);f(E,1,1);f(D,-1,1); };
const glow = (x, y, s, c, i = 1) => quad(x,y,s,s,0,[c[0]*i,c[1]*i,c[2]*i],0,0);
const streak = (x, y, l, w, r, c, i = 1) => quad(x,y,l,w,r,[c[0]*i,c[1]*i,c[2]*i],0,1);
const leafP = (x, y, s, r, c, a = 1, flip = 1) => quad(x,y,s,s*.62*flip,r,[c[0]*a,c[1]*a,c[2]*a],a,3);
function ribbon(pts, wf, cf, kind, a = 0) { // pts [[x,y]..], width and colour functions of 0..1
  const n = pts.length; if (n < 2) return; let pv; for (let i = 0; i < n; i++) { const p = pts[i], q = pts[Math.min(n-1,i+1)], o = pts[Math.max(0,i-1)]; let dx = q[0]-o[0], dy = q[1]-o[1]; const l = Math.hypot(dx,dy)||1, s = i/(n-1), w = wf(s), c = cf(s), al = a*(c[3]??1); dx/=l; dy/=l;
    const A = [p[0]-dy*w,p[1]+dx*w], B = [p[0]+dy*w,p[1]-dx*w], cur = { A,B,s,c,al }; if (pv) { const f = (P0,v,z) => PB.push(P0[0],P0[1],z.s,v,z.c[0],z.c[1],z.c[2],z.al,kind); f(pv.A,1,pv);f(pv.B,-1,pv);f(A,1,cur);f(pv.B,-1,pv);f(B,-1,cur);f(A,1,cur); } pv = cur; }
}
function flush(par = 1) { if (!PB.length) return; gl.useProgram(P.p.p); common(P.p.u,par); gl.bindVertexArray(pvao); gl.bindBuffer(gl.ARRAY_BUFFER,pvbo); gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(PB),gl.DYNAMIC_DRAW); gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA); gl.drawArrays(gl.TRIANGLES,0,PB.length/9); PB = []; }
// an inked thorn vine along a path: dark outline, green body, lit edge, thorns
function vine(pts, w, gr, lit = 1, fade = 1) {
  const n = Math.max(2, Math.ceil(pts.length * gr)), q = pts.slice(0, n), tp = s => Math.min(1, (1 - s) * 2.4 + .06); if (gr <= 0 || fade <= 0) return;
  for (let i = 3; i < n-2; i += 4) { const p = q[i], d = Math.atan2(q[i+1][1]-p[1], q[i+1][0]-p[0]), sd = i % 8 > 3 ? 1 : -1, s = w*2.3*tp(i/n); for (const [z,c] of [[1.35,[.03,.06,.05]],[1,[.62*lit,.5*lit,.3*lit]]]) { const r = rot(p[0],p[1],d+sd*1.15), A = r(0,-w*.5*z), B = r(s*z,0), D = r(0,w*.5*z); for (const g of [A,B,D]) PB.push(g[0],g[1],0,0,c[0]*fade,c[1]*fade,c[2]*fade,fade,2); } }
  ribbon(q, s => w*1.5*tp(s)+1.5, () => [.02*fade,.05*fade,.05*fade], 2, fade); ribbon(q, s => w*tp(s), () => [.16*lit*fade,.42*lit*fade,.2*lit*fade], 2, fade); ribbon(q.map(p => [p[0]-w*.3,p[1]-w*.35]), s => w*.3*tp(s), () => [.6*lit*fade,.95*lit*fade,.42*lit*fade], 2, fade);
}

// ---------- actors ----------
function fern(s) {
  const Z = .75, lean = s.lean, up = s.raise; // source crop is 280x605 with feet at (100,580)
  const b = Math.sin(TT*1.7);
  mesh(tex.fern, 18, 40, (u, v) => {
    let x = u*280, y = v*605; const hi = k(y, 480, 90);                      // 0 at the boots, 1 at the head
    const st = (1 - k(x, 62, 108)) * (1 - .25*k(y,500,605)), sk = bump(y,250,440,455,520) * k(x,18,60);  // staff, skirt
    let dx = 0, dy = -b*1.7*hi;
    dx += Math.sin(TT*1.5 + y*.011 + x*.006) * (3.4 + 9*s.wind) * sk - 9*s.wind*sk;                      // skirt
    dx += Math.sin(TT*1.9 + y*.018) * (2 + 7*s.wind) * bump(y,120,190,210,235) * bump(x,130,145,160,180);  // braid
    dx -= (5 + 20*s.wind + Math.sin(TT*2.1+y*.02)*4) * bump(y,215,270,300,330) * (1-k(x,70,120)) * k(x,48,60); // cape
    dy -= up * 58 * st; dx += up * 12 * st * (1-v);
    dx += lean * 105 * hi ** 1.35; dy += Math.abs(lean) * 16 * hi; dx += lean * 22 * bump(y,420,560,600,605);
    return [FERN[0] + s.fx + (x + dx - 100) * Z, FERN[1] + (y + dy - 580) * Z];
  }, { nrm:1, amb:mix3([.92,.98,.95],[.95,.95,.8],s.warm), rim:[9,-5], rimC:[.62,.6,.42], lit:1.15 });
}
const staffTip = s => [FERN[0] + s.fx + (62 + s.lean*105 + s.raise*12 - 100)*.75, FERN[1] + (34 - s.raise*58 - 580)*.75];
function moth(at, Z, s, ph) { // source crop is 310x320, feet near y=292
  const T = TT + ph, fl = s.flap, O = { nrm:1, amb:[.72,.82,.84], rim:[-9,-5], rimC:[.66,.64,.46], flash:s.white, fl:[.03,.07,.06], lit:1.1 };
  const place = (x, y) => { const g = k(y,300,120), bob = Math.sin(T*2)*2.6*g; const X = (x - 150) + s.shear*g*70, Y = (y - 292)*(1+s.squash*.12) - bob, c = Math.cos(s.tilt), d = Math.sin(s.tilt); return [at[0]+s.x+(X*c-Y*d)*Z*(1-s.squash*.06), at[1]+s.y+(X*d+Y*c)*Z]; };
  const wing = (rx, ry, ax, amp, sg) => (u, v) => { let x = u*310, y = v*320; const dx = x-rx, dy = y-ry, r = Math.hypot(dx,dy), lag = r*.006, w = Math.sin(T*(1.5+fl*15) - lag*1.6), A = amp*(.10+fl*.34)*w - fl*.10*amp - s.droop*.5*sg, fold = 1 - (.05+.2*fl)*(1+Math.sin(T*(1.5+fl*15)+1.1-lag));
    const ca = Math.cos(ax), sa = Math.sin(ax), al = dx*ca+dy*sa, pe = (-dx*sa+dy*ca)*fold, c = Math.cos(A), d = Math.sin(A), X = al*ca-pe*sa, Y = al*sa+pe*ca; return place(rx+X*c-Y*d, ry+X*d+Y*c); };
  mesh(tex.wingF, 8, 12, wing(108,158,-1.45,-1,-1), { ...O, amb:[.48,.62,.7] });
  mesh(tex.mbody, 20, 20, (u, v) => { let x = u*310, y = v*320; const an = k(y,140,45)*(1-k(x,100,112)), tl = k(x,170,290)*k(y,150,190);
    x += Math.sin(T*2.3 + (x>60?1:0) + an*1.5)*5*an*an - s.ear*34*an*an*(x>60?-1:.4); y += s.ear*12*an + Math.sin(T*1.8 - tl*2.2)*12*tl - s.whip*40*tl; x += Math.cos(T*1.4 - tl)*5*tl;
    const ch = bump(x,20,50,90,130)*bump(y,120,150,200,235); x -= Math.sin(T*2)*1.6*ch; return place(x,y); }, O);
  mesh(tex.wingN, 14, 14, wing(114,175,-.75,1,1), O);
}
function ballista(s) {
  if (s.grow <= 0) return; const Z = .62, [X, Y] = BAL, rc = s.recoil, O = { nrm:1, amb:[.62,.74,.72], rim:[7,-5], rimC:[.6,.58,.4], dis:s.crumb > 0 ? s.crumb : 1-s.grow, disUp:s.crumb > 0 ? .25 : .62, dC:s.crumb > 0 ? GOLD : GREEN };
  if (O.dis < .002) O.dis = 0; const org = (x,y) => [X + (x-300)*Z - rc*18, Y + (y-505)*Z*(.35+.65*back(s.grow)) + Math.abs(rc)*3];
  const nose = org(528,216), ten = s.draw, tipU = [], ang = -.30 - ten*.34 + rc*.1;
  const armPt = sg => { const r = rot(nose[0], nose[1], sg>0 ? ang : 0, Z*1.06*Math.min(1,s.grow*1.2)); return sg > 0 ? (x,y) => r(x-44, y-306) : (x,y) => { const q = rot(0,0,ang,Z*1.06*Math.min(1,s.grow*1.2))(x-44,y-306); return [nose[0]+q[0], nose[1]-q[1]+4]; }; };
  const up = armPt(1), dn = armPt(-1), A = up(68,24), B = dn(68,24), nock = org(lerp(425,120,ten), lerp(222,246,ten));
  mesh(tex.arm, 3, 8, (u,v) => dn(u*120, v*330), { ...O, amb:[.5,.62,.62] });
  mesh(tex.bal, 6, 6, (u,v) => org(u*620, v*530), O);
  if (s.grow > .85 && !s.crumb) { for (const e of [A,B]) ribbon([e,nock], () => 2.4, () => [.85+ten*.8,1+ten,.6+ten*.3], 2, 1); flush(); }
  if (s.bolt) { const r = rot(nock[0], nock[1], -.028, Z); mesh(tex.bolt, 6, 1, (u,v) => r(u*610-20, v*120-60), { ...O, dis:0, flash:.15+.35*ten*ten, fl:[.75,1.3,.5] }); }
  mesh(tex.arm, 3, 8, (u,v) => up(u*120, v*330), O);
}
function card(id, x, y, s, r = 0, ry = 0, o = {}) { // ry flips around the vertical axis, with perspective
  const w = s, h = s*CH/CW, c = Math.cos(ry), d = Math.sin(ry), q = rot(x,y,r), bk = c < 0;
  mesh(bk ? tex.backc : tex[id], 6, 6, (u, v) => { const X = (u-.5)*w*(bk?-1:1), z = 1/(1 + X*d/(w*2.6)); return q(X*c*z, (v-.5)*h*z); }, { par:0, amb:[1,1,1], dim:1, lit:.16, ...o });
}

// ---------- the move ----------
function state(t) {
  const on = t > 0, B = K.burst, F = K.fire, I = K.hit, a = t < I ? t : I + Math.max(0, t - I - K.stop), h = a - I, s = {}; // a: actor time, frozen during hit-stop
  s.a = a; s.h = h;
  s.dark = .66*bump(t,.1,.8,B,B+.12) + .5*bump(t,B+.1,B+.2,K.show-.1,K.land) + .42*bump(t,K.draw,F-.1,I,I+.7);
  s.drain = .9*bump(t,K.clash,K.clash+.07,B-.03,B);
  s.flash = .95*bump(t,B-.02,B,B+.02,B+.2) + .3*bump(t,F-.01,F,F+.02,F+.09) + .5*bump(t,I,I+.01,I+.03,I+.16);
  s.ring = k(t,B,B+.85); s.ring2 = k(t,I,I+.7);
  s.pull = .75*inn(k(t,.6,B))*(1-k(t,B-.02,B)) + .25*bump(t,K.draw+.1,F-.06,F-.03,F); s.pullAt = t < 3 ? C : [BAL[0]-90,BAL[1]-175];
  const q = 26*bump(t,B,B+.01,B+.08,B+.6) + 5*bump(t,.9,K.clash,K.clash+.02,B-.02) + 7*bump(t,K.land-.02,K.land,K.land+.1,K.land+.45) + 40*bump(t,I,I+.01,I+.1,I+.6);
  const amt = q*set.shake*(set.calm?.25:1), zf = io(k(t,.05,K.clash)), zd = io(k(t,K.draw,F-.05)), e = 1-io(k(t,K.crumble-.3,K.end-.3));
  s.cam = { x:960 + lerp(0,-125,zd*(1-k(t,F,F+.07))) + 130*out(k(t,F,F+.12))*e, y:540 - 62*zf*(1-io(k(t,B+.9,K.land))) + 14*zd*e, z:1 + .09*zf*(1-out(k(t,B,B+.14))) + .035*io(k(t,B+.14,K.show))*(1-io(k(t,K.show,K.land+.3))) + .115*zd*(1-.5*out(k(t,F,F+.08)))*e,
    sx:(Math.sin(t*83)+Math.sin(t*51+1))*amt*.5, sy:(Math.sin(t*71+2)+Math.sin(t*97))*amt*.5, r:Math.sin(t*39)*amt*.0005 };
  // Fern
  const cast = io(k(t,K.show-.25,K.show+.1)), slam = back(k(t,K.land-.1,K.land+.12));
  s.raise = cast*(1-slam) + .25*bump(t,.3,.9,B,B+.3) + .6*bump(t,K.draw,F-.1,F-.02,F+.06);
  s.lean = -.12*cast*(1-slam) + .2*bump(t,K.land-.08,K.land+.05,K.land+.25,K.draw+.1) - .2*bump(t,K.draw,F-.08,F-.02,F+.03) + .42*bump(t,F-.02,F+.06,F+.35,K.crumble);
  s.fx = -12*bump(t,B,B+.06,B+.2,B+.9); s.wind = bump(t,.6,K.clash,B-.05,B) *.4 + bump(t,B,B+.06,B+.3,B+1.2) + .9*bump(t,F,F+.05,F+.3,F+1.1); s.warm = bump(t,B,B+.1,K.show,K.land);
  // ballista
  s.grow = out(k(t,K.land,K.grown)); s.draw = io(k(t,K.draw,F-.06))*(t<F?1:0); s.recoil = t < F ? 0 : Math.exp(-(t-F)*6)*Math.cos((t-F)*22); s.bolt = t > K.grown-.2 && t < F; s.crumb = k(t,K.crumble,K.end-.25)**1.2;
  // moths
  const fear = bump(t,B,B+.06,B+.3,B+1), R = h > 0 ? 1-(1-k(h,0,.16))**3 : 0, rec = 1-io(k(h,.4,1.25));
  s.m1 = { x:12*fear + (h>0 ? 92*R*rec : 0), y:h>0 ? -26*Math.sin(Math.PI*k(h,0,.42)) : 0, tilt:h>0 ? .22*R*(1-io(k(h,.18,.8))) : .02*fear, shear:h>0 ? .5*R*rec : .12*fear, squash:bump(t,I,I+.02,I+.1,I+.3), flap:clamp(fear*.9 + (h>0 ? 1.1*(1-k(h,.3,1.5)) : 0)), white:.97*bump(t,I,I+.005,I+.1,I+.17), ear:fear*.6 + (h>0?1:0)*(1-k(h,.3,1.2)) + .3*s.draw, whip:fear + (h>0?1-k(h,.2,1.1):0), droop:0 };
  s.m2 = { x:9*fear + (h>0 ? 22*bump(h,.03,.14,.4,1.1) : 0), y:0, tilt:0, shear:.1*fear + (h>0 ? .2*bump(h,.03,.14,.4,1.1) : 0), squash:0, flap:clamp(fear*.7 + (h>0 ? .8*(1-k(h,.3,1.3)) : 0)), white:0, ear:fear*.7 + (h>0?.8*(1-k(h,.4,1.2)):0) + .3*s.draw, whip:fear*.8 + (h>0?.5*(1-k(h,.2,1)):0), droop:0 };
  // lights: fusion, caster/ballista, impact, mushrooms
  const fl = .92+.08*Math.sin(t*47);
  lights = [
    { p:[C[0],C[1]+70, 330+260*bump(t,B,B+.1,B+.3,K.show), on ? (1.5*inn(k(t,.3,K.clash))*(1-k(t,K.clash,K.clash+.06)) + 2.3*bump(t,B-.01,B+.02,B+.06,B+.55) + .85*bump(t,B+.1,B+.4,K.show,K.show+.3))*fl : 0], c:mix3([.55,.8,.75],[1,.8,.42],k(t,B-.05,B+.05)) },
    { p:t<K.show+.1 ? [...staffTip(s),170,.9*bump(t,K.show-.3,K.show,K.land,K.land+.2)] : t < F ? [BAL[0]-60,BAL[1]-190,210, 1.9*bump(t,K.land-.05,K.land+.05,K.land+.15,K.grown)+2.1*s.draw**2*fl] : [lerp(BAL[0],HITP[0],k(t,F,I)),BAL[1]-170,260,1.5*(1-k(t,F,F+.45))], c:[.5,1,.38] },
    { p:[HITP[0],HITP[1],300,1.7*bump(t,I+.04,I+.1,I+.16,I+.8)], c:[.95,1,.55] },
    { p:[960,760,520,.16+.03*Math.sin(TT*1.3)], c:[1,.72,.36] } ];
  return s;
}
// two cards circle each other and close in; shared by the cards and their trails
function orbit(w, t) {
  const o = from[w] || slot(w == 'jab' ? 1 : 2), sg = w == 'jab' ? -1 : 1, l = io(k(t,0,K.lift)), q = k(t,.3,K.clash), A = Math.PI*(sg<0?1:0) + q*q*TAU*1.75, R = lerp(265,46,q**2.4)*(1+.0*q);
  const X = C[0]+Math.cos(A)*R, Y = C[1]+Math.sin(A)*R*.42, c = k(t,K.clash,K.burst);
  return { x:lerp(lerp(o.x,X,l),C[0],c), y:lerp(lerp(o.y,Y,l),C[1],c), r:lerp(o.r,sg*(-.1+q*q*.5),l)*(1-c), s:lerp(CS*1.04,CS*.96,l)*(1-.34*q**3)*(1-.5*c), z:Math.sin(A), ry:sg*(.5*Math.sin(A)*l + inn(k(t,.85,K.burst))*TAU) };
}

function particles(t, s, when) { // when: 'back' behind actors, 'front' over them
  const B = K.burst, F = K.fire, I = K.hit;
  if (when == 'hit') { if (t > I) { const q = t-I, [X,Y] = HITP, a0 = k(q,0,.05), z = 1-k(q,.1,.34), R = (300+260*a0)*Math.sqrt(z); quad(X+60,Y-20,R,R*.9,.2+q,[.9*z,1.15*z,.45*z],0,5); glow(X+60,Y-20,330,[.7,1,.4],.5*z); } return; }
  if (when == 'back') {
    for (let i = 0; i < 46; i++) { const a = rnd(i)*TAU, sp = .05+rnd(i+9)*.1, x = (rnd(i+3)*2100 + TT*14*(rnd(i+5)-.3) + Math.sin(TT*sp*6+a)*60) % 2100 - 90, y = 190+rnd(i+7)*560+Math.cos(TT*sp*7+a)*34, b = .35+.65*Math.max(0,Math.sin(TT*(.8+rnd(i))+a)), z = 5+rnd(i+11)*9; glow(x,y,z*3.2,GOLD,.3*b); glow(x,y,z*.8,[1,.95,.7],1.5*b); }
    for (let i = 0; i < 9; i++) { const x = ((rnd(i+70)*2500 + TT*(10+rnd(i)*16)) % 2600)-340, y = 690+rnd(i+71)*130, w = 300+rnd(i+72)*260; quad(x,y,w,46+rnd(i)*40,0,[.30*.17,.52*.17,.50*.17],.07,6); }
    // vines that whip out of the fusion
    const g = k(t,B,B+.38), z = 1-k(t,B+.75,B+1.25); if (g > 0 && z > 0) for (let i = 0; i < 11; i++) { const a = i/11*TAU+.2+rnd(i)*.3, L = (250+rnd(i+4)*210)*z, c = (i%2?1:-1)*(1.3+rnd(i+6)*1.5), p = []; let x = C[0], y = C[1], d = a; for (let j = 0; j < 34; j++) { p.push([x,y]); const u = j/33; d += c*.085*u*u*2.2*(1+.12*Math.sin(t*5+i)); x += Math.cos(d)*L/33; y += Math.sin(d)*L/33*.9; } vine(p, 9+rnd(i)*5, out(g)*Math.min(1,z*1.2), 1.15, Math.min(1,z*2.5)); }
    // light fan behind the new card
    const f = bump(t,B+.02,B+.25,K.show-.15,K.show+.15); if (f > 0) for (let i = 0; i < 16; i++) { const a = i/16*TAU + t*.35*(i%2?1:-.7), L = 340+rnd(i)*360, r = rot(C[0],C[1],a), w = 16+rnd(i+3)*46, c = i%3 ? [.55*f*.34,.44*f*.34,.2*f*.34] : [.3*f*.4,.6*f*.4,.24*f*.4]; for (const q of [[r(0,-w*.15),0,-1],[r(L,-w),1,-1],[r(0,w*.15),0,1],[r(L,-w),1,-1],[r(L,w),1,1],[r(0,w*.15),0,1]]) PB.push(q[0][0],q[0][1],q[1],q[2],...c,0,7); glow(C[0],C[1],2,GOLD,0); }
    if (f > 0) glow(C[0],C[1],430,GOLD,.38*f);
    return;
  }
  // card trails and the spiral of leaves drawn in
  if (t > .15 && t < B) {
    for (const [w,c] of [['jab',GREEN],['root',VIOLET]]) { const p = []; for (let j = 0; j < 26; j++) { const q = t-j*.017; if (q < .05) break; const o = orbit(w,q); p.push([o.x,o.y]); } const v = k(t,.2,.6)*(1+k(t,.9,B)); ribbon(p, u => 58*(1-u)*k(t,.2,.9)+2, u => [c[0]*v*(1-u),c[1]*v*(1-u),c[2]*v*(1-u)], 4); }
    for (let i = 0; i < 110; i++) { const t0 = .35+rnd(i)*.6, q = k(t,t0,t0+.38+rnd(i+1)*.12); if (q <= 0 || q >= 1) continue; const a = rnd(i+2)*TAU+q*q*3.2, R = (1-q*q)*(330+rnd(i+3)*430), x = C[0]+Math.cos(a)*R, y = C[1]+Math.sin(a)*R*.66, c = i%2?GREEN:VIOLET, e = Math.min(1,q*4); i%3 ? streak(x,y,20+50*q,3.2,a+1.15,c,2.4*e) : leafP(x,y,13,a+q*9,mix3([.34,.72,.3],c,.35),e,Math.cos(q*16+i)); }
    const q = inn(k(t,.7,K.clash)); glow(C[0],C[1],90+210*q,mix3(GREEN,VIOLET,.5+.5*Math.sin(t*30)),.9*q*(1-k(t,K.clash,K.clash+.05))); const c = k(t,K.clash,B); if (c > 0) { glow(C[0],C[1],lerp(90,16,c),[1,1,.9],3); streak(C[0],C[1],lerp(150,620,inn(c)),3.5,0,[.8,1,.75],2.5); }
  }
  // burst: sparks, leaves, and slivers of the two old gold frames
  if (t > B && t < B+1.7) { const q = t-B; quad(C[0],C[1],620*out(k(q,0,.16)),560*out(k(q,0,.16)),.3,[.95*(1-k(q,.05,.3)),.8*(1-k(q,.05,.3)),.42*(1-k(q,.05,.3))],0,5);
    for (let i = 0; i < 230; i++) { const a = rnd(i)*TAU, L = .5+rnd(i+1)*1.1, u = q/L; if (u >= 1) continue; const v = 260+rnd(i+2)**2*1250, e = .045+(1-Math.exp(-q*3.6))/3.6, x = C[0]+Math.cos(a)*v*e, y = C[1]+Math.sin(a)*v*e*.82+q*q*130, d = Math.atan2(Math.sin(a)*v*.82*Math.exp(-q*3.6)+q*260,Math.cos(a)*v*Math.exp(-q*3.6)), f = 1-u*u;
      if (i < 130) streak(x,y,7+v*.055*Math.exp(-q*3.2),3.4,d,i%3?GOLD:GREEN,2.4*f); else if (i < 186) leafP(x+Math.sin(q*5+i)*12,y,10+rnd(i)*13,a+q*(4+rnd(i)*7),i%2?[.42,.8,.3]:[.95,.72,.3],Math.min(1,f*2),Math.cos(q*(7+rnd(i)*9)+i)); else { const s0 = 9+rnd(i)*19, r = rot(x,y,a+q*11*(rnd(i)-.5),Math.max(.2,f)), fl = Math.cos(q*(8+rnd(i)*10)), b = .55+.75*Math.abs(fl); for (const g of [r(-s0,-s0*.3),r(s0,0),r(-s0*.2,s0*.7*fl)]) PB.push(g[0],g[1],0,0,1.15*b,.84*b,.4*b,1,2); } } }
  // the card falls into the soil
  if (t > K.show && t < K.land+.5) { const p = []; for (let j = 0; j < 20; j++) { const q = t-j*.013; if (q < K.show) break; const o = drop(q); p.push([o.x,o.y]); } const f = 1-k(t,K.land,K.land+.3); ribbon(p, u => 70*(1-u)+2, u => [.7*f*(1-u),1*f*(1-u),.35*f*(1-u)], 4); const tp = staffTip(s), b = bump(t,K.show-.1,K.show+.1,K.land,K.land+.3); glow(tp[0],tp[1],120,GREEN,1.1*b); glow(tp[0],tp[1],26,[1,1,.8],2.4*b); }
  if (t > K.land && t < K.land+1.2) { const q = t-K.land; quad(BAL[0],BAL[1]-8,lerp(40,330,out(k(q,0,.4))),lerp(10,46,out(k(q,0,.4))),0,[.7*(1-k(q,.1,.6)),1.2*(1-k(q,.1,.6)),.45*(1-k(q,.1,.6))],0,0);
    for (let i = 0; i < 70; i++) { const a = -Math.PI*(.12+rnd(i)*.76), v = 200+rnd(i+1)*520, u = q/(.5+rnd(i+2)*.6); if (u >= 1) continue; const x = BAL[0]+(rnd(i+3)-.5)*220+Math.cos(a)*v*q*.7, y = BAL[1]+Math.sin(a)*v*q+620*q*q; i%3 ? leafP(x,y,8+rnd(i)*9,a+q*9,i%2?[.4,.82,.32]:[.36,.25,.16],1-u,Math.cos(q*14+i)) : streak(x,y,15,2.6,a,GREEN,2.4*(1-u)); } }
  // draw: the grove's light runs into the thorn
  if (t > K.draw && t < F) { const X = BAL[0]+170-180*s.draw, Y = BAL[1]-182, d = s.draw; glow(X,Y,40+110*d,GREEN,.6*d); glow(X,Y,10+12*d,[1,1,.8],1.5*d); for (let i = 0; i < 60; i++) { const t0 = K.draw+rnd(i)*.42, q = k(t,t0,t0+.2); if (q <= 0 || q >= 1) continue; const a = rnd(i+1)*TAU, R = (1-q)*(110+rnd(i+2)*190); streak(X+Math.cos(a)*R,Y+Math.sin(a)*R,22,2.4,a,i%4?GREEN:GOLD,2.6*q); } }
  // the shot
  if (t > F && t < F+.75) { const q = k(t,F,I), mk = 1-.55*bump(t,I,I+.01,I+.1,I+.18), x0 = BAL[0]+60, y0 = BAL[1]-184, x1 = lerp(x0,HITP[0]-10,q), f = 1-k(t,I+.02,F+.6), y = x => lerp(y0,HITP[1],(x-x0)/(HITP[0]+30-x0)), p = Array.from({ length:30 }, (_,j) => { const x = lerp(x0,x1,j/29); return [x,y(x)]; });
    ribbon(p, u => (24+46*u)*f**.6, () => [.55*f*1.5*mk,1.15*f*1.5*mk,.4*f*1.5*mk], 4); ribbon(p, u => (4+11*u)*f, () => [2.2*f*mk,2.4*f*mk,1.7*f*mk], 2); // core
    for (const sg of [1,-1]) ribbon(p.map((a,j) => [a[0],a[1]+Math.sin(j*.62-t*34)*sg*(18+30*j/29)*(1+1.3*(1-f))]), () => 4.5*f, u => [.7*f*2,1.2*f*2,.35*f*2], 2);
    quad(x0,y0,150*(1-k(t,F,F+.2)),150*(1-k(t,F,F+.2)),.4,[.6,1,.45],0,5); for (let i = 0; i < 46; i++) { const x = lerp(x0,x1,rnd(i)), u = k(t,F+.03,F+.3+rnd(i+1)*.4), d = (rnd(i+2)-.5)*2; leafP(x-50*u,y(x)+d*130*out(u),7+rnd(i+3)*9,i+u*9,[.5,.95,.36],(1-u),Math.cos(u*12+i)); } }
  if (t > I) { const q = t-I, [X,Y] = HITP, a0 = k(q,0,.05), z = 1-k(q,.08,.3); 
    for (let i = 0; i < 190; i++) { const c = i < 110, a = c ? (rnd(i)-.5)*1.7+(rnd(i+5)<.2?Math.PI:0) : rnd(i)*TAU, v = c ? 350+rnd(i+1)*1300 : 90+rnd(i+1)*330, L = c ? .3+rnd(i+2)*.5 : .9+rnd(i+2)*.9, u = Math.max(0,q-(c?0:.02))/L; if (u >= 1 || q < .005) continue; const e = .03+(1-Math.exp(-q*(c?4:2.6)))/(c?4:2.6), x = X+Math.cos(a)*v*e, y = Y+Math.sin(a)*v*e*.8+(c?q*q*420:q*q*46-20*q), f = 1-u;
      if (i < 90) streak(x,y,10+v*.06*Math.exp(-q*4),3.6,Math.atan2(Math.sin(a)*v*.8*Math.exp(-q*4)+q*840,Math.cos(a)*v*Math.exp(-q*4)),i%3?[.75,1,.4]:GOLD,3*f*k(q,.0,.05)); else if (c) leafP(x,y,8+rnd(i)*12,a+q*12,i%2?[.45,.85,.32]:[.42,.3,.18],f,Math.cos(q*15+i)); else if (i < 150) quad(x,y,34+70*u,34+70*u,i,[.72*.2*f,.68*.2*f,.52*.2*f],.13*f,6); else leafP(x+Math.sin(q*3+i)*16,y,7+rnd(i)*7,i+q*3,[1.15,1.05,.78],f,Math.cos(q*6+i)); } // wing dust and scales
    // thorns take root in the moth
    const g = out(k(q,.03,.32)), e = 1-k(q,1,1.6); if (e > 0) for (let i = 0; i < 5; i++) { const p = [], sx = s.m1.x+M1[0]-95+i*44, R = 62+i*9; for (let j = 0; j < 26; j++) { const u = j/25, a = u*4.4+i*1.1; p.push([sx+Math.sin(a)*R*(1-u*.3), M1[1]+8+s.m1.y-u*(120+rnd(i)*100)]); } vine(p, 7.5, g*e, 1, Math.min(1,e*2)); } }
  // banish: it blows away as leaves; a thorn ring settles on Fern
  if (t > K.crumble) { const q = t-K.crumble; for (let i = 0; i < 120; i++) { const t0 = rnd(i)*.75, u = (q-t0)/(.7+rnd(i+1)*.5); if (u <= 0 || u >= 1) continue; const x = BAL[0]+(rnd(i+2)-.5)*330+u*190+Math.sin(u*6+i)*26, y = BAL[1]-20-rnd(i+3)*240-u*170, f = Math.min(1,u*6)*(1-u); i%4 ? leafP(x,y,7+rnd(i)*10,i+u*8,i%3?[.5,.82,.32]:[1,.74,.32],f,Math.cos(u*16+i)) : glow(x,y,11,GOLD,2*f); } }
  const r = bump(t,I+.45,I+.9,K.end-.5,K.end-.05); if (r > 0) { const a0 = t*1.1, g = out(k(t,I+.45,I+1.1)); for (const sg of [1,-1]) vine(Array.from({ length:58 }, (_,j) => { const a = a0+j/57*TAU*g; return [FERN[0]+12+Math.cos(a)*(122+sg*5),FERN[1]-30+Math.sin(a)*31+sg*7*Math.sin(a*6)]; }), 5, 1, 1.35, r); glow(FERN[0]+12,FERN[1]-30,190,GREEN,.4*r); }
}
function drop(t) { const q = k(t,K.show,K.land), e = q*q*(2.2*q-1.2); return { x:lerp(C[0],BAL[0],io(q)), y:C[1]+(BAL[1]-60-C[1])*e, r:-.75*q, s:lerp(CS*1.62,CS*.42,q**1.5), q }; }

// ---------- cards in play ----------
function hand(t) {
  const on = t > 0, gone = io(k(t,.05,.45))*(1-io(k(t,K.end-.8,K.end-.1))), re = on ? io(k(t,K.end-1,K.end-.2)) : 0, rest = [0,3,4];
  const order = [0,1,2,3,4].sort((a,b) => (a==drag.i||a==drag.hover) - (b==drag.i||b==drag.hover));
  for (const i of order) { const c = CARDS[i], f = i == 1 || i == 2; if (f && on) continue; let o = slot(i), s = CS;
    if (on) { const n = slot(rest.indexOf(i),3); o = { x:lerp(o.x,n.x,re), y:lerp(o.y,n.y,re)+gone*265, r:lerp(o.r,n.r,re) }; }
    else if (i == drag.i && drag.moved) o = { x:drag.x, y:drag.y, r:clamp((drag.x-drag.px)*.01,-.2,.2) }, s = CS*1.1;
    else if (i == drag.hover) o = { ...o, y:o.y-46, r:o.r*.3 }, s = CS*1.16;
    const near = f && drag.moved && (drag.i == 1 || drag.i == 2) && i != drag.i; if (near) s *= 1.05+.02*Math.sin(TT*9);
    quad(o.x+5,o.y+14,s*.66,s*.9,o.r,[0,0,0],.5,0); if (f && !on) { const b = (near?1.5:.62)+.25*Math.sin(TT*2.6), c0 = i == 1 ? GREEN : VIOLET; quad(o.x,o.y,s*.82,s*1.08,o.r,c0.map(v => v*b*.75),0,0); } flush(0);
    card(c.id, o.x, o.y, s, o.r, 0, { dim:on ? 1-.35*gone : 1, shine:f && !on ? ((TT*.28+i*.04)%1)*1.6 : 0 }); }
  if (!on) { const a = slot(1), b = slot(2), A = drag.i==1&&drag.moved?drag:a, D = drag.i==2&&drag.moved?drag:b; if (drag.hover < 0 || drag.moved) for (let i = 0; i < 9; i++) { const u = ((TT*.35+i/9)%1), x = lerp(A.x,D.x,u), y = lerp(A.y,D.y,u)-190-Math.sin(u*Math.PI)*46; glow(x,y,9+10*Math.sin(u*Math.PI),mix3(GREEN,VIOLET,u),1.3*Math.sin(u*Math.PI)); } flush(0); return; }
}
function fusing(t) {
  if (t < K.burst) { const a = orbit('jab',t), b = orbit('root',t); for (const [id,o] of a.z < b.z ? [['jab',a],['root',b]] : [['root',b],['jab',a]]) { const h = k(t,.8,K.burst); card(id,o.x,o.y,o.s*(1+.1*o.z*k(t,.3,.6)*(1-h)),o.r,o.ry,{ par:.999, flash:.9*inn(h), fl:id=='jab'?[1,1.6,.9]:[1.25,1,1.9], dis:.62*inn(k(t,K.clash-.12,K.burst)), dC:id=='jab'?GREEN:VIOLET }); } }
  else if (t < K.show) { const q = t-K.burst, e = back(k(q,.02,.42)), sp = (1-out(k(q,.02,.72)))*TAU*1.5; card('ballista',C[0],C[1]+Math.sin(q*3)*5,CS*(1.62)*Math.max(.05,e),.05*(1-k(q,.3,.7)),sp,{ par:.999, flash:.95*(1-k(q,.05,.34)), fl:[1.5,1.35,.95], shine:k(q,.52,.98)*1.3 }); }
  else if (t < K.land) { const o = drop(t); card('ballista',o.x,o.y,o.s,o.r,o.q*Math.PI*.3,{ par:.999, flash:.8*o.q**2, fl:[.9,1.6,.7], dis:.9*inn(k(o.q,.45,1)), dC:GREEN }); }
}

// ---------- HUD ----------
const HI = { // tiny hand-drawn icons, drawn in a 40px box
  heart:x => { x.beginPath(); x.moveTo(0,14); x.bezierCurveTo(-26,-4,-14,-20,0,-8); x.bezierCurveTo(14,-20,26,-4,0,14); }, coin:x => { x.beginPath(); x.arc(0,0,13,0,TAU); },
  shield:x => { x.beginPath(); x.moveTo(0,-18); x.quadraticCurveTo(8,-12,16,-12); x.quadraticCurveTo(16,8,0,19); x.quadraticCurveTo(-16,8,-16,-12); x.quadraticCurveTo(-8,-12,0,-18); },
  sword:x => { x.beginPath(); x.moveTo(15,-18); x.lineTo(17,-16); x.lineTo(15,-8); x.lineTo(-3,9); x.lineTo(1,13); x.lineTo(-2,16); x.lineTo(-7,11); x.lineTo(-13,18); x.lineTo(-17,14); x.lineTo(-10,8); x.lineTo(-15,3); x.lineTo(-12,0); x.lineTo(-8,4); x.lineTo(8,-15); x.closePath(); },
  star:x => { x.beginPath(); for (let i = 0; i < 8; i++) { const r = i%2?6:18, a = i*TAU/8-Math.PI/2; x.lineTo(Math.cos(a)*r,Math.sin(a)*r); } x.closePath(); },
  drop:x => { x.beginPath(); x.moveTo(0,-18); x.bezierCurveTo(18,4,12,18,0,18); x.bezierCurveTo(-12,18,-18,4,0,-18); },
  thorn:x => { x.beginPath(); for (let i = 0; i < 14; i++) { const r = i%2?11:19, a = i*TAU/14; x.lineTo(Math.cos(a)*r,Math.sin(a)*r); } x.closePath(); x.moveTo(6,0); x.arc(0,0,6,0,TAU,true); } };
function icon(x, n, X, Y, s, a, b) { x.save(); x.translate(X,Y); x.scale(s,s); HI[n](x); x.lineJoin = 'round'; x.lineWidth = 6; x.strokeStyle = '#0a1216'; x.stroke(); const g = x.createLinearGradient(-10,-18,10,18); g.addColorStop(0,a); g.addColorStop(1,b); x.fillStyle = g; x.fill('evenodd'); x.restore(); }
const label = (x, s, X, Y, f, c = '#fff6e2', al = 'left', o = 5) => { x.font = f; x.textAlign = al; x.lineJoin = 'round'; x.lineWidth = o; x.strokeStyle = '#081318e6'; if (o) x.strokeText(s,X,Y); x.fillStyle = c; x.fillText(s,X,Y); };
const AL = 'Alegreya,Georgia,serif', AS = '"Alegreya Sans",sans-serif';
let hudS;
function hudStatic() {
  const c = hudS = mk(W,H), x = c.getContext('2d'); let g = x.createLinearGradient(0,0,0,150); g.addColorStop(0,'#04141cd9'); g.addColorStop(1,'#04141c00'); x.fillStyle = g; x.fillRect(0,0,W,150);
  x.save(); x.translate(92,88); x.beginPath(); x.arc(0,0,64,0,TAU); x.fillStyle = '#0a1216'; x.fill(); x.save(); x.beginPath(); x.arc(0,0,56,0,TAU); x.clip(); x.drawImage(img.face,-58,-58,116,116); x.restore(); g = x.createLinearGradient(-50,-50,50,50); g.addColorStop(0,'#fff0bd'); g.addColorStop(.5,'#c9964a'); g.addColorStop(1,'#7a5222'); x.strokeStyle = g; x.lineWidth = 6; x.beginPath(); x.arc(0,0,58,0,TAU); x.stroke(); for (const a of [2.1,2.6,.55]) { const q = rot(0,0,a); sprig(x,...q(60,0),.62,a+1.9,'#a7cf74'); } x.restore();
  label(x,'Fern',172,76,`700 44px ${AL}`); icon(x,'heart',190,112,.95,'#8ff0b4','#2f8a55'); label(x,'60/60',214,122,`700 30px ${AS}`); icon(x,'coin',326,112,.95,'#ffe9a0','#c98a2c'); label(x,'0',348,122,`700 30px ${AS}`);
  label(x,'Mothlight Glade',960,66,`700 50px ${AL}`,'#fff6e2','center',7); label(x,'Act 1 · Floor 2',960,102,`500 27px ${AS}`,'#f0cf86','center'); for (const s of [1,-1]) { x.save(); x.translate(960+s*205,50); x.scale(s,1); sprig(x,0,0,1.1,0,'#f0cf86'); x.restore(); }
  label(x,'Turn 1',1690,74,`500 34px ${AL}`,'#fff6e2','right');
  for (const [X,n] of [[1752,0],[1846,1]]) { x.save(); x.translate(X,64); x.beginPath(); x.arc(0,0,38,0,TAU); x.fillStyle = '#0c2027e6'; x.fill(); x.strokeStyle = '#d9ab5c'; x.lineWidth = 3.5; x.stroke(); x.fillStyle = '#f6e9c8'; if (n) { x.beginPath(); for (let i = 0; i < 32; i++) { const r = (i>>1)%2?20:14.5, a = i*TAU/32; x.lineTo(Math.cos(a)*r,Math.sin(a)*r); } x.closePath(); x.moveTo(6,0); x.arc(0,0,6,0,TAU,true); x.fill('evenodd'); } else { for (const s of [1,-1]) { x.beginPath(); x.moveTo(s*1.5,-12); x.quadraticCurveTo(s*12,-19,s*21,-13); x.lineTo(s*21,11); x.quadraticCurveTo(s*12,6,s*1.5,13); x.closePath(); x.fill(); } } x.restore(); }
}
function bar(x, X, Y, w, hp, lag, max, c) {
  const p = (q,h,o) => { x.beginPath(); x.moveTo(X-o,Y); x.lineTo(X+h-o,Y-h-o); x.lineTo(X+q-h+o,Y-h-o); x.lineTo(X+q+o,Y); x.lineTo(X+q-h+o,Y+h+o); x.lineTo(X+h-o,Y+h+o); x.closePath(); };
  p(w,13,5); x.fillStyle = '#071216'; x.fill(); x.strokeStyle = '#d9ab5caa'; x.lineWidth = 2; x.stroke(); p(w,13,0); x.fillStyle = '#1f2c30'; x.fill(); x.save(); x.clip(); x.fillStyle = '#ffe9b0'; x.fillRect(X,Y-14,w*lag/max,28); const g = x.createLinearGradient(0,Y-13,0,Y+13); g.addColorStop(0,c[0]); g.addColorStop(.5,c[1]); g.addColorStop(1,c[2]); x.fillStyle = g; x.fillRect(X,Y-14,w*hp/max,28); x.fillStyle = '#fff3'; x.fillRect(X,Y-11,w*hp/max,5); x.restore();
  label(x,`${hp}/${max}`,X+w/2,Y+9,`700 26px ${AS}`,'#fffbea','center',6);
}
function intent(x, X, Y, l, a) { if (a <= 0) return; x.save(); x.globalAlpha = a; const w = l.length*92+20; x.translate(X,Y+Math.sin(TT*2+X)*4); rr(x,-w/2,-32,w,64,32); x.fillStyle = '#081a20e0'; x.fill(); x.strokeStyle = '#d9ab5c'; x.lineWidth = 2.5; x.stroke(); x.beginPath(); x.moveTo(-9,32); x.lineTo(0,43); x.lineTo(9,32); x.fillStyle = '#d9ab5c'; x.fill(); l.forEach((e,i) => { const q = -w/2+48+i*92; icon(x,e[0],e[1]===''?q+10:q-4,0,.98,e[2],e[3]); if (e[1]!=='') label(x,e[1],q+20,12,`700 38px ${AL}`,e[4]||'#fff6e2'); }); x.restore(); }
function hud(t, s) {
  const x = $('hud').getContext('2d'), I = K.hit; x.setTransform(RW/W,0,0,RH/H,0,0); x.clearRect(0,0,W,H); x.globalAlpha = 1 - .0*s.dark; x.drawImage(hudS,0,0);
  const pr = (X,Y) => { const q = cam, a = X-960-(q.x-960), b = Y-540-(q.y-540); return [960+a*q.z+q.sx, 540+b*q.z+q.sy]; }, vis = 1-.8*bump(t,.2,.6,K.land-.2,K.land+.2);
  const hp = Math.round(lerp(45,36,k(t,I,I+.16))), lag = lerp(45,36,io(k(t,I+.5,I+.95)));
  x.globalAlpha = vis; let p = pr(FERN[0]-112,FERN[1]+44); bar(x,p[0],p[1],240,60,60,60,['#7fe0a0','#3fa56a','#1f6a45']); p = pr(M1[0]-120,M1[1]+44); bar(x,p[0],p[1],240,hp,lag,45,['#ff9a84','#cf4a3c','#8a2424']); p = pr(M2[0]-120,M2[1]+55); bar(x,p[0],p[1],240,45,45,45,['#ff9a84','#cf4a3c','#8a2424']);
  const th = k(t,I+.6,I+.8); if (th > 0) { p = pr(FERN[0]-94,FERN[1]+92); icon(x,'thorn',p[0],p[1],1.05*(1+.5*(1-out(th))),'#b9f08a','#3f8a3c'); label(x,'1',p[0]+20,p[1]+15,`700 28px ${AS}`); }
  p = pr(M1[0]-20,M1[1]-470); intent(x,p[0],Math.max(168,p[1]),[['star','','#b8fff0','#2f9a98'],['shield','4','#a8d8ff','#2f6ea8']],vis); p = pr(M2[0]-10,M2[1]-440); intent(x,p[0],Math.max(168,p[1]),[['sword','9','#f2fbff','#8fb0c2'],['drop','3','#ff9ab0','#a02848','#ffb3a8']],vis);
  // bottom corners
  const b = 1-.55*bump(t,.1,.5,K.end-.8,K.end-.1); x.globalAlpha = b; const en = t > K.show ? 2 : 3, fu = t > .1 ? 0 : 1;
  const orb = (X,Y,r,a,c,d) => { x.beginPath(); x.arc(X,Y,r+7,0,TAU); x.fillStyle = '#081318'; x.fill(); x.strokeStyle = '#d9ab5c'; x.lineWidth = 3.5; x.stroke(); const g = x.createRadialGradient(X-r*.3,Y-r*.4,2,X,Y,r); g.addColorStop(0,a); g.addColorStop(.5,c); g.addColorStop(1,d); x.beginPath(); x.arc(X,Y,r,0,TAU); x.fillStyle = g; x.fill(); };
  orb(110,960,54,'#fff3c0','#f0a33a','#8f4512'); label(x,`${en}/3`,110,976,`700 46px ${AL}`,'#fffdf2','center',8); orb(232,992,36,fu?'#f0fff0':'#56707a',fu?'#62c9a0':'#2b434c',fu?'#27506c':'#14252c'); icon(x,'star',232,992,1.05,fu?'#ffffff':'#7d949c',fu?'#c8ffe6':'#4d646c'); label(x,'Fuse',232,1060,`700 26px ${AS}`,fu?'#c8ffe6':'#9db0b6','center'); label(x,'Energy',110,1052,`700 26px ${AS}`,'#ffdf9c','center');
  rr(x,1664,900,220,76,38); let g = x.createLinearGradient(0,900,0,976); g.addColorStop(0,'#3f9c7a'); g.addColorStop(1,'#17543f'); x.fillStyle = '#081318'; x.fill(); rr(x,1669,905,210,66,33); x.fillStyle = g; x.fill(); x.strokeStyle = '#ffe6a8'; x.lineWidth = 2.5; x.stroke(); label(x,'End turn',1774,951,`700 36px ${AL}`,'#fffbea','center',5);
  for (const [X,n,v] of [[1722,'Discard',0],[1826,'Banished',t>K.end-.5?1:0]]) { label(x,v,X,1022,`700 34px ${AL}`,'#fff6e2','center'); label(x,n,X,1052,`500 24px ${AS}`,'#c9d6d2','center',4); }
  x.globalAlpha = 1;
  // new card callout and damage number
  const n = bump(t,K.burst+.5,K.burst+.7,K.show-.12,K.show+.02); if (n > 0) { x.globalAlpha = n; label(x,'New fusion',960,lerp(806,790,out(k(t,K.burst+.5,K.burst+.75))),`700 46px ${AL}`,'#ffe6a0','center',10); x.globalAlpha = 1; }
  if (t > I) { const q = t-I, a = 1-k(q,.85,1.15); if (a > 0) { p = pr(HITP[0]+70,HITP[1]-130); const z = q < .1 ? lerp(2.3,1,out(q/.1)) : 1+.14*Math.exp(-(q-.1)*9)*Math.cos((q-.1)*40); x.save(); x.globalAlpha = a; x.translate(p[0]+q*26,p[1]-90*out(k(q,.05,.7))+50*k(q,.7,1.2)); x.scale(z,z); x.rotate(-.06); x.font = `700 150px ${AL}`; x.textAlign = 'center'; x.lineJoin = 'round'; x.lineWidth = 26; x.strokeStyle = '#1a0f08'; x.strokeText('9',0,50); x.lineWidth = 12; x.strokeStyle = '#d8501e'; x.strokeText('9',0,50); g = x.createLinearGradient(0,-60,0,50); g.addColorStop(0,'#fffef0'); g.addColorStop(1,'#ffd05a'); x.fillStyle = g; x.fillText('9',0,50); x.restore(); } }
  if (!set.t) { const a = .72+.28*Math.sin(TT*3); x.globalAlpha = drag.moved ? 0 : a; label(x,'Drag Briar Jab onto Rootguard',960,694,`700 30px ${AS}`,'#dfffe4','center',7); x.globalAlpha = 1; }
}

// ---------- frame ----------
let ready = false;
function render() {
  if (!ready) return; size(); const t = set.t; amb = [.95,1,1.02]; const s = state(t); cam = s.cam; dim = 1-s.dark;
  gl.bindFramebuffer(gl.FRAMEBUFFER,fb.main.f); gl.viewport(0,0,RW,RH); gl.clearColor(0,0,0,1); gl.clear(gl.COLOR_BUFFER_BIT); gl.enable(gl.BLEND);
  const L = rect(-120,-67.5,2160,1215), sw = (x,y,a) => Math.sin(TT*.9+x*.004+y*.01)*a;
  mesh(tex.sky,1,1,L,{ par:.25, lit:.05, dim:1-s.dark*.75 });
  mesh(tex.trees,24,14,(u,v) => { const p = L(u,v), h = k(p[1],330,40); return [p[0]+sw(p[0],p[1],5)*h, p[1]+Math.cos(TT*.8+p[0]*.006)*3*h]; },{ par:.55, lit:.35 });
  mesh(tex.ground,1,1,L,{ par:.9, lit:.62 });
  // contact shadows, stretched away from the strongest light
  const sh = (X,Y,w) => quad(X,Y,w,w*.17,0,[0,0,0],.72,0); sh(FERN[0]+s.fx+14,FERN[1],185); sh(M1[0]+s.m1.x+5,M1[1]-4,235); sh(M2[0]+s.m2.x+5,M2[1]-4,210); if (s.grow > 0) sh(BAL[0],BAL[1]-4,250*s.grow*(1-s.crumb)); flush();
  particles(t,s,'back'); flush();
  moth(M2,1.2,s.m2,2.1); ballista(s); fern(s); particles(t,s,'hit'); flush(); moth(M1,1.32,s.m1,0);
  mesh(tex.front,8,4,(u,v) => { const p = L(u,v); return [p[0]+sw(p[0]+300,p[1],7), p[1]]; },{ par:1.55, lit:.3, op:.96 });
  if (t > 0 && t < K.land && t > K.burst) fusing(t); particles(t,s,'front'); flush(); if (t > 0 && t <= K.burst) fusing(t); hand(t);
  // bloom
  gl.disable(gl.BLEND); gl.bindVertexArray(qvao); gl.useProgram(P.b.p); const u = P.b.u, pass = (a,b,dx,dy,th) => { gl.bindFramebuffer(gl.FRAMEBUFFER,b.f); gl.viewport(0,0,b.w,b.h); gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D,a.t); gl.uniform1i(u.t,0); gl.uniform2f(u.d,dx,dy); gl.uniform1f(u.th,th); gl.drawArrays(gl.TRIANGLES,0,3); };
  pass(fb.main,fb.a,1/RW,1/RH,.84); for (const r of [1,2]) { pass(fb.a,fb.b,r/fb.a.w,0,0); pass(fb.b,fb.a,0,r/fb.a.h,0); } pass(fb.a,fb.c,1/fb.c.w,0,0); pass(fb.c,fb.d,0,1/fb.c.h,0); for (const r of [1.5,2.5]) { pass(fb.d,fb.c,r/fb.c.w,0,0); pass(fb.c,fb.d,0,r/fb.c.h,0); }
  // composite
  gl.bindFramebuffer(gl.FRAMEBUFFER,null); gl.viewport(0,0,RW,RH); gl.useProgram(P.c.p); const c = P.c.u; [[c.t,fb.main],[c.b1,fb.a],[c.b2,fb.d]].forEach(([q,f],i) => { gl.activeTexture(gl.TEXTURE0+i); gl.bindTexture(gl.TEXTURE_2D,f.t); gl.uniform1i(q,i); });
  const on = X => { const a = X[0]-cam.x, b = X[1]-cam.y; return [960+a*cam.z+cam.sx,540+b*cam.z+cam.sy]; }, r1 = on(C), r2 = on(HITP), pl = on(s.pullAt), busy = k(t,.3,.9)*(1-k(t,K.show,K.land));
  gl.uniform4f(c.ring,r1[0],r1[1],s.ring,1500); gl.uniform4f(c.ring2,r2[0],r2[1],s.ring2,1100); gl.uniform3f(c.pull,pl[0],pl[1],s.pull*(set.calm?.4:1)); gl.uniform3f(c.ray,lerp(965,r1[0],busy),lerp(325,r1[1],busy),0); gl.uniform1f(c.rayA,.5+.9*busy); gl.uniform3f(c.grade,1.02,1,.99);
  gl.uniform1f(c.drain,s.drain); gl.uniform1f(c.flash,s.flash*(set.calm?.12:1)); gl.uniform1f(c.glow,set.glow*(1-.6*bump(t,K.hit,K.hit+.01,K.hit+.1,K.hit+.25))); gl.uniform1f(c.T,TT%100); gl.uniform1f(c.vig,.5+s.dark*.5); gl.drawArrays(gl.TRIANGLES,0,3);
  hud(t,s); $('head').style.left = t/K.end*100+'%'; if (document.activeElement != $('seek') || set.on) $('seek').value = t/K.end;
}

// ---------- sound, made in the browser ----------
let ac, bus;
function sound(rate) {
  hush(); if (!set.snd) return; try { ac = ac || new (window.AudioContext||window.webkitAudioContext)(); ac.resume(); } catch { return; }
  bus = ac.createGain(); const lim = ac.createDynamicsCompressor(); bus.gain.value = .5; bus.connect(lim); lim.connect(ac.destination); const z = ac.currentTime+.03, at = t => z+t/rate;
  const env = (g,a,b,v,p) => { g.gain.setValueAtTime(.0001,at(a)); g.gain.exponentialRampToValueAtTime(v,at(lerp(a,b,p))); g.gain.exponentialRampToValueAtTime(.0001,at(b)); };
  const tone = (ty,f0,f1,a,b,v,p=.05) => { const o = ac.createOscillator(), g = ac.createGain(); o.type = ty; o.frequency.setValueAtTime(f0,at(a)); o.frequency.exponentialRampToValueAtTime(f1,at(b)); env(g,a,b,v,p); o.connect(g); g.connect(bus); o.start(at(a)); o.stop(at(b)+.02); };
  const buf = ac.createBuffer(1,ac.sampleRate*2,ac.sampleRate), d = buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random()*2-1;
  const noise = (ty,f0,f1,a,b,v,p=.05) => { const n = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(); n.buffer = buf; n.loop = true; f.type = ty; f.frequency.setValueAtTime(f0,at(a)); f.frequency.exponentialRampToValueAtTime(f1,at(b)); env(g,a,b,v,p); n.connect(f); f.connect(g); g.connect(bus); n.start(at(a)); n.stop(at(b)+.02); };
  const B = K.burst, F = K.fire, I = K.hit;
  noise('highpass',2200,5200,0,.18,.14); noise('bandpass',300,2600,.2,K.clash,.4,.95); tone('triangle',196,784,.2,K.clash,.2,.95); tone('triangle',294,1175,.3,K.clash,.14,.95); tone('sine',60,120,.3,K.clash,.3,.9);
  tone('sine',2400,2350,K.clash,B,.05); tone('sine',170,34,B,B+.9,1,.01); noise('lowpass',5200,140,B,B+.9,.75,.01); [392,494,587,784,988].forEach((f,i) => { tone('triangle',f,f,B+.06+i*.055,B+1.3+i*.05,.16,.02); tone('sine',f*2,f*2,B+.06+i*.055,B+1,.06,.02); });
  noise('bandpass',900,300,K.show,K.land,.35,.6); tone('sine',110,42,K.land,K.land+.4,.8,.02); noise('lowpass',1400,200,K.land,K.grown,.5,.1); for (let i = 0; i < 6; i++) noise('bandpass',700+i*130,420,K.land+.08+i*.075,K.land+.14+i*.075,.35,.1);
  tone('sawtooth',62,148,K.draw,F-.04,.13,.9); noise('bandpass',420,1500,K.draw,F-.04,.22,.95); for (let i = 0; i < 5; i++) noise('bandpass',1300,900,K.draw+.08+i*.09,K.draw+.11+i*.09,.3,.1);
  noise('highpass',1400,500,F,F+.16,.8,.02); tone('triangle',420,90,F,F+.18,.55,.02); tone('sine',150,30,I,I+.7,1,.01); noise('lowpass',4200,120,I,I+.55,.95,.01); noise('bandpass',2600,700,I,I+.12,.6,.02); tone('sawtooth',900,420,I+.06,I+.45,.06,.2); tone('sawtooth',1180,520,I+.08,I+.4,.045,.2);
  noise('highpass',3000,6000,K.crumble,K.end,.07,.4); [784,988,1175].forEach((f,i) => tone('sine',f,f,I+.62+i*.07,I+1.5+i*.07,.07,.03));
}
function hush() { if (bus) { try { bus.disconnect(); } catch {} bus = null; } }

// ---------- controls ----------
let last = 0, alive = true, slow = 0;
function loop(now) {
  const dt = now-last, d = Math.min(.1,dt/1000); last = now; slow = dt > 24 && dt < 300 ? slow+1 : Math.max(0,slow-1); if (slow > 30 && RS > .5) { RS -= .17; slow = 0; } TT += d*(set.slow&&set.on?.25:1);
  if (set.on) { set.t += d*(set.slow?.25:1); if (set.t >= K.end) { set.t = K.end; set.on = false; ui(); } }
  if (alive && (!set.calm || set.on || drag.moved)) render(); requestAnimationFrame(loop);
}
function play(keep) { if (!keep) for (const q in from) delete from[q]; drag.i = drag.hover = -1; drag.moved = false; set.t = .0001; set.on = true; sound(set.slow?.25:1); ui(); }
function pause() { set.on = false; hush(); ui(); }
function reset() { pause(); set.t = 0; for (const q in from) delete from[q]; render(); ui(); }
function ui() { $('play').textContent = set.on ? 'Pause' : set.t > 0 && set.t < K.end ? 'Resume' : set.t ? 'Play again' : 'Play fusion'; for (const i of ['slow','snd','calm']) $(i).setAttribute('aria-pressed',!!set[i]); for (const i of ['shake','glow']) { $(i).value = Math.round(set[i]*100); $(i+'-o').textContent = Math.round(set[i]*100)+'%'; } }
const at = e => { const r = $('stage').getBoundingClientRect(); if (document.body.classList.contains('big') && innerHeight > innerWidth) return [(e.clientY-r.top)/r.height*W, (1-(e.clientX-r.left)/r.width)*H]; return [(e.clientX-r.left)/r.width*W,(e.clientY-r.top)/r.height*H]; };
const pick = (x,y) => { let b = -1; for (let i = 0; i < 5; i++) { const s = slot(i); if (Math.abs(x-s.x) < 112 && y > s.y-175) b = i; } return b; };
function init() {
  const st = $('stage');
  $('beats').innerHTML = BEATS.map(b => `<span class="${b[2]?'b':''}" style="flex:${b[1]} 0 0">${b[0]}</span>`).join('');
  st.onpointermove = e => { if ($('old').getAttribute('aria-pressed') == 'true') return; const [x,y] = at(e); if (set.t) return; if (drag.i >= 0) { if (Math.hypot(x-drag.x0,y-drag.y0) > 14) drag.moved = true; drag.px = lerp(drag.px ?? x, x, .3); drag.x = x; drag.y = y; } else if (e.pointerType == 'mouse') drag.hover = pick(x,y); st.style.cursor = drag.i >= 0 ? 'grabbing' : drag.hover >= 0 ? 'grab' : 'default'; if (set.calm) render(); };
  st.onpointerdown = e => { if (e.target.id == 'close') return; if (set.t) return; const [x,y] = at(e), i = pick(x,y); if (i < 0) return; Object.assign(drag,{ i, x, y, px:x, x0:x, y0:y, moved:false, hover:-1 }); try { st.setPointerCapture(e.pointerId); } catch {} };
  st.onpointerup = st.onpointercancel = e => { const i = drag.i; if (i < 0) return; const f = i == 1 || i == 2, o = slot(i == 1 ? 2 : 1), hit = f && drag.moved && Math.hypot(drag.x-o.x,drag.y-o.y) < 190 || f && !drag.moved; if (hit && e.type == 'pointerup') { from[CARDS[i].id] = drag.moved ? { x:drag.x, y:drag.y, r:0 } : slot(i); play(true); } drag.i = -1; drag.moved = false; if (!set.on) render(); };
  st.onpointerleave = () => { drag.hover = -1; };
  st.onclick = e => { if (e.target.id != 'close' && set.t >= K.end) reset(); };
  $('play').onclick = () => { if (set.on) pause(); else if (set.t > 0 && set.t < K.end) { set.on = true; ui(); } else play(); };
  $('reset').onclick = reset; $('seek').oninput = e => { pause(); set.t = Math.max(.0001,e.target.value*K.end); render(); };
  $('seek').onchange = ui;
  for (const i of ['slow','snd','calm']) $(i).onclick = () => { set[i] = !set[i]; if (i != 'calm') hush(); ui(); render(); };
  for (const i of ['shake','glow']) $(i).oninput = e => { set[i] = e.target.value/100; ui(); render(); };
  $('old').onclick = () => { const v = $('old').getAttribute('aria-pressed') != 'true'; $('old').setAttribute('aria-pressed',v); $('before').hidden = !v; if (v) pause(); };
  $('full').onclick = () => { document.body.classList.add('big'); try { document.documentElement.requestFullscreen?.()?.catch(()=>{}); } catch {} setTimeout(render,250); };
  const exit = () => { document.body.classList.remove('big'); if (document.fullscreenElement) document.exitFullscreen().catch(()=>{}); render(); };
  $('close').onclick = exit; addEventListener('keydown', e => { if (e.key == 'Escape') exit(); }); document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) { document.body.classList.remove('big'); render(); } });
  document.addEventListener('visibilitychange', () => { alive = !document.hidden; if (document.hidden) pause(); }); addEventListener('resize', render);
  new IntersectionObserver(e => { alive = e[0].isIntersecting; }).observe(st);
  window.claude?.hot?.snapshot?.(() => ({ slow:set.slow, snd:set.snd, calm:set.calm, shake:set.shake, glow:set.glow, t:set.t })); ui();
  const fonts = Promise.race([Promise.all(['700 40px Alegreya','500 40px Alegreya','500 40px "Alegreya Sans"','700 40px "Alegreya Sans"'].map(f => document.fonts.load(f))).catch(()=>{}), new Promise(r => setTimeout(r,2500))]);
  Promise.all([load,fonts]).then(() => { $('before').src = ART.before; if (!gl) { $('err').style.display = 'block'; return; } initGL(); hudStatic(); ready = true; $('wait').remove(); render(); last = performance.now(); requestAnimationFrame(loop); document.fonts.ready.then(() => { cardTex(); hudStatic(); }); });
}
const boot = d => { if (d) Object.assign(set,d,{ on:false }); init(); };
window.demo = { set, K, play, reset, render, tick:v => { TT = v; }, stop:() => { alive = false; } };
window.claude?.hot?.ready ? window.claude.hot.ready(boot) : boot(window.claude?.hot?.data);
}
