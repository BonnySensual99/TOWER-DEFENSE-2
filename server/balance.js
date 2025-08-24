/**
 * Sistema de balance del juego
 * Define constantes para torres, enemigos, oleadas y economía
 */

/**
 * Configuración de balance por modo de juego
 * @param {string} mode - Modo de juego (1v1, 2v2, FFA)
 * @returns {Object} Configuración de balance
 */
function getBalanceConfig(mode) {
  const baseConfig = {
    startingGold: 100,
    startingLives: 20,
    goldPerKill: 10,
    goldPerWave: 25,
    livesPerEnemy: 1
  };

  switch (mode) {
    case '1v1':
      return {
        ...baseConfig,
        startingGold: 150,
        startingLives: 25,
        goldPerKill: 15
      };
    
    case '2v2':
      return {
        ...baseConfig,
        startingGold: 120,
        startingLives: 22,
        goldPerKill: 12
      };
    
    case 'FFA':
      return {
        ...baseConfig,
        startingGold: 100,
        startingLives: 20,
        goldPerKill: 10
      };
    
    default:
      return baseConfig;
  }
}

/**
 * Configuración de torres
 */
const TOWERS = {
  FAST: {
    id: 'fast',
    name: 'Torre Rápida',
    cost: 50,
    damage: 15,
    range: 120,
    fireRate: 0.3, // segundos entre disparos
    projectileSpeed: 300,
    projectileType: 'bullet',
    color: '#00FF00',
    description: 'Dispara rápido pero con poco daño'
  },
  
  HEAVY: {
    id: 'heavy',
    name: 'Torre Pesada',
    cost: 100,
    damage: 45,
    range: 150,
    fireRate: 1.2,
    projectileSpeed: 250,
    projectileType: 'cannon',
    color: '#FF0000',
    description: 'Alto daño pero lenta'
  },
  
  AREA: {
    id: 'area',
    name: 'Torre de Área',
    cost: 150,
    damage: 25,
    range: 100,
    fireRate: 0.8,
    projectileSpeed: 200,
    projectileType: 'explosion',
    splashRadius: 60,
    color: '#FF8800',
    description: 'Daño en área'
  }
};

/**
 * Configuración de enemigos
 */
const ENEMIES = {
  NORMAL: {
    id: 'normal',
    name: 'Enemigo Normal',
    baseHealth: 100,
    baseSpeed: 60, // píxeles por segundo
    reward: 10,
    color: '#888888',
    size: 20,
    resistance: {
      physical: 1.0,
      magical: 1.0
    }
  },
  
  FAST: {
    id: 'fast',
    name: 'Enemigo Rápido',
    baseHealth: 60,
    baseSpeed: 120,
    reward: 15,
    color: '#00FFFF',
    size: 16,
    resistance: {
      physical: 0.8,
      magical: 1.2
    }
  },
  
  TANK: {
    id: 'tank',
    name: 'Enemigo Tanque',
    baseHealth: 300,
    baseSpeed: 30,
    reward: 25,
    color: '#800080',
    size: 28,
    resistance: {
      physical: 1.5,
      magical: 0.7
    }
  }
};

/**
 * Configuración de oleadas
 */
const WAVES = {
  baseEnemyCount: 10,
  enemyIncrease: 3, // +3 enemigos por oleada
  healthMultiplier: 1.15, // +15% vida por oleada
  speedMultiplier: 1.05, // +5% velocidad por oleada
  bossWaveInterval: 5, // Boss cada 5 oleadas
  
  // Configuración por oleada
  getWaveConfig: (waveNumber) => {
    const isBossWave = waveNumber % WAVES.bossWaveInterval === 0;
    const enemyCount = WAVES.baseEnemyCount + (waveNumber - 1) * WAVES.enemyIncrease;
    const healthMultiplier = Math.pow(WAVES.healthMultiplier, waveNumber - 1);
    const speedMultiplier = Math.pow(WAVES.speedMultiplier, waveNumber - 1);
    
    return {
      waveNumber,
      enemyCount,
      healthMultiplier,
      speedMultiplier,
      isBossWave,
      duration: Math.max(30, enemyCount * 2), // segundos
      spawnInterval: Math.max(0.5, 3 - (waveNumber * 0.1)) // segundos entre spawns
    };
  }
};

/**
 * Configuración de proyectiles
 */
const PROJECTILES = {
  BULLET: {
    id: 'bullet',
    speed: 300,
    size: 4,
    color: '#FFFF00',
    trail: true,
    trailLength: 3
  },
  
  CANNON: {
    id: 'cannon',
    speed: 250,
    size: 8,
    color: '#FF6600',
    trail: true,
    trailLength: 5
  },
  
  EXPLOSION: {
    id: 'explosion',
    speed: 200,
    size: 12,
    color: '#FF4400',
    trail: false,
    splashRadius: 60
  }
};

