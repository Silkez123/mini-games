// Story missions, the taxi side job and the small engine that runs them.
'use strict';
const E = (i, j, ax, off = 5) => ax === 'x' ? [node(i)+32, node(j)+off] : [node(i)+off, node(j)+32];
const DEZ = [110,49], MAGS = [node(7)+5, node(2)+32], SHOP = [84,47], PIER = [281,160];

const STORY = [
  { who: 'Dez', at: DEZ, title: 'First run', pay: 250, steps: [
    { say: [['Dez','You the new courier? Good. My last one took a job inland.'],['Dez','The green van is yours for today. Three stops, and people notice when we are late.']] },
    { get: 'van', at: [70,57,Math.PI/2], color: '#1f4f4a', text: 'Get in the green van' },
    { go: E(3,2,'x'), text: 'Drop the first parcel in the Lantern District', time: 75 }, { go: E(1,4,'z'), text: 'Second stop: Larkspur Hill', time: 60 }, { go: E(2,7,'x'), text: 'Last one: Civic Row', time: 60 },
    { say: [['Dez','On time and in one piece. That puts you ahead of everybody else I employ.']] }] },
  { who: 'Dez', at: DEZ, title: 'Fragile', pay: 400, steps: [
    { say: [['Dez','This one is a wedding cake. Four tiers. The bride is my cousin.'],['Dez','Drive like there is a cake in the van, because there is.']] },
    { get: 'van', at: [70,57,Math.PI/2], color: '#e6e6e2', text: 'Get in the white van' },
    { go: E(6,7,'z',-5), text: 'Take the cake to the Pier Fair without crashing', time: 80, fragile: 22 },
    { say: [['Dez','She cried. Good crying. Listen, Mags at the East Docks is asking for you.']] }] },
  { who: 'Mags', at: MAGS, title: 'What Kestrel took', pay: 700, steps: [
    { say: [['Mags','Kestrel Freight has my late husband\'s boat engine in one of their trucks. They call it storage fees.'],['Mags','The truck is parked at the Works. The police will side with Kestrel, so be quick.']] },
    { get: 'truck', at: [node(7)-5, node(4)+34, Math.PI], color: '#8f2a1e', text: 'Take the Kestrel truck at the Works' }, { heat: 1 }, { lose: true, text: 'Lose the police' },
    { go: MAGS, text: 'Bring the engine to Mags', r: 7 }, { say: [['Mags','Hear that? That is thirty years of Sundays. Thank you, dear.']] }] },
  { who: 'Mags', at: MAGS, title: 'A quiet follow', pay: 800, steps: [
    { say: [['Mags','Voss runs Kestrel. Every evening he drives somewhere and comes back with signed papers.'],['Mags','Stay close enough to see him, far enough that he does not see you.']] },
    { get: 'sedan', at: [node(7)+5.4, node(2)+44, Math.PI], color: '#4a5a68', loan: true, text: 'Take Mags\'s car' },
    { tail: { type: 'sport', color: '#101417', a: [6,2], b: [5,2], route: [[4,2],[4,3],[4,4],[3,4],[2,4],[2,5],[2,6],[3,6],[4,6],[5,6],[6,6],[6,7],[7,7]] }, text: 'Follow Voss. Stay between 12 and 80 metres' },
    { say: [['Voss','Sign the ferry lease and the whole waterfront is ours by Friday.'],['Mags','The ferry? He wants to close the ferry. Go and see Dez.']] }] },
  { who: 'Dez', at: DEZ, title: 'The harbor loop', pay: 1200, steps: [
    { say: [['Dez','Kestrel drivers race the harbor loop for money. Win, and they will talk to you.'],['Dez','Borrow the Vantari. Bring it back the same shape.']] },
    { get: 'sport', at: [70,57,Math.PI/2], color: '#d9981e', text: 'Get in the yellow Vantari' }, { go: E(5,8,'x',-3), text: 'Drive to the start line on Sandpiper Strip', r: 7 },
    { race: [[7,8],[7,6],[8,6],[8,3],[6,3],[6,1],[3,1],[3,3],[1,3],[1,6],[3,6],[3,8],[5,8]], text: 'Win the harbor loop' },
    { say: [['Dez','They were laughing before the flag. Nobody is laughing now.'],['Dez','One of them told me when the lease papers move. Three trucks, tonight.']] }] },
  { who: 'Dez', at: DEZ, title: 'Three trucks', pay: 1500, steps: [
    { say: [['Dez','The papers are split between three Kestrel trucks. Stop all three.'],['Dez','They are heavy. Hit them from the side, and hit them fast.']] },
    { get: 'muscle', at: [70,57,Math.PI/2], color: '#7d1f1c', loan: true, text: 'Take the red Bravado' },
    { ram: 3, text: 'Ram the Kestrel trucks until they stop' }, { lose: true, text: 'Lose the police' },
    { say: [['Dez','That is every page except the one with his signature. You know where that is.']] }] },
  { who: 'Mags', at: MAGS, title: 'Last ferry', pay: 5000, steps: [
    { say: [['Mags','Voss keeps the signed lease in the Civic Row safe. Dez knows the caretaker. The door will be open.'],['Mags','The council is on the eight o\'clock ferry. Put it in their hands before she sails.']] },
    { get: 'sport', at: [node(7)+5.4, node(2)+44, Math.PI], color: '#1f4a66', loan: true, text: 'Take the Vantari. Mags borrowed it' },
    { go: [-32,117], text: 'Collect the lease from Civic Row', r: 6 }, { heat: 4 }, { say: [['Voss','Whoever is in that car, every officer in Port Marlow is now looking for you.']] },
    { go: PIER, text: 'Reach the ferry before it sails', time: 100, r: 9 }, { heat: 0 },
    { say: [['Mags','They read it out loud on the top deck. You could hear the cheering from the docks.'],['Dez','Kestrel is finished. The ferry stays. Take the rest of the week off. Actually, take Tuesday.']] }, { end: true }] }
];

