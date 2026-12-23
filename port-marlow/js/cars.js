// Vehicles: models, arcade physics, crashes, traffic, police and rival driving.
'use strict';
const TYPES = {
  hatch:  { name:'Pip',        L:3.9, W:1.8, acc:10, top:31, grip:6.5, mass:1,   hp:100 },
  sedan:  { name:'Meridian',   L:4.7, W:1.9, acc:10, top:33, grip:6,   mass:1.2, hp:110 },
  taxi:   { name:'Checkmate Cab', L:4.7, W:1.9, acc:11, top:34, grip:6.5, mass:1.2, hp:120 },
  sport:  { name:'Vantari GT', L:4.5, W:2,   acc:17, top:46, grip:6.2, mass:1.1, hp:90 },
  muscle: { name:'Bravado Sixty-Six', L:4.9, W:2, acc:15, top:41, grip:4.2, mass:1.4, hp:120 },
  van:    { name:'Parcelton',  L:5.4, W:2.1, acc:8.5,top:29, grip:5.5, mass:1.7, hp:150 },
  truck:  { name:'Kestrel Hauler', L:7.6, W:2.5, acc:6.5, top:24, grip:6, mass:3, hp:190 },
  police: { name:'Interceptor',L:4.8, W:1.95,acc:14, top:39, grip:6.6, mass:1.5, hp:140 }
};
const PAINTS = ['#b8bcbe','#1c1f22','#e6e6e2','#6f7679','#7d1f1c','#1f3a5c','#3c4a46','#8d8674','#2b2f33','#a34a22','#cfd2d2'];

class Car {
  constructor(type, color, role) {
    this.type = type; this.T = TYPES[type]; this.color = color; this.role = this.home = role; this.mesh = CarModel.make(type, color); G.scene.add(this.mesh);
    this.x = this.z = this.y = this.vx = this.vz = this.vy = this.h = this.steer = this.thr = this.st = this.pitch = this.roll = this.spin = this.air = 0; this.hand = false; this.hp = this.T.hp; this.on = true; this.stuck = 0; this.rev = 0;
  }
  get spd() { return Math.hypot(this.vx, this.vz); }
  get fwd() { return this.vx*Math.sin(this.h) + this.vz*Math.cos(this.h); }
  place(x, z, h) { Object.assign(this, { x, z, h, y: World.ground(x,z), vx: 0, vz: 0, vy: 0, st: 0, steer: 0, thr: 0, hand: false, stuck: 0, rev: 0, pitch: 0, roll: 0, air: 0 }); this.sync(0); return this; }
  setColor(c) { this.color = c; this.mesh.body.material = CarModel.paint(c); }
  hide() { this.on = false; this.mesh.visible = false; }
  show() { this.on = true; this.mesh.visible = true; }

