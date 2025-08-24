const { createSeededRNG } = require('./rng');
const { TOWERS, ENEMIES, WAVES, getEnemyHealth, getEnemySpeed } = require('./balance');

// Almacenamiento de game loops activos
const activeGameLoops = new Map();

/**
 * Clase principal del estado del juego
 */
class GameState {
  constructor(room) {
    this.room = room;
    this.rng = createSeededRNG(room.seed);
    this.tick = 0;
    this.lastTickTime = Date.now();
    this.deltaTime = 50; // 20 Hz = 50ms por tick
    
    // Estado del juego
    this.towers = new Map();
    this.enemies = new Map();
    this.projectiles = new Map();
    this.effects = [];
    
    // Estado de oleadas
    this.currentWave = 0;
    this.waveConfig = null;
    this.spawnQueue = [];
    this.spawnTimer = 0;
    this.waveTimer = 0;
    
    // Estadísticas
    this.stats = {
      enemiesKilled: 0,
      towersBuilt: 0,
      projectilesFired: 0,
      damageDealt: 0
    };
    
    // Inicializar primera oleada
    this.startNextWave();
  }

  /**
   * Inicia la siguiente oleada
   */
  startNextWave() {
    this.currentWave++;
    this.waveConfig = WAVES.getWaveConfig(this.currentWave);
    this.waveTimer = this.waveConfig.duration * 1000; // Convertir a ms
    
    // Generar enemigos para esta oleada
    this.generateWaveEnemies();
    
    console.log(`🌊 Oleada ${this.currentWave} iniciada - ${this.waveConfig.enemyCount} enemigos`);
  }

  /**
   * Genera enemigos para la oleada actual
   */
  generateWaveEnemies() {
    this.spawnQueue = [];
    const { enemyCount, spawnInterval } = this.waveConfig;
    
    // Crear patrón de spawn aleatorio
    const spawnTimes = this.rng.spawnPattern(enemyCount, this.waveConfig.duration * 1000);
    
    for (let i = 0; i < enemyCount; i++) {
      const enemyType = this.selectEnemyType();
      const enemy = this.createEnemy(enemyType, i);
      
      this.spawnQueue.push({
        enemy,
        spawnTime: spawnTimes[i] || (i * spawnInterval * 1000),
        spawned: false
      });
    }
  }

  /**
   * Selecciona el tipo de enemigo para esta oleada
   */
  selectEnemyType() {
    const types = Object.keys(ENEMIES);
    const weights = {
      normal: 0.6,
      fast: 0.25,
      tank: 0.15
    };
    
    // Ajustar pesos según la oleada
    if (this.currentWave > 10) {
      weights.tank += 0.1;
      weights.normal -= 0.05;
      weights.fast -= 0.05;
    }
    
    return this.rng.weightedChoice(weights) || 'normal';
  }

  /**
   * Crea un enemigo del tipo especificado
   */
  createEnemy(type, index) {
    const enemyConfig = ENEMIES[type.toUpperCase()];
    const enemyId = `enemy_${this.currentWave}_${index}_${Date.now()}`;
    
    // Seleccionar camino aleatorio para este enemigo
    const pathIndex = this.rng.choice([0, 1, 2, 3].slice(0, this.room.players.length));
    const path = this.room.map.paths[pathIndex];
    
    return {
      id: enemyId,
      type: type,
      health: getEnemyHealth(type, this.currentWave),
      maxHealth: getEnemyHealth(type, this.currentWave),
      speed: getEnemySpeed(type, this.currentWave),
      position: { x: path[0].x * this.room.map.tileSize, y: path[0].y * this.room.map.tileSize },
      pathIndex: 0,
      path: path,
      tileSize: this.room.map.tileSize,
      size: enemyConfig.size,
      color: enemyConfig.color,
      reward: enemyConfig.reward,
      resistance: enemyConfig.resistance
    };
  }

