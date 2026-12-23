// Creatures, moves, types, items and the people who battle with them.
'use strict';
const TYPES = { Plain:'#a89c8c', Leaf:'#5fa64c', Ember:'#dc6238', Tide:'#4a8fd0', Stone:'#a4875c', Gale:'#7fb0c8', Spark:'#d9ab28', Frost:'#6cc0cc', Shade:'#7a5c9c' };
// attacker: [strong against], [weak against]
const CHART = { Plain:[[],['Stone','Shade']], Leaf:[['Tide','Stone'],['Leaf','Ember','Gale']], Ember:[['Leaf','Frost'],['Ember','Tide','Stone']], Tide:[['Ember','Stone'],['Tide','Leaf']], Stone:[['Ember','Gale','Frost'],['Leaf']], Gale:[['Leaf','Shade'],['Stone','Spark']], Spark:[['Tide','Gale'],['Spark','Leaf','Stone']], Frost:[['Leaf','Gale'],['Frost','Ember','Tide']], Shade:[['Shade','Spark'],['Plain','Ember']] };
const eff = (a, ts) => ts.reduce((m, t) => m*(CHART[a][0].includes(t) ? 2 : CHART[a][1].includes(t) ? .5 : 1),1);

// name: [type, power, accuracy, uses, effect]
const MOVES = {
  Bump:['Plain',40,100,35], Scratch:['Plain',45,95,30], Headlong:['Plain',75,90,15], Stampede:['Plain',100,85,8,'recoil'], 'Quick Dash':['Plain',40,100,25,'first'], Growl:['Plain',0,100,30,'foeAtk-1'], 'Hard Stare':['Plain',0,100,30,'foeDef-1'], 'Brace Up':['Plain',0,100,20,'def+1'], 'Sharpen':['Plain',0,100,20,'atk+1'], Rest:['Plain',0,100,8,'heal50'],
  'Leaf Flick':['Leaf',45,100,30], 'Root Snare':['Leaf',60,95,20,'foeSpd-1'], 'Sap Drain':['Leaf',55,100,15,'drain'], 'Sleepy Pollen':['Leaf',0,75,12,'sleep'], 'Canopy Crash':['Leaf',95,90,8],
  Singe:['Ember',45,100,30,'burn10'], 'Flame Rush':['Ember',65,95,20,'burn10'], 'Smoke Veil':['Ember',0,100,20,'foeAcc-1'], 'Furnace Roar':['Ember',95,90,8,'burn20'],
  Splashback:['Tide',45,100,30], 'Bubble Volley':['Tide',60,95,20,'foeSpd-1'], 'River Spin':['Tide',75,95,15], 'Floodgate':['Tide',95,90,8],
  'Pebble Toss':['Stone',45,95,30], 'Rockslide':['Stone',70,90,15], 'Hill Breaker':['Stone',100,80,8], Gust:['Gale',45,100,30], 'Wing Cutter':['Gale',65,95,20], 'Sky Dive':['Gale',90,90,10],
  Static:['Spark',45,100,30,'daze10'], 'Bolt Quill':['Spark',65,95,20,'daze10'], 'Thunderclap':['Spark',95,85,8,'daze20'], 'Cold Snap':['Frost',45,100,30,'chill10'], 'Icicle Ram':['Frost',70,95,15], 'White Out':['Frost',95,85,8,'chill20'],
  Lurk:['Shade',45,100,30], 'Night Pull':['Shade',60,100,15,'drain'], 'Gloom Wave':['Shade',85,95,10], Spook:['Shade',0,85,15,'daze100'], 'Lantern Flare':['Spark',110,90,6]
};
const DESC = { recoil:'hurts the user too', first:'goes first', 'foeAtk-1':'lowers attack', 'foeDef-1':'lowers defence', 'def+1':'raises defence', 'atk+1':'raises attack', heal50:'heals half', 'foeSpd-1':'slows the target', drain:'steals health', sleep:'puts to sleep', burn10:'may burn', burn20:'may burn', 'foeAcc-1':'lowers accuracy', daze10:'may daze', daze20:'may daze', daze100:'dazes', chill10:'may chill', chill20:'may chill' };