  physics(dt) {
    const T = this.T, me = this === G.player.car, U = me ? G.up : { engine: 0, tyres: 0 }, s = Math.sin(this.h), c = Math.cos(this.h);
    let f = this.vx*s + this.vz*c, l = this.vx*c - this.vz*s; // l: sideways speed
    const dead = this.hp <= 0, air = this.y > World.ground(this.x, this.z) + .12;
    if (!air) {
      const top = T.top*(1+U.engine*.07)*(World.offroad(this.x,this.z) ? .62 : 1)*(this.boost ? 1.3 : 1)*(this.cap || 1), acc = T.acc*(1+U.engine*.14)*(this.boost ? 1.9 : 1), t = dead ? 0 : this.thr;
      if (t > 0) f += f < -.5 ? 24*t*dt : acc*t*Math.max(0, 1-(f/top)**2)*dt; else if (t < 0) f += f > .5 ? 24*t*dt : (f > -11 ? acc*.7*t*dt : 0);
      if (f > top) f -= (f-top)*1.5*dt;
      f -= f*(t ? .06 : .45)*dt; if (dead) f -= f*1.2*dt; if (this.hand) f -= Math.sign(f)*Math.min(Math.abs(f), 7*dt);
      this.st += clamp(this.steer-this.st, -6*dt, 6*dt);
      const yaw = this.st*2.5*clamp(Math.abs(f)/6,0,1)*Math.sign(f)/(1+Math.abs(f)/26)*(this.hand ? 1.45 : 1); this.h += yaw*dt;
      const grip = T.grip*(1+U.tyres*.16)*(this.hand ? .2 : 1)*(1-World.rain*.35); const v0 = Math.hypot(f,l), l0 = l; l *= Math.exp(-grip*dt); f += Math.sign(f)*Math.abs(l0-l)*.6; const v1 = Math.hypot(f,l); if (v1 > v0) { f *= v0/v1; l *= v0/v1; }
      this.slip = Math.abs(l); this.roll = lerp(this.roll, clamp(-yaw*f*.004, -.09, .09), .12);
      const s2 = Math.sin(this.h), c2 = Math.cos(this.h);
      // momentum keeps its direction and grip bends it round
      this.vx = s2*f + c2*l; this.vz = c2*f - s2*l; 
      if (yaw && Math.abs(f) > 3) { const a = -yaw*dt*(this.hand ? .8 : .35), ca = Math.cos(a), sa = Math.sin(a), X = this.vx, Z = this.vz; this.vx = X*ca+Z*sa; this.vz = Z*ca-X*sa; }
    } else this.slip = 0;
    this.x += this.vx*dt; this.z += this.vz*dt;
    // height, ramps and jumps
    const g = World.ground(this.x, this.z);
    if (g - this.y > 1.3) { this.x -= this.vx*dt*1.5; this.z -= this.vz*dt*1.5; this.vx *= -.3; this.vz *= -.3; this.crash(12, null); }
    else if (g >= this.y) { if (this.air > .15) this.land(); this.vy = Math.min((g-this.y)/dt, 14); this.y = g; this.air = 0; }
    else { this.vy -= 20*dt; this.y += this.vy*dt; this.air += dt; if (this.y <= g) { if (this.air > .15) this.land(); this.y = g; this.vy = 0; this.air = 0; } }
    const e = 1.2, gf = World.ground(this.x+s*e, this.z+c*e), gb = World.ground(this.x-s*e, this.z-c*e); this.pitch = lerp(this.pitch, this.air > .1 ? clamp(-this.vy*.035,-.3,.3) : -Math.atan2(gf-gb, 2*e), .25);
    this.walls(); if (this.spd > 2.5 && this.y < 1.5) { const n = World.hitProps(this, this.spd); if (n) { this.vx *= 1-n*.03; this.vz *= 1-n*.03; if (me) { Snd.crash(.25); G.shake = .15; } } }
  }
  land() { const v = -this.vy; if (this === G.player.car) { G.landed(this.air, this); Snd.crash(clamp(v/20,0,.6)); G.shake = Math.min(.5, v*.03); if (v > 13) this.damage((v-13)*1.5); } }
  circles() { const o = this.T.L/2-this.T.W/2, s = Math.sin(this.h)*o, c = Math.cos(this.h)*o; return [[this.x+s,this.z+c],[this.x,this.z],[this.x-s,this.z-c]]; }
  walls() {
    const r = this.T.W/2+.05; for (let k = 0; k < 3; k++) { const [cx, cz] = this.circles()[k]; for (const b of World.near(cx, cz)) {
      if (this.y > b.h) continue; const nx = clamp(cx,b.x0,b.x1), nz = clamp(cz,b.z0,b.z1); let dx = cx-nx, dz = cz-nz, d = Math.hypot(dx,dz); if (d >= r) continue; let pen = r-d;
      if (d < 1e-4) { const m = [[cx-b.x0,-1,0],[b.x1-cx,1,0],[cz-b.z0,0,-1],[b.z1-cz,0,1]].sort((a,q) => a[0]-q[0])[0]; dx = m[1]; dz = m[2]; pen = r+m[0]; } else { dx /= d; dz /= d; }
      this.x += dx*pen; this.z += dz*pen; const vn = this.vx*dx+this.vz*dz;
      if (vn < 0) { this.vx -= dx*vn*1.22; this.vz -= dz*vn*1.22; if (k !== 1) { const s = Math.sin(this.h), c = Math.cos(this.h), cr = (dx*c-dz*s)*(k ? -1 : 1); this.h += cr*Math.min(-vn,14)*.006; } if (-vn > 4) this.crash(-vn, null); }
      break; } }
  }
  damage(d) { if (this === G.player.car) d *= 1-G.up.armour*.2; this.hp = Math.max(0, this.hp-d); }
  crash(v, other) { if (v > 6) this.damage((v-6)*(other && other.role === 'cop' ? .7 : 1.25)); if (this === G.player.car) { Snd.crash(clamp(v/22,.1,1)); G.shake = Math.max(G.shake, Math.min(.7, v*.03)); G.sparks(this.x, this.y+.6, this.z, Math.min(14, v)); } }