  /**
   * Actualiza el estado del juego en cada tick
   */
  update(deltaTime) {
    this.tick++;
    this.waveTimer -= deltaTime;
    
    // Actualizar spawn de enemigos
    this.updateEnemySpawns(deltaTime);
    
    // Actualizar enemigos existentes
    this.updateEnemies(deltaTime);
    
    // Actualizar torres
    this.updateTowers(deltaTime);
    
    // Actualizar proyectiles
    this.updateProjectiles(deltaTime);
    
    // Actualizar efectos
    this.updateEffects(deltaTime);
    
    // Verificar fin de oleada
    if (this.waveTimer <= 0 && this.spawnQueue.every(s => s.spawned) && this.enemies.size === 0) {
      this.onWaveComplete();
    }
    
    // Verificar fin del juego
    this.checkGameEnd();
  }

  /**
   * Actualiza el spawn de enemigos
   */
  updateEnemySpawns(deltaTime) {
    this.spawnTimer += deltaTime;
    
    for (const spawn of this.spawnQueue) {
      if (!spawn.spawned && this.spawnTimer >= spawn.spawnTime) {
        this.spawnEnemy(spawn.enemy);
        spawn.spawned = true;
      }
    }
  }

  /**
   * Spawna un enemigo en el mapa
   */
  spawnEnemy(enemy) {
    this.enemies.set(enemy.id, enemy);
    console.log(`👾 Enemigo ${enemy.type} spawnado en oleada ${this.currentWave}`);
  }

  /**
   * Actualiza todos los enemigos
   */
  updateEnemies(deltaTime) {
    for (const [enemyId, enemy] of this.enemies.entries()) {
      this.updateEnemy(enemy, deltaTime);
      
      // Remover enemigos muertos
      if (enemy.health <= 0) {
        this.onEnemyDeath(enemy);
        this.enemies.delete(enemyId);
      }
    }
  }

  /**
   * Actualiza un enemigo individual
   */
  updateEnemy(enemy, deltaTime) {
    // Mover enemigo por el camino
    if (enemy.pathIndex < enemy.path.length - 1) {
      const currentTile = enemy.path[enemy.pathIndex];
      const nextTile = enemy.path[enemy.pathIndex + 1];
      
      const targetX = nextTile.x * enemy.tileSize;
      const targetY = nextTile.y * enemy.tileSize;
      
      const dx = targetX - enemy.position.x;
      const dy = targetY - enemy.position.y;
      const distance = Math.sqrt(dx * dx + dy * dy);
      
      if (distance < 5) {
        // Llegó al siguiente tile
        enemy.pathIndex++;
        enemy.position.x = targetX;
        enemy.position.y = targetY;
      } else {
        // Mover hacia el siguiente tile
        const speed = enemy.speed * (deltaTime / 1000);
        const moveX = (dx / distance) * speed;
        const moveY = (dy / distance) * speed;
        
        enemy.position.x += moveX;
        enemy.position.y += moveY;
      }
    } else {
      // Enemigo llegó al final del camino
      this.onEnemyReachedEnd(enemy);
      this.enemies.delete(enemy.id);
    }
  }

  /**
   * Actualiza todas las torres
   */
  updateTowers(deltaTime) {
    for (const [towerId, tower] of this.towers.entries()) {
      this.updateTower(tower, deltaTime);
    }
  }

  /**
   * Actualiza una torre individual
   */
  updateTower(tower, deltaTime) {
    tower.lastShot += deltaTime;
    
    if (tower.lastShot >= tower.fireRate * 1000) {
      // Buscar enemigo en rango
      const target = this.findTargetInRange(tower);
      
      if (target) {
        this.fireProjectile(tower, target);
        tower.lastShot = 0;
      }
    }
  }

  /**
   * Encuentra un enemigo en rango de la torre
   */
  findTargetInRange(tower) {
    let closestEnemy = null;
    let closestDistance = Infinity;
    
    for (const enemy of this.enemies.values()) {
      const distance = this.getDistance(tower.position, enemy.position);
      
      if (distance <= tower.range && distance < closestDistance) {
        closestEnemy = enemy;
        closestDistance = distance;
      }
    }
    
    return closestEnemy;
  }

