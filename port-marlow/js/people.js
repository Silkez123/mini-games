// Everyone on foot, drawn as instanced, jointed body parts so a crowd stays cheap.
'use strict';
const People = {
  MAX: 46, list: [], parts: {}, N: { torso: 1, head: 1, hair: 1, uarm: 2, farm: 2, hand: 2, thigh: 2, shin: 2, shoe: 2 },
  SKIN: ['#e3b48f','#c68e63','#93603f','#66402a','#d9a17c'], SHIRT: ['#9c4a34','#3c6468','#b08d45','#c9c4b6','#5f4a68','#4a6350','#8f4a58','#33424c','#23282c','#7a7f80'], PANTS: ['#26303a','#4c4234','#36485e','#6a6a66','#1b2126'], HAIR: ['#1d1410','#3f2a1b','#8f6e3c','#141414','#5d2c1a','#8f8f8c'],
  build(scene) {
    const W = new THREE.Color(1,1,1), G2 = f => { const b = new Batch(); f(b); return b.geo(); }, loft = (K, n = 14) => G2(b => { const s = new Shell(), f = [1,2,3,4].map(q => curve(K.map(k => [k[0],k[q]]))); s.grid((u, v) => { const y = lerp(K[0][0],K[K.length-1][0],v), a = u*6.2832, c = Math.cos(a), e = Math.sin(a), k = 1/Math.pow(Math.abs(c)**2.4+Math.abs(e)**2.4,1/2.4); return [f[2](y)+c*k*f[0](y),y,f[3](y)+e*k*f[1](y)]; },n,14,W); const mid = curve(K.map(k => [k[0],k[4]])); s.into(b,m => [0,m[1],mid(m[1])]); });
    // each row: height, half width, half depth, x offset, z offset
    const g = { torso: loft([[-.06,.02,.02,0,0],[-.04,.15,.105,0,0],[.06,.172,.115,0,-.01],[.2,.15,.1,0,0],[.36,.172,.115,0,.005],[.47,.195,.115,0,0],[.54,.185,.1,0,-.005],[.59,.13,.082,0,-.01],[.625,.074,.068,0,-.008],[.635,.02,.02,0,-.008]],18),
      uarm: loft([[-.31,.036,.038,0,0],[-.2,.046,.048,0,0],[-.05,.053,.056,0,0],[.012,.043,.048,0,0],[.036,.01,.01,0,0]]), farm: loft([[-.27,.026,.03,0,.01],[-.12,.038,.04,0,.004],[.0,.038,.04,0,0],[.03,.02,.02,0,0]]), thigh: loft([[-.44,.056,.06,0,0],[-.22,.076,.08,0,0],[-.02,.088,.096,0,0],[.04,.06,.07,0,0]]), shin: loft([[-.42,.05,.056,0,-.005],[-.3,.05,.056,0,-.008],[-.12,.058,.066,0,-.012],[.0,.055,.058,0,0],[.03,.03,.03,0,0]]),
      hand: G2(b => { b.ball(0,-.05,.012,.024,.06,.038,W,8); b.ball(0,-.03,.05,.014,.035,.016,W,6); }), shoe: G2(b => { b.ball(0,-.03,.055,.05,.05,.13,W,10); b.box(-.045,-.075,-.075,.045,-.05,.17,new THREE.Color(2.6,2.5,2.3)); }),
      head: G2(b => { const s = new Shell(); s.grid((u, v) => { const a = u*6.2832, t = v*Math.PI, y = Math.cos(t), r = Math.sin(t), z = Math.cos(a)*r, x = Math.sin(a)*r, j = y < 0 ? 1+y*.3 : 1; return [x*.074*j,y*.115,z*(.094*j)+(y < -.3 && z > 0 ? .012*r : 0)]; },20,16,W); s.into(b,() => [0,0,0]); b.tube([[0,-.19,-.012,.062],[0,-.13,-.014,.052],[0,-.05,-.008,.05]],12,W); b.ball(0,-.012,.098,.011,.021,.016,W,8); for (const q of [-1,1]) { b.ball(q*.076,-.005,-.005,.01,.028,.018,W,8); b.ball(q*.029,.014,.083,.013,.0085,.008,new THREE.Color(1.5,1.6,1.8),8); b.ball(q*.029,.014,.0885,.0062,.007,.005,new THREE.Color(.03,.03,.03),6); b.ball(q*.03,.033,.083,.018,.0036,.007,new THREE.Color(.22,.17,.14),8); } b.ball(0,-.053,.0865,.022,.0062,.009,new THREE.Color(.68,.42,.4),8); }),
      hair: G2(b => { const s = new Shell(); s.grid((u, v) => { const a = u*6.2832, fr = Math.cos(a), low = fr > .35 ? 1.02 : fr > -.1 ? 1.35 : 1.95, t = v*low, r = Math.sin(t), k = 1+Math.sin(a*9)*.012*v; return [Math.sin(a)*r*.085*k,Math.cos(t)*.132*k+.004,Math.cos(a)*r*.106*k-.006]; },28,10,W); s.into(b,() => [0,0,0]); }) };
    const cloth = Gfx.M.plain.normalMap.clone(); cloth.needsUpdate = true; cloth.repeat.set(3,3); for (const k in g) { const n = this.N[k], skin = k === 'head' || k === 'hand' || k === 'farm', m = new THREE.InstancedMesh(g[k],new THREE.MeshStandardMaterial({ vertexColors: true, roughness: skin ? .58 : k === 'hair' ? .7 : .9, normalMap: skin ? null : cloth }),this.MAX*n); m.frustumCulled = false; m.castShadow = m.receiveShadow = true; for (let i = 0; i < this.MAX*n; i++) m.setColorAt(i,W); this.parts[k] = m; scene.add(m); }
    this.E = new THREE.Euler(); this.Z = new THREE.Matrix4().makeScale(0,0,0); this.m = [...Array(6)].map(() => new THREE.Matrix4());
  },
  add(o = {}) { const p = Object.assign({ i: this.list.length, x: 0, y: 0, z: 0, h: 0, ph: rnd(6), sp: 0, on: true, pose: '', skin: pick(this.SKIN), shirt: pick(this.SHIRT), pants: pick(this.PANTS), hair: pick(this.HAIR), sleeve: Math.random() < .6, sz: rnd(.94,1.06) }, o); this.list.push(p); this.tint(p); return p; },
  tint(p) { const col = { torso: p.shirt, head: p.skin, hair: p.hair, uarm: p.shirt, farm: p.sleeve ? p.shirt : p.skin, hand: p.skin, thigh: p.pants, shin: p.pants, shoe: '#2a2624' }; for (const k in col) { for (let q = 0; q < this.N[k]; q++) this.parts[k].setColorAt(p.i*this.N[k]+q,C(col[k])); this.parts[k].instanceColor.needsUpdate = true; } },
  draw() {
    const [R, A, B, D, T] = this.m, E = this.E, rot = (M, P, x, y, z, rx, rz) => { E.set(rx,0,rz||0); T.makeRotationFromEuler(E); T.setPosition(x,y,z); return M.multiplyMatrices(P,T); }, put = (k, i, M) => this.parts[k].setMatrixAt(i,M);
    for (const p of this.list) {
      if (!p.on) { for (const k in this.parts) for (let q = 0; q < this.N[k]; q++) this.parts[k].setMatrixAt(p.i*this.N[k]+q,this.Z); continue; }
      const mv = p.sp > .2, a = Math.min(1,p.sp/6), amp = mv ? .42+a*.5 : 0, bob = mv ? Math.abs(Math.cos(p.ph))*.035*(1+a) : Math.sin(G.t*1.6+p.i)*.004, up = p.pose === 'jump', wave = p.pose === 'wave';
      E.order = 'YXZ'; E.set(a*.1,p.h,0); R.makeRotationFromEuler(E); E.order = 'XYZ'; R.setPosition(p.x,p.y+bob-(mv ? .02 : 0)+(World.sidewalk(p.x,p.z) ? .09 : 0),p.z); T.makeScale(p.sz||1,p.sz||1,p.sz||1); R.multiply(T);
      put('torso',p.i,rot(A,R,0,.95,0,a*.12)); put('head',p.i,rot(B,A,0,.76,.012,-a*.15)); put('hair',p.i,B);
      for (const q of [0,1]) { const s = q ? -1 : 1, ph = p.ph+(q ? Math.PI : 0), sw = Math.sin(ph), i = p.i*2+q;
        rot(D,A,s*.188,.525,0,up ? -2.1 : wave && q ? -2.7 : -sw*amp*.8,up ? s*.5 : wave && q ? -.35 : s*.13); put('uarm',i,D); rot(B,D,0,-.3,0,up ? -.4 : wave && q ? -.5 : -.18-a*1.1,wave && q ? Math.sin(G.t*7)*.4 : 0); put('farm',i,B); rot(D,B,0,-.27,.01,0); put('hand',i,D);
        const kn = up ? (q ? .5 : 1.1) : mv ? Math.max(0,Math.sin(ph-1.9))*(.75+a*.9)+.08 : .02; rot(D,R,s*.092,.93,0,up ? -.7+q*.5 : -sw*amp); put('thigh',i,D); rot(B,D,0,-.43,0,kn); put('shin',i,B); rot(D,B,0,-.425,0,up ? .4 : mv ? sw*amp*.4-kn*.35 : 0); put('shoe',i,D); }
    }
    for (const k in this.parts) this.parts[k].instanceMatrix.needsUpdate = true;
  }
};

