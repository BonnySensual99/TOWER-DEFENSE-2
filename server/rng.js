/**
 * Sistema de generación de números aleatorios con seed
 * Proporciona determinismo para spawns y eventos del juego
 */

/**
 * Genera un código de sala alfanumérico de 6 caracteres
 * @returns {string} Código de sala único
 */
function generateRoomCode() {
  const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
  let result = '';
  
  for (let i = 0; i < 6; i++) {
    result += chars.charAt(Math.floor(Math.random() * chars.length));
  }
  
  return result;
}

/**
 * Genera una seed aleatoria para la sala
 * @returns {number} Seed numérica
 */
function generateSeed() {
  return Math.floor(Math.random() * 2147483647);
}

/**
 * Clase para generador de números aleatorios con seed
 */
class SeededRNG {
  constructor(seed) {
    this.seed = seed;
    this.state = seed;
  }

  /**
   * Genera el siguiente número pseudo-aleatorio
   * @returns {number} Número entre 0 y 1
   */
  next() {
    // Implementación del algoritmo xorshift32
    this.state ^= this.state << 13;
    this.state ^= this.state >> 17;
    this.state ^= this.state << 5;
    
    // Normalizar a [0, 1)
    return (this.state >>> 0) / 4294967296;
  }

  /**
   * Genera un número entero en un rango específico
   * @param {number} min - Valor mínimo (inclusive)
   * @param {number} max - Valor máximo (inclusive)
   * @returns {number} Número entero aleatorio
   */
  nextInt(min, max) {
    return Math.floor(this.next() * (max - min + 1)) + min;
  }

  /**
   * Genera un número de punto flotante en un rango específico
   * @param {number} min - Valor mínimo
   * @param {number} max - Valor máximo
   * @returns {number} Número de punto flotante aleatorio
   */
  nextFloat(min, max) {
    return this.next() * (max - min) + min;
  }

  /**
   * Selecciona un elemento aleatorio de un array
   * @param {Array} array - Array de elementos
   * @returns {*} Elemento seleccionado aleatoriamente
   */
  choice(array) {
    if (array.length === 0) return null;
    return array[this.nextInt(0, array.length - 1)];
  }

  /**
   * Genera un offset aleatorio para spawns
   * @param {number} baseTime - Tiempo base en ms
   * @param {number} variance - Variación máxima en ms
   * @returns {number} Tiempo con offset aleatorio
   */
  spawnOffset(baseTime, variance) {
    const offset = this.nextFloat(-variance, variance);
    return Math.max(0, baseTime + offset);
  }

  /**
   * Genera una posición aleatoria en el mapa
   * @param {number} width - Ancho del mapa
   * @param {number} height - Alto del mapa
   * @returns {Object} Posición {x, y}
   */
  randomPosition(width, height) {
    return {
      x: this.nextInt(0, width - 1),
      y: this.nextInt(0, height - 1)
    };
  }

  /**
   * Genera un ángulo aleatorio en radianes
   * @returns {number} Ángulo en radianes [0, 2π)
   */
  randomAngle() {
    return this.nextFloat(0, 2 * Math.PI);
  }

  /**
   * Genera un color aleatorio en formato hexadecimal
   * @returns {string} Color en formato #RRGGBB
   */
  randomColor() {
    const r = this.nextInt(0, 255);
    const g = this.nextInt(0, 255);
    const b = this.nextInt(0, 255);
    return `#${r.toString(16).padStart(2, '0')}${g.toString(16).padStart(2, '0')}${b.toString(16).padStart(2, '0')}`;
  }

  /**
   * Genera un nombre aleatorio para enemigos
   * @returns {string} Nombre aleatorio
   */
  randomEnemyName() {
    const prefixes = ['Goblin', 'Orc', 'Troll', 'Demon', 'Undead', 'Beast', 'Shadow', 'Fire'];
    const suffixes = ['Warrior', 'Archer', 'Mage', 'Scout', 'Guard', 'Hunter', 'Slayer', 'Lord'];
    
    const prefix = this.choice(prefixes);
    const suffix = this.choice(suffixes);
    
    return `${prefix} ${suffix}`;
  }

  /**
   * Genera un offset de velocidad aleatorio
   * @param {number} baseSpeed - Velocidad base
   * @param {number} variance - Variación máxima (porcentaje)
   * @returns {number} Velocidad con variación
   */
  speedVariation(baseSpeed, variance = 0.2) {
    const variation = this.nextFloat(1 - variance, 1 + variance);
    return baseSpeed * variation;
  }

  /**
   * Genera un offset de vida aleatorio
   * @param {number} baseHealth - Vida base
   * @param {number} variance - Variación máxima (porcentaje)
   * @returns {number} Vida con variación
   */
  healthVariation(baseHealth, variance = 0.15) {
    const variation = this.nextFloat(1 - variance, 1 + variance);
    return Math.ceil(baseHealth * variation);
  }

  /**
   * Genera un patrón de spawn aleatorio
   * @param {number} count - Número de enemigos
   * @param {number} duration - Duración total en ms
   * @returns {Array} Array de tiempos de spawn
   */
  spawnPattern(count, duration) {
    const times = [];
    const interval = duration / (count + 1);
    
    for (let i = 0; i < count; i++) {
      const baseTime = interval * (i + 1);
      const offset = this.spawnOffset(baseTime, interval * 0.3);
      times.push(offset);
    }
    
    return times.sort((a, b) => a - b);
  }

  /**
   * Genera un evento aleatorio basado en probabilidades
   * @param {Object} events - Objeto con eventos y sus probabilidades
   * @returns {string|null} Nombre del evento seleccionado o null
   */
  weightedChoice(events) {
    const totalWeight = Object.values(events).reduce((sum, weight) => sum + weight, 0);
    let random = this.nextFloat(0, totalWeight);
    
    for (const [event, weight] of Object.entries(events)) {
      random -= weight;
      if (random <= 0) {
        return event;
      }
    }
    
    return null;
  }
}

/**
 * Crea una instancia de RNG con seed para una sala
 * @param {number} seed - Seed para la sala
 * @returns {SeededRNG} Instancia de RNG
 */
function createSeededRNG(seed) {
  return new SeededRNG(seed);
}

module.exports = {
  generateRoomCode,
  generateSeed,
  createSeededRNG,
  SeededRNG
};