// base: health, attack, defence, speed. learn: [level, move]. evo: [level, next]
const DEX = [ null,
  { n:'Mossprig', t:['Leaf'], b:[48,49,49,50], c:.2, x:64, evo:[16,2], k:'Fawn', d:'A sprig grows between its ears. It leans toward the morning sun.', learn:[[1,'Bump'],[1,'Growl'],[5,'Leaf Flick'],[9,'Quick Dash'],[13,'Root Snare'],[18,'Sap Drain'],[24,'Headlong'],[30,'Sleepy Pollen'],[36,'Canopy Crash']] },
  { n:'Fernstag', t:['Leaf'], b:[63,65,62,66], c:.1, x:142, evo:[34,3], k:'Deer', d:'Ferns uncurl along its antlers in spring. Birds follow it through the woods.', learn:[] },
  { n:'Eldergrove', t:['Leaf','Stone'], b:[85,88,88,68], c:.05, x:220, k:'Grove', d:'Whole gardens grow on its crown. Travellers have slept safely beneath it.', learn:[] },
  { n:'Sootle', t:['Ember'], b:[45,54,44,56], c:.2, x:64, evo:[16,5], k:'Badger cub', d:'It naps in cold fireplaces and wakes up grey. Its tail tip never goes out.', learn:[[1,'Scratch'],[1,'Hard Stare'],[5,'Singe'],[9,'Quick Dash'],[13,'Smoke Veil'],[18,'Flame Rush'],[24,'Rockslide'],[30,'Sharpen'],[36,'Furnace Roar']] },
  { n:'Smoulder', t:['Ember'], b:[60,72,58,72], c:.1, x:142, evo:[34,6], k:'Badger', d:'Heat shimmers off its stripes. Blacksmiths leave it food and get a hot forge in return.', learn:[] },
  { n:'Pyrebrock', t:['Ember','Stone'], b:[82,98,84,72], c:.05, x:220, k:'Furnace', d:'Old lava cools into plates along its back. The ground hums when it digs.', learn:[] },
  { n:'Newtle', t:['Tide'], b:[50,46,52,48], c:.2, x:64, evo:[16,8], k:'Newt', d:'It carries a drop of its home stream on its crest and tops it up at every puddle.', learn:[[1,'Bump'],[1,'Growl'],[5,'Splashback'],[9,'Brace Up'],[13,'Bubble Volley'],[18,'River Spin'],[24,'Headlong'],[30,'Rest'],[36,'Floodgate']] },
  { n:'Brookscale', t:['Tide'], b:[68,62,68,62], c:.1, x:142, evo:[34,9], k:'River newt', d:'Its fins read the current. It nudges lost boats back to the bank.', learn:[] },
  { n:'Tarnwyrm', t:['Tide','Gale'], b:[90,84,84,74], c:.05, x:220, k:'Lake wyrm', d:'Mountain lakes go still when it surfaces. Its frill rings like glass in the wind.', learn:[] },
  { n:'Pipwing', t:['Gale'], b:[42,46,40,62], c:.55, x:52, evo:[17,11], k:'Songbird', d:'It learns one new tune a year and will not stop practising it.', learn:[[1,'Bump'],[4,'Gust'],[8,'Quick Dash'],[13,'Growl'],[18,'Wing Cutter'],[25,'Sharpen'],[32,'Sky Dive']] },
  { n:'Galehawk', t:['Gale'], b:[72,82,64,94], c:.2, x:158, k:'Storm hawk', d:'It rides the front edge of storms. Farmers bring in the washing when they see one.', learn:[] },
  { n:'Threadle', t:['Plain'], b:[44,36,48,36], c:.6, x:46, evo:[11,13], k:'Silkworm', d:'It stitches leaves into sleeping bags, then forgets where it left them.', learn:[[1,'Bump'],[1,'Hard Stare'],[7,'Lurk'],[11,'Static'],[15,'Gust'],[20,'Sleepy Pollen'],[25,'Bolt Quill'],[33,'Gloom Wave']] },
  { n:'Lampmoth', t:['Spark','Shade'], b:[66,78,60,80], c:.25, x:150, k:'Lantern moth', d:'Its abdomen glows like a wick. Old mountain guides followed them home.', learn:[] },
  { n:'Pebbun', t:['Stone'], b:[48,56,66,32], c:.45, x:62, evo:[22,15], k:'Rock rabbit', d:'It sits so still that moss grows on it. Hikers have packed one by mistake.', learn:[[1,'Bump'],[1,'Brace Up'],[6,'Pebble Toss'],[12,'Hard Stare'],[18,'Headlong'],[23,'Rockslide'],[29,'Sharpen'],[36,'Hill Breaker']] },
  { n:'Bouldhare', t:['Stone'], b:[78,90,100,48], c:.15, x:165, k:'Boulder hare', d:'One kick can start a landslide. It prefers to use them for shelling nuts.', learn:[] },
  { n:'Wisplet', t:['Shade'], b:[40,58,42,64], c:.35, x:64, evo:[25,17], k:'Candle spirit', d:'The leftover glow of a candle nobody blew out. It is shy but nosy.', learn:[[1,'Lurk'],[1,'Growl'],[8,'Spook'],[14,'Singe'],[20,'Night Pull'],[27,'Smoke Veil'],[33,'Gloom Wave']] },
  { n:'Veilwick', t:['Shade','Ember'], b:[64,94,64,86], c:.12, x:172, k:'Lamp keeper', d:'It tends lights on lonely roads. Follow it politely and it will see you home.', learn:[] },
  { n:'Rimekid', t:['Frost'], b:[50,56,54,54], c:.35, x:66, evo:[28,19], k:'Snow kid', d:'It butts heads with icicles to see which gives first. It is always the icicle.', learn:[[1,'Bump'],[5,'Cold Snap'],[11,'Brace Up'],[17,'Headlong'],[23,'Icicle Ram'],[30,'Sharpen'],[37,'White Out']] },
  { n:'Glacihorn', t:['Frost','Stone'], b:[80,96,86,68], c:.12, x:178, k:'Glacier ram', d:'Its horns grow a ring each winter. The oldest have seen three hundred.', learn:[] },
  { n:'Fizzquill', t:['Spark'], b:[44,60,48,60], c:.4, x:62, evo:[24,21], k:'Porcupine', d:'Its quills crackle when it is ticklish, which is most of the time.', learn:[[1,'Scratch'],[5,'Static'],[10,'Hard Stare'],[16,'Quick Dash'],[21,'Bolt Quill'],[28,'Headlong'],[34,'Thunderclap']] },
  { n:'Voltquill', t:['Spark'], b:[68,94,68,88], c:.15, x:166, k:'Storm porcupine', d:'Lightning strikes it on purpose. It saves the charge for reading late.', learn:[] },
  { n:'Nibbin', t:['Plain'], b:[42,44,38,58], c:.7, x:44, evo:[15,23], k:'Field vole', d:'It stuffs its cheeks with whatever you were about to eat.', learn:[[1,'Scratch'],[3,'Growl'],[7,'Quick Dash'],[12,'Lurk'],[16,'Headlong'],[22,'Rest'],[28,'Rockslide'],[34,'Stampede']] },
  { n:'Hoardvole', t:['Plain'], b:[84,82,72,66], c:.25, x:140, k:'Hoarder', d:'Its burrow holds seven winters of acorns, one boot, and somebody\'s spoon.', learn:[] },
  { n:'Lanthorn', t:['Spark','Gale'], b:[96,104,90,102], c:.06, x:260, k:'First light', d:'The first lantern was lit from its feathers. It returns when all the beacons burn.', learn:[[1,'Gust'],[1,'Static'],[20,'Wing Cutter'],[28,'Bolt Quill'],[34,'Sky Dive'],[40,'Lantern Flare']] }
];
for (let i = 1; i < DEX.length; i++) if (DEX[i].evo) { const e = DEX[DEX[i].evo[1]]; e.pre = i; e.learn = DEX[i].learn; }

const ITEMS = {
  lantern:{ n:'Lantern', p:150, d:'Befriend a wild creature. Works best when it is tired.', c:1 }, bright:{ n:'Bright Lantern', p:450, d:'A stronger lantern.', c:1.8 }, moon:{ n:'Moon Lantern', p:900, d:'The best lantern money can buy.', c:3 },
  salve:{ n:'Salve', p:150, d:'Restores 40 health.', h:40 }, balm:{ n:'Balm', p:450, d:'Restores 100 health.', h:100 }, tonic:{ n:'Full Tonic', p:1100, d:'Restores all health and cures anything.', h:999, cure:1 }, tea:{ n:'Ginger Tea', p:120, d:'Cures burns, sleep, chills and daze.', cure:1 }, salts:{ n:'Wake Salts', p:900, d:'Revives a fainted creature with half health.', rev:1 }, hush:{ n:'Hush Charm', p:250, d:'Keeps wild creatures away for 150 steps.', hush:150 }
};
