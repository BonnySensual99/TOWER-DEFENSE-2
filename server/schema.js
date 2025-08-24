/**
 * Sistema de validación de payloads para eventos de Socket.io
 * Valida la estructura y tipos de datos recibidos del cliente
 */

/**
 * Esquemas de validación para cada tipo de evento
 */
const SCHEMAS = {
  'room:create': {
    mode: { type: 'string', required: true, enum: ['1v1', '2v2', 'FFA'] },
    nickname: { type: 'string', required: true, minLength: 2, maxLength: 20 }
  },
  
  'room:join': {
    roomCode: { type: 'string', required: true, pattern: /^[A-Z0-9]{6}$/ },
    nickname: { type: 'string', required: true, minLength: 2, maxLength: 20 }
  },
  
  'room:ready_toggle': {
    // No requiere parámetros
  },
  
  'room:start': {
    // No requiere parámetros
  },
  
  'game:place_tower': {
    tileX: { type: 'number', required: true, min: 0, max: 19 },
    tileY: { type: 'number', required: true, min: 0, max: 11 },
    type: { type: 'string', required: true, enum: ['fast', 'heavy', 'area'] }
  },
  
  'game:sell_tower': {
    towerId: { type: 'string', required: true, pattern: /^tower_\w+$/ }
  }
};

/**
 * Tipos de datos soportados para validación
 */
const TYPE_VALIDATORS = {
  string: (value, schema) => {
    if (typeof value !== 'string') {
      throw new Error(`Se esperaba string, se recibió ${typeof value}`);
    }
    
    if (schema.minLength && value.length < schema.minLength) {
      throw new Error(`Longitud mínima: ${schema.minLength} caracteres`);
    }
    
    if (schema.maxLength && value.length > schema.maxLength) {
      throw new Error(`Longitud máxima: ${schema.maxLength} caracteres`);
    }
    
    if (schema.pattern && !schema.pattern.test(value)) {
      throw new Error(`Formato inválido: ${schema.pattern}`);
    }
    
    if (schema.enum && !schema.enum.includes(value)) {
      throw new Error(`Valor inválido. Opciones válidas: ${schema.enum.join(', ')}`);
    }
    
    return value;
  },
  
  number: (value, schema) => {
    if (typeof value !== 'number' || isNaN(value)) {
      throw new Error(`Se esperaba número, se recibió ${typeof value}`);
    }
    
    if (schema.min !== undefined && value < schema.min) {
      throw new Error(`Valor mínimo: ${schema.min}`);
    }
    
    if (schema.max !== undefined && value > schema.max) {
      throw new Error(`Valor máximo: ${schema.max}`);
    }
    
    if (schema.integer && !Number.isInteger(value)) {
      throw new Error('Se esperaba un número entero');
    }
    
    return value;
  },
  
  boolean: (value, schema) => {
    if (typeof value !== 'boolean') {
      throw new Error(`Se esperaba boolean, se recibió ${typeof value}`);
    }
    return value;
  },
  
  array: (value, schema) => {
    if (!Array.isArray(value)) {
      throw new Error(`Se esperaba array, se recibió ${typeof value}`);
    }
    
    if (schema.minLength && value.length < schema.minLength) {
      throw new Error(`Longitud mínima del array: ${schema.minLength}`);
    }
    
    if (schema.maxLength && value.length > schema.maxLength) {
      throw new Error(`Longitud máxima del array: ${schema.maxLength}`);
    }
    
    if (schema.items) {
      value.forEach((item, index) => {
        try {
          validateValue(item, schema.items);
        } catch (error) {
          throw new Error(`Elemento ${index}: ${error.message}`);
        }
      });
    }
    
    return value;
  },
  
  object: (value, schema) => {
    if (typeof value !== 'object' || value === null || Array.isArray(value)) {
      throw new Error(`Se esperaba object, se recibió ${typeof value}`);
    }
    
    if (schema.properties) {
      const validated = {};
      
      // Validar propiedades requeridas
      for (const [propName, propSchema] of Object.entries(schema.properties)) {
        if (propSchema.required && !(propName in value)) {
          throw new Error(`Propiedad requerida faltante: ${propName}`);
        }
        
        if (propName in value) {
          try {
            validated[propName] = validateValue(value[propName], propSchema);
          } catch (error) {
            throw new Error(`Propiedad ${propName}: ${error.message}`);
          }
        }
      }
      
      // Validar propiedades adicionales no permitidas
      if (!schema.additionalProperties) {
        const extraProps = Object.keys(value).filter(key => !(key in schema.properties));
        if (extraProps.length > 0) {
          throw new Error(`Propiedades no permitidas: ${extraProps.join(', ')}`);
        }
      }
      
      return validated;
    }
    
    return value;
  }
};

