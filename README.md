# Tower Defense Online

Juego Tower Defense multijugador online con salas privadas por código. Soporta modos 1v1, 2v2 y FFA (hasta 4 jugadores).

## Características

- 🎮 **Multijugador online** con salas privadas por código de 6 caracteres
- 🏗️ **3 modos de juego**: 1v1, 2v2, FFA (Free For All)
- 🗼 **Sistema de torres**: Rápida, Pesada y de Área
- 👾 **Enemigos variados**: Normal, Rápido y Tanque
- 🌊 **Oleadas escalables** con dificultad progresiva
- 💰 **Economía balanceada** con oro por kills
- 🔄 **Reconexión automática** durante partidas activas
- 📱 **Responsive** para desktop y móvil

## Instalación Local

1. **Clonar e instalar dependencias:**
   ```bash
   git clone <repository-url>
   cd tower-defense-online
   npm install
   ```

2. **Ejecutar en modo desarrollo:**
   ```bash
   npm run dev
   ```

3. **Abrir en navegador:**
   ```
   http://localhost:3000
   ```

## Scripts Disponibles

- `npm start` - Ejecutar en producción
- `npm run dev` - Ejecutar con nodemon (desarrollo)
- `npm run lint` - Verificar código con ESLint
- `npm run format` - Formatear código con Prettier

## Cómo Jugar

1. **Crear Partida**: Selecciona modo (1v1, 2v2, FFA) y crea una sala
2. **Compartir Código**: El código de 6 caracteres se muestra en el lobby
3. **Unirse**: Otros jugadores usan el código para unirse
4. **Prepararse**: Todos marcan "Listo" para poder iniciar
5. **Jugar**: El host inicia la partida cuando todos estén listos

## Mecánicas del Juego

- **Torres**: Coloca torres estratégicamente para defender tu camino
- **Enemigos**: Oleadas de enemigos avanzan por caminos predefinidos
- **Economía**: Gana oro eliminando enemigos, gástalo en torres
- **Objetivo**: Sobrevive más tiempo que tus oponentes

## Despliegue en Render

1. Conectar repositorio a Render
2. Configurar:
   - **Build Command**: `npm install`
   - **Start Command**: `npm start`
   - **Environment**: Node 18+
3. Habilitar **WebSockets** en la configuración
4. Desplegar y obtener URL pública

## Tecnologías

- **Frontend**: HTML5, CSS3, JavaScript vanilla, Canvas API
- **Backend**: Node.js, Express, Socket.io v4
- **Arquitectura**: Servidor autoritativo, tick fijo 20Hz
- **Sincronización**: Interpolación cliente-servidor

## Estructura del Proyecto

```
/tower-defense
├── /public          # Archivos estáticos del cliente
├── /server          # Código del servidor
├── package.json     # Dependencias y scripts
└── README.md        # Este archivo
```

## Contribuir

1. Fork el proyecto
2. Crear rama feature (`git checkout -b feature/AmazingFeature`)
3. Commit cambios (`git commit -m 'Add AmazingFeature'`)
4. Push a la rama (`git push origin feature/AmazingFeature`)
5. Abrir Pull Request

## Licencia

Distribuido bajo la licencia MIT. Ver `LICENSE` para más información.

---

**¡Disfruta defendiendo torres con amigos online!** 🎯