  sync(dt) {
    const m = this.mesh; m.position.set(this.x, this.y+.02, this.z); m.rotation.set(this.pitch, this.h, this.roll); this.spin += this.fwd*dt/SPEC[this.type].wr;
    if ((this.lodT = (this.lodT||0)-1) < 0) { this.lodT = 20; m.rim.visible = this.type === 'truck' || dist2(this.x,this.z,G.cam.position.x,G.cam.position.z) < 130; }
    m.fl.rotation.set(this.spin, this.st*.5, 0); m.fr.rotation.set(this.spin, this.st*.5, 0); m.rw.rotation.x = this.spin;
    if (m.bl) { const a = this.siren && (G.t*5|0)%2; m.bl.material.color.setRGB(this.siren && a ? 9 : .2,this.siren && a ? .5 : .01,.02); m.br.material.color.setRGB(.02,this.siren && !a ? 1.2 : .03,this.siren && !a ? 10 : .25); }
  }

  // ---------- AI that drives with the same physics as the player ----------
  chase(tx, tz, dt, maxV) {
    const want = Math.atan2(tx-this.x, tz-this.z), d = angDiff(want, this.h), a = Math.abs(d), D = dist2(tx,tz,this.x,this.z);
    if (this.rev > 0) { this.rev -= dt; this.thr = -1; this.steer = -Math.sign(d); this.hand = false; return; }
    this.steer = clamp(d*2.2, -1, 1); const v = this.fwd, lim = a > 1 ? 9 : a > .5 ? 15 : a > .25 ? 24 : maxV; this.thr = v > lim ? -.8 : v > maxV ? 0 : 1; this.hand = a > 1.1 && v > 11;
    if (Math.abs(v) < 1.2) { this.stuck += dt; if (this.stuck > 1.3) { this.rev = rnd(.8,1.4); this.stuck = 0; } } else this.stuck = 0;
  }
  // follow the street grid toward a point, or go straight when there is a clear line
  hunt(tx, tz, dt, maxV) {
    if ((this.seeT = (this.seeT || 0)-dt) < 0) { this.seeT = .25; this.sees = dist2(tx,tz,this.x,this.z) < 95 && World.sight(this.x,this.z,tx,tz); }
    if (this.sees) { this.nd = null; return this.chase(tx, tz, dt, maxV); }
    const N = v => clamp(Math.round((v+HALF)/P),0,8);
    if (!this.nd) this.nd = [N(this.x), N(this.z)];
    if (dist2(node(this.nd[0]), node(this.nd[1]), this.x, this.z) < 13) { let best = null, bd = 1e9; for (const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]) { const i = this.nd[0]+a, j = this.nd[1]+b; if (i<0||j<0||i>8||j>8) continue; const d = Math.abs(node(i)-tx)+Math.abs(node(j)-tz)+rnd(8); if (d < bd) { bd = d; best = [i,j]; } } this.nd = best; }
    this.chase(node(this.nd[0]), node(this.nd[1]), dt, maxV);
  }
}

