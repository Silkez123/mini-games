// Pixel art, drawn by code. Creatures are lists of simple solids that get lit, toned and outlined like hand-placed pixels.
'use strict';
const Art = {
  hex(h) { return [1,3,5].map(i => parseInt(h.slice(i,i+2),16)); },
  ramp(h) { const c = this.hex(h), m = (t, k) => c.map((v, i) => Math.round(v+(t[i]-v)*k)); return [m([255,248,214],.42),c,m([58,38,92],.3),m([38,24,72],.56)]; },
  line(h) { const c = this.hex(h); return c.map((v, i) => Math.round(v*.2+[22,14,34][i]*.8)); },
  /* Part codes: e x y rx ry rot c | l x0 y0 r0 x1 y1 r1 c | t x0 y0 x1 y1 x2 y2 c | o (ellipse painted on top of the body) | s (stripe painted on)
     y x y r (eye) | m x0 y0 x1 y1 (dark line). Prefix ! = face only, - = far side (darker), * = glows (no shading). */
  creature(def, back) {
    const S = 70, OX = 3, OY = 6, col = new Int16Array(S*S).fill(-1), tone = new Uint8Array(S*S), pal = Object.keys(def.pal), R = pal.map(k => this.ramp(def.pal[k])), part = new Int16Array(S*S).fill(-1), px = []; let id = 0;
    const L = [-.46,-.66,.6];
    for (let raw of def.art.split(';')) { raw = raw.trim(); if (!raw) continue; let face = false, far = false, glow = false; while ('!-*'.includes(raw[0])) { if (raw[0] === '!') face = true; if (raw[0] === '-') far = true; if (raw[0] === '*') glow = true; raw = raw.slice(1); } if (face && back) continue;
      const a = raw.split(/\s+/), k = a[0], n = a.slice(1).map(Number), c = pal.indexOf(a[a.length-1]); id++;
      if (k === 'y') { const [x, y, r] = n; for (let j = -Math.ceil(r*1.3); j <= r*1.3; j++) for (let i = -Math.ceil(r); i <= r; i++) if ((i/r)**2+(j/(r*1.3))**2 <= 1.05) px.push([Math.round(x+i),Math.round(y+j),[24,16,36]]); px.push([Math.round(x-r*.4),Math.round(y-r*.6),[255,255,255]]); if (r > 2) px.push([Math.round(x-r*.4)+1,Math.round(y-r*.6),[255,255,255]]); continue; }
      if (k === 'm') { const [x0,y0,x1,y1] = n, q = Math.max(Math.abs(x1-x0),Math.abs(y1-y0),1); for (let i = 0; i <= q; i++) px.push([Math.round(x0+(x1-x0)*i/q),Math.round(y0+(y1-y0)*i/q),[44,26,52]]); continue; }
      const put = (x, y, s) => { const i = (y+OY)*S+x+OX; if (k === 'o' || k === 's') { if (col[i] >= 0) col[i] = c; if (glow) tone[i] = s > .5 ? 0 : 1; return; } let t = glow ? (s > .35 ? 0 : 1) : s > .82 ? 0 : s > .3 ? 1 : s > -.12 ? 2 : 3; if (far) t = Math.min(3,t+1); col[i] = c; tone[i] = t; part[i] = id; };
      for (let y = -OY; y < S-OY; y++) for (let x = -OX; x < S-OX; x++) {
        if (k === 'e' || k === 'o') { const [cx,cy,rx,ry,ro] = n, q = ro*Math.PI/180, C = Math.cos(q), N = Math.sin(q), dx = x-cx, dy = y-cy, u = (dx*C+dy*N)/rx, v = (-dx*N+dy*C)/ry, d = u*u+v*v; if (d > 1) continue; const nx = u*C-v*N, ny = u*N+v*C; put(x,y,nx*L[0]+ny*L[1]+Math.sqrt(1-d)*L[2]); }
        else if (k === 'l' || k === 's') { const [x0,y0,r0,x1,y1,r1] = n, vx = x1-x0, vy = y1-y0, q = Math.max(0,Math.min(1,((x-x0)*vx+(y-y0)*vy)/(vx*vx+vy*vy||1))), r = r0+(r1-r0)*q, dx = (x-x0-vx*q)/r, dy = (y-y0-vy*q)/r, d = dx*dx+dy*dy; if (d > 1) continue; put(x,y,dx*L[0]+dy*L[1]+Math.sqrt(1-d)*L[2]); }
        else if (k === 't') { const [ax,ay,bx,by,cx,cy] = n, f = (px, py, qx, qy) => (x-px)*(qy-py)-(y-py)*(qx-px), p = f(ax,ay,bx,by), q = f(bx,by,cx,cy), r = f(cx,cy,ax,ay); if (!((p >= 0 && q >= 0 && r >= 0) || (p <= 0 && q <= 0 && r <= 0))) continue; const my = (ay+by+cy)/3, mx = (ax+bx+cx)/3; put(x,y,.5-(y-my)*.045-(x-mx)*.04); }
      } }
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const g = cv.getContext('2d'), I = g.createImageData(S,S), D = I.data, set = (x, y, c) => { if (x < 0 || y < 0 || x >= S || y >= S) return; const i = (y*S+x)*4; D[i] = c[0]; D[i+1] = c[1]; D[i+2] = c[2]; D[i+3] = 255; }, at = (x, y) => x < 0 || y < 0 || x >= S || y >= S ? -1 : col[y*S+x];
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) { const i = y*S+x, c = col[i]; if (c < 0) { for (const [a,b] of [[1,0],[-1,0],[0,1],[0,-1]]) { const q = at(x+a,y+b); if (q >= 0) { set(x,y,this.line(def.pal[pal[q]])); break; } } continue; }
      let t = tone[i]; if ((y+1 < S && part[i+S] > part[i] && part[i+S] >= 0) || (x+1 < S && part[i+1] > part[i] && part[i+1] >= 0)) t = Math.min(3,t+1); set(x,y,R[c][t]); }
    for (const [x,y,c] of px) set(x+OX,y+OY,c); g.putImageData(I,0,0); if (!back) return cv; const b = document.createElement('canvas'); b.width = b.height = S; const h = b.getContext('2d'); h.translate(S,0); h.scale(-1,1); h.drawImage(cv,0,0); return b;
  },
  // ---------- People: four directions, three frames each, 16 by 20 ----------
  person(o) {
    const cv = document.createElement('canvas'); cv.width = 16*3; cv.height = 21*4; const g = cv.getContext('2d'), sh = h => { const c = this.hex(h); return `rgb(${c.map((v, i) => Math.round(v*.72+[30,18,60][i]*.2))})`; };
    ['down','up','left','right'].forEach((d, r) => [0,1,2].forEach(f => { const X = f*16, Y = r*21+(f ? 1 : 0), R = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(X+x,Y+y,w,h); }, side = d === 'left' || d === 'right', leg = f === 1 ? 1 : f === 2 ? -1 : 0;
      if (side) { R(5+leg*2,15,3,4-Math.abs(leg),sh(o.pants)); R(8-leg*2,15,3,4,o.pants); R(5+leg*2,18-Math.abs(leg),3,1,'#2e2436'); R(7-leg*2,18,4,1,'#2e2436'); R(5,9,6,6,o.shirt); R(9,9,2,6,sh(o.shirt)); R(7,10+Math.abs(leg),2,4,sh(o.shirt)); R(7,14,2,1,o.skin); if (o.pack) R(10,9,3,5,o.pack); R(4,2,8,7,o.hair); R(4,5,5,4,o.skin); R(5,6,1,2,'#2a1c34'); R(4,2,8,3,o.hat||o.hair); if (o.hat) R(2,4,5,1,sh(o.hat)); }
      else { R(5,15,3,f === 1 ? 3 : 4,o.pants); R(8,15,3,f === 2 ? 3 : 4,sh(o.pants)); R(5,f === 1 ? 17 : 18,3,1,'#2e2436'); R(8,f === 2 ? 17 : 18,3,1,'#2e2436'); R(4,9,8,6,o.shirt); R(10,9,2,6,sh(o.shirt)); R(3,10-(f === 1 ? 1 : 0),1,4,sh(o.shirt)); R(12,10-(f === 2 ? 1 : 0),1,4,sh(o.shirt)); R(3,14,1,1,o.skin); R(12,14,1,1,o.skin); R(3,2,10,7,o.hair); if (d === 'down') { R(4,4,8,5,o.skin); R(5,6,1,2,'#2a1c34'); R(10,6,1,2,'#2a1c34'); R(4,4,8,1,o.hair); if (o.beard) R(5,8,6,2,o.beard); } else if (o.pack) R(5,9,6,5,o.pack); if (o.hat) { R(3,1,10,3,o.hat); if (d === 'down') R(3,4,10,1,sh(o.hat)); } }
      if (d === 'right') { const im = g.getImageData(X,r*21,16,21), t = document.createElement('canvas'); t.width = 16; t.height = 21; t.getContext('2d').putImageData(im,0,0); g.clearRect(X,r*21,16,21); g.save(); g.translate(X+16,r*21); g.scale(-1,1); g.drawImage(t,0,0); g.restore(); }
    }));
    const I = g.getImageData(0,0,48,84), D = I.data, A = (x, y) => x >= 0 && y >= 0 && x < 48 && y < 84 && D[(y*48+x)*4+3] === 255, out = []; for (let y = 0; y < 84; y++) for (let x = 0; x < 48; x++) if (!A(x,y) && ((x%16 < 15 && A(x+1,y)) || (x%16 && A(x-1,y)) || (y%21 < 20 && A(x,y+1)) || (y%21 && A(x,y-1)))) out.push([x,y]); g.fillStyle = '#2a1c34'; for (const [x,y] of out) g.fillRect(x,y,1,1); return cv;
  },
  // ---------- Map tiles ----------
  rnd(x, y, k = 0) { let h = Math.imul(x*374761393+y*668265263+k*974634777,1274126177); h ^= h >>> 13; return ((Math.imul(h,1103515245) >>> 0)%1000)/1000; },
  THEMES: {
    green: { g: ['#7cba5f','#6fae56','#8cc86c'], p: ['#dcc48c','#c9ad74','#ead7a4'], tr: ['#2f7d4f','#245f45','#4c9e5c','#8fce72'], w: ['#3f8f4a','#5bb258','#9ada6c'], wt: ['#4f93cf','#6fb0e2','#cdeaf6'], rk: ['#9a8f86','#75695f','#beb5a8'] },
    high:  { g: ['#a3b46c','#94a55f','#b5c47e'], p: ['#cdb48b','#b59b72','#dcc7a2'], tr: ['#4a7a4c','#35593f','#6c9a58','#a9c777'], w: ['#7d8f42','#9fb055','#cddb7f'], wt: ['#4f8fb8','#6fabcf','#cde6ef'], rk: ['#94897e','#6d6158','#b8ada0'] },
    snow:  { g: ['#e6edf4','#d6e0ec','#f6f9fc'], p: ['#c4ccd8','#b0bac9','#d6dde6'], tr: ['#5f8f94','#3d6573','#a9cfd4','#f2f8fb'], w: ['#8fb7cc','#b2d3e0','#eef7fb'], wt: ['#5c93c4','#8cbce0','#f0f8ff'], rk: ['#8d97ab','#67708a','#bcc6d6'] },
    ash:   { g: ['#8f7c78','#83706d','#9c8a84'], p: ['#b59a86','#a08672','#c8b09b'], tr: ['#5c4650','#43323f','#7f5f5c','#d8764a'], w: ['#a8503c','#cc6a43','#f2a65a'], wt: ['#d9572e','#f0883c','#ffd76a'], rk: ['#6d5a5e','#4f3f48','#8a7575'] },
    cave:  { g: ['#77697f','#6c5f75','#83748b'], p: ['#77697f','#6c5f75','#83748b'], tr: ['#4a3f57','#372e45','#62546f','#8fd0b8'], w: ['#5d7f86','#74a39c','#a9e0c4'], wt: ['#3f5f98','#5b80b8','#a9cdea'], rk: ['#4f4460','#3a3049','#6a5c7a'] }
  },
  tile(g, c, X, Y, x, y, T, m) {
    const R = (a, b, w, h, q) => { g.fillStyle = q; g.fillRect(X+a,Y+b,w,h); }, r = k => this.rnd(x,y,k), base = P => { R(0,0,16,16,P[0]); for (let k = 0; k < 5; k++) { const a = r(k)*14|0, b = r(k+9)*14|0; R(a,b,2,1,P[k%2+1]); if (k < 2) R(a+1,b+1,1,1,P[1]); } }, same = (a, b, s) => s.includes(m(x+a,y+b));
    if ('fxkhtbHnv'.includes(c)) return this.indoor(g,c,X,Y,x,y,m);
    base(T.g);
    if (c === '#' || c === 'D') { const s = '#D='; R(0,0,16,16,T.p[0]); for (let k = 0; k < 4; k++) R(r(k)*13|0,r(k+5)*14|0,2,1,T.p[1+k%2]); for (const [a,b,q] of [[0,-1,[0,0,16,2]],[0,1,[0,14,16,2]],[-1,0,[0,0,2,16]],[1,0,[14,0,2,16]]]) if (!same(a,b,s)) { R(...q,T.g[0]); for (let k = 0; k < 4; k++) { const v = (k*4+r(k+20)*3)|0; a ? R(a < 0 ? 2 : 13,v,1,2,k%2 ? T.g[0] : T.p[1]) : R(v,b < 0 ? 2 : 13,2,1,k%2 ? T.g[0] : T.p[1]); } } }
    if (c === ',') for (let k = 0; k < 3; k++) { const a = 2+r(k)*11|0, b = 2+r(k+4)*10|0, q = ['#f4f0e0','#f2c84b','#e8809a'][(r(k+7)*3)|0]; R(a,b+1,3,1,q); R(a+1,b,1,3,q); R(a+1,b+1,1,1,'#fff6c0'); R(a+1,b+3,1,2,T.w[0]); }
    if (c === 'w') { for (let j = 0; j < 3; j++) for (let i = 0; i < 4; i++) { const a = i*4+(j%2)*2-1, b = j*5; R(a,b+2,1,4,T.w[0]); R(a+1,b+1,1,5,T.w[1]); R(a+2,b+2,1,4,T.w[0]); R(a+1,b,1,1,T.w[2]); } }
    if (c === '~') { R(0,0,16,16,T.wt[0]); for (let k = 0; k < 3; k++) R(r(k)*11|0,(k*5+r(k+3)*3)|0,4,1,T.wt[1]); if (!same(0,-1,'~=')) { R(0,0,16,3,T.rk[0]); R(0,3,16,1,T.wt[2]); } if (!same(-1,0,'~=')) R(0,0,1,16,T.wt[2]); if (!same(1,0,'~=')) R(15,0,1,16,T.wt[2]); if (!same(0,1,'~=')) R(0,15,16,1,T.wt[2]); }
    if (c === '=') { R(0,0,16,16,'#a87848'); for (let k = 0; k < 4; k++) R(0,k*4,16,1,'#7c5434'); R(0,0,16,1,'#5c3c2c'); R(0,15,16,1,'#5c3c2c'); }
    if (c === 'r') { const up = !same(0,-1,'r'), dn = !same(0,1,'r'); R(0,0,16,16,T.rk[0]); for (let k = 0; k < 4; k++) { const a = r(k)*12|0, b = r(k+4)*12|0; R(a,b,4,1,T.rk[2]); R(a,b+1,4,2,T.rk[1]); } if (up) { R(0,0,16,3,T.rk[2]); R(0,3,16,1,T.rk[1]); } if (dn) R(0,13,16,3,T.rk[1]); if (!same(-1,0,'r')) R(0,0,1,16,T.rk[1]); if (!same(1,0,'r')) R(15,0,1,16,T.rk[1]); }
    if (c === 'o') { R(3,6,10,8,T.rk[1]); R(2,7,12,5,T.rk[1]); R(4,5,8,6,T.rk[0]); R(5,5,5,2,T.rk[2]); }
    if (c === 'E') { R(0,0,16,16,T.rk[0]); R(2,3,12,13,'#1c1428'); R(3,1,10,3,'#1c1428'); R(1,2,2,14,T.rk[2]); R(13,2,2,14,T.rk[1]); }
    if (c === '|') { R(0,6,16,3,'#a87848'); R(0,9,16,1,'#6c4a34'); R(2,3,3,11,'#b88654'); R(11,3,3,11,'#b88654'); R(4,3,1,11,'#7c5434'); R(13,3,1,11,'#7c5434'); }
    if (c === 'i') { R(7,8,2,7,'#7c5434'); R(2,2,12,8,'#5c3c2c'); R(3,3,10,6,'#c89858'); R(4,4,8,1,'#7c5434'); R(4,6,6,1,'#7c5434'); }
    if (c === '*') { R(6,6,4,10,'#5c5468'); R(5,14,6,2,'#3c3448'); R(4,0,8,7,'#3c3448'); R(5,1,6,5,'#ffd76a'); R(6,2,3,3,'#fff6c8'); }
  },
  tree(g, X, Y, x, y, T) { const R = (a, b, w, h, q) => { g.fillStyle = q; g.fillRect(X+a,Y+b,w,h); }, k = this.rnd(x,y,3) > .5 ? 1 : 0; R(1,13,14,3,'rgba(30,20,50,.22)'); R(6,11,4,4,'#6c4a3a'); R(8,11,2,4,'#4c3230'); const row = (b, w, t) => { const a = 8-w/2; R(a,b,w,3,T.tr[t]); R(a+w*.55,b,w*.45,3,T.tr[1]); R(a,b+3,w,1,T.tr[1]); }; row(8,16,0); row(4,14,0); row(0,11,0); row(-4,8,0); row(-7,4,2); R(3,5,3,1,T.tr[2]); R(2,9,4,1,T.tr[2]); R(4,1,3,1,T.tr[2]); R(5,-3,2,1,T.tr[3]); R(7,-7,1,1,T.tr[3]); if (k) R(10,6,2,1,T.tr[2]); },
  house(g, b, T) { // b: x, y, w, h (tiles), kind. Drawn over its own footprint plus one row of roof above
    const X = b.x*16, Y = b.y*16, W = b.w*16, H = b.h*16, R = (a, c, w, h, q) => { g.fillStyle = q; g.fillRect(X+a,Y+c,w,h); }, K = { home:['#b8583c','#8c3c34','#d87c50'], lodge:['#d0904a','#a4683a','#f0b868'], shop:['#3f7f94','#2f5f78','#64a8b4'], hall:['#6c5290','#4c3a70','#9478b8'], elder:['#4f8458','#3a6448','#78ac6c'] }[b.kind];
    R(-1,H-3,W+3,4,'rgba(30,20,50,.25)'); const top = H-30; R(1,top,W-2,30,'#f0e2c0'); R(1,top,W-2,3,'#c8b48c'); for (let i = 0; i < W-4; i += 8) R(2+i,top+27,7,3,'#a89080'); R(1,top,2,30,'#8c6848'); R(W-3,top,2,30,'#8c6848');
    for (let j = 0; j < top+14; j += 4) { const s = Math.max(0,3-j); R(-2+s,j-10,W+4-s*2,4,K[(j/4)%2 ? 0 : 2]); R(-2+s,j-7,W+4-s*2,1,K[1]); for (let i = (j/4)%2*4; i < W; i += 8) R(i,j-10,1,3,K[1]); } R(-2,top+1,W+4,3,K[1]);
    const dx = (b.door)*16; R(dx+1,H-19,14,19,'#5c3c34'); R(dx+3,H-17,10,17,b.kind === 'hall' ? '#40304c' : '#8c5c3c'); R(dx+10,H-9,2,2,'#ffd76a'); for (let i = 0; i < b.w; i++) if (i !== b.door && (b.w < 5 || i%2 === (b.door+1)%2)) { const a = i*16; R(a+3,H-21,10,9,'#5c4438'); R(a+4,H-20,8,7,'#ffe49a'); R(a+4,H-20,8,2,'#fff6cc'); R(a+7,H-20,1,7,'#5c4438'); }
    if (b.kind !== 'home' && b.kind !== 'elder') { R(dx-2,H-31,20,10,'#3c2c3c'); R(dx-1,H-30,18,8,K[2]); const q = '#fff8e0'; if (b.kind === 'lodge') { R(dx+7,H-29,2,6,q); R(dx+5,H-27,6,2,q); } if (b.kind === 'shop') { R(dx+5,H-29,6,6,q); R(dx+6,H-28,4,1,K[1]); } if (b.kind === 'hall') { R(dx+6,H-29,4,5,'#ffd76a'); R(dx+5,H-24,6,1,q); } }
  },
  indoor(g, c, X, Y, x, y, m) { const R = (a, b, w, h, q) => { g.fillStyle = q; g.fillRect(X+a,Y+b,w,h); }; R(0,0,16,16,'#d8b080'); for (let k = 0; k < 4; k++) R(0,k*4+3,16,1,'#bc9064'); R((x*5+y*7)%12,(y%4)*4,1,3,'#bc9064');
    if (c === 'x') { const under = m(x,y+1) !== 'x' && m(x,y+1) !== ' '; R(0,0,16,16,under ? '#e8dcc0' : '#4c3c54'); if (under) { R(0,0,16,2,'#8c6848'); R(0,12,16,4,'#a87c58'); R(0,12,16,1,'#6c4a3c'); } }
    if (c === 'k') { R(0,2,16,12,'#8c5c3c'); R(0,2,16,4,'#c89058'); R(0,6,16,1,'#5c3c2c'); } if (c === 'h') { R(0,-6,16,20,'#6c4a34'); for (let j = 0; j < 3; j++) { R(1,-5+j*6,14,5,'#3c2c30'); for (let i = 0; i < 5; i++) R(2+i*2.6|0,-4+j*6,2,4,['#b8583c','#4f8458','#3f7f94','#d0a04a','#8c6aa8'][(i*3+j*2+x)%5]); } }
    if (c === 't') { R(1,4,14,8,'#a87048'); R(1,4,14,2,'#d09c68'); R(2,12,2,3,'#6c4a34'); R(12,12,2,3,'#6c4a34'); } if (c === 'b') { R(1,0,14,16,'#7c5434'); R(2,1,12,5,'#f8f4e8'); R(2,6,12,9,'#b8583c'); R(2,6,12,2,'#e8a080'); }
    if (c === 'H') { R(2,0,12,14,'#5c5468'); R(4,-2,8,10,'#ffd76a'); R(5,0,5,6,'#fff6c8'); R(1,13,14,3,'#3c3448'); } if (c === 'n') { R(0,0,16,16,'#a8483c'); R(0,0,16,1,'#d08858'); R(0,15,16,1,'#d08858'); } if (c === 'v') { R(4,8,8,7,'#b8683c'); R(3,1,10,8,'#4c8c54'); R(5,0,5,5,'#74b468'); } }
};