const Walkers = {
  list: [],
  build(n) { for (let k = 0; k < n; k++) { const p = People.add(); p.walk = true; this.list.push(p); this.spawn(p); } },
  spawn(p) { const q = G.player; for (let n = 0; n < 12; n++) { p.bi = Math.floor(rnd(8)); p.bj = Math.floor(rnd(8)); p.s = rnd(189); p.dir = Math.random() < .5 ? 1 : -1; p.v = rnd(1.1,1.9); p.st = ''; p.y = 0; p.tilt = 0; p.pose = ''; this.pose(p); const d = dist2(p.x,p.z,q.x,q.z); if (d < 130 && d > (G.t < 1 ? 6 : 45)) break; } },
  pose(p) { const R = 23.7, l = R*2, s = ((p.s%(l*4))+l*4)%(l*4), k = Math.floor(s/l), u = s-k*l-R, cx = node(p.bi)+32, cz = node(p.bj)+32, q = [[u,-R,Math.PI/2],[R,u,0],[-u,R,-Math.PI/2],[-R,-u,Math.PI]][k]; p.x = cx+q[0]; p.z = cz+q[1]; p.h = q[2]+(p.dir < 0 ? Math.PI : 0); },
  update(dt) {
    const pc = G.player.car; for (const p of this.list) {
      if (dist2(p.x,p.z,G.player.x,G.player.z) > 150) this.spawn(p);
      if (p.st === 'leap') { p.t -= dt; p.x += p.lx*dt; p.z += p.lz*dt; p.vy -= 14*dt; p.y = Math.max(0,p.y+p.vy*dt); if (World.inside(p.x,p.z,0,.2)) { p.x -= p.lx*dt; p.z -= p.lz*dt; } if (p.t < 0) { p.st = 'run'; p.t = rnd(2,4); p.pose = ''; p.y = 0; } continue; }
      if (p.st === 'run') { p.t -= dt; p.sp = 5; p.ph += dt*13; p.x += Math.sin(p.h)*5*dt; p.z += Math.cos(p.h)*5*dt; if (World.inside(p.x,p.z,0,.3) || World.water(p.x,p.z)) { p.x -= Math.sin(p.h)*5*dt; p.z -= Math.cos(p.h)*5*dt; p.h += 1.9; } if (p.t < 0) { p.bi = clamp(Math.floor((p.x+HALF)/P),0,7); p.bj = clamp(Math.floor((p.z+HALF)/P),0,7); if (dist2(p.x,p.z,G.player.x,G.player.z) > 60) this.spawn(p); else p.t = 1; } }
      else { p.s += p.dir*p.v*dt; p.sp = p.v; p.ph += p.v*dt*3.6; this.pose(p); }
      if (pc && pc.spd > 5) { const dx = p.x-pc.x, dz = p.z-pc.z, d = Math.hypot(dx,dz); if (d < 3+pc.spd*.28) { const f = (dx*pc.vx+dz*pc.vz)/pc.spd, l = (dx*pc.vz-dz*pc.vx)/pc.spd; if (f > -1 && Math.abs(l) < 2.6) { const s = l > 0 ? 1 : -1, v = 6.5; p.st = 'leap'; p.t = .65; p.pose = 'jump'; p.vy = 4.4; p.lx = pc.vz/pc.spd*s*v; p.lz = -pc.vx/pc.spd*s*v; p.h = Math.atan2(-dx,-dz); G.spooked(p); } } }
    }
  }
};