// ---------- Traffic that keeps to its lane, stops at lights and turns corners ----------
const Traffic = {
  lane(a, b) { // straight from intersection a to b, kept right
    const dx = Math.sign(b[0]-a[0]), dz = Math.sign(b[1]-a[1]), rx = -dz*LANE, rz = dx*LANE, A = [node(a[0]),node(a[1])], B = [node(b[0]),node(b[1])];
    return { dx, dz, rx, rz, x0: A[0]+dx*10+rx, z0: A[1]+dz*10+rz, x1: B[0]-dx*10+rx, z1: B[1]-dz*10+rz, len: P-20 };
  },
  next(c) { if (c.route && c.route.length) return c.route.shift(); const o = []; for (const [i,j] of [[1,0],[-1,0],[0,1],[0,-1]]) { const n = [c.b[0]+i,c.b[1]+j]; if (n[0]<0||n[1]<0||n[0]>8||n[1]>8||(n[0]===c.a[0]&&n[1]===c.a[1])) continue; o.push(n); } return pick(o); },
  start(c, a, b, s = 0) { c.a = a; c.b = b; c.L1 = this.lane(a,b); c.c = this.next(c); c.s = s; c.turn = false; c.v = 8; c.wait = 0; c.ignore = 0; c.done = false; this.pose(c); },
  pose(c) {
    if (!c.turn) { const l = c.L1, k = c.s/l.len; c.x = lerp(l.x0,l.x1,k); c.z = lerp(l.z0,l.z1,k); c.h = Math.atan2(l.dx,l.dz); }
    else { const l = c.L1, m = c.L2, t = clamp(c.s/c.tl,0,1), u = 1-t, st = l.dx === m.dx && l.dz === m.dz, qx = st ? (l.x1+m.x0)/2 : node(c.b[0])+l.rx+m.rx, qz = st ? (l.z1+m.z0)/2 : node(c.b[1])+l.rz+m.rz;
      c.x = u*u*l.x1+2*u*t*qx+t*t*m.x0; c.z = u*u*l.z1+2*u*t*qz+t*t*m.z0; c.h = Math.atan2(2*u*(qx-l.x1)+2*t*(m.x0-qx), 2*u*(qz-l.z1)+2*t*(m.z0-qz)); }
  },
  spawn(c) { // on a street near, but not on top of, the player
    const p = G.player; for (let n = 0; n < 24; n++) { const a = [Math.floor(rnd(9)),Math.floor(rnd(9))], o = [[1,0],[-1,0],[0,1],[0,-1]].map(([i,j]) => [a[0]+i,a[1]+j]).filter(q => q[0]>=0&&q[1]>=0&&q[0]<9&&q[1]<9), b = pick(o), s = rnd(4,38), l = this.lane(a,b), x = l.x0+l.dx*s, z = l.z0+l.dz*s, d = dist2(x,z,p.x,p.z); if (d < (G.t < 1 ? 25 : 85) || d > 210) continue; if (G.cars.some(q => q !== c && q.on && dist2(q.x,q.z,x,z) < 11)) continue; c.role = 'traffic'; c.hp = c.T.hp; c.vx = c.vz = c.vy = c.y = 0; c.route = null; this.start(c,a,b,s); c.show(); c.sync(0); return; }
    if (!c.b) { c.on = false; c.mesh.visible = false; c.role = 'traffic'; c.retry = 1; }
  },
  blocked(c, look) { const s = Math.sin(c.h), k = Math.cos(c.h), t = (x, z, r) => { const dx = x-c.x, dz = z-c.z, f = dx*s+dz*k; return f > 0 && f < look+c.T.L/2+r && Math.abs(dx*k-dz*s) < 1.15+r*.45; };
    for (const o of G.cars) { if (o === c || !o.on || Math.abs(o.x-c.x) > 30 || Math.abs(o.z-c.z) > 30) continue; if (t(o.x,o.z,o.T.L/2)) return true; }
    const p = G.player; return !p.car && t(p.x,p.z,.6); },
  update(c, dt) {
    if (!c.on) { if ((c.retry -= dt) < 0) { c.b = null; this.spawn(c); } return; }
    if (!c.keep && dist2(c.x,c.z,G.player.x,G.player.z) > 235) return this.spawn(c);
    if (c.done) { c.v = 0; c.vx = c.vz = 0; return; }
    let want = c.cruise || (c.turn ? 8 : 13); const look = 3+c.v*.9; c.chk = (c.chk||0)-dt; if (c.chk < 0) { c.chk = .12; c.bl = this.blocked(c, look); }
    if (c.ignore > 0) c.ignore -= dt; else if (c.bl) { want = 0; c.wait += dt; if (c.wait > 6) { c.ignore = 1.6; c.wait = 0; } } else c.wait = Math.max(0,c.wait-dt);
    if (!c.turn && !c.rush && c.L1.len-c.s < 3+c.v*.8 && World.light(c.L1.dx ? 'x' : 'z') !== 2 && c.L1.len-c.s > .3) want = 0;
    c.v += clamp(want-c.v, -20*dt, 7*dt); c.s += c.v*dt;
    if (!c.turn && c.s >= c.L1.len) { if (!c.c) { c.done = true; c.v = 0; c.s = c.L1.len; } else { c.L2 = this.lane(c.b,c.c); c.s -= c.L1.len; c.turn = true; c.tl = c.L1.dx === c.L2.dx && c.L1.dz === c.L2.dz ? 20 : (c.L1.dx*c.L2.rx+c.L1.dz*c.L2.rz) > 0 ? 20 : 12.5; } }
    else if (c.turn && c.s >= c.tl) { c.s -= c.tl; c.turn = false; c.a = c.b; c.b = c.c; c.L1 = c.L2; c.c = c.route ? (c.route.length ? c.route.shift() : null) : this.next(c); }
    this.pose(c); c.vx = Math.sin(c.h)*c.v; c.vz = Math.cos(c.h)*c.v; c.y = 0; c.pitch = c.roll = 0;
  }
};