  /**
   * Dispara un proyectil desde la torre al enemigo
   */
  fireProjectile(tower, target) {
    const projectileId = `projectile_${tower.id}_${Date.now()}`;
    const projectile = {
      id: projectileId,
      towerId: tower.id,
      position: { ...tower.position },
      target: { ...target.position },
      speed: tower.projectileSpeed,
      damage: tower.damage,
      type: tower.projectileType,
      size: 4,
      color: '#FFFF00'
    };
    
    this.projectiles.set(projectileId, projectile);
    this.stats.projectilesFired++;
    
    console.log(`🎯 Torre ${tower.type} dispara a enemigo ${target.type}`);
  }

  /**
   * Actualiza todos los proyectiles
   */
  updateProjectiles(deltaTime) {
    for (const [projectileId, projectile] of this.projectiles.entries()) {
      this.updateProjectile(projectile, deltaTime);
      
      // Remover proyectiles que han llegado a su objetivo
      if (this.hasProjectileReachedTarget(projectile)) {
        this.onProjectileHit(projectile);
        this.projectiles.delete(projectileId);
      }
    }
  }

  /**
   * Actualiza un proyectil individual
   */
  updateProjectile(projectile, deltaTime) {
    const dx = projectile.target.x - projectile.position.x;
    const dy = projectile.target.y - projectile.position.y;
    const distance = Math.sqrt(dx * dx + dy * dy);
    
    if (distance > 0) {
      const speed = projectile.speed * (deltaTime / 1000);
      const moveX = (dx / distance) * speed;
      const moveY = (dy / distance) * speed;
      
      projectile.position.x += moveX;
      projectile.position.y += moveY;
    }
  }

  /**
   * Verifica si un proyectil ha llegado a su objetivo
   */
  hasProjectileReachedTarget(projectile) {
    const distance = this.getDistance(projectile.position, projectile.target);
    return distance < 10;
  }

  /**
   * Maneja el impacto de un proyectil
   */
  onProjectileHit(projectile) {
    // Buscar enemigo en la posición del impacto
    for (const enemy of this.enemies.values()) {
      const distance = this.getDistance(projectile.position, enemy.position);
      
      if (distance < enemy.size) {
        // Aplicar daño
        enemy.health -= projectile.damage;
        this.stats.damageDealt += projectile.damage;
        
        console.log(`💥 Proyectil impacta enemigo ${enemy.type} - Daño: ${projectile.damage}`);
        break;
      }
    }
  }

  /**
   * Maneja la muerte de un enemigo
   */
  onEnemyDeath(enemy) {
    // Dar oro al jugador correspondiente
    const player = this.room.players.find(p => p.pathIndex === enemy.pathIndex % this.room.players.length);
    if (player) {
      player.gold += enemy.reward;
      console.log(`💰 ${player.nickname} gana ${enemy.reward} oro por matar ${enemy.type}`);
    }
    
    this.stats.enemiesKilled++;
  }

  /**
   * Maneja cuando un enemigo llega al final del camino
   */
  onEnemyReachedEnd(enemy) {
    // Perder vidas
    const player = this.room.players.find(p => p.pathIndex === enemy.pathIndex % this.room.players.length);
    if (player) {
      player.lives -= 1;
      console.log(`💔 ${player.nickname} pierde 1 vida - Enemigo ${enemy.type} llegó al final`);
    }
  }

  /**
   * Maneja la finalización de una oleada
   */
  onWaveComplete() {
    // Dar oro por completar la oleada
    for (const player of this.room.players) {
      player.gold += this.room.balance.goldPerWave;
      console.log(`🎉 ${player.nickname} gana ${this.room.balance.goldPerWave} oro por completar oleada ${this.currentWave}`);
    }
    
    // Iniciar siguiente oleada
    this.startNextWave();
  }