/**
 * Configuración de efectos visuales
 */
const EFFECTS = {
  TOWER_PLACE: {
    duration: 1000,
    color: '#00FF00',
    alpha: 0.7
  },
  
  ENEMY_DEATH: {
    duration: 800,
    color: '#FF0000',
    alpha: 0.8,
    particles: 8
  },
  
  TOWER_ATTACK: {
    duration: 200,
    color: '#FFFF00',
    alpha: 0.9
  }
};

/**
 * Configuración de sonidos (placeholders para futuras implementaciones)
 */
const SOUNDS = {
  TOWER_PLACE: 'tower_place.wav',
  ENEMY_DEATH: 'enemy_death.wav',
  TOWER_ATTACK: 'tower_attack.wav',
  WAVE_START: 'wave_start.wav',
  GAME_OVER: 'game_over.wav'
};

/**
 * Configuración de dificultad
 */
const DIFFICULTY = {
  EASY: {
    name: 'Fácil',
    healthMultiplier: 0.8,
    speedMultiplier: 0.9,
    goldMultiplier: 1.2,
    livesMultiplier: 1.3
  },
  
  NORMAL: {
    name: 'Normal',
    healthMultiplier: 1.0,
    speedMultiplier: 1.0,
    goldMultiplier: 1.0,
    livesMultiplier: 1.0
  },
  
  HARD: {
    name: 'Difícil',
    healthMultiplier: 1.3,
    speedMultiplier: 1.2,
    goldMultiplier: 0.8,
    livesMultiplier: 0.8
  }
};

/**
 * Configuración de logros y recompensas
 */
const ACHIEVEMENTS = {
  FIRST_WAVE: {
    id: 'first_wave',
    name: 'Primera Oleada',
    description: 'Sobrevive a tu primera oleada',
    reward: 50
  },
  
  TOWER_MASTER: {
    id: 'tower_master',
    name: 'Maestro de Torres',
    description: 'Construye 10 torres en una partida',
    reward: 100
  },
  
  SURVIVOR: {
    id: 'survivor',
    name: 'Sobreviviente',
    description: 'Sobrevive a 10 oleadas',
    reward: 200
  }
};

/**
 * Configuración de estadísticas del juego
 */
const STATS = {
  maxTowersPerPlayer: 20,
  maxEnemiesOnScreen: 100,
  maxProjectilesOnScreen: 200,
  tickRate: 20, // Hz
  renderRate: 60, // FPS
  interpolationDelay: 100 // ms para interpolación del cliente
};

/**
 * Obtiene el costo de mejora de una torre
 * @param {string} towerType - Tipo de torre
 * @param {number} currentLevel - Nivel actual
 * @returns {number} Costo de mejora
 */
function getUpgradeCost(towerType, currentLevel) {
  const baseCost = TOWERS[towerType.toUpperCase()]?.cost || 100;
  return Math.floor(baseCost * Math.pow(1.5, currentLevel));
}

/**
 * Obtiene el daño de una torre considerando su nivel
 * @param {string} towerType - Tipo de torre
 * @param {number} level - Nivel de la torre
 * @returns {number} Daño total
 */
function getTowerDamage(towerType, level = 1) {
  const baseDamage = TOWERS[towerType.toUpperCase()]?.damage || 20;
  return Math.floor(baseDamage * Math.pow(1.2, level - 1));
}

/**
 * Obtiene la vida de un enemigo considerando la oleada
 * @param {string} enemyType - Tipo de enemigo
 * @param {number} waveNumber - Número de oleada
 * @returns {number} Vida total
 */
function getEnemyHealth(enemyType, waveNumber = 1) {
  const baseHealth = ENEMIES[enemyType.toUpperCase()]?.baseHealth || 100;
  const waveMultiplier = Math.pow(WAVES.healthMultiplier, waveNumber - 1);
  return Math.ceil(baseHealth * waveMultiplier);
}

/**
 * Obtiene la velocidad de un enemigo considerando la oleada
 * @param {string} enemyType - Tipo de enemigo
 * @param {number} waveNumber - Número de oleada
 * @returns {number} Velocidad total
 */
function getEnemySpeed(enemyType, waveNumber = 1) {
  const baseSpeed = ENEMIES[enemyType.toUpperCase()]?.baseSpeed || 60;
  const waveMultiplier = Math.pow(WAVES.speedMultiplier, waveNumber - 1);
  return Math.ceil(baseSpeed * waveMultiplier);
}

module.exports = {
  getBalanceConfig,
  TOWERS,
  ENEMIES,
  WAVES,
  PROJECTILES,
  EFFECTS,
  SOUNDS,
  DIFFICULTY,
  ACHIEVEMENTS,
  STATS,
  getUpgradeCost,
  getTowerDamage,
  getEnemyHealth,
  getEnemySpeed
};