// ---------- Car against car ----------
function collideCars() {
  const A = G.cars; for (let i = 0; i < A.length; i++) { const a = A[i]; if (!a.on) continue; for (let j = i+1; j < A.length; j++) { const b = A[j]; if (!b.on) continue;
    const ra = a.role === 'traffic', rb = b.role === 'traffic'; if ((ra && rb) || (a.role === 'parked' && b.role === 'parked') || (ra && b.role === 'parked') || (rb && a.role === 'parked')) continue;
    if (Math.abs(a.x-b.x) > 8 || Math.abs(a.z-b.z) > 8 || Math.abs(a.y-b.y) > 1.5) continue;
    let best = null; for (const p of a.circles()) for (const q of b.circles()) { const d = dist2(p[0],p[1],q[0],q[1]), pen = a.T.W/2+b.T.W/2-d; if (pen > 0 && (!best || pen > best[0])) best = [pen,(p[0]-q[0])/(d||1),(p[1]-q[1])/(d||1)]; }
    if (!best) continue; const [pen, nx, nz] = best, ma = a.T.mass, mb = b.T.mass, vn = (a.vx-b.vx)*nx+(a.vz-b.vz)*nz, hit = -vn, soft = hit < 3.5;
    const fa = ra && (soft || a.target) ? 0 : 1, fb = rb && (soft || b.target) ? 0 : 1, wa = fa/ma, wb = fb/mb, w = (wa+wb) || 1;
    a.x += nx*pen*wa/w; a.z += nz*pen*wa/w; b.x -= nx*pen*wb/w; b.z -= nz*pen*wb/w;
    if (vn < 0) { const imp = -vn*1.25/w; a.vx += nx*imp*wa; a.vz += nz*imp*wa; b.vx -= nx*imp*wb; b.vz -= nz*imp*wb;
      if (hit > 3.5) { a.crash(hit*mb/(ma+mb)*1.3, b); b.crash(hit*ma/(ma+mb)*1.3, a); const spinA = rnd(-.05,.05)*Math.min(hit,10)*.4;
        for (const [q, o, r] of [[a,b,ra],[b,a,rb]]) { if (q.role === 'parked' || (r && !q.target)) { q.role = 'loose'; q.looseT = 6; q.h += spinA; q.thr = 0; q.steer = 0; } }
        const me = G.player.car; if (me && (a === me || b === me)) G.rammed(a === me ? b : a, hit); } }
  } }
}