  /**
   * Verifica si el juego ha terminado
   */
  checkGameEnd() {
    const alivePlayers = this.room.players.filter(p => p.lives > 0);
    
    if (alivePlayers.length === 0) {
      // Todos perdieron
      this.endGame('defeat');
    } else if (alivePlayers.length === 1 && this.room.mode === 'FFA') {
      // Solo queda un jugador en FFA
      this.endGame('victory', alivePlayers[0]);
    } else if (this.room.mode === '1v1' && alivePlayers.length === 1) {
      // Solo queda un jugador en 1v1
      this.endGame('victory', alivePlayers[0]);
    } else if (this.room.mode === '2v2') {
      // Verificar equipos en 2v2
      const team1Alive = alivePlayers.filter(p => p.pathIndex < 2).length;
      const team2Alive = alivePlayers.filter(p => p.pathIndex >= 2).length;
      
      if (team1Alive === 0) {
        this.endGame('victory', alivePlayers.find(p => p.pathIndex >= 2));
      } else if (team2Alive === 0) {
        this.endGame('victory', alivePlayers.find(p => p.pathIndex < 2));
      }
    }
  }

    /**
   * Finaliza el juego
   */
  endGame(result, winner = null) {
    console.log(`🏁 Juego terminado - Resultado: ${result}`);

    // Marcar la sala como inactiva
    this.room.isActive = false;

    // Detener el game loop
    stopGameLoop(this.room.id);
  }

  /**
   * Coloca una torre en el mapa
   */
  placeTower(playerId, tileX, tileY, type) {
    const player = this.room.players.find(p => p.id === playerId);
    if (!player) {
      return { ok: false, error: 'Jugador no encontrado' };
    }
    
    const towerConfig = TOWERS[type.toUpperCase()];
    if (!towerConfig) {
      return { ok: false, error: 'Tipo de torre inválido' };
    }
    
    if (player.gold < towerConfig.cost) {
      return { ok: false, error: 'Oro insuficiente' };
    }
    
    // Verificar que la posición no bloquee el camino
    if (this.isPositionBlockingPath(tileX, tileY, player.pathIndex)) {
      return { ok: false, error: 'Posición bloquea el camino' };
    }
    
    // Verificar que no haya otra torre en esa posición
    if (this.isPositionOccupied(tileX, tileY)) {
      return { ok: false, error: 'Posición ocupada' };
    }
    
    // Crear torre
    const towerId = `tower_${playerId}_${Date.now()}`;
    const tower = {
      id: towerId,
      playerId: playerId,
      type: type,
      position: { x: tileX * this.room.map.tileSize, y: tileY * this.room.map.tileSize },
      tileX: tileX,
      tileY: tileY,
      damage: towerConfig.damage,
      range: towerConfig.range,
      fireRate: towerConfig.fireRate,
      projectileSpeed: towerConfig.projectileSpeed,
      projectileType: towerConfig.projectileType,
      lastShot: 0,
      level: 1,
      color: towerConfig.color
    };
    
    // Agregar torre al juego
    this.towers.set(towerId, tower);
    
    // Descontar oro del jugador
    player.gold -= towerConfig.cost;
    
    // Actualizar estadísticas
    this.stats.towersBuilt++;
    
    console.log(`🏗️ Torre ${type} colocada por ${player.nickname} en (${tileX}, ${tileY})`);
    
    return { ok: true, tower: tower };
  }

  /**
   * Vende una torre
   */
  sellTower(playerId, towerId) {
    const tower = this.towers.get(towerId);
    if (!tower) {
      return { ok: false, error: 'Torre no encontrada' };
    }
    
    if (tower.playerId !== playerId) {
      return { ok: false, error: 'No puedes vender torres de otros jugadores' };
    }
    
    const player = this.room.players.find(p => p.id === playerId);
    if (!player) {
      return { ok: false, error: 'Jugador no encontrado' };
    }
    
    // Calcular reembolso (50% del costo original)
    const towerConfig = TOWERS[tower.type.toUpperCase()];
    const refund = Math.floor(towerConfig.cost * 0.5);
    
    // Dar oro al jugador
    player.gold += refund;
    
    // Remover torre
    this.towers.delete(towerId);
    
    console.log(`💰 Torre vendida por ${player.nickname} - Reembolso: ${refund} oro`);
    
    return { ok: true, gold: refund };
  }

