require('dotenv').config();
const express = require('express');
const mongoose = require('mongoose');
const cors = require('cors');
const http = require('http');
const socketIo = require('socket.io');



const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: process.env.CLIENT_URL || "http://localhost:3000",
    methods: ["GET", "POST"]
  }
});

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// MongoDB Connection
mongoose.connect(process.env.MONGODB_URI || 'mongodb://localhost:27017/vedasync', {
  useNewUrlParser: true,
  useUnifiedTopology: true,
})
.then(() => console.log('MongoDB Connected'))
.catch(err => console.error('MongoDB Connection Error:', err));

// Routes
app.use('/api/auth', require('./routes/auth'));
app.use('/api/doctors', require('./routes/doctors'));
app.use('/api/appointments', require('./routes/appointments'));
app.use('/api/patients', require('./routes/patients'));
app.use('/api/sos', require('./routes/sos'));
app.use('/api/ai', require('./routes/ai'));
app.use('/api/hospitals', require('./routes/hospitals'));
app.use('/api/analytics', require('./routes/analytics'));

// Socket.io for real-time SOS alerts
io.on('connection', (socket) => {
  console.log('Client connected:', socket.id);

  socket.on('join-room', (roomId) => {
    socket.join(roomId);
    console.log(`Socket ${socket.id} joined room ${roomId}`);
  });

  socket.on('disconnect', () => {
    console.log('Client disconnected:', socket.id);
  });
});

// Make io accessible to routes
app.set('io', io);

// Error handling middleware
app.use((err, req, res, next) => {
  console.error(err.stack);
  res.status(500).json({ message: 'Something went wrong!', error: err.message });
});

const PORT = process.env.PORT || 5000;
server.listen(PORT, () => {
  console.log(`Server running on port ${PORT}`);
});









// // server.js (or wherever you init socket.io)
// const http = require('http');
// const express = require('express');
// const { verifyJWTAndGetUser } = require('./middleware/socketAuth'); // optional helper
// const app = express();
// const server = http.createServer(app);
// const io = require('socket.io')(server, { cors: { origin: '*' } });

// app.set('io', io); // so routes can `req.app.get('io')`

// io.on('connection', async (socket) => {
//   console.log('Socket connected', socket.id);

//   // Option A: If you sent token in `auth`, you can validate here and attach socket.user
//   // Example:
//   // try {
//   //   const { token } = socket.handshake.auth || {};
//   //   const user = await verifyJWTAndGetUser(token); // implement this to verify token and fetch user
//   //   socket.user = user;
//   // } catch (err) {
//   //   // invalid token — optionally disconnect
//   // }

//   // Listen for register events (client tells server which room to join)
//   socket.on('register', (payload) => {
//     // payload: { type: 'doctor'|'patient', id: '<userId>' }
//     if (!payload || !payload.type || !payload.id) return;
//     const roomName = `${payload.type}-${payload.id}`;
//     socket.join(roomName);
//     console.log(`Socket ${socket.id} joined room ${roomName}`);
//   });

//   socket.on('disconnect', () => {
//     console.log('Socket disconnected', socket.id);
//   });
// });

// server.listen(process.env.PORT || 5000, () => {
//   console.log('Server listening on port', process.env.PORT || 5000);
// });
