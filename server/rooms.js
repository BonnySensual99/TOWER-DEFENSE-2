const { generateRoomCode, generateSeed } = require('./rng');
const { getBalanceConfig } = require('./balance');

// Almacenamiento de salas en memoria
const rooms = new Map();
const roomCodes = new Map(); // roomCode -> roomId

/**
 * Crea una nueva sala de juego
 * @param {string} mode - Modo de juego (1v1, 2v2, FFA)
 * @param {string} nickname - Nombre del jugador host
 * @param {string} socketId - ID del socket del host
 * @returns {Object} Resultado de la creación
 */
function createRoom(mode, nickname, socketId) {
  // Validar modo
  const validModes = ['1v1', '2v2', 'FFA'];
  if (!validModes.includes(mode)) {
    return { ok: false, error: 'Modo de juego inválido' };
  }

  // Generar código único de sala
  let roomCode;
  let attempts = 0;
  do {
    roomCode = generateRoomCode();
    attempts++;
    if (attempts > 100) {
      return { ok: false, error: 'Error generando código de sala' };
    }
  } while (roomCodes.has(roomCode));

  // Generar ID único de sala
  const roomId = `room_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  
  // Crear jugador host
  const playerId = `player_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const host = {
    id: playerId,
    nickname: nickname,
    socketId: socketId,
    isHost: true,
    gold: getBalanceConfig(mode).startingGold,
    lives: getBalanceConfig(mode).startingLives,
    pathIndex: 0 // Índice del camino para este jugador
  };

  // Crear sala
  const room = {
    id: roomId,
    code: roomCode,
    mode: mode,
    hostId: playerId,
    players: [host],
    readyStates: { [playerId]: false },
    maxPlayers: getMaxPlayers(mode),
    seed: generateSeed(),
    map: generateMap(mode),
    balance: getBalanceConfig(mode),
    gameState: null,
    isActive: false,
    createdAt: Date.now()
  };

  // Almacenar sala
  rooms.set(roomId, room);
  roomCodes.set(roomCode, roomId);

  console.log(`🏠 Sala creada: ${roomCode} (${roomId}) - Modo: ${mode}`);

  return {
    ok: true,
    roomId: roomId,
    roomCode: roomCode,
    playerId: playerId,
    isHost: true
  };
}

/**
 * Une un jugador a una sala existente
 * @param {string} roomCode - Código de la sala
 * @param {string} nickname - Nombre del jugador
 * @param {string} socketId - ID del socket del jugador
 * @returns {Object} Resultado de la unión
 */
function joinRoom(roomCode, nickname, socketId) {
  // Buscar sala por código
  const roomId = roomCodes.get(roomCode);
  if (!roomId) {
    return { ok: false, error: 'Código de sala inválido' };
  }

  const room = rooms.get(roomId);
  if (!room) {
    return { ok: false, error: 'Sala no encontrada' };
  }

  // Verificar si la sala está llena
  if (room.players.length >= room.maxPlayers) {
    return { ok: false, error: 'Sala llena' };
  }

  // Verificar si la partida ya comenzó
  if (room.isActive) {
    return { ok: false, error: 'La partida ya comenzó' };
  }

  // Verificar si el nickname ya existe en la sala
  const existingPlayer = room.players.find(p => p.nickname === nickname);
  if (existingPlayer) {
    return { ok: false, error: 'Ya existe un jugador con ese nombre' };
  }

  // Crear nuevo jugador
  const playerId = `player_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`;
  const player = {
    id: playerId,
    nickname: nickname,
    socketId: socketId,
    isHost: false,
    gold: room.balance.startingGold,
    lives: room.balance.startingLives,
    pathIndex: room.players.length // Asignar siguiente camino disponible
  };

  // Agregar jugador a la sala
  room.players.push(player);
  room.readyStates[playerId] = false;

  console.log(`👤 Jugador ${nickname} se unió a sala ${roomCode}`);

  return {
    ok: true,
    roomId: roomId,
    roomCode: roomCode,
    playerId: playerId,
    isHost: false
  };
}

/**
 * Obtiene una sala por ID
 * @param {string} roomId - ID de la sala
 * @returns {Object|null} Sala o null si no existe
 */
function getRoom(roomId) {
  return rooms.get(roomId) || null;
}

/**
 * Obtiene una sala por código
 * @param {string} roomCode - Código de la sala
 * @returns {Object|null} Sala o null si no existe
 */
function getRoomByCode(roomCode) {
  const roomId = roomCodes.get(roomCode);
  return roomId ? rooms.get(roomId) : null;
}

/**
 * Remueve un jugador de una sala
 * @param {string} roomId - ID de la sala
 * @param {string} playerId - ID del jugador
 */