const Mission = {
  cur: null, extras: [],
  car(type, color, role) { const c = new Car(type, color, role); c.temp = true; c.keep = true; G.cars.push(c); this.extras.push(c); return c; },
  next() { return G.save.done < STORY.length ? STORY[G.save.done] : null; },
  start(def) { this.cur = { def, i: -1, car: null }; G.toast(def.title, def.who); Snd.jingle('go'); this.advance(); },
  advance() { const m = this.cur; m.i++; m.s = m.def.steps[m.i]; m.t = 0; if (!m.s) return this.win(); const s = m.s;
    if (s.say) { G.say(s.say); return this.advance(); }
    if (s.heat !== undefined) { G.heat = s.heat; G.hide = 0; if (!s.heat) G.calm(); return this.advance(); }
    if (s.get) { m.car = this.car(s.get, s.color, 'parked'); G.clear(s.at[0], s.at[1], 14, m.car); m.car.place(...s.at); }
    if (s.time) m.left = s.time; if (s.fragile) m.hp0 = m.car.hp;
    if (s.tail) { const a = s.tail, c = m.mark = this.car(a.type, a.color, 'traffic'); c.route = a.route.map(q => q.slice()); c.cruise = 12; c.rush = true; Traffic.start(c, a.a, a.b, 6); m.far = 0; }
    if (s.ram) { m.trucks = [[[3,3],[4,3]],[[6,5],[6,4]],[[2,6],[1,6]]].map(([a,b]) => { const c = this.car('truck','#8f2a1e','traffic'); c.target = true; c.hp = 85; c.cruise = 13; c.rush = true; Traffic.start(c,a,b,8); return c; }); }
    if (s.race) this.setRace(s);
    if (s.end) { G.save.finished = true; G.ending(); return this.advance(); } },
  setRace(s) { const m = this.cur; m.cp = 0; m.count = 3.99; const [sx, sz] = E(5,8,'x',0); G.clear(sx,sz,26,G.player.car); const pc = G.player.car; if (pc) pc.place(sx-6,sz-LANE,Math.PI/2);
    m.rivals = ['#8a1f18','#1f4a66','#e6e6e2'].map((c, k) => { const r = this.car(k ? 'muscle' : 'sport', c, 'rival'); r.place(sx-6+(k ? -8 : 0)+(k===2?-8:0), sz+(k%2 ? -LANE : LANE), Math.PI/2); r.cp = 0; r.cap = [.8,.84,.76][k]; r.lap = 0; return r; }); },
  cpPos(k) { const q = this.cur.s.race[k]; return [node(q[0]),node(q[1])]; },
  update(dt) {
    const m = this.cur, p = G.player; for (let i = this.extras.length-1; i >= 0; i--) { const c = this.extras[i]; if (!m && c !== p.car && dist2(c.x,c.z,p.x,p.z) > 110) { c.hide(); G.scene.remove(c.mesh); G.cars.splice(G.cars.indexOf(c),1); this.extras.splice(i,1); } }
    if (!m) return; const s = m.s; m.t += dt;
    if (m.car && m.car.hp <= 0) return this.fail('The vehicle is wrecked');
    if (s.time) { m.left -= dt; if (m.left <= 0) return this.fail('Out of time'); if (m.left < 10 && Math.ceil(m.left) !== m.beep) { m.beep = Math.ceil(m.left); Snd.jingle('beep'); } }
    if (s.fragile && m.hp0-m.car.hp > s.fragile) return this.fail('The cake is on the ceiling');
    if (s.get && p.car === m.car) { if (s.loan) m.car = null; return this.advance(); }
    if (s.go) { m.away = m.car && p.car !== m.car; if (!m.away && dist2(p.x,p.z,s.go[0],s.go[1]) < (s.r||5) && (!p.car || p.car.spd < 7)) { Snd.jingle('cash'); return this.advance(); } }
    if (s.lose && G.heat < 1) { G.calm(); return this.advance(); }
    if (s.tail) { const c = m.mark, d = dist2(p.x,p.z,c.x,c.z); if (c.done) return this.advance(); m.gap = d; if (m.t > 12) { m.far = d > 80 ? m.far+dt : d < 12 ? m.far+dt*1.4 : Math.max(0,m.far-dt); if (m.far > 5) return this.fail(d > 80 ? 'Voss got away' : 'Voss spotted you'); } if (c.role === 'loose') return this.fail('Voss spotted you'); }
    if (s.ram) { for (const c of m.trucks) if (!c.dead && c.hp <= 0) { c.dead = true; c.target = false; c.role = 'loose'; c.looseT = 1e9; G.heat = clamp(G.heat+.5,1.2,2.9); G.toast('Truck stopped',''); Snd.jingle('cash'); } if (m.trucks.every(c => c.dead)) return this.advance(); }
    if (s.race) { if (m.count > 0) { const b = Math.ceil(m.count); m.count -= dt; if (Math.ceil(m.count) !== b) { Snd.jingle(m.count > 0 ? 'beep' : 'go'); } if (p.car) { p.car.vx = p.car.vz = 0; } for (const r of m.rivals) { r.vx = r.vz = 0; r.thr = 0; } return; }
      const n = s.race.length; for (const r of m.rivals) { if (r.fin) { r.thr = -.4; if (r.fwd < 1) r.thr = 0; continue; } const [x, z] = this.cpPos(r.cp); if (dist2(r.x,r.z,x,z) < 13) { if (++r.cp >= n) { r.fin = true; m.lost = (m.lost||0)+1; } } else { const nx = this.cpPos(Math.min(n-1,r.cp+1)), d = dist2(r.x,r.z,x,z), turn = Math.abs(angDiff(Math.atan2(nx[0]-x,nx[1]-z),Math.atan2(x-r.x,z-r.z))) > .6; const gap = r.cp-m.cp; r.cap = clamp(.84-gap*.05,.66,.95); r.chase(x,z,dt,turn && d < 50 ? Math.max(12,d*.55) : 40); } }
      const [x, z] = this.cpPos(m.cp); if (dist2(p.x,p.z,x,z) < 13) { m.cp++; Snd.jingle('go'); if (m.cp >= n) { if (m.lost) return this.fail('You finished '+['','2nd','3rd','4th'][m.lost]); for (const r of m.rivals) r.role = 'loose', r.looseT = 1e9, r.thr = 0; return this.advance(); } }
      const dd = (k, a, b) => k*1000-dist2(a,b,...this.cpPos(Math.min(k,n-1))); m.pos = 1+m.rivals.filter(r => r.fin || dd(r.cp,r.x,r.z) > dd(m.cp,p.x,p.z)).length; }
  },
  goal() { const m = this.cur, p = G.player; if (!m) return null; const s = m.s; if (s.get || m.away) return { x: m.car.x, z: m.car.z, car: true }; if (s.go) return { x: s.go[0], z: s.go[1], r: s.r||5 }; if (s.tail) return { x: m.mark.x, z: m.mark.z, car: true }; if (s.ram) { const t = m.trucks.filter(c => !c.dead).sort((a,b) => dist2(a.x,a.z,p.x,p.z)-dist2(b.x,b.z,p.x,p.z))[0]; return t && { x: t.x, z: t.z, car: true }; } if (s.race) { const [x,z] = this.cpPos(Math.min(m.cp,s.race.length-1)); return { x, z, r: 9, tall: true }; } return null; },
  text() { const m = this.cur; if (!m) return ''; const s = m.s; let t = m.away ? 'Get back in the vehicle' : s.text; if (s.time) t += '  '+Math.floor(m.left/60)+':'+String(Math.floor(m.left%60)).padStart(2,'0'); if (s.tail) t = m.far > .5 ? (m.gap > 80 ? 'Too far. Catch up' : 'Too close. Back off') : `${s.text} (now ${Math.round(m.gap||0)} m)`; if (s.ram) { const g = m.trucks.filter(c => !c.dead); t += ` (${3-g.length} of 3)`; } if (s.race) t = m.count > 0 ? `Starting in ${Math.ceil(m.count)}` : `Checkpoint ${Math.min(m.cp+1,s.race.length)} of ${s.race.length}, position ${m.pos||1} of 4`; if (s.fragile) t += `  Cake ${Math.max(0,Math.round(100-(m.hp0-m.car.hp)/s.fragile*100))}%`; return t; },
  release() { for (const c of this.extras) { c.keep = false; c.target = false; if (c !== G.player.car) { c.role = 'loose'; c.looseT = 1e9; c.thr = 0; c.cap = 0; } c.cap = c === G.player.car ? 1 : c.cap; } this.cur = null; },
  win() { const d = this.cur.def; this.release(); G.pay(d.pay); G.save.done++; G.toast('Job done', '+$'+d.pay); Snd.jingle('win'); G.store(); },
  fail(why) { const d = this.cur.def; this.release(); G.subs.length = 0; G.failed(why, d); Snd.jingle('fail'); }
};