  /**
   * Verifica si una posición bloquea el camino
   */
  isPositionBlockingPath(tileX, tileY, pathIndex) {
    const path = this.room.map.paths[pathIndex];
    if (!path) return false;
    
    // Verificar si la posición está en el camino
    return path.some(tile => tile.x === tileX && tile.y === tileY);
  }

  /**
   * Verifica si una posición está ocupada
   */
  isPositionOccupied(tileX, tileY) {
    for (const tower of this.towers.values()) {
      if (tower.tileX === tileX && tower.tileY === tileY) {
        return true;
      }
    }
    return false;
  }

  /**
   * Calcula la distancia entre dos puntos
   */
  getDistance(pos1, pos2) {
    const dx = pos1.x - pos2.x;
    const dy = pos1.y - pos2.y;
    return Math.sqrt(dx * dx + dy * dy);
  }

  /**
   * Actualiza efectos visuales
   */
  updateEffects(deltaTime) {
    this.effects = this.effects.filter(effect => {
      effect.duration -= deltaTime;
      return effect.duration > 0;
    });
  }

  /**
   * Obtiene el estado actual del juego para enviar al cliente
   */
  getGameState() {
    return {
      t: this.tick,
      playersStats: this.room.players.map(p => ({
        id: p.id,
        nickname: p.nickname,
        gold: p.gold,
        lives: p.lives,
        pathIndex: p.pathIndex
      })),
      enemies: Array.from(this.enemies.values()),
      towers: Array.from(this.towers.values()),
      projectiles: Array.from(this.projectiles.values()),
      waveInfo: {
        currentWave: this.currentWave,
        waveTimer: this.waveTimer,
        enemiesRemaining: this.spawnQueue.filter(s => !s.spawned).length + this.enemies.size
      }
    };
  }
}

/**
 * Inicia el game loop para una sala
 * @param {Object} room - Sala para la cual iniciar el juego
 * @param {Object} io - Instancia de Socket.io para emitir eventos
 */
function startGameLoop(room, io) {
  if (activeGameLoops.has(room.id)) {
    console.log(`⚠️ Game loop ya activo para sala ${room.code}`);
    return;
  }
  
  console.log(`🎮 Iniciando game loop para sala ${room.code}`);
  
  // Crear estado del juego
  const gameState = new GameState(room);
  room.gameState = gameState;
  room.isActive = true;
  
  // Iniciar loop
  const gameLoop = setInterval(() => {
    try {
      const now = Date.now();
      const deltaTime = now - gameState.lastTickTime;
      gameState.lastTickTime = now;
      
      gameState.update(deltaTime);
      
      // Emitir el estado del juego a todos los clientes en la sala
      io.to(room.id).emit('game:state', room.gameState.getGameState());
      
    } catch (error) {
      console.error(`❌ Error en game loop de sala ${room.code}:`, error);
      stopGameLoop(room.id);
    }
  }, gameState.deltaTime);
  
  activeGameLoops.set(room.id, gameLoop);
}

/**
 * Detiene el game loop de una sala
 * @param {string} roomId - ID de la sala
 */
function stopGameLoop(roomId) {
  const gameLoop = activeGameLoops.get(roomId);
  if (gameLoop) {
    clearInterval(gameLoop);
    activeGameLoops.delete(roomId);
    console.log(`⏹️ Game loop detenido para sala ${roomId}`);
  }
}

/**
 * Obtiene el estado del juego de una sala
 * @param {string} roomId - ID de la sala
 * @returns {Object|null} Estado del juego o null si no existe
 */
function getGameState(roomId) {
  const room = require('./rooms').getRoom(roomId);
  return room?.gameState || null;
}

module.exports = {
  startGameLoop,
  stopGameLoop,
  getGameState,
  GameState
};
