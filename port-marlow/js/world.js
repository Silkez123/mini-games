// Port Marlow: the city. Layout, buildings, props, sky, weather and ground queries.
'use strict';
const P = 64, NODES = 9, HALF = 256, ROAD = 7, SHORE = 296, CORNER = 40, LANE = 2.6;
const node = i => i * P - HALF;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
const lerp = (a, b, t) => a + (b - a) * t;
const angDiff = (a, b) => { let d = (a - b) % (Math.PI * 2); if (d > Math.PI) d -= Math.PI * 2; if (d < -Math.PI) d += Math.PI * 2; return d; };
const dist2 = (a, b, c, d) => Math.hypot(a - c, b - d);
let _seed = 20261;
const srnd = () => { _seed = (_seed * 16807) % 2147483647; return _seed / 2147483647; };
const rnd = (a = 1, b) => b === undefined ? Math.random() * a : a + Math.random() * (b - a);
const pick = a => a[Math.floor(Math.random() * a.length)];
const spick = a => a[Math.floor(srnd() * a.length)];

// One letter per city block. Rows run north to south, columns west to east.
const PLAN = [
  'HHHPAADD',
  'HHAAAAWD',
  'HAATTAWD',
  'PATTTTAD',
  'HATTTGWD',
  'HAAXTAWD',
  'HHPPAAWS',
  'HHHMMAFP'];
const DISTRICT = { H: 'Larkspur Hill', P: 'Commons', A: 'Midtown', T: 'Lantern District', W: 'The Works', D: 'East Docks', G: 'Midtown', X: 'Civic Row', S: 'Ferry Landing', M: 'Sandpiper Strip', F: 'Pier Fair' };

