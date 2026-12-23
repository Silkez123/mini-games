// Rendering: linear colour, procedural PBR textures, mesh builders, sky reflections and the camera's post-processing.
'use strict';
const C = (h, k) => { const c = new THREE.Color(h).convertSRGBToLinear(); if (k) c.k = k; return c; };
const tag = (c, k) => { c.k = k; return c; };

/* Collects thousands of shapes into one mesh. UVs are in metres unless given. */
class Batch {
  constructor() { this.p = []; this.n = []; this.c = []; this.u = []; }
  v(p, n, c, u, w) { this.p.push(p[0],p[1],p[2]); this.n.push(n[0],n[1],n[2]); this.c.push(c.r,c.g,c.b); this.u.push(u,w); }
  quad(a, b, c, d, col, uv) {
    const ux=b[0]-a[0],uy=b[1]-a[1],uz=b[2]-a[2],vx=c[0]-a[0],vy=c[1]-a[1],vz=c[2]-a[2]; let nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx; const l=Math.hypot(nx,ny,nz)||1; const n=[nx/l,ny/l,nz/l];
    const ax=Math.abs(n[0]),ay=Math.abs(n[1]),az=Math.abs(n[2]), U = uv ? i => [uv[i*2],uv[i*2+1]] : i => { const q=[a,b,c,d][i]; return ay>.75 ? [q[0],-q[2]] : ax>az ? [q[2],q[1]] : [q[0],q[1]]; };
    const T = [a,b,c,d], B = this.route(col); for (const i of [0,1,2,0,2,3]) { const t = U(i); B.v(T[i],n,col,t[0],t[1]); }
  }
  route() { return this; }
  tri(a, b, c, col) { this.quad(a,b,c,c,col); }
  flat(x0, z0, x1, z1, y, col) { this.quad([x0,y,z1],[x1,y,z1],[x1,y,z0],[x0,y,z0],col); }
  sides(x0, y0, z0, x1, y1, z1, col, su, sv) {
    const f = (w, o) => su ? [o,y0*sv,o+w*su,y0*sv,o+w*su,y1*sv,o,y1*sv] : undefined, w = x1-x0, d = z1-z0;
    this.quad([x0,y0,z1],[x1,y0,z1],[x1,y1,z1],[x0,y1,z1],col,f(w,0)); this.quad([x1,y0,z0],[x0,y0,z0],[x0,y1,z0],[x1,y1,z0],col,f(w,2)); this.quad([x1,y0,z1],[x1,y0,z0],[x1,y1,z0],[x1,y1,z1],col,f(d,5)); this.quad([x0,y0,z0],[x0,y0,z1],[x0,y1,z1],[x0,y1,z0],col,f(d,8));
  }
  box(x0, y0, z0, x1, y1, z1, col) { this.sides(x0,y0,z0,x1,y1,z1,col); this.flat(x0,z0,x1,z1,y1,col); }
  cbox(x, y, z, w, h, d, col) { this.box(x-w/2,y,z-d/2,x+w/2,y+h,z+d/2,col); if (y > .3) this.quad([x-w/2,y,z-d/2],[x+w/2,y,z-d/2],[x+w/2,y,z+d/2],[x-w/2,y,z+d/2],col); }
  gable(x0, y, z0, x1, h, z1, col, alongX) {
    const wall = tag(col.clone().multiplyScalar(1.3)), o = .5; x0-=o; x1+=o; z0-=o; z1+=o;
    if (alongX) { const m=(z0+z1)/2; this.quad([x0,y,z1],[x1,y,z1],[x1,y+h,m],[x0,y+h,m],col); this.quad([x1,y,z0],[x0,y,z0],[x0,y+h,m],[x1,y+h,m],col); this.tri([x1-o,y,z1],[x1-o,y,z0],[x1-o,y+h,m],wall); this.tri([x0+o,y,z0],[x0+o,y,z1],[x0+o,y+h,m],wall); }
    else { const m=(x0+x1)/2; this.quad([x1,y,z1],[x1,y,z0],[m,y+h,z0],[m,y+h,z1],col); this.quad([x0,y,z0],[x0,y,z1],[m,y+h,z1],[m,y+h,z0],col); this.tri([x0,y,z1-o],[x1,y,z1-o],[m,y+h,z1-o],wall); this.tri([x1,y,z0+o],[x0,y,z0+o],[m,y+h,z0+o],wall); }
  }
  // smooth tube through a list of [x,y,z,radius]
  tube(P, n, col) {
    const ring = i => { const a = P[Math.max(0,i-1)], b = P[Math.min(P.length-1,i+1)], d = new THREE.Vector3(b[0]-a[0],b[1]-a[1],b[2]-a[2]).normalize(), s = new THREE.Vector3(Math.abs(d.y) > .9 ? 1 : 0,Math.abs(d.y) > .9 ? 0 : 1,0).cross(d).normalize(), t = d.clone().cross(s); return [...Array(n+1)].map((_, k) => { const q = k/n*6.2832, c = Math.cos(q), e = Math.sin(q), N = [s.x*c+t.x*e,s.y*c+t.y*e,s.z*c+t.z*e]; return [[P[i][0]+N[0]*P[i][3],P[i][1]+N[1]*P[i][3],P[i][2]+N[2]*P[i][3]],N,k/n]; }); };
    const B = this.route(col); let A = ring(0), h = 0; for (let i = 1; i < P.length; i++) { const D = ring(i), l = Math.hypot(P[i][0]-P[i-1][0],P[i][1]-P[i-1][1],P[i][2]-P[i-1][2]); for (let k = 0; k < n; k++) for (const [r, q, g] of [[A,k,h],[A,k+1,h],[D,k+1,h+l],[A,k,h],[D,k+1,h+l],[D,k,h+l]]) B.v(r[q][0],r[q][1],col,r[q][2],g); A = D; h += l; }
  }
  cyl(x, y, z, r0, r1, h, col, n = 10) { this.tube([[x,y,z,r0],[x,y+h,z,r1]],n,col); const B = this.route(col); for (let k = 0; k < n; k++) { const q = i => [x+Math.cos(i/n*6.2832)*r1,y+h,z+Math.sin(i/n*6.2832)*r1]; B.tri([x,y+h,z],q(k+1),q(k),col); } }
  ball(x, y, z, rx, ry, rz, col, n = 10) { const B = this.route(col), f = (i, j) => { const a = i/n*6.2832, b = j/(n/2)*3.1416, s = Math.sin(b), N = [Math.cos(a)*s,Math.cos(b),-Math.sin(a)*s]; return [[x+N[0]*rx,y+N[1]*ry,z+N[2]*rz],N]; }; for (let i = 0; i < n; i++) for (let j = 0; j < n/2; j++) for (const [a,b] of [[i,j],[i,j+1],[i+1,j+1],[i,j],[i+1,j+1],[i+1,j]]) { const [p,m] = f(a,b), l = Math.hypot(m[0]/rx,m[1]/ry,m[2]/rz); B.v(p,[m[0]/rx/l,m[1]/ry/l,m[2]/rz/l],col,a/n,b/n); } }
  geo() { const g = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a,n); g.setAttribute('position',F(this.p,3)); g.setAttribute('normal',F(this.n,3)); g.setAttribute('color',F(this.c,3)); g.setAttribute('uv',F(this.u,2)); return g; }
  mesh(mat, cast, recv) { const m = new THREE.Mesh(this.geo(),mat); m.castShadow = !!cast; m.receiveShadow = !!recv; m.matrixAutoUpdate = false; return m; }
}
/* Sends each shape to the batch for its colour's surface tag (brick, metal, grass...). */
class Router extends Batch { constructor() { super(); this.b = {}; } route(col) { const k = col.k || 'plain'; return this.b[k] || (this.b[k] = new Batch()); } }