function removePlayer(roomId, playerId) {
  const room = rooms.get(roomId);
  if (!room) return;

  const playerIndex = room.players.findIndex(p => p.id === playerId);
  if (playerIndex === -1) return;

  const player = room.players[playerIndex];
  console.log(`👋 Jugador ${player.nickname} removido de sala ${room.code}`);

  // Remover jugador
  room.players.splice(playerIndex, 0);
  delete room.readyStates[playerId];

  // Si era el host, asignar nuevo host
  if (player.isHost && room.players.length > 0) {
    const newHost = room.players[0];
    newHost.isHost = true;
    room.hostId = newHost.id;
    console.log(`👑 Nuevo host: ${newHost.nickname}`);
  }

  // Si la sala quedó vacía, eliminarla
  if (room.players.length === 0) {
    rooms.delete(roomId);
    roomCodes.delete(room.code);
    console.log(`🗑️ Sala ${room.code} eliminada (vacía)`);
  }
}

/**
 * Obtiene el número máximo de jugadores para un modo
 * @param {string} mode - Modo de juego
 * @returns {number} Número máximo de jugadores
 */
function getMaxPlayers(mode) {
  switch (mode) {
    case '1v1': return 2;
    case '2v2': return 4;
    case 'FFA': return 4;
    default: return 2;
  }
}

/**
 * Genera un mapa básico para el modo especificado
 * @param {string} mode - Modo de juego
 * @returns {Object} Configuración del mapa
 */
