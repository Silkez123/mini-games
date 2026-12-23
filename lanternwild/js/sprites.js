// Two small helpers shared by the painters.
'use strict';
const Art = {
  hex(h) { return [1,3,5].map(i => parseInt(h.slice(i,i+2),16)); },
  rnd(x, y, k = 0) { let h = Math.imul(x*374761393+y*668265263+k*974634777,1274126177); h ^= h >>> 13; return ((Math.imul(h,1103515245) >>> 0)%1000)/1000; }
};
