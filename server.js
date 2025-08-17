import express from 'express';
import { createServer } from 'http';
import { Server } from 'socket.io';

const app = express();
const httpServer = createServer(app);
const io = new Server(httpServer, { cors: { origin: '*' } });

app.use(express.static('public'));

// In-memory state
const usersBySocket = new Map(); // socket.id -> username
const usernames = new Set(); // lowercased usernames for uniqueness
const rooms = new Map(); // roomName -> { users:Set<socket.id>, history: Array<{user,text,ts,room}> }

function roomInfo(){
  return Array.from(rooms.keys()).sort().map(name => ({
    name, count: rooms.get(name).users.size
  }));
}
function toRoom(room){ return rooms.get(room) || null; }
function ensureRoom(room){
  if(!rooms.has(room)){
    rooms.set(room, { users: new Set(), history: [] });
  }
  return rooms.get(room);
}
function sanitizeText(t){
  // Limit size and strip control chars
  t = String(t || '').slice(0, 1500);
  return t.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
}

// default rooms
['general','random','help'].forEach(ensureRoom);

io.on('connection', (socket) => {
  socket.emit('rooms', roomInfo());

  socket.on('set_username', (nameRaw) => {
    const name = String(nameRaw || '').trim();
    if(!/^([A-Za-z0-9_.-]){3,18}$/.test(name)){
      socket.emit('username_error', 'Invalid username. Use 3–18 letters/digits/_ . -');
      return;
    }
    const key = name.toLowerCase();
    if(usernames.has(key) && usersBySocket.get(socket.id) !== name){
      socket.emit('username_error', 'That username is taken. Try another.');
      return;
    }
    // release any previous
    const prev = usersBySocket.get(socket.id);
    if(prev){
      usernames.delete(prev.toLowerCase());
    }
    usersBySocket.set(socket.id, name);
    usernames.add(key);
    socket.emit('username_ok', name);
  });

  socket.on('create_room', (roomRaw) => {
    const room = String(roomRaw || '').trim().slice(0, 24);
    if(!room){ return; }
    if(rooms.has(room)){ return; }
    ensureRoom(room);
    io.emit('rooms', roomInfo());
    socket.emit('room_created', room);
    socket.join(room);
    const r = toRoom(room);
    r.users.add(socket.id);
    io.to(room).emit('room_users', {room, users: r.users.size});
    socket.emit('room_joined', {room, users: r.users.size, history: r.history});
    io.to(room).emit('message', {room, user: 'system', text: `${usersBySocket.get(socket.id)||'Someone'} created the room.`, ts: Date.now()});
  });

  socket.on('join_room', (room) => {
    if(!rooms.has(room)){ return; }
    // leave other rooms
    for(const r of rooms.values()){ r.users.delete(socket.id); }
    for(const rName of socket.rooms){
      if(rName !== socket.id){ socket.leave(rName); }
    }
    socket.join(room);
    const r = toRoom(room);
    r.users.add(socket.id);
    io.emit('rooms', roomInfo());
    io.to(room).emit('room_users', {room, users: r.users.size});
    socket.emit('room_joined', {room, users: r.users.size, history: r.history});
    io.to(room).emit('message', {room, user:'system', text: `${usersBySocket.get(socket.id)||'Someone'} joined.`, ts: Date.now()});
  });

  socket.on('message', ({room, text}) => {
    if(!rooms.has(room)) return;
    const user = usersBySocket.get(socket.id) || 'anon';
    const clean = sanitizeText(text);
    if(!clean) return;
    const payload = {room, user, text: clean, ts: Date.now()};
    const r = rooms.get(room);
    r.history.push(payload);
    if(r.history.length > 100) r.history.shift();
    io.to(room).emit('message', payload);
  });

  socket.on('disconnect', () => {
    const name = usersBySocket.get(socket.id);
    if(name){ usernames.delete(name.toLowerCase()); }
    usersBySocket.delete(socket.id);
    for(const [roomName, r] of rooms){
      const was = r.users.delete(socket.id);
      if(was){
        io.to(roomName).emit('room_users', {room: roomName, users: r.users.size});
        io.to(roomName).emit('message', {room: roomName, user:'system', text: `${name||'Someone'} left.`, ts: Date.now()});
      }
    }
    io.emit('rooms', roomInfo());
  });
});

const PORT = process.env.PORT || 3000;
httpServer.listen(PORT, () => {
  console.log('Server running on http://localhost:' + PORT);
});