const Cab = {
  on: false, streak: 0,
  toggle() { const c = G.player.car; if (this.on) { this.on = false; this.streak = 0; return G.toast('Off duty',''); } if (!c || c.type !== 'taxi') return G.toast('You need a taxi for that',''); if (Mission.cur) return G.toast('Finish this job first',''); this.on = true; this.streak = 0; G.toast('On duty','Pick up fares'); this.pick(); },
  spot(far) { const p = G.player; let q, n = 0; do { q = E(Math.floor(rnd(8)),Math.floor(rnd(8)),Math.random()<.5?'x':'z'); n++; } while (n < 60 && (dist2(q[0],q[1],p.x,p.z) < (far?150:50) || dist2(q[0],q[1],p.x,p.z) > (far?380:150))); return q; },
  pick() { this.has = false; this.at = this.spot(false); this.left = 60; const n = G.fare; n.on = true; n.shirt = pick(People.SHIRT); n.skin = pick(People.SKIN); n.hair = pick(People.HAIR); People.tint(n); n.x = this.at[0]+2.8; n.z = this.at[1]+2.8; n.pose = 'wave'; },
  update(dt) { if (!this.on) { G.fare.on = false; return; } const c = G.player.car, p = G.player; if (!c || c.type !== 'taxi') { this.on = false; G.toast('Off duty','You left the cab'); return; } this.left -= dt; G.fare.h = Math.atan2(p.x-G.fare.x,p.z-G.fare.z); if (this.left <= 0) { this.on = false; G.toast('The fare gave up',''); Snd.jingle('fail'); return; }
    if (dist2(p.x,p.z,...this.at) < 5.5 && c.spd < 3) { if (!this.has) { this.has = true; G.fare.on = false; const from = this.at; this.at = this.spot(true); this.dist = Math.abs(from[0]-this.at[0])+Math.abs(from[1]-this.at[1]); this.left = 14+this.dist/9; Snd.jingle('go'); G.say([['Passenger', pick(['Quick as you can, please.','I am so late.','Take the scenic way. Actually, do not.','Do you know the noodle place? Near there.','My ferry leaves in ten minutes.'])]]); } else { this.streak++; const pay = Math.round(30+this.dist*.22+this.left*2+this.streak*15); G.pay(pay); G.toast('Fare paid','+$'+pay); Snd.jingle('cash'); this.pick(); } } },
  text() { return this.on ? `${this.has ? 'Take the passenger to the marker' : 'Pick up the fare'}  0:${String(Math.floor(this.left)).padStart(2,'0')}`.replace(/0:(\d{3,}|[6-9]\d)/, (_, s) => `${Math.floor(s/60)}:${String(s%60).padStart(2,'0')}`) : ''; }
};
