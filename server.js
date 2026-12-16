const express = require('express');
const app = express();
const http = require('http').createServer(app);
const io = require('socket.io')(http);
app.use(express.static('public'));

const players = {};
const islands = [{x:400,y:400,r:250}, {x:1400,y:600,r:300}, {x:800,y:1500,r:280}];
const fruits = [{x:1400,y:600,type:'Storm'}, {x:800,y:1500,type:'Stone'}];
const spawn = () => ({x:400, y:400, hp:100, fruit:null});

io.on('connection', socket => {
  players[socket.id] = {...spawn(), keys:{}, lastHit:0, kills:0};
  socket.emit('map', islands);
  socket.on('keys', k => players[socket.id].keys = k || {});
  socket.on('attack', () => {
    const me = players[socket.id];
    if (Date.now() - me.lastHit < 500) return;   // cooldown
    me.lastHit = Date.now();
    const range = me.fruit === 'Storm' ? 180 : 70;
    for (const other of Object.values(players)) {
      if (other === me || Math.hypot(other.x - me.x, other.y - me.y) > range) continue;
      other.hp -= other.fruit === 'Stone' ? 10 : 20;
      if (other.hp <= 0) { Object.assign(other, spawn()); me.kills++; }
    }
  });
  socket.on('disconnect', () => delete players[socket.id]);
});

setInterval(() => {
  for (const p of Object.values(players)) {
    const k = p.keys;
    p.x = Math.max(0, Math.min(2000, p.x + (!!k.d - !!k.a) * 6));
    p.y = Math.max(0, Math.min(2000, p.y + (!!k.s - !!k.w) * 6));
    for (const f of fruits) {
      if (!p.fruit && !f.taken && Math.hypot(f.x - p.x, f.y - p.y) < 30) {
        p.fruit = f.type;
        f.taken = true;
        setTimeout(() => f.taken = false, 15000);  // fruit grows back
      }
    }
  }
  io.emit('state', {players, fruits});
}, 1000 / 30);

http.listen(process.env.PORT || 3000, () => console.log('Game is running'));