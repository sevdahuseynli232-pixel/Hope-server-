const express = require('express');
const http = require('http');
const { Server } = require('socket.io');

const app = express();
const server = http.createServer(app);
const io = new Server(server);

app.use(express.static('public'));

const rooms = {};
function getRoom(id) {
  if (!rooms[id]) rooms[id] = { seats: Array(8).fill(null) };
  return rooms[id];
}

io.on('connection', (socket) => {
  socket.on('join-room', ({ roomId, userName }) => {
    socket.join(roomId);
    socket.data.roomId = roomId;
    socket.data.userName = userName || 'Qonaq';
    socket.emit('room-state', { seats: getRoom(roomId).seats });
    socket.to(roomId).emit('user-joined', { peerId: socket.id, name: socket.data.userName });
  });

  socket.on('take-seat', ({ roomId, seatIndex }) => {
    const room = getRoom(roomId);
    room.seats = room.seats.map(s => (s && s.socketId === socket.id ? null : s));
    if (!room.seats[seatIndex]) {
      room.seats[seatIndex] = { socketId: socket.id, name: socket.data.userName, muted: false };
      io.to(roomId).emit('seats-updated', room.seats);
    }
  });

  socket.on('leave-seat', ({ roomId }) => {
    const room = getRoom(roomId);
    room.seats = room.seats.map(s => (s && s.socketId === socket.id ? null : s));
    io.to(roomId).emit('seats-updated', room.seats);
  });

  socket.on('toggle-mute', ({ roomId, muted }) => {
    const room = getRoom(roomId);
    room.seats = room.seats.map(s => (s && s.socketId === socket.id ? { ...s, muted } : s));
    io.to(roomId).emit('seats-updated', room.seats);
  });

  socket.on('chat-message', ({ roomId, text }) => {
    if (text && text.trim()) io.to(roomId).emit('chat-message', { sender: socket.data.userName, text: text.trim() });
  });

  socket.on('send-gift', ({ roomId, giftName, coins }) => {
    io.to(roomId).emit('gift-received', { sender: socket.data.userName, giftName, coins });
  });

  socket.on('offer', ({ targetId, offer }) => io.to(targetId).emit('offer', { senderId: socket.id, offer }));
  socket.on('answer', ({ targetId, answer }) => io.to(targetId).emit('answer', { senderId: socket.id, answer }));
  socket.on('ice-candidate', ({ targetId, candidate }) => io.to(targetId).emit('ice-candidate', { senderId: socket.id, candidate }));

  socket.on('disconnecting', () => {
    const r = socket.data.roomId;
    if (r && rooms[r]) {
      rooms[r].seats = rooms[r].seats.map(s => (s && s.socketId === socket.id ? null : s));
      socket.to(r).emit('seats-updated', rooms[r].seats);
      socket.to(r).emit('user-left', socket.id);
    }
  });
});

server.listen(process.env.PORT || 3000, () => console.log('Hope server is running'));
app.use(express.static('Public'));
app.use(express.static('Genel'));
