/* global io */
const socket = io();

// Elements
const roomsList = document.getElementById('rooms-list');
const roomTitle = document.getElementById('room-title');
const userCount = document.getElementById('user-count');
const messagesEl = document.getElementById('messages');
const messageForm = document.getElementById('message-form');
const messageInput = document.getElementById('message-input');
const newRoomInput = document.getElementById('new-room-input');
const createRoomBtn = document.getElementById('create-room-btn');
const meLabel = document.getElementById('me-label');
const logoutBtn = document.getElementById('logout-btn');

const usernameModal = document.getElementById('username-modal');
const usernameForm = document.getElementById('username-form');
const usernameInput = document.getElementById('username-input');
const usernameError = document.getElementById('username-error');

// ---------- Utilities ----------
const escapeHtml = (str) => str
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;');

function formatMessage(text) {
  // sanitize first then allow minimal formatting
  let safe = escapeHtml(text);

  // links
  safe = safe.replace(/(https?:\/\/[^\s]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>');
  // **bold** and *italic*
  safe = safe.replace(/\*\*(.+?)\*\*/g, '<b>$1</b>');
  safe = safe.replace(/\*(.+?)\*/g, '<i>$1</i>');

  return safe;
}
function timeString(ts){
  const d = new Date(ts);
  return d.toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
}
function addSystem(text) {
  const p = document.createElement('div');
  p.className = 'system';
  p.textContent = text;
  messagesEl.appendChild(p);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}
function addMessage({user, text, ts}, me=false) {
  const wrap = document.createElement('div');
  wrap.className = 'msg' + (me ? ' me' : '');

  const avatar = document.createElement('div');
  avatar.className = 'avatar';
  avatar.textContent = user ? user[0].toUpperCase() : '!';

  const bubble = document.createElement('div');
  bubble.className = 'bubble';
  bubble.innerHTML = `<div class="meta"><b>${user}</b> • ${timeString(ts)}</div><div class="body">${formatMessage(text)}</div>`;

  wrap.appendChild(avatar);
  wrap.appendChild(bubble);
  messagesEl.appendChild(wrap);
  messagesEl.scrollTop = messagesEl.scrollHeight;
}

// ---------- Username flow ----------
let myUsername = localStorage.getItem('username') || '';
function openUsernameModal(err=''){
  usernameError.textContent = err;
  usernameInput.value = myUsername || '';
  usernameModal.showModal();
}
if(!myUsername){ openUsernameModal(); }
else { socket.emit('set_username', myUsername); }

usernameForm.addEventListener('submit', (e) => {
  e.preventDefault();
  const name = usernameInput.value.trim();
  socket.emit('set_username', name);
});
logoutBtn.addEventListener('click', () => openUsernameModal());

socket.on('username_ok', (name) => {
  myUsername = name;
  localStorage.setItem('username', name);
  meLabel.textContent = '@' + name;
  usernameModal.close();
});
socket.on('username_error', (msg) => {
  openUsernameModal(msg);
});

// ---------- Rooms ----------
let currentRoom = null;
function renderRooms(rooms){
  roomsList.innerHTML = '';
  rooms.forEach(r => {
    const li = document.createElement('li');
    li.dataset.room = r.name;
    li.innerHTML = `<span># ${r.name}</span><span class="count">${r.count}</span>`;
    if(r.name === currentRoom) li.classList.add('active');
    li.addEventListener('click', () => joinRoom(r.name));
    roomsList.appendChild(li);
  });
}
function joinRoom(room){
  if(!myUsername) return openUsernameModal();
  socket.emit('join_room', room);
}
createRoomBtn.addEventListener('click', () => {
  const name = newRoomInput.value.trim();
  if(!name) return;
  socket.emit('create_room', name);
  newRoomInput.value='';
});

socket.on('rooms', renderRooms);
socket.on('room_joined', ({room, users, history}) => {
  currentRoom = room;
  roomTitle.textContent = '#' + room;
  userCount.textContent = `${users} online`;
  messagesEl.innerHTML = '';
  history.forEach(m => addMessage(m, m.user === myUsername));
});
socket.on('room_users', ({room, users}) => {
  if(room === currentRoom){
    userCount.textContent = `${users} online`;
  }
});

// ---------- Messaging ----------
messageForm.addEventListener('submit', (e)=>{
  e.preventDefault();
  const text = messageInput.value.trim();
  if(!text || !currentRoom) return;
  socket.emit('message', {room: currentRoom, text});
  messageInput.value='';
});
socket.on('message', (data) => {
  const me = data.user === myUsername;
  addMessage(data, me);
  if(!me && document.hidden){
    // Tab notification
    const prev = document.title;
    document.title = `New message in #${data.room}`;
    setTimeout(()=>document.title = prev, 1500);
    if (Notification.permission === 'granted') {
      new Notification(`@${data.user} in #${data.room}`, { body: data.text });
    }
  }
});

// Request notification permission on first load
if('Notification' in window && Notification.permission === 'default'){
  Notification.requestPermission();
}