/* Patches of curved surface that share smooth normals. */
class Shell {
  constructor() { this.t = []; }
  grid(f, nu, nv, col) { const P = []; for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) P.push(f(i/nu,j/nv)); const w = nu+1; for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = P[j*w+i], b = P[j*w+i+1], c = P[j*w+w+i+1], d = P[j*w+w+i]; this.t.push([a,b,c,col],[a,c,d,col]); } return this; }
  into(B, ref) { // ref(point) gives an inside point, used to face every triangle outward
    const key = p => Math.round(p[0]*400)+','+Math.round(p[1]*400)+','+Math.round(p[2]*400), N = new Map(), L = [];
    for (const [a,b,c,col] of this.t) { const u = [b[0]-a[0],b[1]-a[1],b[2]-a[2]], v = [c[0]-a[0],c[1]-a[1],c[2]-a[2]]; let n = [u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]]; if (Math.hypot(...n) < 1e-9) continue; const m = [(a[0]+b[0]+c[0])/3,(a[1]+b[1]+c[1])/3,(a[2]+b[2]+c[2])/3], r = ref(m), f = n[0]*(m[0]-r[0])+n[1]*(m[1]-r[1])+n[2]*(m[2]-r[2]) < 0; if (f) n = n.map(q => -q); const T = f ? [a,c,b] : [a,b,c]; L.push([T,col]); for (const p of T) { const k = key(p), q = N.get(k); if (q) { q[0]+=n[0]; q[1]+=n[1]; q[2]+=n[2]; } else N.set(k,n.slice()); } }
    for (const [T,col] of L) for (const p of T) { const n = N.get(key(p)), l = Math.hypot(...n)||1; B.route(col).v(p,[n[0]/l,n[1]/l,n[2]/l],col,p[2],p[1]); }
  }
}
// smooth curve through [x, y] keys
const curve = K => x => { let i = 0; while (i < K.length-2 && x > K[i+1][0]) i++; const s = j => { const a = K[Math.max(0,j-1)], b = K[Math.min(K.length-1,j+1)]; return (b[1]-a[1])/((b[0]-a[0])||1); }, a = K[i], b = K[i+1], h = b[0]-a[0], t = Math.min(1,Math.max(0,(x-a[0])/h)), t2 = t*t, t3 = t2*t; return (2*t3-3*t2+1)*a[1]+(t3-2*t2+t)*h*s(i)+(3*t2-2*t3)*b[1]+(t3-t2)*h*s(i+1); };

