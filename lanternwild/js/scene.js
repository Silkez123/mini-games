// Pictures and scenery. Everything is measured in game units; B is how many picture pixels make one unit.
'use strict';
const B = 3, TH = ['green','high','snow','ash','cave'];
const Scene = {
  im: {}, ready: false, pats: {},
  load() { return this.wait || (this.wait = Promise.all([...TH.flatMap(t => ['ground_','tall_','flower_','tree_','boulder_','water_',...(t === 'cave' ? [] : ['path_'])].map(k => k+t)),'people','lamp','sign','beacon',...['lodge','shop','hall','home','elder'].map(k => 'house_'+k)].map(n => new Promise(ok => { const i = new Image(); i.onload = i.onerror = ok; i.src = 'art/'+n+'.webp'; this.im[n] = i; }))).then(() => { this.ready = true; })); },
  pat(g, n) { return this.pats[n] || (this.pats[n] = g.createPattern(this.im[n],'repeat')); },
  // soft-edged blobs: one rounded square per tile, grown a little so that neighbours melt together
  blob(g, list, grow, r) { const S1 = new Set(list.map(p => p[0]+','+p[1])), has = (x, y) => S1.has(x+','+y); g.beginPath(); for (const [x,y] of list) { g.roundRect((x-grow)*B,(y-grow)*B,(16+grow*2)*B,(16+grow*2)*B,r*B); if (has(x+16,y)) g.rect((x+8)*B,(y-grow)*B,16*B,(16+grow*2)*B); if (has(x,y+16)) g.rect((x-grow)*B,(y+8)*B,(16+grow*2)*B,16*B); if (has(x+16,y) && has(x,y+16) && has(x+16,y+16)) g.rect((x+8)*B,(y+8)*B,16*B,16*B); } },
  shadow(g, x, y, rx, ry, o = .24) { g.fillStyle = `rgba(30,20,50,${o})`; g.beginPath(); g.ellipse(x*B,y*B,rx*B,ry*B,0,0,7); g.fill(); },
  // a picture standing on the ground at x (middle), y (feet). Whatever rises above the tile row is also drawn over people behind it.
  stand(g, o, im, x, y, w, top) { const h = w*im.naturalHeight/im.naturalWidth; g.drawImage(im,(x-w/2)*B,(y-h)*B,w*B,h*B); if (top !== undefined && y-h < top) { o.save(); o.beginPath(); o.rect((x-w/2-1)*B,(y-h-1)*B,(w+2)*B,(top-y+h+1)*B); o.clip(); o.drawImage(im,(x-w/2)*B,(y-h)*B,w*B,h*B); o.restore(); } },
  build(a) {
    if (!this.ready) return; const mk = () => { const c = document.createElement('canvas'); c.width = a.w*16*B; c.height = a.h*16*B; return c; }; for (const q of Object.values(AREAS)) if (q !== a) q.cv = q.ov = null; const cv = mk(), ov = mk(), g = cv.getContext('2d'), o = ov.getContext('2d'); a.cv = cv; a.ov = ov; if (a.inside) return this.room(a,g,o);
    const t = a.theme, I = this.im, m = (x, y) => (a.t[y]||[])[x], R = (x, y, k) => Art.rnd(x,y,k), all = s => { const l = []; for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) if (s.includes(m(x,y))) l.push([x*16,y*16]); return l; };
    g.fillStyle = this.pat(g,'ground_'+t); g.fillRect(0,0,cv.width,cv.height);
    const edge = { green:['rgba(88,120,44,.45)','#e9c98f'], high:['rgba(104,110,48,.42)','#e4c48c'], snow:['rgba(126,140,170,.4)','#d2d6e2'], ash:['rgba(74,48,48,.4)','#c79a80'], cave:['rgba(20,12,34,.4)','#6c5a78'] }[t];
    if (t !== 'cave') { const p = all('#D'); this.blob(g,p,2.2,7); g.fillStyle = edge[0]; g.fill(); this.blob(g,p,1,6); g.fillStyle = this.pat(g,'path_'+t); g.fill(); for (const [x,y] of p) if (R(x,y,3) > .72) { g.fillStyle = edge[0]; g.globalAlpha = .35; g.beginPath(); g.ellipse((x+3+R(x,y,4)*10)*B,(y+3+R(x,y,5)*10)*B,1.2*B,.8*B,0,0,7); g.fill(); g.globalAlpha = 1; } }
    const w = all('~'); if (w.length) { this.blob(g,w,2.4,8); g.fillStyle = edge[0]; g.fill(); this.blob(g,w,1.4,7.4); g.fillStyle = edge[1]; g.fill(); g.save(); this.blob(g,w,-.4,6); g.fillStyle = this.pat(g,'water_'+t); g.fill(); g.restore(); }
    // big rock: a flat top with a face wherever it meets the floor
    if (a.fill === 'r') { const r = all('r'), face = { cave:['#2c2340','#3d3154'], high:['#6d6158','#857769'] }[t], solid = (x, y) => m(x,y) === undefined || 'rHE'.includes(m(x,y)); for (const [x,y] of r) if (!solid(x/16,y/16+1)) this.shadow(g,x+8,y+17,10,3.4,.3); this.blob(g,r,1.4,5); g.fillStyle = face[0]; g.fill();
      for (const [x,y] of r) if (!solid(x/16,y/16+1)) for (let k = 0; k < 3; k++) { g.fillStyle = face[1]; g.beginPath(); g.roundRect((x+k*5.4+R(x,y,k)*1.2)*B,(y+8.5)*B,4.2*B,(6+R(x,y,k+4)*2)*B,1.8*B); g.fill(); }
      g.save(); g.beginPath(); for (const [x,y] of r) { const d = solid(x/16,y/16+1); g.roundRect((x-1.4)*B,(y-1.4)*B,18.8*B,(d ? 18.8 : 10.6)*B,4.6*B); if (d && solid(x/16+1,y/16) && m(x/16+1,y/16) === 'r') g.rect((x+8)*B,y*B,16*B,(solid(x/16+1,y/16+1) ? 16 : 8)*B); } g.clip(); g.fillStyle = this.pat(g,'ground_'+t); g.fillRect(0,0,cv.width,cv.height); g.fillStyle = t === 'cave' ? 'rgba(34,22,58,.52)' : 'rgba(112,98,88,.72)'; g.fillRect(0,0,cv.width,cv.height); g.restore();
      for (const [x,y] of r) if (R(x,y,8) > .86 && solid(x/16,y/16+1)) this.stand(g,o,I['boulder_'+t],x+8,y+13,11+R(x,y,9)*5); }
    for (const [x,y] of all(',o')) if (m(x/16,y/16) === ',') g.drawImage(I['flower_'+t],(x+1+R(x,y,1)*3)*B,(y+1+R(x,y,2)*3)*B,12*B,12*B*I['flower_'+t].naturalHeight/I['flower_'+t].naturalWidth);
    for (const [x,y] of all('w')) { g.globalAlpha = .28; g.fillStyle = { green:'#4c8a2c', high:'#8a8a34', snow:'#a8c4dc', ash:'#8c3c28', cave:'#3c5a7c' }[t]; g.beginPath(); g.roundRect((x-1)*B,(y-1)*B,18*B,18*B,5*B); g.fill(); g.globalAlpha = 1; } for (const [x,y] of all('w')) this.tuft(g,t,x,y);
    for (let y = 0; y < a.h; y++) { for (const h of a.houses) if (h.y+h.h-1 === y) this.house(g,o,h); for (let x = 0; x < a.w; x++) { const c = m(x,y), X = x*16+8, Y = y*16;
      if (c === 'T') { this.shadow(g,X,Y+14.4,7.6,2.6); this.stand(g,o,I['tree_'+t],X+(R(x,y,1)-.5)*3,Y+16,20+R(x,y,2)*2.4,y && !SOLID.includes(m(x,y-1)) ? Y : undefined); }
      if (c === 'o' || (c === 'r' && a.fill !== 'r')) { this.shadow(g,X,Y+13.4,7.4,2.6); this.stand(g,o,I['boulder_'+t],X+(R(x,y,1)-.5)*2,Y+15,c === 'o' ? 14 : 18+R(x,y,2)*2,Y); }
      if (c === '*') { this.shadow(g,X,Y+14,5,2); this.stand(g,o,I.lamp,X,Y+15.4,14,Y); } if (c === 'i') { this.shadow(g,X,Y+14,6,2); this.stand(g,o,I.sign,X,Y+15,16,Y); } if (c === 'H') { this.shadow(g,X,Y+14,8,3); this.stand(g,o,I.beacon,X,Y+16,a.id === 'summit' ? 24 : 15,Y); }
      if (c === 'E') { g.fillStyle = t === 'cave' ? '#4a3d62' : '#857769'; g.beginPath(); g.roundRect((X-11)*B,(Y-9)*B,22*B,25*B,[9*B,9*B,2*B,2*B]); g.fill(); g.fillStyle = '#140d20'; g.beginPath(); g.roundRect((X-7)*B,(Y-4)*B,14*B,20*B,[7*B,7*B,0,0]); g.fill(); } } }
  },
  tuft(g, t, x, y) { g.drawImage(this.im['tall_'+t],(x-1.4)*B,(y-2.4)*B,18.8*B,18.8*B); },
  house(g, o, h) { const im = this.im['house_'+h.kind], W = h.w*16+7, x = h.x*16+h.w*8+(h.w > 4 ? -1 : -.4), y = (h.y+h.h)*16; this.shadow(g,x,y-1,W/2,4,.22); this.stand(g,o,im,x,y,W,h.y*16); },
  room(a, g, o) {
    const m = (x, y) => (a.t[y]||[])[x], q = (x, y, w, h, c, r = 0) => { g.fillStyle = c; g.beginPath(); g.roundRect(x*B,y*B,w*B,h*B,r*B); g.fill(); }, lg = (y, h, a1, b1) => { const l = g.createLinearGradient(0,y*B,0,(y+h)*B); l.addColorStop(0,a1); l.addColorStop(1,b1); return l; }, W = a.w*16, H = a.h*16;
    q(0,0,W,H,'#d9ab74'); for (let y = 0; y < H; y += 8) { q(0,y,W,7.4,lg(y,8,'#e0b57f','#cf9d66')); for (let x = (y%16 ? 22 : 4)+Art.rnd(y,1)*8; x < W; x += 44) q(x,y,.6,7.4,'rgba(96,58,30,.45)'); } const rug = a.id.startsWith('hall') ? ['#6c5290','#8a70b0'] : ['#b8583c','#d88a5c'];
    if (a.id.startsWith('hall')) { q(W/2-17,40,34,H-56,rug[0],3); q(W/2-15,42,30,H-60,rug[1],2.4); q(W/2-13,44,26,H-64,rug[0],2); } else if (!a.id.startsWith('shop')) { g.fillStyle = 'rgba(120,64,44,.28)'; g.beginPath(); g.ellipse(W/2*B,(H/2+14)*B,34*B,20*B,0,0,7); g.fill(); }
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const c = m(x,y), X = x*16, Y = y*16;
      if (c === 'x') { const u = m(x,y+1); if (u !== 'x' && u !== undefined) { q(X,Y-8,16.2,24,lg(Y-8,24,'#f7ead0','#e6d0a8')); q(X,Y+10,16.2,6,lg(Y+10,6,'#b0784c','#8a5836')); q(X,Y+9.4,16.2,1,'#c89060'); if (x%3 === 1 && a.w < 10) { q(X+2.5,Y-4,11,10,'#8a5836',1.6); q(X+3.7,Y-2.8,8.6,7.6,lg(Y-3,8,'#bfe4f4','#eaf6e4'),1); q(X+7.6,Y-3,.9,8,'#8a5836'); } } else q(X,Y,16.2,16.2,'#4c3448'); }
      if (c === 'n' && y === a.h-1) { q(X+1,Y+1,14,14,'#a8483c',2); q(X+2.6,Y+2.6,10.8,10.8,'#c8705a',1.4); q(X+4.2,Y+4.2,7.6,7.6,'#a8483c',1); } }
    for (let y = 0; y < a.h; y++) for (let x = 0; x < a.w; x++) { const c = m(x,y), X = x*16, Y = y*16;
      if (c === 'k') { const l = m(x-1,y) !== 'k', r = m(x+1,y) !== 'k'; q(X-(l ? .5 : 0),Y+4,16+(l ? .5 : 0)+(r ? .5 : .2),11,lg(Y+4,11,'#9a6440','#74462c'),0); q(X-(l ? 1.4 : 0),Y-1,16+(l ? 1.4 : 0)+(r ? 1.4 : .2),7,lg(Y-1,7,'#e6b67a','#cc9458'),[l ? 2 : 0,r ? 2 : 0,r ? 1.4 : 0,l ? 1.4 : 0].reduce((p, v) => Math.max(p,v),0) && 0); if (Art.rnd(x,y,2) > .6) { q(X+5,Y-4,5,6,'#5f9fb4',1.6); q(X+6,Y-5.4,3,2,'#e6d0a8',.8); } }
      if (c === 'h') { q(X+.4,Y-10,15.4,25,lg(Y-10,25,'#8a5836','#6a4028'),1.6); for (let j = 0; j < 3; j++) { q(X+1.8,Y-8.4+j*7.4,12.6,6.4,'#4a2c22',.8); for (let i = 0; i < 5; i++) { const hh = 4.2+Art.rnd(x*5+i,j,4)*1.6; q(X+2.4+i*2.36,Y-2.2+j*7.4-hh,2,hh,['#d06a50','#6fa862','#4f9ab0','#e2b45a','#9c7cc0','#efe0c0'][(i*3+j*2+x*5)%6],.5); } } o.drawImage(g.canvas,X*B,(Y-10)*B,16*B,10*B,X*B,(Y-10)*B,16*B,10*B); }
      if (c === 't') { this.shadow(g,X+8,Y+14,8,2.4); const l = m(x-1,y) !== 't', r = m(x+1,y) !== 't'; if (l) q(X+2,Y+9,2.6,6,'#7a4a2e',1); if (r) q(X+11.4,Y+9,2.6,6,'#7a4a2e',1); q(X+(l ? .6 : 0),Y+7,16-(l ? .6 : 0)-(r ? .6 : -.2),4,'#a06a42',1); q(X+(l ? .6 : 0),Y+1,16-(l ? .6 : 0)-(r ? .6 : -.2),8,lg(Y+1,8,'#ecc08a','#d59f66'),l && r ? 2 : 0); if (l) { q(X+6,Y+1.4,5,4.4,'#f8f2e4',1.6); q(X+6.8,Y+1.8,3.4,1.6,'#c98a50',.8); } }
      if (c === 'b') { this.shadow(g,X+8,Y+15,8,2); q(X+.6,Y-3,14.8,18.6,'#8a5836',2.4); q(X+1.8,Y-1,12.4,6.4,lg(Y-1,6,'#ffffff','#ece4d6'),2.4); q(X+1.6,Y+4,12.8,10.6,lg(Y+4,11,'#d8705a','#b84f42'),2); q(X+1.6,Y+4,12.8,2.6,'#f2b8a0',1.2); }
      if (c === 'v') { this.shadow(g,X+8,Y+14,6,2); q(X+4.4,Y+7.6,7.2,7,lg(Y+7,7,'#d88a5c','#b4633c'),1.6); q(X+3.8,Y+6.8,8.4,2.4,'#e8a070',1); for (const [i,j,s,k] of [[4,3,4,'#4f8f56'],[12,3,4,'#4f8f56'],[8,1,5,'#64a868'],[6,-2.4,3.4,'#7cc07c'],[10.4,-2,3.2,'#7cc07c'],[8,-5,2.8,'#98d490']]) { g.fillStyle = k; g.beginPath(); g.ellipse((X+i)*B,(Y+j)*B,s*.9*B,s*B,0,0,7); g.fill(); } o.drawImage(g.canvas,X*B,(Y-9)*B,16*B,9*B,X*B,(Y-9)*B,16*B,9*B); }
      if (c === 'H') { this.shadow(g,X+8,Y+14,7,2.6); this.stand(g,o,this.im.beacon,X+8,Y+15.4,14,Y); } }
  },
  // f: 0 standing, 1 and 2 walking
  man(g, look, dir, f, x, y, h) { const r = ART.people[look], im = this.im.people; if (!this.ready || r === undefined) return; const c = dir === 'up' ? 3+f : dir === 'down' ? f : [7,6,8][f], w = h*72/88; g.save(); g.translate(x,y); if (dir === 'right') g.scale(-1,1); g.drawImage(im,c*72,r*88,72,88,-w/2,-h,w,h); g.restore(); }
};
// ---------- Creature pictures ----------
const Pic = {
  c: {}, src: id => `art/c/${String(id).padStart(3,'0')}.webp`, get(id) { if (this.c[id]) return this.c[id]; const im = new Image(); im.decoding = 'async'; im.src = this.src(id); return this.c[id] = im; },
  need(ids) { return Promise.race([Promise.all(ids.map(i => this.get(i).decode().catch(() => {}))),new Promise(r => setTimeout(r,2500))]); }, tag: (id, cls = '') => `<img src="${Pic.src(id)}" class="${cls}" alt="" loading="lazy" draggable="false">`,
  // feet at x, y; k scales the creature's own size
  draw(g, id, x, y, k = 1, flip) { const im = this.get(id); if (!im.complete || !im.naturalWidth) return; const [w,h,s] = ART.size[id], q = s*k/Math.max(w,h); g.save(); g.translate(x,y); if (flip) g.scale(-1,1); g.drawImage(im,-w*q/2,-h*q,w*q,h*q); g.restore(); }
};