const World = {
  cells: new Map(), ramps: [], props: [], parcels: [], buildings: [], trees: [], time: 17.2, rain: 0, rainGoal: 0, rainT: 90, night: 0,

  // ---------- Collision ----------
  addBox(x0, z0, x1, z1, h) {
    const b = { x0, z0, x1, z1, h }, m = 3;
    for (let i = Math.floor((x0-m)/32); i <= Math.floor((x1+m)/32); i++) for (let j = Math.floor((z0-m)/32); j <= Math.floor((z1+m)/32); j++) {
      const k = i*1000 + j; if (!this.cells.has(k)) this.cells.set(k, []); this.cells.get(k).push(b);
    }
    return b;
  },
  near(x, z) { return this.cells.get(Math.floor(x/32)*1000 + Math.floor(z/32)) || World.none; }, none: [],
  inside(x, z, y = 0, r = 0) { for (const b of this.near(x, z)) if (x > b.x0-r && x < b.x1+r && z > b.z0-r && z < b.z1+r && y < b.h) return b; return null; },
  sight(x0, z0, x1, z1) { const n = Math.ceil(dist2(x0,z0,x1,z1)/3); for (let i = 1; i < n; i++) { const b = this.inside(lerp(x0,x1,i/n), lerp(z0,z1,i/n)); if (b && b.x1-b.x0 > 2) return false; } return true; },
  water(x, z) {
    const ax = Math.abs(x), az = Math.abs(z); if (ax > SHORE || az > SHORE) return true;
    const cx = ax-(SHORE-CORNER), cz = az-(SHORE-CORNER); return cx > 0 && cz > 0 && Math.hypot(cx, cz) > CORNER;
  },
  ground(x, z) { for (const r of this.ramps) { const dx = x-r.x, dz = z-r.z, s = dx*r.s+dz*r.c; if (s < 0 || s > r.L) continue; if (Math.abs(dx*r.c-dz*r.s) < r.W/2) return r.H*s/r.L; } return 0; },
  sidewalk(x, z) { const f = v => { const m = ((v+HALF)%P+P)%P; return m > ROAD && m < P-ROAD; }; return Math.abs(x) < HALF && Math.abs(z) < HALF ? f(x) && f(z) : Math.abs(x) > HALF+ROAD || Math.abs(z) > HALF+ROAD; },
  offroad(x, z) { return Math.max(Math.abs(x), Math.abs(z)) > HALF+ROAD+4 && x < HALF; },
  district(x, z) { const i = Math.floor((x+HALF)/P), j = Math.floor((z+HALF)/P); if (i < 0 || j < 0 || i > 7 || j > 7) return z > HALF ? 'South Beach' : x > HALF ? 'Harbor Apron' : 'Outer Shore'; return DISTRICT[PLAN[j][i]]; },
  light(axis) { const t = this.sig % 20; if (axis === 'x') return t < 8 ? 2 : t < 10 ? 1 : 0; return t < 10 ? 0 : t < 18 ? 2 : 1; }, sig: 0,

  // ---------- Build ----------
  build(scene) {
    this.scene = scene;
    const plain = this.plain = new Router(), flat = this.flatB = new Router(), glow = this.glow = new Batch(), sign = this.sign = new Batch(); this.fac = {}; for (const k of ['glassT','office','brickA','stucco','siding','shop','signs']) this.fac[k] = new Batch();
    this.buildGround(flat);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) this.block(PLAN[j][i], node(i)+32, node(j)+32, i, j);
    this.buildStreet(plain, glow);
    this.buildShoreline(plain);

    const M = Gfx.M; this.mats = { sign: new THREE.MeshBasicMaterial({ vertexColors: true }), glow: new THREE.MeshBasicMaterial({ map: this.disc(), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexColors: true, opacity: 0, fog: false }) };
    for (const k in plain.b) scene.add(plain.b[k].mesh(M[k], true, true)); for (const k in flat.b) scene.add(flat.b[k].mesh(M[k], false, true)); for (const k in this.fac) scene.add(this.fac[k].mesh(M[k], k !== 'signs' && k !== 'shop', true));
    scene.add(sign.mesh(this.mats.sign)); this.glowMesh = glow.mesh(this.mats.glow); scene.add(this.glowMesh);
    this.buildSignals(scene); this.buildTrees(scene); this.buildProps(scene); this.buildSky(scene); this.buildRain(scene); this.buildParcels(scene); this.buildWheel(scene);
  },
  disc() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32,32,2,32,32,32); r.addColorStop(0,'#fff'); r.addColorStop(.4,'#777'); r.addColorStop(1,'#000'); g.fillStyle = r; g.fillRect(0,0,64,64); return new THREE.CanvasTexture(c); },
  buildGround(f) {
    const s = new THREE.Shape(), S = SHORE, R = CORNER;
    s.moveTo(-S+R,-S); s.lineTo(S-R,-S); s.absarc(S-R,-S+R,R,-Math.PI/2,0); s.lineTo(S,S-R); s.absarc(S-R,S-R,R,0,Math.PI/2); s.lineTo(-S+R,S); s.absarc(-S+R,S-R,R,Math.PI/2,Math.PI); s.lineTo(-S,-S+R); s.absarc(-S+R,-S+R,R,Math.PI,Math.PI*1.5);
    const g = new THREE.ExtrudeGeometry(s, { depth: 6, bevelEnabled: false, curveSegments: 10 }); g.rotateX(Math.PI/2);
    const isl = new THREE.Mesh(g, this.sandMat()); isl.position.y = -.06; isl.receiveShadow = true; { const n = g.attributes.position.count, c = new Float32Array(n*3), q = C('#d3bd90'); for (let i = 0; i < n; i++) c.set([q.r,q.g,q.b],i*3); g.setAttribute('color',new THREE.BufferAttribute(c,3)); const u = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < n; i++) u.setXY(i,p.getX(i),p.getZ(i)); } this.scene.add(isl);
    const asphalt = C('#b4b5b4','asphalt'), line = C('#dedbd0','paint'), yel = C('#d9a531','paint'), walk = C('#d2cec3','walk'), kerb = C('#c9c5b8','walk');
    const H = HALF+ROAD;
    f.flat(-H-5,-H-5,H+5,H+5,-.03,walk);
    f.flat(H,-H,SHORE-1,H-20,-.02,C('#a9aaa5','walk'));            // harbor apron
    f.flat(-H,-H,H,H,0,asphalt);
    for (let i = 0; i < NODES; i++) for (let j = 0; j < NODES-1; j++) {
      const a = node(i), b0 = node(j)+ROAD+4, b1 = node(j+1)-ROAD-4;
      for (let k = b0; k < b1-2; k += 6) { f.flat(a-.12,k,a+.12,k+3,.015,yel); f.flat(k,a-.12,k+3,a+.12,.015,yel); }
      f.flat(a-ROAD+.4,b1+.8,a-.4,b1+1.3,.015,line); f.flat(a+.4,b0-1.3,a+ROAD-.4,b0-.8,.015,line);
      f.flat(b1+.8,a+.4,b1+1.3,a+ROAD-.4,.015,line); f.flat(b0-1.3,a-ROAD+.4,b0-.8,a-.4,.015,line);
      for (let k = -ROAD+1; k < ROAD-.5; k += 1.6) for (const e of [b0-3.6, b1+1.8]) { f.flat(a+k,e,a+k+.8,e+1.8,.015,line); f.flat(e,a+k,e+1.8,a+k+.8,.015,line); }
    }
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const x = node(i)+32, z = node(j)+32; this.plain.box(x-25,-.1,z-25,x+25,.08,z+25,kerb); f.flat(x-24.7,z-24.7,x+24.7,z+24.7,.09,walk); }
    // manholes, drains, tyre-dark lanes and patched tarmac
    const iron = C('#4a4744','steel'); for (let k = 0; k < 150; k++) { const x = node(Math.floor(srnd()*9))+(srnd()-.5)*8, z = -250+srnd()*500; const n = 14, q = v => [x+Math.cos(v/n*6.283)*.42,.02,z+Math.sin(v/n*6.283)*.42]; for (let i = 0; i < n; i++) f.tri([x,.02,z],q(i+1),q(i),iron); }
    const patch = C('#8f9091','asphalt'); for (let k = 0; k < 190; k++) { const a = node(Math.floor(srnd()*9))+(srnd()-.5)*9, b = -250+srnd()*500, w = 1+srnd()*2, d = 2+srnd()*5, y = .006+k*.00003; if (k&1) f.flat(a-w/2,b,a+w/2,b+d,y,patch); else f.flat(b,a-w/2,b+d,a+w/2,y,patch); }
  },
  sandMat() { return Gfx.M.sand; },
  tower(b, x, z, w, d, h, col, y = 0) { // b: facade name
    const F = this.fac[b], p = this.plain, sv = b === 'glassT' || b === 'office' ? 1/14.4 : 1/13.2; F.sides(x-w/2,y,z-d/2,x+w/2,y+h,z+d/2,col,1/12.8,sv);
    const rc = C('#8d8a84'), tr = col.clone().multiplyScalar(.8), t = y+h, e = .35; p.flat(x-w/2,z-d/2,x+w/2,z+d/2,t,rc);
    const rim = (o, y0, y1, c) => { p.box(x-w/2-o,y0,z-d/2-o,x+w/2+o,y1,z-d/2+e,c); p.box(x-w/2-o,y0,z+d/2-e,x+w/2+o,y1,z+d/2+o,c); p.box(x-w/2-o,y0,z-d/2+e,x-w/2+e,y1,z+d/2-e,c); p.box(x+w/2-e,y0,z-d/2+e,x+w/2+o,y1,z+d/2-e,c); }; rim(.12,t-.3,t+.8,tr); if (b === 'brickA' || b === 'stucco') { rim(.45,t-.75,t-.35,C('#e4dccb')); rim(.25,t-1.1,t-.75,C('#e4dccb')); }
    for (let k = 0; k < 3; k++) { const a = (srnd()-.5)*(w-5), c = (srnd()-.5)*(d-5), s = 1+srnd()*1.4; p.cbox(x+a,t,z+c,s*1.4,s*.8,s,C('#a9adab','steel')); if (k === 0) { p.cyl(x+a+2,t,z+c,.12,.12,1.6,C('#8b8f8e','steel'),7); } }
    if (!y) this.addBox(x-w/2,z-d/2,x+w/2,z+d/2,h);
  },
  block(t, x, z, i, j) {
    const p = this.plain, f = this.flatB, g = this, lots = [[-11,-11],[11,-11],[-11,11],[11,11]], grass = C('#9db47a','grass'), shopN = () => Math.floor(srnd()*16);
    if (t === 'T') lots.forEach(([a, b]) => {
      const near = 1 - Math.min(1, Math.hypot(x+10, z+20)/170), h = 24+near*52+srnd()*26, w = 15+srnd()*4, d = 15+srnd()*4, st = srnd() < .5 ? 'glassT' : 'office', col = C(spick(st === 'office' ? ['#d9cfbd','#b9b4aa','#9a5f48','#cfd2cf','#8f8a82'] : ['#9db4bd','#7f97a3','#c5d0d2']));
      this.tower(st, x+a, z+b, w, d, h, col);
      if (srnd() < .6) this.tower(st, x+a, z+b, w*.62, d*.62, 8+srnd()*16, col, h);
      else { p.cbox(x+a-3,h,z+b,4,3,4,C('#8b8f8e')); p.cyl(x+a+3,h,z+b+2,.16,.05,11,C('#b9b9b5','steel'),6); }
      this.fac.shop.sides(x+a-w/2-.08,0,z+b-d/2-.08,x+a+w/2+.08,3.7,z+b+d/2+.08,C('#59605f'),1/12.8,1/3.7); p.box(x+a-w/2-.35,3.7,z+b-d/2-.35,x+a+w/2+.35,4.15,z+b+d/2+.35,C('#c9c5bb')); const sg = b > 0 ? 1 : -1; if (srnd() < .55) { p.cbox(x+a,4.15,z+b+sg*(d/2+.3),5.4,1.35,.14,C('#33302c')); Gfx.sign(this.fac.signs,x+a,4.2,z+b+sg*(d/2+.38),5.2,1.25,sg,shopN()); }
    });
    if (t === 'A') lots.forEach(([a, b]) => {
      const h = 3.7+(2+Math.floor(srnd()*5))*3.3, w = 17+srnd()*3, d = 17+srnd()*3, bk = srnd() < .55, col = C(spick(bk ? ['#a05a45','#8a4a3a','#b77a5a','#c9b59a','#7a5548'] : ['#d9b48c','#c9d0c4','#e0d5c0','#b9c4c6','#cf9f86']));
      this.tower(bk ? 'brickA' : 'stucco', x+a, z+b, w, d, h, col);
      const s = b > 0 ? 1 : -1, aw = C(spick(['#9c3426','#2a5a56','#b98a34','#33506f','#5a3a34'])), n0 = shopN(); this.fac.shop.sides(x+a-w/2-.07,0,z+b-d/2-.07,x+a+w/2+.07,3.55,z+b+d/2+.07,C(spick(['#6d5a4a','#44524f','#8c8578','#5a3f38'])),1/12.8,1/3.55); p.box(x+a-w/2-.25,3.55,z+b-d/2-.25,x+a+w/2+.25,3.85,z+b+d/2+.25,C('#d5cdbd'));
      const ez = z+b+s*d/2; p.quad([x+a-w/2+1,3.4,ez],[x+a+w/2-1,3.4,ez],[x+a+w/2-1,2.7,ez+s*1.8],[x+a-w/2+1,2.7,ez+s*1.8],aw); p.quad([x+a+w/2-1,3.4,ez],[x+a-w/2+1,3.4,ez],[x+a-w/2+1,2.7,ez+s*1.8],[x+a+w/2-1,2.7,ez+s*1.8],aw);
      p.cbox(x+a+w*.2,h,z+b,3,2.4,3,C('#9b8f82','brick')); { const e0 = z+b+s*(d/2+.32); p.cbox(x+a-w*.18,3.9,e0,4.6,1.1,.12,C('#2e2b28')); Gfx.sign(this.fac.signs,x+a-w*.18,3.95,e0+s*.08,4.4,1,s,n0); if (bk && h > 12) for (let fy = 6.6; fy < h-1; fy += 3.3) { const fx = x+a+w*.22, k = C('#2b2f30','steel'); p.cbox(fx,fy,e0+s*.35,3.2,.07,1.1,k); p.cbox(fx,fy+.95,e0+s*.88,3.2,.05,.05,k); for (let q = -1.6; q <= 1.61; q += .4) p.cbox(fx+q,fy,e0+s*.88,.035,.95,.035,k); if (fy+3.3 < h-1) for (let q = 0; q < 9; q++) p.cbox(fx-1.2+q*.27,fy+q*.366,e0+s*.35,.25,.04,.5,k); } }
      if (srnd() < .4) { p.cyl(x+a-w*.2,h+1.8,z+b,1.6,1.55,2.8,C('#7a5a42'),14); p.tube([[x+a-w*.2,h+4.6,z+b,1.75],[x+a-w*.2,h+5.6,z+b,.05]],14,C('#5a4a40')); for (const q of [-1,1]) for (const v of [-1,1]) p.cyl(x+a-w*.2+q,h,z+b+v,.09,.09,1.8,C('#3b3a38','steel'),6); }
    });
    if (t === 'H') { f.flat(x-22,z-22,x+22,z+22,.1,grass);
      for (const a of [-14.5,0,14.5]) for (const b of [-12,12]) { if (srnd() < .12) { this.trees.push([x+a,z+b,1.2,0]); continue; }
        const w = 9+srnd()*1.5, d = 9.5, h = 3.4+(srnd()<.45?3:0), col = C(spick(['#ece5d6','#b9c8c8','#d9c3a5','#c9cbb4','#a9b0ae','#d8d3c8'])), rf = C(spick(['#7a5146','#5a6166','#6b5f54','#8f5f48']),'tile'), s = b > 0 ? 1 : -1;
        this.fac.siding.sides(x+a-w/2,0,z+b-d/2,x+a+w/2,h,z+b+d/2,col,1/12.8,1/13.2); p.gable(x+a-w/2,h,z+b-d/2,x+a+w/2,2.6,z+b+d/2,rf,srnd()<.5); this.addBox(x+a-w/2,z+b-d/2,x+a+w/2,z+b+d/2,h+1.5);
        { const e0 = z+b+s*(d/2+.9), wt = C('#f1ede2'); p.cbox(x+a+1.5,0,z+b+s*(d/2+.06),1.05,2.15,.14,C(spick(['#7a3329','#2f4f56','#3d4a3a','#8a6a3a']))); p.cbox(x+a+1.5,0,e0,3.2,.18,1.9,C('#b5b0a5','walk')); p.cbox(x+a+1.5,2.6,e0,3.6,.16,2.1,wt); for (const q of [-1.5,1.5]) p.cbox(x+a+1.5+q,.18,e0+s*.8,.14,2.45,.14,wt); p.cbox(x+a-2.6,h+.6,z+b-1,.8,2.6,.8,C('#8a5a48','brick')); } f.flat(x+a+.7,Math.min(z+b+s*d/2,z+s*22),x+a+2.3,Math.max(z+b+s*d/2,z+s*22),.12,C('#bdb7a9','walk'));
        p.cbox(x+a-2.6,0,z+s*20.6,4,.95,.8,C('#c9d2b4','hedge')); if (srnd()<.5) this.trees.push([x+a-3.6,z+s*18.7,.7,0]);
      } }
    if (t === 'P') { f.flat(x-22,z-22,x+22,z+22,.1,grass); f.flat(x-1.6,z-24,x+1.6,z+24,.12,C('#cdbf9e','sand')); f.flat(x-24,z-1.6,x+24,z+1.6,.125,C('#cdbf9e','sand'));
      for (let k = 0; k < 13; k++) { const a = -20+srnd()*40, b = -20+srnd()*40; if (Math.abs(a) > 3.5 && Math.abs(b) > 3.5 && Math.hypot(a-11,b-11) > 8) this.trees.push([x+a,z+b,.9+srnd()*.6,0]); }
      const pond = C('#2f5a5c','water2'); for (let k = 0; k < 14; k++) { const a = k/14*6.283, b = (k+1)/14*6.283, q = v => [x+11+Math.cos(v)*6,.13,z+11+Math.sin(v)*5]; f.tri([x+11,.13,z+11],q(b),q(a),pond); }
      for (let k = 0; k < 8; k++) { const a = k/8*6.283; p.cyl(x+Math.cos(a)*3.4,0,z+Math.sin(a)*3.4,.11,.1,2.8,C('#ece6d8'),8); const q = v => [x+Math.cos(v)*4.2,2.8,z+Math.sin(v)*4.2]; p.tri([x,4.6,z],q(a+.785),q(a),C('#7a5146','tile')); } }
    if (t === 'W') { f.flat(x-23,z-23,x+23,z+23,.1,C('#c0beb8','asphalt')); for (const b of [-11.5,11.5]) { const bw = srnd() < .5, col = C(bw ? spick(['#9a5a46','#8a6450','#a87a5c']) : spick(['#8c9a9e','#b3a88f','#7f918a']), bw ? 'brick' : 'metal'), rc = C('#7f8584','metal'); p.box(x-20,0,z+b-8,x+20,7,z+b+8,col); for (let k = -20; k < 20; k += 10) p.gable(x+k+.5,7,z+b-7.5,x+k+9.5,2.6,z+b+7.5,rc,false); this.addBox(x-20,z+b-8,x+20,z+b+8,9);
        const s = b > 0 ? 1 : -1; for (const k of [-12,0,12]) p.cbox(x+k,0,z+b+s*8.05,5,4.2,.2,C('#c9cdca','metal')); for (const k of [-6,6]) p.cbox(x+k,3.6,z+b+s*8.08,3.4,1.5,.12,C('#33454c','steel')); } }
    if (t === 'D') { f.flat(x-24,z-24,x+24,z+24,.1,C('#c0c0bb','asphalt')); for (let a = -17; a <= 17; a += 17) for (let b = -16; b <= 16; b += 8) { if (srnd() < .25) continue; const n = 1+Math.floor(srnd()*3); for (let k = 0; k < n; k++) { const col = C(spick(['#a83e2c','#2d5f74','#c58b30','#4a7352','#b9b6ac']),'metal'); p.box(x+a-6,k*2.6,z+b-1.25,x+a+6,k*2.6+2.5,z+b+1.25,col); } this.addBox(x+a-6,z+b-1.25,x+a+6,z+b+1.25,n*2.6); } }
    if (t === 'M') { [[-11,-10],[11,-10],[-11,11],[11,11]].forEach(([a, b], k) => { const col = C(['#e3cfaa','#a5c4bf','#d9a184','#dcc07a'][(k+i)%4]); p.box(x+a-9,0,z+b-8,x+a+9,5,z+b+8,col); this.addBox(x+a-9,z+b-8,x+a+9,z+b+8,5); const s = b > 0 ? 1 : -1; p.cbox(x+a,5,z+b+s*7.5,8.6,2.1,.4,C('#2e2b28')); Gfx.sign(this.fac.signs,x+a,5.05,z+b+s*7.72,8.4,2,s,shopN()); this.fac.shop.sides(x+a-9.06,0,z+b-8.06,x+a+9.06,3.3,z+b+8.06,C('#e6dfd0'),1/12.8,1/3.3); p.cbox(x+a,3.4,z+b+s*8.9,17,.25,2,C('#fff6e4')); }); }
    if (t === 'G') { f.flat(x-24,z-24,x+24,z+24,.1,C('#bdbdba','asphalt')); const c = C('#8fb3ab','brick'); p.box(x-21,0,z-22,x+21,7,z-3,c); p.box(x-21.3,7,z-22.3,x+21.3,7.8,z-2.7,C('#f4efe2')); this.addBox(x-21,z-22,x+21,z-3,8); for (const k of [-13,0,13]) p.cbox(x+k,0,z-2.95,9,5,.2,C('#c9cecb','metal')); this.sign.cbox(x,5.7,z-2.8,20,.5,.24,C('#ffc65a')); }
    if (t === 'X') { this.tower('office', x, z-9, 40, 24, 14.4, C('#dcd3bf')); for (let k = -16; k <= 16; k += 8) p.cyl(x+k,0,z+5,.62,.52,7,C('#e6dfcf'),16); p.box(x-18,7,z+3,x+18,8.4,z+6,C('#f7f1e2')); this.sign.cbox(x,9,z+3.2,10,1,.3,C('#4f8dff')); }
    if (t === 'S') { f.flat(x-24,z-24,x+24,z+24,.1,C('#c3b79c','walk')); p.box(x-8,0,z-20,x+16,8,z-6,C('#f4efe2')); this.fac.shop.sides(x-8.06,0,z-20.06,x+16.06,3.6,z-5.94,C('#e6dfd0'),1/12.8,1/3.6); p.gable(x-8,8,z-20,x+16,4,z-6,C('#8f4a38','tile'),true); this.addBox(x-8,z-20,x+16,z-6,10); p.cbox(x-14,0,z-13,5,20,5,C('#f4efe2')); p.gable(x-16.5,20,z-15.5,x-11.5,4,z-10.5,C('#8f4a38','tile'),true); this.addBox(x-16.5,z-15.5,x-11.5,z-10.5,22); }
    if (t === 'F') { f.flat(x-24,z-24,x+24,z+24,.1,C('#b99a72','walk')); [[-17,-17,'#ff6b4a'],[-6,-19,'#ffd166'],[17,17,'#4fd6c4'],[-17,12,'#ff9ec0']].forEach(([a,b,c]) => { p.cbox(x+a,0,z+b,5,2.4,5,C('#fff6e4')); const q = [[-3,-3],[3,-3],[3,3],[-3,3]]; q.forEach((v,k) => { const w = q[(k+1)%4]; p.tri([x+a,5.2,z+b],[x+a+w[0],2.4,z+b+w[1]],[x+a+v[0],2.4,z+b+v[1]],k%2?C(c):C('#fff')); }); this.addBox(x+a-2.5,z+b-2.5,x+a+2.5,z+b+2.5,5); }); this.addBox(x+1,z-3,x+9,z+3,20); this.wheelPos = [x+5, z]; }
  },
  buildStreet(p, glow) {
    // stunt ramps: x, z, heading, length, width, height
    [[-96,-267,Math.PI/2,14,6,3.6],[267,-60,0,16,7,4.4],[40,268,Math.PI/2,14,6,3.8],[-267,60,Math.PI,14,6,3.6],[272,96,0,15,7,4.2],[-180,274,-Math.PI/2,14,6,3.8]].forEach(([x,z,h,L,W,H]) => {
      const s = Math.sin(h), c = Math.cos(h); this.ramps.push({ x, z, h, s, c, L, W, H });
      const at = (a, b, y) => [x+s*a-c*b, y, z+c*a+s*b], w = W/2, r = C('#a8543a','metal'), k = C('#c9c5bb','steel');
      p.quad(at(0,-w,.02),at(0,w,.02),at(L,w,H),at(L,-w,H),r); p.quad(at(L*.55,-w*.6,H*.55+.04),at(L*.55,w*.6,H*.55+.04),at(L*.7,w*.6,H*.7+.04),at(L*.7,-w*.6,H*.7+.04),k);
      p.quad(at(L,-w,0),at(L,-w,H),at(L,w,H),at(L,w,0),k); p.quad(at(L,w,0),at(L,w,H),at(L,-w,H),at(L,-w,0),k);
      for (const q of [-w,w]) { p.tri(at(0,q,0),at(L,q,0),at(L,q,H),k); p.tri(at(L,q,H),at(L,q,0),at(0,q,0),k); }
    });
    const warm = C('#ffcf85');
    for (let i = 0; i < NODES; i++) for (let j = 0; j < 8; j++) for (const [x, z, h] of [[node(i)+ROAD+.9, node(j)+32, -Math.PI/2],[node(j)+32, node(i)+ROAD+.9, Math.PI]]) {
      this.props.push({ k: 'lamp', x, z, h }); const a = h === Math.PI ? [0,-3] : [-3,0]; glow.flat(x+a[0]-9,z+a[1]-9,x+a[0]+9,z+a[1]+9,.13,warm);
    }
    for (let i = 0; i < 8; i++) for (let j = 0; j < 8; j++) { const x = node(i)+32, z = node(j)+32;
      this.props.push({ k: 'bin', x: x+23.6, z: z-12+srnd()*4, h: 0 }, { k: 'hydrant', x: x-16+srnd()*6, z: z+24, h: 0 }, { k: 'bench', x: x+8+srnd()*6, z: z-23.4, h: Math.PI });
      if (srnd()<.35) for (let k = 0; k < 4; k++) this.props.push({ k: 'cone', x: x-24.5-1, z: z+4+k*2.2, h: 0 }); }
  },
  buildShoreline(p) {
    const w = C('#f4efe2'), r = C('#d5432f');
    for (const z of [-200,-120,-10]) { const x = 284, c = C('#e0a030'); for (const a of [-5,5]) for (const b of [-6,6]) { p.cbox(x+a,0,z+b,1,26,1,c); this.addBox(x+a-.6,z+b-.6,x+a+.6,z+b+.6,26); } p.cbox(x,26,z,12,2,14,c); p.box(x-14,28,z-1,x+40,30,z+1,c); p.cbox(x-3,30,z,4,5,4,c); p.cbox(x+26,14,z,.15,14,.15,C('#333')); p.cbox(x+26,11,z,6,2.6,2.5,r); }
    // freighter
    { const x = 322, z = -90; p.box(x-11,-3,z-52,x+11,5,z+52,C('#23343c','steel')); p.box(x-10.5,5,z-51,x+10.5,5.6,z+51,C('#b5634a')); p.box(x-8,5,z+34,x+8,17,z+46,w); for (let k = -44; k < 28; k += 14) for (const a of [-5,5]) { const n = 2+Math.floor(srnd()*2); for (let y = 0; y < n; y++) p.box(x+a-4.5,5.6+y*2.7,z+k,x+a+4.5,8.2+y*2.7,z+k+12.5,C(spick(['#a83e2c','#2d5f74','#c58b30','#4a7352']),'metal')); } }
    // ferry
    { const x = 309, z = 160; p.box(x-9,-2,z-26,x+9,3,z+26,C('#1f7a78')); p.box(x-9.2,3,z-26.2,x+9.2,3.8,z+26.2,w); p.box(x-7,3.8,z-18,x+7,8,z+18,w); p.box(x-5,8,z-9,x+5,11.4,z+6,w); this.sign.box(x-7.1,5.2,z-16,x+7.1,6.4,z+16,C('#ffe0a0')); p.cbox(x,11.4,z+10,3,5,3,r); }
    // lighthouse on a rock
    { const x = -345, z = 330; for (let k = 0; k < 7; k++) { const q = 5-k*.4; p.box(x-q/2,k*4,z-q/2,x+q/2,k*4+4,z+q/2,k%2?r:w); } p.box(x-13,-4,z-12,x+12,.4,z+13,C('#6d716c')); this.sign.cbox(x,28,z,2,2.4,2,C('#fff1b0')); p.cbox(x,30.4,z,2.8,1,2.8,r); }
    for (let k = 0; k < 40; k++) { const s = -270+k*14; this.trees.push([s, 270+srnd()*5, .9+srnd()*.3, 1]); if (k%2) this.trees.push([-271-srnd()*5, s, .9+srnd()*.3, 1]); }
    this.trees = this.trees.filter(([x,z]) => !this.ramps.some(q => { const a=(x-q.x)*q.s+(z-q.z)*q.c, b=(x-q.x)*q.c-(z-q.z)*q.s; return a>-45&&a<75&&Math.abs(b)<7; }));
    for (let k = 0; k < 16; k++) { const x = -240+k*31, z = 281, c = C(spick(['#ff6b4a','#ffd166','#4fd6c4','#fff'])); p.cbox(x,0,z,.12,2.3,.12,w); for (let a = 0; a < 6; a++) { const q = v => [x+Math.cos(v*1.047)*1.7,2,z+Math.sin(v*1.047)*1.7]; p.tri([x,2.7,z],q(a+1),q(a),a%2?c:w); } }
    // distant hills: two ridged rings
    { const sh = new Shell(), n = (a, k) => { let v = 0, f = 3, m = .5; for (let q = 0; q < 6; q++) { v += Math.abs(Math.sin(a*f+k*1.7+q*2.1)*Math.cos(a*f*.61+q))*m; f *= 1.93; m *= .52; } return v; }; const lo = C('#5d6b48'), hi = C('#7a7a5e');
      for (const [r0, H, k] of [[690,95,0],[860,190,3]]) sh.grid((u, v) => { const a = u*Math.PI*2, h = n(a,k)*H*(.45+.55*Math.sin(a*2+k)**2), e = Math.sin(v*Math.PI/2), j = Math.sin(a*97+v*9)*4*v; return [Math.cos(a)*(r0+v*150+j),-4+h*e+(v > .1 && v < 1 ? Math.sin(a*140+v*22)*h*.045 : 0),Math.sin(a)*(r0+v*150+j)]; },190,7,k ? hi : lo); sh.into(p, m => [m[0]*1.05,m[1]-60,m[2]*1.05]); }
  },
  buildSignals(scene) {
    const poles = new Router(), k = C('#33393a','steel'), w = C('#ffffff'), lens = { x: [0,1,2].map(() => new Batch()), z: [0,1,2].map(() => new Batch()) };
    for (let i = 0; i < NODES; i++) for (let j = 0; j < NODES; j++) { const x = node(i), z = node(j), o = ROAD+1;
      for (const [sx, sz, ax] of [[1,1,'x'],[-1,-1,'x'],[1,-1,'z'],[-1,1,'z']]) { const px = x+sx*o, pz = z+sz*o; poles.cyl(px,0,pz,.1,.07,4.6,k,8); poles.cyl(px,0,pz,.16,.14,.5,k,8); poles.cbox(px,3.5,pz,.34,1.05,.34,k); for (let q = 0; q < 3; q++) for (const f of [-1,1]) { const y = 3.68+q*.32, n = 10, d = .178*f; for (let v = 0; v < n; v++) { const c = t => ax === 'x' ? [px+d,y+Math.sin(t/n*6.283)*.11,pz+Math.cos(t/n*6.283)*.11*-f] : [px+Math.cos(t/n*6.283)*.11*f,y+Math.sin(t/n*6.283)*.11,pz+d]; lens[ax][2-q].tri(ax === 'x' ? [px+d,y,pz] : [px,y,pz+d],c(v),c(v+1),w); } } } }
    this.lens = {}; for (const a of ['x','z']) this.lens[a] = lens[a].map(b => { const m = new THREE.MeshBasicMaterial(); scene.add(b.mesh(m)); return m; }); for (const q in poles.b) scene.add(poles.b[q].mesh(Gfx.M[q],true,true));
  },
  buildTrees(scene) {
    const o = new THREE.Object3D(), bark = Gfx.mat({ roughness: .95, normalMap: Gfx.M.plain.normalMap },0,{ grime: .6 }), leafT = Gfx.leafTex(false), palmT = Gfx.leafTex(true);
    const card = (B, c, r, col, out) => { const n = new THREE.Vector3(srnd()-.5,srnd()-.5,srnd()-.5).normalize(), a = new THREE.Vector3(srnd()-.5,srnd()-.5,srnd()-.5).cross(n).normalize().multiplyScalar(r), b = n.clone().cross(a); const q = [[-1,-1,0,0],[1,-1,1,0],[1,1,1,1],[-1,1,0,1]].map(([u,v,s,t]) => [[c[0]+a.x*u+b.x*v,c[1]+a.y*u+b.y*v,c[2]+a.z*u+b.z*v],s,t]); for (const i of [0,1,2,0,2,3]) B.v(q[i][0],out,col,q[i][1],q[i][2]); };
    const oak = v => { const W = new Batch(), L = new Batch(), w = C('#6b5a48'); W.tube([[0,0,0,.3],[.04,.5,0,.2],[.08,1.6,.05,.16],[0,2.8,0,.12],[0,4,0,.05]],8,w); const R = [[0,4.3,0,1.7],[1.2,3.5,.5,1.25],[-1.1,3.7,-.6,1.35],[.3,3.6,-1.2,1.2],[-.4,3.4,1.2,1.2]]; for (const [x,y,z,r] of R) { W.tube([[.06,1.9,0,.09],[x*.6,y-.7,z*.6,.05],[x,y,z,.02]],5,w); for (let k = 0; k < 26; k++) { const d = new THREE.Vector3(srnd()-.5,srnd()-.42,srnd()-.5).normalize(), e = r*(.55+srnd()*.42), c = [x+d.x*e,y+d.y*e*.85,z+d.z*e], n = new THREE.Vector3(c[0],(c[1]-3)*1.1,c[2]).normalize(), s = .55+.45*Math.min(1,Math.max(0,(c[1]-2.4)/2.8))+(srnd()-.5)*.2; card(L,c,.62+srnd()*.25,new THREE.Color(1.5*s,1.5*s,1.4*s),[n.x,n.y*.8+.25,n.z]); } } return [W,L]; };
    const palm = v => { const W = new Batch(), L = new Batch(); W.tube([[0,0,0,.26],[.05,.7,0,.19],[.3,2.6,0,.165],[.62,4.6,.05,.15],[.9,6.4,.1,.15],[.95,6.7,.1,.1]],9,C('#8c7a62')); for (let k = 0; k < 17; k++) { const a = k*2.399, up = .75-(k/17)*1.15, l = 2.7+srnd()*.6, ca = Math.cos(a), sa = Math.sin(a), P = []; for (let q = 0; q <= 5; q++) { const t = q/5, r = l*t*(1-.12*t), y = 6.65+up*l*t*.8-t*t*l*.62; P.push([.95+ca*r,y,.1+sa*r]); } const wd = .62, sh = .8+srnd()*.5, col = new THREE.Color(1.25*sh,1.3*sh,1.1*sh); for (let q = 0; q < 5; q++) for (const s of [-1,1]) { const e = (i, m) => [P[i][0]-sa*wd*m*s,P[i][1]-m*.22,P[i][2]+ca*wd*m*s]; const A = [[e(q,0),q/5,.5],[e(q+1,0),(q+1)/5,.5],[e(q+1,1),(q+1)/5,.5+s*.5],[e(q,1),q/5,.5+s*.5]]; for (const i of [0,1,2,0,2,3]) L.v(A[i][0],[ca*.25-sa*s*.2,.92,sa*.25+ca*s*.2],col,A[i][1],A[i][2]); } } for (let k = 0; k < 5; k++) W.ball(.95+Math.cos(k*1.3)*.2,6.45,.1+Math.sin(k*1.3)*.2,.12,.14,.12,C('#6e5a34'),6); return [W,L]; };
    for (const [kind, vr, mk, tx] of [[0,0,oak,leafT],[0,1,oak,leafT],[1,0,palm,palmT]]) { const l = this.trees.filter((t, i) => t[3] === kind && (kind || i%2 === vr)); if (!l.length) continue; const [W, L] = mk(vr), lm = Gfx.windy(new THREE.MeshStandardMaterial({ map: tx, vertexColors: true, side: THREE.DoubleSide, alphaTest: .45, roughness: .85 })); lm.shadowSide = THREE.DoubleSide;
      const A = new THREE.InstancedMesh(W.geo(),bark,l.length), B = new THREE.InstancedMesh(L.geo(),lm,l.length); B.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tx, alphaTest: .45 }); for (const m of [A,B]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
      l.forEach(([x,z,s], i) => { o.position.set(x,0,z); o.rotation.y = srnd()*6; o.scale.set(s,s*(.9+srnd()*.25),s); o.updateMatrix(); A.setMatrixAt(i,o.matrix); B.setMatrixAt(i,o.matrix); this.addBox(x-.35,z-.35,x+.35,z+.35,5); }); }
  },
  buildProps(scene) {
    const G = {}, k = C('#33393a'), mk = f => { const b = new Batch(); f(b); return b.geo(); };
    G.lamp = mk(b => { b.cyl(0,0,0,.2,.16,.6,k,10); b.tube([[0,.6,0,.1],[0,5.6,0,.07],[0,6.2,.15,.06],[0,6.5,.6,.055],[0,6.55,1.6,.05]],8,k); b.ball(0,6.52,2.1,.2,.09,.62,k,10); }); this.lensGeo = mk(b => b.ball(0,6.46,2.1,.15,.06,.5,C('#fff'),8));
    G.bin = mk(b => { b.cyl(0,.05,0,.3,.36,.95,C('#3c5a50'),14); b.cyl(0,1,0,.39,.3,.1,k,14); });
    G.hydrant = mk(b => { const r = C('#a83426'); b.cyl(0,0,0,.2,.2,.08,r,12); b.cyl(0,.08,0,.14,.14,.52,r,12); b.ball(0,.6,0,.16,.14,.16,r,10); b.tube([[-.26,.42,0,.07],[.26,.42,0,.07]],8,r); b.tube([[0,.38,0,.09],[0,.38,.24,.09]],8,r); });
    G.bench = mk(b => { b.cbox(0,.45,0,1.9,.1,.55,C('#a8713f')); b.cbox(0,.6,-.25,1.9,.5,.08,C('#a8713f')); b.cbox(-.8,0,0,.1,.45,.5,k); b.cbox(.8,0,0,.1,.45,.5,k); });
    G.cone = mk(b => { b.cbox(0,0,0,.5,.06,.5,C('#e6572f')); b.cbox(0,.06,0,.32,.3,.32,C('#e6572f')); b.cbox(0,.36,0,.22,.2,.22,C('#fff')); b.cbox(0,.56,0,.12,.2,.12,C('#e6572f')); });
    this.propMesh = {}; const mat = Gfx.M.steel;
    for (const t in G) { const l = this.props.filter(p => p.k === t), m = new THREE.InstancedMesh(G[t], mat, l.length); m.castShadow = true; m.frustumCulled = false; l.forEach((p, i) => { p.i = i; p.t = 0; p.y = 0; this.placeProp(p, m); }); this.propMesh[t] = m; scene.add(m); if (t === 'lamp') { const q = this.lensM = new THREE.InstancedMesh(this.lensGeo,this.lensMat = new THREE.MeshBasicMaterial(),l.length); q.frustumCulled = false; scene.add(q); l.forEach(p => this.placeProp(p,m)); } }
    this.propCells = new Map(); this.props.forEach(p => { const c = Math.floor(p.x/16)*1000+Math.floor(p.z/16); if (!this.propCells.has(c)) this.propCells.set(c, []); this.propCells.get(c).push(p); }); this.moving = [];
  },
  _o: null,
  placeProp(p, m = this.propMesh[p.k]) { const o = this._o || (this._o = new THREE.Object3D()); o.rotation.order = 'YXZ'; o.position.set(p.px ?? p.x, p.y, p.pz ?? p.z);
    if (p.hit) { o.rotation.set(p.t, p.dir, 0); const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(0, p.h-p.dir, 0)); o.quaternion.multiply(q); } else o.rotation.set(0, p.h, 0);
    o.updateMatrix(); m.setMatrixAt(p.i, o.matrix); m.instanceMatrix.needsUpdate = true; if (p.k === 'lamp' && this.lensM) { this.lensM.setMatrixAt(p.i,o.matrix); this.lensM.instanceMatrix.needsUpdate = true; } },
  hitProps(car, spd) { // knock over street furniture; returns impact
    let n = 0; const ci = Math.floor(car.x/16), cj = Math.floor(car.z/16);
    for (let i = ci-1; i <= ci+1; i++) for (let j = cj-1; j <= cj+1; j++) for (const p of this.propCells.get(i*1000+j) || this.none) {
      if (p.hit) continue; const dx = p.x-car.x, dz = p.z-car.z, s = Math.sin(car.h), c = Math.cos(car.h), f = dx*s+dz*c, l = dx*c-dz*s;
      if (Math.abs(f) < car.T.L/2+.25 && Math.abs(l) < car.T.W/2+.25) { p.hit = 1; p.dir = Math.atan2(car.vx, car.vz); p.t = .05; p.v = spd; p.px = p.x; p.pz = p.z; p.vy = p.k === 'lamp' ? 0 : 2+spd*.18; this.moving.push(p); n += p.k === 'lamp' ? 3 : 1; }
    } return n; },
  buildParcels(scene) {
    const g = new THREE.BoxGeometry(.8,.8,.8), m = new THREE.MeshStandardMaterial({ color: C('#c99a5e'), emissive: C('#c06a10'), emissiveIntensity: .5, roughness: .8 }); this.parcelMat = m;
    const spots = [[0,0],[3,0],[0,3],[2,6],[3,6],[7,7],[7,0],[6,0],[7,3],[7,5],[6,7],[1,1],[1,7],[5,6],[2,3],[4,4],[3,7],[6,2],[0,5],[4,1]];
    spots.forEach(([i, j], k) => { let x, z, n = 0; do { x = node(i)+32+(srnd()-.5)*46; z = node(j)+32+(srnd()-.5)*46; n++; } while (n < 80 && (this.inside(x,z,0,1.2) || (n < 60 && Math.max(Math.abs(x-node(i)-32),Math.abs(z-node(j)-32)) > 23))); const q = new THREE.Mesh(g, m); q.position.set(x,1.2,z); scene.add(q); this.parcels.push({ x, z, m: q, got: false, k }); });
  },
  buildWheel(scene) {
    const [x, z] = this.wheelPos, g = this.wheel = new THREE.Group(), b = new Batch(), w = C('#f4efe2'); g.position.set(x, 17, z);
    const n = 12, R = 14; const seg = (a, c, t) => { for (const s of [-1.6,1.6]) { const [x0,y0] = a, [x1,y1] = c, dx = x1-x0, dy = y1-y0, l = Math.hypot(dx,dy), ox = -dy/l*t, oy = dx/l*t; b.quad([x0-ox,y0-oy,s],[x1-ox,y1-oy,s],[x1+ox,y1+oy,s],[x0+ox,y0+oy,s],w); b.quad([x1-ox,y1-oy,s],[x0-ox,y0-oy,s],[x0+ox,y0+oy,s],[x1+ox,y1+oy,s],w); } };
    this.cabs = []; for (let k = 0; k < n; k++) { const a = k/n*6.283, c = (k+1)/n*6.283, A = [Math.cos(a)*R,Math.sin(a)*R], B = [Math.cos(c)*R,Math.sin(c)*R]; seg([0,0],A,.12); seg(A,B,.18); const cab = new THREE.Mesh(new THREE.BoxGeometry(1.8,1.8,2.2), new THREE.MeshStandardMaterial({ color: C(['#b5452f','#d0a040','#3f8f88','#c9c4b8'][k%4]), emissive: C(['#ff6b4a','#ffd166','#4fd6c4','#ffe0c0'][k%4]), emissiveIntensity: .1, roughness: .5 })); cab.position.set(A[0],A[1],0); g.add(cab); this.cabs.push(cab); }
    const mat = Gfx.M.steel; const m = b.mesh(mat, true); g.add(m); scene.add(g);
    const f = new Batch(); for (const s of [-2.6,2.6]) for (const d of [-1,1]) f.quad([x+d*7-.4,0,z+s],[x+d*7+.4,0,z+s],[x+.4,17,z+s],[x-.4,17,z+s],w), f.quad([x+d*7+.4,0,z+s],[x+d*7-.4,0,z+s],[x-.4,17,z+s],[x+.4,17,z+s],w); scene.add(f.mesh(mat,true));
  },
  buildSky(scene) {
    const g = new THREE.SphereGeometry(1500, 24, 14);
    this.skyU = { top: { value: C('#3d8fc0') }, bot: { value: C('#ffd9b0') }, sun: { value: new THREE.Vector3(0,1,0) }, sunC: { value: C('#fff2c4') }, star: { value: 0 }, tm: Gfx.time };
    this.sky = new THREE.Mesh(g, new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: this.skyU,
      vertexShader: 'varying vec3 d;void main(){d=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: 'varying vec3 d;uniform vec3 top,bot,sun,sunC;uniform float star,tm;float h(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}float F(vec2 p){float a=.5,s=0.;for(int i=0;i<6;i++){s+=a*n(p);p=p*2.03+vec2(1.7,9.2);a*=.5;}return s;}void main(){vec3 v=normalize(d);float y=max(v.y,0.);vec3 c=mix(bot,top,pow(y,.55));vec3 S=normalize(sun);float s=max(dot(v,S),0.);c+=sunC*(smoothstep(.9994,.9998,s)*22.+pow(s,420.)*1.6+pow(s,28.)*.32+pow(s,5.)*.14);if(y>.015){vec2 q=v.xz/(y+.1)*.95+tm*.004;float k=F(q),k2=F(q+S.xz*.16);float d=smoothstep(.47,.78,k);float lit=clamp(.62+(k-k2)*3.2,0.,1.4);vec3 cc=mix(mix(top,bot,.55)*.75,sunC*.75+bot*.35,lit)*(1.-star*.86);cc+=sunC*pow(s,12.)*.7*(1.-d);c=mix(c,cc,d*.88*smoothstep(.015,.2,y));vec2 g=floor(v.xz/(y+.4)*170.);c+=star*step(.9968,h(g))*h(g+3.)*1.4*(1.-d);}gl_FragColor=vec4(min(c,vec3(30.)),1.);\n#include <encodings_fragment>\n}' }));
    this.sky.frustumCulled = false; this.sky.renderOrder = -1; scene.add(this.sky);
    this.hemi = new THREE.HemisphereLight(0xffffff, 0x6b6456, .3); this.sunL = new THREE.DirectionalLight(0xffffff, .8); const s = this.sunL.shadow; this.sunL.castShadow = true; s.mapSize.set(Gfx.q > 1 ? 4096 : 2048,Gfx.q > 1 ? 4096 : 2048); Object.assign(s.camera, { left:-85, right:85, top:85, bottom:-85, near:10, far:420 }); s.bias = -.0006; s.normalBias = .05; s.radius = 1.6;
    scene.add(this.hemi, this.sunL, this.sunL.target); scene.fog = new THREE.Fog(0xffffff, 140, 900);
    const wg = new THREE.PlaneGeometry(3000,3000,1,1); wg.rotateX(-Math.PI/2);
    this.waterU = { t: Gfx.time, a: { value: C('#0f4a52') }, b: this.skyU.bot, top: this.skyU.top, sun: this.skyU.sun, sunC: this.skyU.sunC, nz: { value: Gfx.T.noise } };
    this.sea = new THREE.Mesh(wg, new THREE.ShaderMaterial({ uniforms: this.waterU, vertexShader: 'varying vec3 w;void main(){w=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*viewMatrix*vec4(w,1.);}',
      fragmentShader: `varying vec3 w;uniform float t;uniform vec3 a,b,top,sun,sunC;uniform sampler2D nz;float H(vec2 p){return texture2D(nz,p*.011+vec2(t*.006,t*.004)).r*1.5+texture2D(nz,p*.037-vec2(t*.011,-t*.007)).r*.6+texture2D(nz,p*.12+vec2(t*.02,t*.016)).r*.2;}
      void main(){vec3 v=cameraPosition-w;float D=length(v);v/=D;float f=1./(1.+D*.006);float e=.25+D*.004;float h=H(w.xz);vec3 n=normalize(vec3((h-H(w.xz+vec2(e,0.)))*1.5*f/e*.55,1.,(h-H(w.xz+vec2(0.,e)))*1.5*f/e*.55));float F=.03+.97*pow(1.-max(dot(n,v),0.),5.);vec3 r=reflect(-v,n);r.y=abs(r.y);vec3 sky=mix(b,top,pow(max(r.y,0.),.55))*.92;float sh=max(abs(w.x),abs(w.z))-296.;vec3 deep=mix(a*2.6+vec3(.02,.05,.04),a,smoothstep(0.,45.,sh))*(.25+dot(b,vec3(.33))*.9);vec3 c=mix(deep,sky,F);vec3 S=normalize(sun);c+=sunC*(pow(max(dot(r,S),0.),500.)*14.+pow(max(dot(r,S),0.),60.)*.35);
      float fo=smoothstep(.55,.85,texture2D(nz,w.xz*.06+t*.01).r+(1.-smoothstep(0.,5.,abs(sh-1.+sin(t*.6+w.x*.04+w.z*.03)*2.)))*.5);c=mix(c,(b*.6+sunC*.4),fo*.75*(1.-smoothstep(4.,10.,sh)));c=mix(c,b,smoothstep(350.,1250.,D));gl_FragColor=vec4(c,1.);}` }));
    this.sea.position.y = -1.1; scene.add(this.sea);
  },
  buildRain(scene) { const n = 700, a = new Float32Array(n*6); for (let i = 0; i < n; i++) { const x = (Math.random()-.5)*50, y = Math.random()*24, z = (Math.random()-.5)*50; a.set([x,y,z,x,y+.8,z], i*6); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a,3)); this.rainM = new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x9fb4ba, transparent: true, opacity: .4 })); this.rainM.frustumCulled = false; this.rainM.visible = false; scene.add(this.rainM); },

  // hour, sky top, horizon, sun colour, sun strength, ambient strength
  KEYS: [[0,'#0a1a36','#1d3048','#8fa9e8',.28,.8],[5,'#10223c','#36465c','#8fa9e8',.28,.8],[6.5,'#4a7596','#e8b393','#ffb377',2,.8],[8.5,'#3f7fae','#c3d6dd','#ffe6c4',3,.9],[15,'#3a7aac','#c6d8de','#fff0dc',3.2,.9],[17.4,'#4a7ea3','#e6cba6','#ffc98f',3,.85],[18.8,'#3f5a86','#ea9670','#ff8f55',1.7,.8],[20.2,'#14264a','#4d4a68','#8fa9e8',.3,.8],[24,'#0a1a36','#1d3048','#8fa9e8',.28,.8]],
  update(dt, fx, fz, cam) {
    this.time = (this.time + dt*24/600) % 24; this.sig += dt; const t = this.time, K = this.KEYS; let i = 0; while (K[i+1][0] < t) i++; const A = K[i], B = K[i+1], k = (t-A[0])/(B[0]-A[0]), mix = n => C(A[n]).lerp(C(B[n]), k);
    if ((this.rainT -= dt) < 0) { this.rainGoal = this.rainGoal ? 0 : 1; this.rainT = this.rainGoal ? 70 : 200; } this.rain += clamp(this.rainGoal-this.rain, -dt*.15, dt*.15);
    Gfx.time.value += dt; const gray = C('#8c979b').multiplyScalar(t > 6 && t < 19 ? 1 : .35), top = mix(1).lerp(gray, this.rain*.75), bot = mix(2).lerp(gray, this.rain*.6), sun = mix(3);
    this.night = clamp(t < 12 ? (6.6-t)/1 : (t-18.4)/1.2, 0, 1);
    this.skyU.top.value.copy(top); this.skyU.bot.value.copy(bot); this.skyU.sunC.value.copy(sun).multiplyScalar(1-this.rain*.9); this.skyU.star.value = this.night*(1-this.rain); Gfx.wet.value = this.rain; Gfx.nightU.value = this.night; Gfx.ex = lerp(1.38,1.9,this.night)*(1+this.rain*.12); if (this.envT === undefined || Math.abs(t-this.envT) > .4 || Math.abs(this.rain-this.envR) > .24) { this.envT = t; this.envR = this.rain; this.envN = true; }
    this.scene.fog.color.copy(bot); this.scene.fog.near = 140-this.rain*90; this.scene.fog.far = 900-this.rain*450;
    const day = t > 5.6 && t < 19.6, a = day ? (t-5.6)/14*Math.PI : .9, sy = Math.max(Math.sin(a), .2), S = this.skyU.sun.value.set(Math.cos(a)*.9, sy, .45).normalize();
    this.hemi.color.copy(top).lerp(C('#fff'), .62); this.hemi.intensity = lerp(A[5],B[5],k)*.42*(1+this.rain*.3); this.sunL.color.copy(sun); this.sunL.intensity = lerp(A[4],B[4],k)*(1-this.rain*.8); if (this.envN) { this.envN = false; Gfx.env(this.scene,this.sky); }
    const q = 170/4096*8, X = Math.round(fx/q)*q, Z = Math.round(fz/q)*q; this.sunL.position.set(X+S.x*200, S.y*200, Z+S.z*200); this.sunL.target.position.set(X,0,Z);
    Gfx.M.shop.emissiveIntensity = .12+this.night*1.1; Gfx.M.signs.emissiveIntensity = .04+this.night*.8; this.lensMat.color.setRGB(.6+this.night*6,.58+this.night*4.2,.5+this.night*2.2); this.mats.sign.color.setScalar(.8+this.night*1.6); if (CarModel.shared) CarModel.shared.light.color.setScalar(.8+this.night*3.4); this.mats.glow.opacity = this.night*.95; this.glowMesh.visible = this.night > .02;
    const L = [[5,.35,.12],[4,2,.2],[.2,3.6,1.3]]; for (const a of ['x','z']) { const on = this.light(a); this.lens[a].forEach((m, i) => { const v = L[i], q = i === on ? 1 : .025; m.color.setRGB(v[0]*q,v[1]*q,v[2]*q); }); }
    this.wheel.rotation.z += dt*.12; this.cabs.forEach(c => { c.rotation.z = -this.wheel.rotation.z; c.material.emissiveIntensity = .05+this.night*.6; });
    const T = this.waterU.t.value; for (const p of this.parcels) if (!p.got) { p.m.rotation.y = T*1.6; p.m.position.y = 1.2+Math.sin(T*2+p.k)*.18; }
    this.sky.position.set(cam.x,0,cam.z); this.rainM.visible = this.rain > .05; if (this.rainM.visible) { this.rainM.position.set(cam.x, cam.y-10-(T*26%12), cam.z); this.rainM.material.opacity = this.rain*.4; }
    for (let n = this.moving.length-1; n >= 0; n--) { const p = this.moving[n]; if (p.t < 1.5 || p.y > 0) { p.t = Math.min(1.52, p.t + dt*(p.k === 'lamp' ? 2.4 : 6)); if (p.k !== 'lamp') { p.vy -= 16*dt; p.y = Math.max(0, p.y+p.vy*dt); p.px += Math.sin(p.dir)*p.v*.8*dt; p.pz += Math.cos(p.dir)*p.v*.8*dt; } this.placeProp(p); } else if (dist2(p.x,p.z,fx,fz) > 170) { p.hit = 0; p.t = p.y = 0; p.px = p.pz = undefined; this.placeProp(p); this.moving.splice(n,1); } }
  }
};