function generateMap(mode) {
  const baseMap = {
    width: 20,
    height: 12,
    tileSize: 40,
    paths: []
  };

  switch (mode) {
    case '1v1':
      // Dos caminos paralelos horizontales
      baseMap.paths = [
        // Camino del jugador 1 (arriba)
        [
          { x: 0, y: 2 }, { x: 1, y: 2 }, { x: 2, y: 2 }, { x: 3, y: 2 },
          { x: 4, y: 2 }, { x: 5, y: 2 }, { x: 6, y: 2 }, { x: 7, y: 2 },
          { x: 8, y: 2 }, { x: 9, y: 2 }, { x: 10, y: 2 }, { x: 11, y: 2 },
          { x: 12, y: 2 }, { x: 13, y: 2 }, { x: 14, y: 2 }, { x: 15, y: 2 },
          { x: 16, y: 2 }, { x: 17, y: 2 }, { x: 18, y: 2 }, { x: 19, y: 2 }
        ],
        // Camino del jugador 2 (abajo)
        [
          { x: 0, y: 9 }, { x: 1, y: 9 }, { x: 2, y: 9 }, { x: 3, y: 9 },
          { x: 4, y: 9 }, { x: 5, y: 9 }, { x: 6, y: 9 }, { x: 7, y: 9 },
          { x: 8, y: 9 }, { x: 9, y: 9 }, { x: 10, y: 9 }, { x: 11, y: 9 },
          { x: 12, y: 9 }, { x: 13, y: 9 }, { x: 14, y: 9 }, { x: 15, y: 9 },
          { x: 16, y: 9 }, { x: 17, y: 9 }, { x: 18, y: 9 }, { x: 19, y: 9 }
        ]
      ];
      break;

    case '2v2':
      // Cuatro caminos paralelos horizontales
      baseMap.paths = [
        // Jugador 1 (arriba)
        [
          { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 },
          { x: 4, y: 1 }, { x: 5, y: 1 }, { x: 6, y: 1 }, { x: 7, y: 1 },
          { x: 8, y: 1 }, { x: 9, y: 1 }, { x: 10, y: 1 }, { x: 11, y: 1 },
          { x: 12, y: 1 }, { x: 13, y: 1 }, { x: 14, y: 1 }, { x: 15, y: 1 },
          { x: 16, y: 1 }, { x: 17, y: 1 }, { x: 18, y: 1 }, { x: 19, y: 1 }
        ],
        // Jugador 2 (segundo)
        [
          { x: 0, y: 3 }, { x: 1, y: 3 }, { x: 2, y: 3 }, { x: 3, y: 3 },
          { x: 4, y: 3 }, { x: 5, y: 3 }, { x: 6, y: 3 }, { x: 7, y: 3 },
          { x: 8, y: 3 }, { x: 9, y: 3 }, { x: 10, y: 3 }, { x: 11, y: 3 },
          { x: 12, y: 3 }, { x: 13, y: 3 }, { x: 14, y: 3 }, { x: 15, y: 3 },
          { x: 16, y: 3 }, { x: 17, y: 3 }, { x: 18, y: 3 }, { x: 19, y: 3 }
        ],
        // Jugador 3 (tercero)
        [
          { x: 0, y: 8 }, { x: 1, y: 8 }, { x: 2, y: 8 }, { x: 3, y: 8 },
          { x: 4, y: 8 }, { x: 5, y: 8 }, { x: 6, y: 8 }, { x: 7, y: 8 },
          { x: 8, y: 8 }, { x: 9, y: 8 }, { x: 10, y: 8 }, { x: 11, y: 8 },
          { x: 12, y: 8 }, { x: 13, y: 8 }, { x: 14, y: 8 }, { x: 15, y: 8 },
          { x: 16, y: 8 }, { x: 17, y: 8 }, { x: 18, y: 8 }, { x: 19, y: 8 }
        ],
        // Jugador 4 (abajo)
        [
          { x: 0, y: 10 }, { x: 1, y: 10 }, { x: 2, y: 10 }, { x: 3, y: 10 },
          { x: 4, y: 10 }, { x: 5, y: 10 }, { x: 6, y: 10 }, { x: 7, y: 10 },
          { x: 8, y: 10 }, { x: 9, y: 10 }, { x: 10, y: 10 }, { x: 11, y: 10 },
          { x: 12, y: 10 }, { x: 13, y: 10 }, { x: 14, y: 10 }, { x: 15, y: 10 },
          { x: 16, y: 10 }, { x: 17, y: 10 }, { x: 18, y: 10 }, { x: 19, y: 10 }
        ]
      ];
      break;

    case 'FFA':
      // Cuatro caminos paralelos horizontales (similar a 2v2 pero sin equipos)
      baseMap.paths = [
        // Jugador 1
        [
          { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 },
          { x: 4, y: 1 }, { x: 5, y: 1 }, { x: 6, y: 1 }, { x: 7, y: 1 },
          { x: 8, y: 1 }, { x: 9, y: 1 }, { x: 10, y: 1 }, { x: 11, y: 1 },
          { x: 12, y: 1 }, { x: 13, y: 1 }, { x: 14, y: 1 }, { x: 15, y: 1 },
          { x: 16, y: 1 }, { x: 17, y: 1 }, { x: 18, y: 1 }, { x: 19, y: 1 }
        ],
        // Jugador 2
        [
          { x: 0, y: 3 }, { x: 1, y: 3 }, { x: 2, y: 3 }, { x: 3, y: 3 },
          { x: 4, y: 3 }, { x: 5, y: 3 }, { x: 6, y: 3 }, { x: 7, y: 3 },
          { x: 8, y: 3 }, { x: 9, y: 3 }, { x: 10, y: 3 }, { x: 11, y: 3 },
          { x: 12, y: 3 }, { x: 13, y: 3 }, { x: 14, y: 3 }, { x: 15, y: 3 },
          { x: 16, y: 3 }, { x: 17, y: 3 }, { x: 18, y: 3 }, { x: 19, y: 3 }
        ],
        // Jugador 3
        [
          { x: 0, y: 8 }, { x: 1, y: 8 }, { x: 2, y: 8 }, { x: 3, y: 8 },
          { x: 4, y: 8 }, { x: 5, y: 8 }, { x: 6, y: 8 }, { x: 7, y: 8 },
          { x: 8, y: 8 }, { x: 9, y: 8 }, { x: 10, y: 8 }, { x: 11, y: 8 },
          { x: 12, y: 8 }, { x: 13, y: 8 }, { x: 14, y: 8 }, { x: 15, y: 8 },
          { x: 16, y: 8 }, { x: 17, y: 8 }, { x: 18, y: 8 }, { x: 19, y: 8 }
        ],
        // Jugador 4
        [
          { x: 0, y: 10 }, { x: 1, y: 10 }, { x: 2, y: 10 }, { x: 3, y: 10 },
          { x: 4, y: 10 }, { x: 5, y: 10 }, { x: 6, y: 10 }, { x: 7, y: 10 },
          { x: 8, y: 10 }, { x: 9, y: 10 }, { x: 10, y: 10 }, { x: 11, y: 10 },
          { x: 12, y: 10 }, { x: 13, y: 10 }, { x: 14, y: 10 }, { x: 15, y: 10 },
          { x: 16, y: 10 }, { x: 17, y: 10 }, { x: 18, y: 10 }, { x: 19, y: 10 }
        ]
      ];
      break;
  }

  return baseMap;
}

/**
 * Limpia salas inactivas (más de 1 hora)
 */
function cleanupInactiveRooms() {
  const now = Date.now();
  const MAX_AGE = 60 * 60 * 1000; // 1 hora

  for (const [roomId, room] of rooms.entries()) {
    if (now - room.createdAt > MAX_AGE && !room.isActive) {
      rooms.delete(roomId);
      roomCodes.delete(room.code);
      console.log(`🧹 Sala ${room.code} limpiada por inactividad`);
    }
  }
}

// Limpiar salas inactivas cada 30 minutos
setInterval(cleanupInactiveRooms, 30 * 60 * 1000);

module.exports = {
  createRoom,
  joinRoom,
  getRoom,
  getRoomByCode,
  removePlayer,
  getMaxPlayers,
  generateMap
};
