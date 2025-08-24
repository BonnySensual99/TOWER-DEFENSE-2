const express = require('express');
const http = require('http');
const socketIo = require('socket.io');
const cors = require('cors');
const path = require('path');
const { createRoom, joinRoom, getRoom, removePlayer } = require('./rooms');
const { startGameLoop, stopGameLoop } = require('./gameLoop');
const { validatePayload } = require('./schema');

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
  cors: {
    origin: "*",
    methods: ["GET", "POST"]
  }
});

const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.static(path.join(__dirname, '../public')));

// Ruta principal
app.get('/', (req, res) => {
  res.sendFile(path.join(__dirname, '../public/index.html'));
});

// Health check para Render
app.get('/health', (req, res) => {
  res.status(200).json({ status: 'OK', timestamp: new Date().toISOString() });
});

// Socket.io connection handling
io.on('connection', (socket) => {
  console.log(`Cliente conectado: ${socket.id}`);
  
  let currentRoomId = null;
  let currentPlayerId = null;

  // Rate limiting
  const actionCounts = new Map();
  const RATE_LIMIT = 10; // máx 10 acciones por segundo
  
  function checkRateLimit() {
    const now = Date.now();
    const window = Math.floor(now / 1000);
    
    if (!actionCounts.has(window)) {
      actionCounts.set(window, new Map());
    }
    
    const windowCounts = actionCounts.get(window);
    const currentCount = windowCounts.get(socket.id) || 0;
    
    if (currentCount >= RATE_LIMIT) {
      return false;
    }
    
    windowCounts.set(socket.id, currentCount + 1);
    return true;
  }

  // Limpiar rate limiting antiguo
  setInterval(() => {
    const now = Date.now();
    const currentWindow = Math.floor(now / 1000);
    
    for (const [window] of actionCounts) {
      if (window < currentWindow - 1) {
        actionCounts.delete(window);
      }
    }
  }, 1000);

  // Crear sala
  socket.on('room:create', async (data) => {
    if (!checkRateLimit()) {
      socket.emit('error', { message: 'Rate limit excedido' });
      return;
    }

    try {
      const { mode, nickname } = validatePayload('room:create', data);
      const result = await createRoom(mode, nickname, socket.id);
      
      if (result.ok) {
        currentRoomId = result.roomId;
        currentPlayerId = result.playerId;
        
        socket.join(result.roomId);
        
        // Obtener la sala completa
        const room = getRoom(result.roomId);
        
        // Enviar respuesta de creación con información completa
        const fullResult = {
          ...result,
          mode: room.mode,
          players: room.players,
          readyStates: room.readyStates,
          hostId: room.hostId
        };
        
        socket.emit('room:create', fullResult);
        
        // Emitir estado actualizado a todos en la sala
        io.to(result.roomId).emit('room:state', {
          players: room.players,
          readyStates: room.readyStates,
          hostId: room.hostId,
          mode: room.mode
        });
      } else {
        socket.emit('room:create', result);
      }
    } catch (error) {
      socket.emit('error', { message: error.message });
    }
  });

  // Unirse a sala
  socket.on('room:join', async (data) => {
    if (!checkRateLimit()) {
      socket.emit('error', { message: 'Rate limit excedido' });
      return;
    }

    try {
      const { roomCode, nickname } = validatePayload('room:join', data);
      const result = await joinRoom(roomCode, nickname, socket.id);
      
      if (result.ok) {
        currentRoomId = result.roomId;
        currentPlayerId = result.playerId;
        
        socket.join(result.roomId);
        
        // Obtener la sala completa
        const room = getRoom(result.roomId);
        
        // Enviar respuesta de unión con información completa
        const fullResult = {
          ...result,
          mode: room.mode,
          players: room.players,
          readyStates: room.readyStates,
          hostId: room.hostId
        };
        
        socket.emit('room:join', fullResult);
        
        // Emitir estado actualizado a todos en la sala
        io.to(result.roomId).emit('room:state', {
          players: room.players,
          readyStates: room.readyStates,
          hostId: room.hostId,
          mode: room.mode
        });
      } else {
        socket.emit('room:join', result);
      }
    } catch (error) {
      socket.emit('error', { message: error.message });
    }
  });

  // Toggle ready
  socket.on('room:ready_toggle', () => {
    if (!checkRateLimit() || !currentRoomId) return;
    
    const room = getRoom(currentRoomId);
    if (!room) return;
    
    const player = room.players.find(p => p.id === currentPlayerId);
    if (!player) return;
    
    room.readyStates[currentPlayerId] = !room.readyStates[currentPlayerId];
    
    io.to(currentRoomId).emit('room:state', {
      players: room.players,
      readyStates: room.readyStates,
      hostId: room.hostId,
      mode: room.mode
    });
  });

  // Iniciar partida
  socket.on('room:start', () => {
    if (!checkRateLimit() || !currentRoomId) return;
    
    const room = getRoom(currentRoomId);
    if (!room || room.hostId !== currentPlayerId) return;
    
    // Verificar que todos estén listos
    const allReady = Object.values(room.readyStates).every(ready => ready);
    if (!allReady) {
      socket.emit('error', { message: 'Todos los jugadores deben estar listos' });
      return;
    }
    
    // Iniciar juego
    startGameLoop(room, io);
    
    // Emitir inicio del juego
    io.to(currentRoomId).emit('game:start', {
      seed: room.seed,
      map: room.map,
      balance: room.balance
    });
  });

  // Colocar torre
  socket.on('game:place_tower', (data) => {
    if (!checkRateLimit() || !currentRoomId) return;
    
    try {
      const { tileX, tileY, type } = validatePayload('game:place_tower', data);
      const room = getRoom(currentRoomId);
      if (!room || !room.gameState) return;
      
      // Validar en servidor (implementar en gameLoop)
      const result = room.gameState.placeTower(currentPlayerId, tileX, tileY, type);
      if (result.ok) {
        io.to(currentRoomId).emit('game:event', {
          type: 'towerPlaced',
          payload: { playerId: currentPlayerId, tower: result.tower }
        });
      } else {
        socket.emit('error', { message: result.error });
      }
    } catch (error) {
      socket.emit('error', { message: error.message });
    }
  });

  // Vender torre
  socket.on('game:sell_tower', (data) => {
    if (!checkRateLimit() || !currentRoomId) return;
    
    try {
      const { towerId } = validatePayload('game:sell_tower', data);
      const room = getRoom(currentRoomId);
      if (!room || !room.gameState) return;
      
      // Validar en servidor (implementar en gameLoop)
      const result = room.gameState.sellTower(currentPlayerId, towerId);
      if (result.ok) {
        io.to(currentRoomId).emit('game:event', {
          type: 'towerSold',
          payload: { playerId: currentPlayerId, towerId, gold: result.gold }
        });
      } else {
        socket.emit('error', { message: result.error });
      }
    } catch (error) {
      socket.emit('error', { message: error.message });
    }
  });

  // Desconexión
  socket.on('disconnect', () => {
    console.log(`Cliente desconectado: ${socket.id}`);
    
    if (currentRoomId && currentPlayerId) {
      const room = getRoom(currentRoomId);
      if (room) {
        removePlayer(currentRoomId, currentPlayerId);
        
        // Si la sala quedó vacía, detener el juego
        if (room.players.length === 0) {
          stopGameLoop(currentRoomId);
        } else {
          // Emitir estado actualizado
          io.to(currentRoomId).emit('room:state', {
            players: room.players,
            readyStates: room.readyStates,
            hostId: room.hostId,
            mode: room.mode
          });
        }
      }
    }
  });
});

// Iniciar servidor
server.listen(PORT, () => {
  console.log(`🚀 Servidor Tower Defense ejecutándose en puerto ${PORT}`);
  console.log(`📱 Abre http://localhost:${PORT} en tu navegador`);
});

// Manejo de señales para cierre limpio
process.on('SIGINT', () => {
  console.log('\n🛑 Cerrando servidor...');
  server.close(() => {
    console.log('✅ Servidor cerrado correctamente');
    process.exit(0);
  });
});

process.on('SIGTERM', () => {
  console.log('\n🛑 Señal SIGTERM recibida, cerrando servidor...');
  server.close(() => {
    console.log('✅ Servidor cerrado correctamente');
    process.exit(0);
  });
});
