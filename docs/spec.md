# Tower Defense Online — Especificación

## Objetivo
Juego Tower Defense **multijugador online** con **salas privadas por código** y **modos 1v1, 2v2 y FFA (hasta 4)**. Código estable, bien comentado, estético y listo para desplegar.

## Stack y estructura
- Frontend: **HTML, CSS, JS vanilla** con `<canvas>`.
- Backend: **Node.js + Express + Socket.io (v4+)**.
- Estado en memoria por sala (sin DB).
- Estructura:
  /tower-defense
    /public
      index.html
      style.css
      menu.js       # UI y navegación (menú, lobby, resultados)
      game.js       # render, input, lógica cliente
      net.js        # capa cliente de sockets (emit/on)
      assets/       # (placeholders)
    /server
      server.js     # Express + Socket.io + bootstrap
      rooms.js      # gestión de salas y jugadores
      gameLoop.js   # simulación servidor (ticks)
      schema.js     # validación de payloads (JSDoc/types)
      rng.js        # PRNG con seed por sala
      balance.js    # constantes de torres/enemigos/oleadas
    package.json
    README.md

## Menú, lobby y salas
- Pantallas:
  1) **Menú principal**: Crear partida / Unirse con código / Seleccionar modo (1v1, 2v2, FFA).
  2) **Lobby**: muestra **código** (ej. `AB12CD`), lista de jugadores, estado “Listo”, botón **Iniciar** (solo host), expulsar.
  3) **Juego**: canvas a pantalla completa; HUD con **Vidas**, **Oro**, **Ronda** y **progreso de oleada**.
  4) **Resultados**: ganador/es + “Volver al menú”.
- Salas:
  - Código alfanumérico de 6 chars único.
  - Máx. 4 jugadores; si está llena, devolver error legible.
  - Host puede iniciar al estar todos listos.
  - **Reconexion**: permitir re-entrar con el mismo nombre+token mientras la partida siga viva.

## Modos
- **1v1**: 2 caminos independientes; gana quien más aguanta.
- **2v2**: equipos; cada jugador gestiona su oro/torres; gana el equipo superviviente.
- **FFA**: hasta 4 caminos; último en pie gana.

## Mecánicas Tower Defense (MVP)
- **Mapa**: grid (ej. 20×12). Camino por waypoints (no bloquear con torres).
- **Torres** (mínimo 3):
  - Rápida (bajo daño, alta cadencia)
  - Pesada (alto daño, baja cadencia)
  - Área (splash pequeño)
  Atributos: coste, alcance, cadencia, daño, tipo de proyectil.
- **Enemigos** (mínimo 3):
  - Normal, Rápido, Tanque (mucha vida)
  Atributos: vida, vel, recompensa, resistencias simples opcionales.
- **Oleadas**:
  - Spawns temporizados; dificultad escala (vida/vel) por ronda.
  - Botón de **forzar próxima oleada** (host); mostrar temporizador visible.
- **Economía y vidas**:
  - Oro inicial por modo (definir en `balance.js`).
  - +Oro por kill; coste torres deducido **en servidor**.
  - Vidas bajan si enemigo llega al final.
- **Acciones cliente**:
  - `place_tower(tileX,tileY,type)`
  - `sell_tower(towerId)` (opcional con penalización)
  - `ready_toggle()`, `start_match()`
  - **Validación en servidor**: coste, colisiones, que no bloquee camino.

## Red y sincronización (estabilidad)
- **Autoridad del servidor**: el servidor simula enemigos/daños/vidas y valida acciones.
- **Tick servidor**: fijo **20 Hz** (`dt=50ms`). Cliente renderiza a 60 FPS con **interpolación**.
- **Socket.io**:
  - Rooms por `roomId`. Namespaces si conviene.
  - Rate limit: máx. 10 acciones/s por cliente (rechazar exceso).
  - Manejo de `disconnect/reconnect`.
- **Determinismo ligero**: `rng.js` con seed por sala para spawns offsets.
- **Numérico**: clamping/round para posiciones; usar enteros escalados cuando sea posible.

## Contrato de eventos
- Cliente → Servidor:
  - `room:create {mode, nickname}` → `{ok, roomCode, roomId, isHost}`
  - `room:join {roomCode, nickname}` → `{ok, roomId, isHost}`
  - `room:ready_toggle {}`
  - `room:start {}`
  - `game:place_tower {tileX,tileY,type}`
  - `game:sell_tower {towerId}`
- Servidor → Cliente:
  - `room:state {players[], readyStates, hostId, mode}`
  - `game:start {seed, map, balance}`
  - `game:state {t, playersStats, enemies[], towers[], projectiles[], waveInfo}`
  - `game:event {type, payload}`  # kill, hit, lifeLost, towerPlaced...
  - `game:end {results}`

## UI/UX y estética
- Tema **oscuro futurista** (neón suave), tipografía sin serif, HUD minimalista.
- Botones grandes con estados hover/active/disabled; micro-transiciones.
- Feedback visual al colocar/vender torres y al matar enemigos.
- **Responsive**: desktop y móvil apaisado; HUD legible.
- Accesibilidad: contraste AA, foco visible.

## Calidad
- Comentarios claros en puntos clave (cliente/servidor).
- ESLint + Prettier (scripts npm):
  "scripts": {
    "start": "node server/server.js",
    "dev": "nodemon server/server.js",
    "lint": "eslint . --ext .js",
    "format": "prettier -w ."
  }
- Sin dependencias innecesarias.

## Ejecución y despliegue
- Local:
  1) `npm install`
  2) `npm run dev`
  3) abrir `http://localhost:3000`
- Render.com:
  - Node 18+, Build: `npm install`, Start: `npm start`
  - Habilitar websockets. Entregar URL pública.
- Añadir `README.md` con pasos de uso y una captura.

## Definición de Hecho (DoD)
- Crear/Unirse con código; lobby funcional; “listo” y **inicio** por host.
- Modos **1v1, 2v2, FFA** operativos.
- Oleadas, torres y enemigos con balance básico y sin desincronización.
- Reconexion simple ok.
- Sin errores en consola ni estados NaN/undefined.
- Lint sin fallos. Proyecto corriendo en Render (URL pública).