/**
 * Valida un valor individual contra un esquema
 * @param {*} value - Valor a validar
 * @param {Object} schema - Esquema de validación
 * @returns {*} Valor validado
 */
function validateValue(value, schema) {
  const validator = TYPE_VALIDATORS[schema.type];
  if (!validator) {
    throw new Error(`Tipo de dato no soportado: ${schema.type}`);
  }
  
  return validator(value, schema);
}

/**
 * Valida un payload completo contra un esquema de evento
 * @param {string} eventType - Tipo de evento a validar
 * @param {Object} payload - Payload a validar
 * @returns {Object} Payload validado
 */
function validatePayload(eventType, payload) {
  const schema = SCHEMAS[eventType];
  if (!schema) {
    throw new Error(`Esquema no encontrado para evento: ${eventType}`);
  }
  
  // Si no hay propiedades, el payload debe estar vacío
  if (Object.keys(schema).length === 0) {
    if (payload && Object.keys(payload).length > 0) {
      throw new Error(`Evento ${eventType} no requiere parámetros`);
    }
    return {};
  }
  
  // Validar como objeto
  return validateValue(payload, {
    type: 'object',
    properties: schema,
    additionalProperties: false
  });
}

/**
 * Valida un payload de creación de sala
 * @param {Object} payload - Payload a validar
 * @returns {Object} Payload validado
 */
function validateCreateRoom(payload) {
  return validatePayload('room:create', payload);
}

/**
 * Valida un payload de unión a sala
 * @param {Object} payload - Payload a validar
 * @returns {Object} Payload validado
 */
function validateJoinRoom(payload) {
  return validatePayload('room:join', payload);
}

/**
 * Valida un payload de colocación de torre
 * @param {Object} payload - Payload a validar
 * @returns {Object} Payload validado
 */
function validatePlaceTower(payload) {
  return validatePayload('game:place_tower', payload);
}

/**
 * Valida un payload de venta de torre
 * @param {Object} payload - Payload a validar
 * @returns {Object} Payload validado
 */
function validateSellTower(payload) {
  return validatePayload('game:sell_tower', payload);
}

/**
 * Valida que un nickname sea válido
 * @param {string} nickname - Nickname a validar
 * @returns {boolean} True si es válido
 */
function isValidNickname(nickname) {
  try {
    validateValue(nickname, {
      type: 'string',
      minLength: 2,
      maxLength: 20
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Valida que un código de sala sea válido
 * @param {string} roomCode - Código de sala a validar
 * @returns {boolean} True si es válido
 */
function isValidRoomCode(roomCode) {
  try {
    validateValue(roomCode, {
      type: 'string',
      pattern: /^[A-Z0-9]{6}$/
    });
    return true;
  } catch {
    return false;
  }
}

/**
 * Valida que una posición de tile sea válida
 * @param {number} x - Coordenada X
 * @param {number} y - Coordenada Y
 * @returns {boolean} True si es válida
 */
function isValidTilePosition(x, y) {
  try {
    validateValue(x, { type: 'number', min: 0, max: 19, integer: true });
    validateValue(y, { type: 'number', min: 0, max: 11, integer: true });
    return true;
  } catch {
    return false;
  }
}

/**
 * Sanitiza un string para prevenir inyección de código
 * @param {string} input - String a sanitizar
 * @returns {string} String sanitizado
 */
function sanitizeString(input) {
  if (typeof input !== 'string') return '';
  
  return input
    .replace(/[<>]/g, '') // Remover < y >
    .replace(/javascript:/gi, '') // Remover javascript:
    .replace(/on\w+=/gi, '') // Remover event handlers
    .trim();
}

/**
 * Sanitiza un payload completo
 * @param {Object} payload - Payload a sanitizar
 * @returns {Object} Payload sanitizado
 */
function sanitizePayload(payload) {
  if (!payload || typeof payload !== 'object') return {};
  
  const sanitized = {};
  for (const [key, value] of Object.entries(payload)) {
    if (typeof value === 'string') {
      sanitized[key] = sanitizeString(value);
    } else if (typeof value === 'object' && value !== null) {
      sanitized[key] = sanitizePayload(value);
    } else {
      sanitized[key] = value;
    }
  }
  
  return sanitized;
}

module.exports = {
  validatePayload,
  validateCreateRoom,
  validateJoinRoom,
  validatePlaceTower,
  validateSellTower,
  isValidNickname,
  isValidRoomCode,
  isValidTilePosition,
  sanitizeString,
  sanitizePayload,
  SCHEMAS
};