const Gfx = {
  q: 2, T: {},
  // ---------- Procedural textures ----------
  noiseField() { // tileable fractal noise, 512 square
    const S = 512, out = new Float32Array(S*S); let amp = .5; for (let c = 8; c <= 256; c *= 2) { const g = new Float32Array(c*c).map(() => srnd()), k = S/c; for (let y = 0; y < S; y++) { const v = y/k, j = v|0, f = v-j, fy = f*f*(3-2*f), j1 = (j+1)%c; for (let x = 0; x < S; x++) { const u = x/k, i = u|0, e = u-i, fx = e*e*(3-2*e), i1 = (i+1)%c; out[y*S+x] += amp*((g[j*c+i]*(1-fx)+g[j*c+i1]*fx)*(1-fy)+(g[j1*c+i]*(1-fx)+g[j1*c+i1]*fx)*fy); } } amp *= .5; } this.N = out; },
  n(x, y) { return this.N[((y|0)&511)*512+((x|0)&511)]; },
  tex(cv, srgb) { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = this.aniso; if (srgb) t.encoding = THREE.sRGBEncoding; return t; },
  canvas(w, h = w) { const c = document.createElement('canvas'); c.width = w; c.height = h; return [c, c.getContext('2d')]; },
  // f(x, y) returns [r, g, b, height, roughness] with colours 0-255 and the rest 0-1
  surface(S, f, bump) {
    const [a, ga] = this.canvas(S), [b, gb] = this.canvas(S), [c, gc] = this.canvas(S), A = ga.createImageData(S,S), B = gb.createImageData(S,S), R = gc.createImageData(S,S), H = new Float32Array(S*S);
    for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < S; x++, i++) { const q = f(x,y); A.data[i*4] = q[0]; A.data[i*4+1] = q[1]; A.data[i*4+2] = q[2]; H[i] = q[3]; R.data[i*4+1] = q[4]*255; A.data[i*4+3] = R.data[i*4+3] = 255; }
    this.normals(H,S,S,bump,B); ga.putImageData(A,0,0); gb.putImageData(B,0,0); gc.putImageData(R,0,0); return { map: this.tex(a,true), normalMap: this.tex(b), roughnessMap: this.tex(c) };
  },
  normals(H, W, S, k, B) { for (let y = 0, i = 0; y < S; y++) for (let x = 0; x < W; x++, i++) { const dx = (H[y*W+(x+1)%W]-H[y*W+(x+W-1)%W])*k, dy = (H[((y+1)%S)*W+x]-H[((y+S-1)%S)*W+x])*k, l = 1/Math.hypot(dx,dy,1); B.data[i*4] = (-dx*l*.5+.5)*255; B.data[i*4+1] = (dy*l*.5+.5)*255; B.data[i*4+2] = (l*.5+.5)*255; B.data[i*4+3] = 255; } },
  mat(o, metres, extra) { if (metres) for (const k of ['map','normalMap','roughnessMap']) if (o[k]) o[k].repeat.set(1/metres,1/metres); return this.grime(new THREE.MeshStandardMaterial(Object.assign({ vertexColors: true, roughness: 1, metalness: 0, envMapIntensity: 1.55 },o)),extra||{}); },
  // large soft stains, and darker ambient light low between buildings
  grime(m, { grime = .3, canyon = 0, mask = false, wet = false, win = false } = {}) {
    m.onBeforeCompile = s => {
      s.uniforms.uN = { value: this.T.noise }; s.uniforms.uWet = this.wet; s.uniforms.uNight = this.nightU;
      s.vertexShader = s.vertexShader.replace('#include <common>','#include <common>\nvarying vec3 vW;').replace('#include <project_vertex>','#include <project_vertex>\n{vec4 w=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nw=instanceMatrix*w;\n#endif\nvW=(modelMatrix*w).xyz;}');
      s.fragmentShader = s.fragmentShader.replace('#include <common>','#include <common>\nvarying vec3 vW;uniform sampler2D uN;uniform float uWet,uNight;float h21(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}')
        .replace('#include <color_fragment>', (mask ? 'vec3 mk=texture2D(roughnessMap,vUv).rgb;diffuseColor.rgb*=mix(vec3(1.),vColor,mk.r);' : '#include <color_fragment>')+`
          {float g=texture2D(uN,vW.xz*.021+vW.y*.013).r*.6+texture2D(uN,vec2(vW.x+vW.z,vW.y)*.11).r*.4;diffuseColor.rgb*=1.+${(grime*2).toFixed(2)}*(g-.5);}`+
          (win ? `vec2 wc=floor(vUv*4.);float wh=h21(wc+floor(vColor.rg*61.)+floor(vW.xz*.0));float glass=1.-mk.r;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.39,.34),glass*step(.72,wh)*.55*smoothstep(.35,.36,fract(vUv.y*4.)));` : ''))
        .replace('#include <roughnessmap_fragment>','#include <roughnessmap_fragment>'+(wet ? '\n{float pud=smoothstep(.5,.62,texture2D(uN,vW.xz*.017).r+texture2D(uN,vW.xz*.09).r*.12);roughnessFactor=mix(roughnessFactor,mix(.34,.05,pud),uWet);diffuseColor.rgb*=1.-uWet*.45;}' : ''))
        .replace('#include <emissivemap_fragment>', win ? 'float lit=step(1.-uNight*.46,wh);float warm=h21(wc*1.7+3.1);totalEmissiveRadiance=step(mk.r,.2)*lit*.42*mix(vec3(1.,.62,.28),mix(vec3(1.,.8,.55),vec3(.7,.85,1.),step(.85,warm)),warm)*(.5+warm*.9)*texture2D(emissiveMap,vUv).r;' : '#include <emissivemap_fragment>')
        .replace('#include <aomap_fragment>','#include <aomap_fragment>'+(canyon ? `\n{float ao=mix(${(1-canyon).toFixed(2)},1.,smoothstep(0.,26.,vW.y));reflectedLight.indirectDiffuse*=ao;reflectedLight.indirectSpecular*=ao;}` : ''));
      if (wet) s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_maps>','vec3 n0=normal;\n#include <normal_fragment_maps>\nnormal=normalize(mix(normal,n0,uWet*.8));');
    }; m.customProgramCacheKey = () => [grime,canyon,mask,wet,win].join(); return m;
  },
  init(r) {
    this.r = r; this.aniso = Math.min(8,r.capabilities.getMaxAnisotropy()); this.wet = { value: 0 }; this.nightU = { value: 0 }; this.noiseField(); const n = (x, y) => this.n(x,y), M = this.M = {};
    { const [c, g] = this.canvas(512), I = g.createImageData(512,512); for (let i = 0; i < 262144; i++) { const v = Math.min(255,Math.max(0,(this.N[i]-.5)*1.7*255+127)); I.data[i*4] = I.data[i*4+1] = I.data[i*4+2] = v; I.data[i*4+3] = 255; } g.putImageData(I,0,0); this.T.noise = this.tex(c); }
    const S = 512, cl = (v, a = 0, b = 1) => v < a ? a : v > b ? b : v, line = (v, w) => Math.abs(v) < w ? 1 : 0;
    const asphalt = this.surface(S, (x,y) => { const a = n(x,y), s = srnd(), cr = cl(1-Math.abs(n(x*1+90,y*1+31)-.5)*70)*cl((n(x/2+300,y/2)-.5)*9), v = 150+(a-.5)*80+(s-.5)*70-cr*80; return [v,v,v*1.01,.5+(s-.5)*.5-cr*.8,.88+s*.1]; }, 1.6);
    const walk = this.surface(S, (x,y) => { const a = n(x,y), s = srnd(), j = Math.max(line((x%256)-2,3),line((y%256)-2,3)), v = 205+(a-.5)*70+(s-.5)*18-j*95; return [v,v*.985,v*.955,.6-j*.6+(s-.5)*.08,.86]; }, 2.2);
    const grass = this.surface(S, (x,y) => { const a = n(x,y), b = n(x*4,y*3), s = srnd(), v = .62+(a-.5)*.7+(b-.5)*.9+(s-.5)*.35; return [170*v+25,205*v+15,120*v,b*.8+s*.4,.95]; }, 2.5);
    const sand = this.surface(S, (x,y) => { const a = n(x,y), r = Math.sin((y+n(x,y)*90)*.098)*.5+.5, s = srnd(), v = 225+(a-.5)*40+(s-.5)*22; return [v,v*.93,v*.78,r*.5+a+(s-.5)*.12,.95]; }, 2.2);
    const brick = this.surface(S, (x,y) => { const row = (y/16)|0, bx = (x+(row&1)*24)%512, i = (bx/48)|0, mx = bx%48, my = y%16, mo = mx < 3 || my < 2.5 ? 1 : 0, h = this.n(i*37+row*91,row*53+7), s = srnd(), v = mo ? 190 : 205+(h-.5)*190+(n(x*2,y*2)-.5)*60; return [v,mo ? v*.98 : v*.97,mo ? v*.94 : v*.95,mo ? 0 : .7+(s-.5)*.12,.92]; }, 2.4);
    const plaster = this.surface(S, (x,y) => { const a = n(x*2,y*2), s = srnd(), v = 232+(a-.5)*36+(s-.5)*10; return [v,v,v,a*.6+(s-.5)*.12,.84]; }, 1.4);
    const metal = this.surface(S, (x,y) => { const w = Math.sin(x/512*6.2832*16), a = n(x,y), ru = cl((n(x,y/3)-.62)*7), v = 225+(a-.5)*40; return [v-ru*90,v-ru*140,v-ru*165,(w*.5+.5)*1.3,.5+ru*.4+a*.12]; }, 1.5);
    const tile = this.surface(S, (x,y) => { const row = (y/32)|0, i = ((x+(row&1)*16)/32)|0, my = y%32, h = n(i*61+row*17,row*39), g = (x+(row&1)*16)%32 < 2 ? 1 : 0, v = 215+(h-.5)*130-(my < 4 ? 70 : 0)-g*60; return [v,v*.97,v*.94,my/32*1.4-g*.5,.85]; }, 1.8);
    M.plain = this.mat(plaster,3,{ canyon: .4, grime: .35 }); M.asphalt = this.mat(asphalt,7,{ wet: true, canyon: .35, grime: .5 }); M.walk = this.mat(walk,3.2,{ wet: true, canyon: .35, grime: .35 }); M.grass = this.mat(grass,4,{ grime: .5 }); M.sand = this.mat(sand,5,{ grime: .3 }); M.brick = this.mat(brick,3.4,{ canyon: .4 }); M.metal = this.mat(metal,4,{ canyon: .25 }); M.metal.metalness = .25; M.tile = this.mat(tile,4,{ grime: .3 });
    M.paint = this.mat({ roughness: .75, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, map: this.wornPaint(), alphaTest: .4 },2.2,{ wet: true }); M.water2 = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .06, metalness: .1 });
    M.steel = this.mat({ roughness: .45, metalness: .55 },0,{ grime: .15 }); M.hedge = this.leafMat(1.4);
    const f = (o) => { const m = this.mat(Object.assign(this.facade(o),{ emissive: 0xffffff, metalness: 1 }),0,{ mask: true, canyon: .45, win: true, grime: .22 }); m.normalScale = new THREE.Vector2(1,1); return m; };
    M.glassT = f('curtain'); M.office = f('office'); M.brickA = f('brick'); M.stucco = f('stucco'); M.siding = f('siding'); M.shop = this.shopMat(); M.signs = this.signMat();
    this.buildPost();
  },
  wornPaint() { const [c, g] = this.canvas(256), I = g.createImageData(256,256); for (let y = 0, i = 0; y < 256; y++) for (let x = 0; x < 256; x++, i++) { const v = this.n(x*2,y*2)*.6+srnd()*.4; I.data[i*4] = I.data[i*4+1] = I.data[i*4+2] = 235; I.data[i*4+3] = v > .72 ? 40 : v > .6 ? 130 : 255; } g.putImageData(I,0,0); return this.tex(c,true); },
  // One tile is four windows wide and four storeys high. Red channel of the surface map marks wall (tinted) against glass.
  facade(kind) {
    const S = 1024, [a, g] = this.canvas(S), [h, gh] = this.canvas(S), [m, gm] = this.canvas(S), [e, ge] = this.canvas(256); const R = (c, x, y, w, k, col) => { c.fillStyle = col; c.fillRect(x,y,w,k); };
    R(g,0,0,S,S,'#e8e8e8'); R(gh,0,0,S,S,'#aaa'); R(gm,0,0,S,S,'rgb(255,215,0)'); R(ge,0,0,256,256,'#fff');
    if (kind === 'brick') for (let y = 0; y < S; y += 9) { const o = (y/9)&1 ? 13 : 0; for (let x = -26; x < S; x += 26) { const v = 175+srnd()*75|0; R(g,x+o,y,24,7.5,`rgb(${v},${v*.96|0},${v*.94|0})`); R(gh,x+o,y,24.5,7.5,'#b4b4b4'); } R(gh,0,y+7.5,S,1.5,'#8c8c8c'); }
    if (kind === 'siding') for (let y = 0; y < S; y += 18) { const q = g.createLinearGradient(0,y,0,y+18); q.addColorStop(0,'#9a9a9a'); q.addColorStop(.18,'#ededed'); q.addColorStop(1,'#fafafa'); R(g,0,y,S,18,q); const u = gh.createLinearGradient(0,y,0,y+18); u.addColorStop(0,'#888'); u.addColorStop(1,'#b8b8b8'); R(gh,0,y,S,18,u); }
    if (kind === 'stucco' || kind === 'office') { const I = g.getImageData(0,0,S,S); for (let i = 0; i < S*S; i++) { const v = 222+(this.n(i%S,(i/S)|0)-.5)*60+(srnd()-.5)*12; I.data[i*4] = I.data[i*4+1] = I.data[i*4+2] = v; } g.putImageData(I,0,0); }
    for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { const X = x*256, Y = y*256;
      const pane = (px, py, w, k, fr) => { R(gm,px,py,w,k,'rgb(0,10,235)'); const q = g.createLinearGradient(px,py,px+w*.3,py+k); q.addColorStop(0,'#3d525c'); q.addColorStop(.5,'#263840'); q.addColorStop(1,'#1a282f'); R(g,px,py,w,k,q); R(gh,px,py,w,k,'#5a5a5a'); if (fr) { g.strokeStyle = fr; g.lineWidth = 7; g.strokeRect(px,py,w,k); gh.strokeStyle = '#d0d0d0'; gh.lineWidth = 7; gh.strokeRect(px,py,w,k); gm.strokeStyle = 'rgb(150,120,0)'; gm.lineWidth = 7; gm.strokeRect(px,py,w,k); } };
      const bar = (px, py, w, k, c = '#cfd3d3', hh = '#d8d8d8') => { R(g,px,py,w,k,c); R(gh,px,py,w,k,hh); R(gm,px,py,w,k,'rgb(120,110,40)'); };
      if (kind === 'curtain') { pane(X,Y,256,256); bar(X,Y+196,256,60,'#44565e','#707070'); R(gm,X,Y+196,256,60,'rgb(120,60,120)'); bar(X-4,Y,8,256,'#aab4b6'); bar(X+124,Y,7,256,'#aab4b6'); bar(X,Y+192,256,6,'#aab4b6'); bar(X,Y+252,256,6,'#aab4b6'); }
      if (kind === 'office') { pane(X+22,Y+44,212,150,'#59666b'); bar(X+125,Y+44,6,150,'#59666b'); R(gh,X,Y+206,256,10,'#777'); R(g,X,Y+206,256,8,'#8d8d8d'); R(gh,X+4,Y+20,256-8,14,'#c8c8c8'); }
      if (kind === 'brick' || kind === 'stucco' || kind === 'siding') { const w = 104, k = 142, px = X+76, py = Y+44; if (kind === 'brick') { R(g,px-14,py-24,w+28,20,'#f0ece2'); R(gh,px-14,py-24,w+28,20,'#e0e0e0'); R(gm,px-14,py-24,w+28,20,'rgb(130,210,0)'); } else { R(g,px-11,py-11,w+22,k+22,'#fff'); R(gh,px-11,py-11,w+22,k+22,'#d8d8d8'); R(gm,px-11,py-11,w+22,k+22,'rgb(60,190,0)'); } pane(px,py,w,k,kind === 'brick' ? '#2e3a3d' : '#f2efe8'); bar(px,py+k/2-3,w,7,kind === 'brick' ? '#2e3a3d' : '#f2efe8'); if (kind !== 'brick') bar(px+w/2-2,py,5,k,'#f2efe8'); R(g,px-16,py+k+4,w+32,13,'#efeae0'); R(gh,px-16,py+k+4,w+32,13,'#f4f4f4'); R(gm,px-16,py+k+4,w+32,13,'rgb(130,210,0)'); const s = g.createLinearGradient(0,py+k+17,0,py+k+42); s.addColorStop(0,'rgba(0,0,0,.4)'); s.addColorStop(1,'rgba(0,0,0,0)'); R(g,px-14,py+k+17,w+28,25,s); }
    }
    // lit interiors: brighter near the ceiling
    for (let y = 0; y < 4; y++) { const q = ge.createLinearGradient(0,y*64,0,y*64+64); q.addColorStop(0,'#fff'); q.addColorStop(1,'#555'); R(ge,0,y*64,256,64,q); }
    const D = gh.getImageData(0,0,S,S).data, H = new Float32Array(S*S); for (let i = 0; i < S*S; i++) H[i] = D[i*4]/255; const [b, gb] = this.canvas(S), B = gb.createImageData(S,S); this.normals(H,S,S,3.2,B); gb.putImageData(B,0,0); const mm = this.tex(m); return { map: this.tex(a,true), normalMap: this.tex(b), roughnessMap: mm, metalnessMap: mm, emissiveMap: this.tex(e) };
  },
  shopMat() { // street-level shopfronts, four per tile, 12.8 m by 3.6 m
    const W = 2048, H = 576, [a, g] = this.canvas(W,H), [m, gm] = this.canvas(W,H), [e, ge] = this.canvas(W,H), R = (c, x, y, w, k, col) => { c.fillStyle = col; c.fillRect(x,y,w,k); }; R(g,0,0,W,H,'#d8d2c6'); R(gm,0,0,W,H,'rgb(255,205,0)'); R(ge,0,0,W,H,'#000'); const goods = ['#c9543a','#e0b45a','#5b8a86','#d9d2c0','#7a5c44','#a9b36a','#6a7fa0'];
    for (let i = 0; i < 4; i++) { const X = i*512; R(g,X+8,0,496,H,'#efefef'); R(g,X+8,0,496,120,'#f4f4f4'); const door = i&1 ? 40 : 350; for (const [x, w, y0] of [[door,122,150],[i&1 ? 180 : 28,300,150]]) { const y1 = w < 200 ? H-14 : H-92, q = g.createLinearGradient(0,y0,0,y1); q.addColorStop(0,'#4a4238'); q.addColorStop(.5,'#2e2a26'); q.addColorStop(1,'#1c1a18'); R(g,X+x,y0,w,y1-y0,q); R(gm,X+x,y0,w,y1-y0,'rgb(0,18,190)'); const l = ge.createLinearGradient(0,y0,0,y1); l.addColorStop(0,'#ffe2b0'); l.addColorStop(1,'#8a6a40'); R(ge,X+x,y0,w,y1-y0,l);
        if (w > 200) for (let s = 0; s < 3; s++) { const sy = y0+110+s*78; let px = x+12; while (px < x+w-30) { const pw = 14+srnd()*26, ph = 22+srnd()*36, c = spick(goods); R(g,X+px,sy-ph,pw,ph,c); g.globalAlpha = 1; R(ge,X+px,sy-ph,pw,ph,c); px += pw+3+srnd()*9; } R(g,X+x,sy,w,5,'#6b5a48'); R(ge,X+x,sy,w,5,'#6b5a48'); }
        else { R(g,X+x+w-22,y0+190,6,60,'#d8d8d0'); R(g,X+x+30,y0+70,62,26,'#f4efe2'); }
        g.strokeStyle = '#2c3334'; g.lineWidth = 10; g.strokeRect(X+x,y0,w,y1-y0); ge.strokeStyle = '#000'; ge.lineWidth = 10; ge.strokeRect(X+x,y0,w,y1-y0); gm.strokeStyle = 'rgb(120,120,0)'; gm.lineWidth = 10; gm.strokeRect(X+x,y0,w,y1-y0); } }
    const mm = this.tex(m), mat = this.mat({ map: this.tex(a,true), roughnessMap: mm, metalnessMap: mm, metalness: 1, emissive: 0xffffff, emissiveMap: this.tex(e,true), emissiveIntensity: .35 },0,{ mask: true, canyon: .3, grime: .2 }); return mat; },
  NAMES: ['Gull & Grain','Harbor Hardware','Tideline Books','Nettle Tea','Anchor Laundry','Sal\'s Noodles','Marlow Optical','Copper Kettle','Low Tide Records','Driftwood Café','Beacon Bikes','Pier Pharmacy','Lantern Hotel','Saltbox Deli','North Quay Bank','Fathom Tattoo'],
  signMat() { const [c, g] = this.canvas(1024,1024); this.NAMES.forEach((t, i) => { const x = (i&1)*512, y = (i>>1)*128, p = [['#1f3d3a','#f3e6c4'],['#8d2f23','#fff3dc'],['#efe6d2','#23343c'],['#23343c','#ffd166'],['#c98a2c','#241a10'],['#3b5a7a','#f4f1e6']][i%6]; g.fillStyle = p[0]; g.fillRect(x,y,512,128); g.strokeStyle = p[1]; g.globalAlpha = .5; g.lineWidth = 3; g.strokeRect(x+9,y+9,494,110); g.globalAlpha = 1; g.fillStyle = p[1]; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = (i%3 ? '700 58px Georgia, serif' : 'italic 700 62px Georgia, serif'); g.fillText(t,x+256,y+66,460); }); const t = this.tex(c,true); return new THREE.MeshStandardMaterial({ map: t, emissiveMap: t, emissive: 0xffffff, emissiveIntensity: .1, roughness: .6 }); },
  sign(B, x, y, z, w, h, s, i) { const u = (i&1)*.5, v = 1-((i>>1)+1)/8, uv = [u,v,u+.5,v,u+.5,v+.125,u,v+.125], c = C('#fff'); if (s > 0) B.quad([x-w/2,y,z],[x+w/2,y,z],[x+w/2,y+h,z],[x-w/2,y+h,z],c,uv); else B.quad([x+w/2,y,z],[x-w/2,y,z],[x-w/2,y+h,z],[x+w/2,y+h,z],c,uv); },

  // ---------- Foliage ----------
  leafTex(palm) { const [c, g] = this.canvas(256); if (palm) { g.strokeStyle = '#8f9a55'; g.lineWidth = 5; g.beginPath(); g.moveTo(0,128); g.lineTo(256,128); g.stroke(); for (let x = 4; x < 252; x += 6) for (const s of [-1,1]) { const l = (Math.sin(Math.min(1,x/256+.12)*2.9)*.95+.08)*118; g.fillStyle = `hsl(${78+srnd()*18},${38+srnd()*15}%,${30+srnd()*20}%)`; g.beginPath(); g.moveTo(x,128); g.lineTo(x+7,128); g.lineTo(x+30+srnd()*8,128+s*l); g.fill(); } }
    else for (let i = 0; i < 330; i++) { const a = srnd()*6.283, r = Math.sqrt(srnd())*112, x = 128+Math.cos(a)*r, y = 128+Math.sin(a)*r; g.save(); g.translate(x,y); g.rotate(srnd()*6.28); g.fillStyle = `hsl(${76+srnd()*30},${32+srnd()*20}%,${24+srnd()*26}%)`; g.beginPath(); g.ellipse(0,0,13,6,0,0,7); g.fill(); g.restore(); }
    const I = g.getImageData(0,0,256,256); for (let i = 0; i < 65536; i++) if (I.data[i*4+3] < 8) { I.data[i*4] = 70; I.data[i*4+1] = 90; I.data[i*4+2] = 40; } g.putImageData(I,0,0); const t = this.tex(c,true); return t; },
  leafMat(rep) { const t = this.leafTex(); t.repeat.set(1/rep,1/rep); return new THREE.MeshStandardMaterial({ vertexColors: true, map: t, roughness: .9, color: 0xffffff }); },
  windy(m) { m.onBeforeCompile = s => { s.uniforms.uT = this.time; s.vertexShader = 'uniform float uT;\n'+s.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n{float k=smoothstep(1.5,7.,position.y);\n#ifdef USE_INSTANCING\nfloat o=instanceMatrix[3].x*.13+instanceMatrix[3].z*.17;\n#else\nfloat o=0.;\n#endif\ntransformed.x+=sin(uT*1.3+o+position.z)*.09*k;transformed.z+=cos(uT*1.7+o+position.x)*.07*k;}'); }; return m; },
  time: { value: 0 },

  // ---------- Reflections of the sky ----------
  env(scene, sky) { if (!this.pm) { this.pm = new THREE.PMREMGenerator(this.r); this.es = new THREE.Scene(); const s = this.eSky = new THREE.Mesh(sky.geometry,sky.material); s.scale.setScalar(.05); s.frustumCulled = false; this.eG = new THREE.Mesh(new THREE.CircleGeometry(70,24),new THREE.MeshBasicMaterial()); this.eG.rotation.x = -Math.PI/2; this.eG.position.y = -2; this.es.add(s,this.eG); }
    this.eG.material.color.copy(World.skyU.bot.value).multiplyScalar(.28); const o = this.et; this.et = this.pm.fromScene(this.es,0,.1,100); scene.environment = this.et.texture; if (o) o.dispose(); },

  // ---------- Camera effects ----------
  buildPost() {
    const tri = this.fs = new THREE.Mesh(new THREE.BufferGeometry()); tri.geometry.setAttribute('position',new THREE.Float32BufferAttribute([-1,-1,0,3,-1,0,-1,3,0],3)); tri.frustumCulled = false; this.ps = new THREE.Scene(); this.ps.add(tri); this.pc = new THREE.Camera();
    const V = 'varying vec2 v;void main(){v=position.xy*.5+.5;gl_Position=vec4(position.xy,0.,1.);}', mk = (f, u) => new THREE.ShaderMaterial({ vertexShader: V, fragmentShader: 'varying vec2 v;\n'+f, uniforms: u, depthTest: false, depthWrite: false }), U = v => ({ value: v });
    this.P = {
      ao: mk(`uniform sampler2D d;uniform mat4 ip;uniform vec2 px;uniform float sc;vec3 P(vec2 u){float z=texture2D(d,u).r;vec4 q=ip*vec4(vec3(u,z)*2.-1.,1.);return q.xyz/q.w;}
        void main(){vec3 p=P(v);if(-p.z>170.){gl_FragColor=vec4(1.);return;}vec3 r=P(v+vec2(px.x,0.)),l=P(v-vec2(px.x,0.)),t=P(v+vec2(0.,px.y)),b=P(v-vec2(0.,px.y));vec3 dx=abs(r.z-p.z)<abs(p.z-l.z)?r-p:p-l,dy=abs(t.z-p.z)<abs(p.z-b.z)?t-p:p-b;vec3 n=normalize(cross(dx,dy));
        float a=fract(52.98*fract(dot(gl_FragCoord.xy,vec2(.0671,.00584))))*6.283,o=0.;float R=1.5,sr=clamp(R*sc/-p.z,3.*px.y,.16);for(int i=0;i<14;i++){float f=(float(i)+.5)/14.;float q=a+float(i)*2.4;vec2 u=v+vec2(cos(q)*px.x/px.y,sin(q))*sr*f;vec3 w=P(u)-p;float D=dot(w,w);o+=max(0.,dot(w,n)-.03-.0012*-p.z)/(D+.12)*step(D,R*R*2.5);}
        o=1.-o/14.*2.1;gl_FragColor=vec4(vec3(mix(clamp(o,0.,1.),1.,smoothstep(90.,170.,-p.z))),1.);}`, { d: U(null), ip: U(new THREE.Matrix4()), px: U(new THREE.Vector2()), sc: U(1) }),
      ssr: mk(`uniform sampler2D d,t,nz;uniform mat4 ip,pr,cw;uniform vec3 up;uniform float wet;vec3 P(vec2 u){vec4 q=ip*vec4(vec3(u,texture2D(d,u).r)*2.-1.,1.);return q.xyz/q.w;}
        void main(){gl_FragColor=vec4(0.);vec3 p=P(v);if(-p.z>140.)return;vec3 w=(cw*vec4(p,1.)).xyz;if(w.y>.16||w.y<-.2)return;float pud=smoothstep(.5,.62,texture2D(nz,w.xz*.017).r+texture2D(nz,w.xz*.09).r*.12);vec2 j=(texture2D(nz,w.xz*.35).rg-.5)*mix(.045,.008,pud);vec3 n=normalize(up+vec3(j.x,0.,j.x*.3));vec3 e=normalize(p),r=reflect(e,n);float F=mix(.16,.42,pud)+.55*pow(1.-max(dot(-e,n),0.),4.);
        float s=.35+.3*fract(sin(dot(gl_FragCoord.xy,vec2(12.98,78.2)))*43758.5),pre=0.;for(int i=0;i<34;i++){vec3 q=p+r*s;vec4 c=pr*vec4(q,1.);vec2 u=c.xy/c.w*.5+.5;if(q.z>-.2||u.x<0.||u.x>1.||u.y>1.||u.y<0.)return;float z=P(u).z,dz=z-q.z;if(dz>0.&&dz<.6+s*.16){float a=min(1.,min(min(u.x,1.-u.x),1.-u.y)*9.);gl_FragColor=vec4(min(texture2D(t,u).rgb,vec3(7.))*F*wet*a*.75,1.);return;}s*=1.17;}}`, { d: U(null), t: U(null), nz: U(null), ip: U(new THREE.Matrix4()), pr: U(new THREE.Matrix4()), cw: U(new THREE.Matrix4()), up: U(new THREE.Vector3()), wet: U(0) }),
      blur: mk('uniform sampler2D t;uniform vec2 px;void main(){float s=0.;for(int x=-2;x<2;x++)for(int y=-2;y<2;y++)s+=texture2D(t,v+(vec2(x,y)+.5)*px).r;gl_FragColor=vec4(vec3(s/16.),1.);}', { t: U(null), px: U(new THREE.Vector2()) }),
      down: mk('uniform sampler2D t;uniform vec2 px;uniform float th;void main(){vec3 c=vec3(0.);for(int x=-1;x<=1;x+=2)for(int y=-1;y<=1;y+=2)c+=min(texture2D(t,v+vec2(x,y)*px).rgb,vec3(14.));c*=.25;float l=max(c.r,max(c.g,c.b));if(th>0.)c*=max(0.,l-th)/max(l,1e-4);gl_FragColor=vec4(c,1.);}', { t: U(null), px: U(new THREE.Vector2()), th: U(0) }),
      up: mk('uniform sampler2D t;uniform vec2 px;void main(){vec3 c=texture2D(t,v).rgb*4.;c+=(texture2D(t,v+vec2(px.x,0.)).rgb+texture2D(t,v-vec2(px.x,0.)).rgb+texture2D(t,v+vec2(0.,px.y)).rgb+texture2D(t,v-vec2(0.,px.y)).rgb)*2.;c+=texture2D(t,v+px).rgb+texture2D(t,v-px).rgb+texture2D(t,v+vec2(px.x,-px.y)).rgb+texture2D(t,v+vec2(-px.x,px.y)).rgb;gl_FragColor=vec4(c/16.,1.);}', { t: U(null), px: U(new THREE.Vector2()) }),
      out: mk(`uniform sampler2D t,ao,bl,sr;uniform float useAo,useBl,useSr,ex,tm;float h(vec2 p){return fract(sin(dot(p,vec2(12.98,78.23)))*43758.5);}vec3 aces(vec3 c){const mat3 A=mat3(.59719,.076,.0284,.35458,.90834,.13383,.04823,.01566,.83777),B=mat3(1.60475,-.10208,-.00327,-.53108,1.10813,-.07276,-.07367,-.00605,1.07602);c=A*c;c=(c*(c+.0245786)-.000090537)/(c*(.983729*c+.432951)+.238081);return clamp(B*c,0.,1.);}
        void main(){vec3 c=texture2D(t,v).rgb;if(useAo>0.)c*=mix(1.,texture2D(ao,v).r,.85);if(useSr>0.){vec4 q=texture2D(sr,v);c+=q.rgb;}if(useBl>0.)c+=texture2D(bl,v).rgb*.34;vec2 q=v-.5;c*=1.-dot(q,q)*.55;c=aces(c*ex);c=mix(vec3(dot(c,vec3(.21,.72,.07))),c,.93);c=mix(c,c*c*(3.-2.*c),.22);c=mix(12.92*c,1.055*pow(max(c,vec3(1e-5)),vec3(1./2.4))-.055,step(.0031308,c));c+=(h(v+tm)-.5)*.022;gl_FragColor=vec4(c,dot(c,vec3(.299,.587,.114)));}`, { t: U(null), ao: U(null), bl: U(null), useAo: U(1), useBl: U(1), sr: U(null), useSr: U(0), ex: U(1), tm: U(0) }),
      fxaa: mk(`uniform sampler2D t;uniform vec2 px;void main(){vec4 m=texture2D(t,v);float nw=texture2D(t,v+vec2(-1.,-1.)*px).a,ne=texture2D(t,v+vec2(1.,-1.)*px).a,sw=texture2D(t,v+vec2(-1.,1.)*px).a,se=texture2D(t,v+vec2(1.,1.)*px).a;float lo=min(m.a,min(min(nw,ne),min(sw,se))),hi=max(m.a,max(max(nw,ne),max(sw,se)));if(hi-lo<max(.04,hi*.1)){gl_FragColor=vec4(m.rgb,1.);return;}vec2 d=vec2(-((nw+ne)-(sw+se)),(nw+sw)-(ne+se));float r=max((nw+ne+sw+se)*.03125,.0078);d=clamp(d/(min(abs(d.x),abs(d.y))+r),-8.,8.)*px;vec4 a=.5*(texture2D(t,v+d*(1./3.-.5))+texture2D(t,v+d*(2./3.-.5)));vec4 b=a*.5+.25*(texture2D(t,v-d*.5)+texture2D(t,v+d*.5));gl_FragColor=vec4((b.a<lo||b.a>hi)?a.rgb:b.rgb,1.);}`, { t: U(null), px: U(new THREE.Vector2()) })
    };
  },
  size() { const s = this.r.getDrawingBufferSize(new THREE.Vector2()), w = s.x, h = s.y; if (this.w === w && this.h === h) return; for (const t of [this.rt,this.ldr,this.a1,this.a2,this.a3,...(this.bm||[])]) if (t) t.dispose(); this.w = w; this.h = h; const o = { minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false, stencilBuffer: false }, H = Object.assign({},o,{ type: THREE.HalfFloatType });
    this.rt = new THREE.WebGLRenderTarget(w,h,Object.assign({},H,{ depthBuffer: true })); const d = this.rt.depthTexture = new THREE.DepthTexture(w,h); d.type = THREE.UnsignedIntType; d.minFilter = d.magFilter = THREE.NearestFilter; this.ldr = new THREE.WebGLRenderTarget(w,h,o); const q = k => [Math.max(1,w>>k),Math.max(1,h>>k)]; this.a1 = new THREE.WebGLRenderTarget(...q(1),o); this.a2 = new THREE.WebGLRenderTarget(...q(1),o); this.a3 = new THREE.WebGLRenderTarget(...q(1),H); this.bm = [1,2,3,4,5].map(k => new THREE.WebGLRenderTarget(...q(k),H)); },
  pass(m, to, set) { for (const k in set) { const u = m.uniforms[k]; if (u.value && u.value.set && Array.isArray(set[k])) u.value.set(...set[k]); else u.value = set[k]; } this.fs.material = m; this.r.setRenderTarget(to); this.r.render(this.ps,this.pc); },
  render(scene, cam) {
    this.size(); const r = this.r, P = this.P, q = this.q; r.setRenderTarget(this.rt); r.clear(); r.render(scene,cam); this.info = Object.assign({},r.info.render); const ac = r.autoClear, su = r.shadowMap.autoUpdate; r.shadowMap.autoUpdate = false;
    if (q > 1) { P.ao.uniforms.ip.value.copy(cam.projectionMatrixInverse); this.pass(P.ao,this.a1,{ d: this.rt.depthTexture, px: [2/this.w,2/this.h], sc: cam.projectionMatrix.elements[5]*.5 }); this.pass(P.blur,this.a2,{ t: this.a1.texture, px: [2/this.w,2/this.h] }); }
    const wet = q > 1 && this.wet.value > .05; if (wet) { const u = P.ssr.uniforms; u.ip.value.copy(cam.projectionMatrixInverse); u.pr.value.copy(cam.projectionMatrix); u.cw.value.copy(cam.matrixWorld); u.up.value.set(0,1,0).transformDirection(cam.matrixWorldInverse); this.pass(P.ssr,this.a3,{ d: this.rt.depthTexture, t: this.rt.texture, nz: this.T.noise, wet: this.wet.value }); }
    if (q > 0) { let s = this.rt; this.bm.forEach((b, i) => { this.pass(P.down,b,{ t: s.texture, px: [.5/b.width,.5/b.height], th: i ? 0 : 1.9 }); s = b; }); r.autoClear = false; P.up.blending = THREE.AdditiveBlending; P.up.transparent = true; for (let i = 4; i > 0; i--) this.pass(P.up,this.bm[i-1],{ t: this.bm[i].texture, px: [1/this.bm[i].width,1/this.bm[i].height] }); r.autoClear = ac; }
    this.pass(P.out,this.ldr,{ t: this.rt.texture, ao: this.a2.texture, bl: this.bm[0].texture, useAo: q > 1 ? 1 : 0, useBl: q > 0 ? 1 : 0, sr: this.a3.texture, useSr: wet ? 1 : 0, ex: this.ex||1, tm: Math.random() }); this.pass(P.fxaa,null,{ t: this.ldr.texture, px: [1/this.w,1/this.h] }); r.shadowMap.autoUpdate = su;
  }
};
