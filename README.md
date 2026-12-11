# TRIADA // TANK PROTOCOL

Arena táctica 3D para navegador: pilota un tanque-nave triangular, usa los muros como cobertura y neutraliza a **nueve hostiles** antes de que termine el cronómetro de **05:00**. Cada partida sortea las posiciones de inicio, los arquetipos enemigos y los drops de poder, así que no hay dos arenas iguales.

El proyecto es 100 % estático: no tiene build, dependencias locales ni variables de entorno. Se puede publicar directamente en Vercel.

## Desplegar en Vercel

### Opción A: Vercel CLI (recomendada)

Desde la carpeta del proyecto:

```powershell
cd ruta\a\neon-tank-arena
npx vercel
```

Responde al asistente:

- **Set up and deploy?** → `Y`
- **Which scope?** → tu cuenta
- **Link to existing project?** → `N`
- **Project name?** → `triada-tank-protocol`
- **In which directory is your code located?** → `./`
- **Want to override the settings?** → `N`

Vercel detecta un sitio estático y publica una URL de preview. Para la URL definitiva:

```powershell
npx vercel --prod
```

### Opción B: desde un repositorio Git

1. Sube el contenido de `neon-tank-arena` a un repositorio (con `index.html` en la raíz).
2. En Vercel, pulsa **Add New → Project** e importa el repositorio.
3. Configura:
   - **Framework Preset:** Other
   - **Build Command:** vacío
   - **Output Directory:** `.` o déjalo por defecto
4. Pulsa **Deploy**.

Si el repositorio contiene la carpeta `neon-tank-arena` en lugar de su contenido, define **Root Directory** como `neon-tank-arena`.

No hace falta subir ningún lanzador ni servidor local: Vercel sirve `index.html`, `styles.css`, los módulos `.js` y el favicon tal cual.

## Probar en local

Cualquier servidor HTTP estático funciona. Por ejemplo:

```powershell
cd ruta\a\neon-tank-arena
npx serve .
```

o, si tienes Python:

```powershell
py -m http.server 8000 --bind 127.0.0.1
```

Abre la URL que indique el comando. No abras `index.html` con doble clic: los módulos ES y el CDN necesitan un servidor HTTP.

## Controles

| Acción | Teclado y ratón | Pantalla táctil |
|---|---|---|
| Mover el tanque | `WASD` | Joystick izquierdo |
| Apuntar | Ratón, flechas (8 direcciones) o `Q`/`E` (giro fino) | Asistencia al disparar |
| Disparar | Clic izquierdo o `J` | Botón **Fuego** |
| Disparo con asistencia | `Espacio` | Botón **Fuego** |
| Pausar / reanudar | `P` o `Esc` | Botón de pausa |

Se puede jugar sin ratón: `WASD` para mover, flechas para apuntar y `Espacio` para disparar con asistencia. Al usar las flechas o `Q`/`E` la mira del ratón se desactiva hasta que vuelvas a mover el ratón.

La partida se pausa automáticamente al cambiar de ventana o pestaña.

## Reglas y puntuación

- Ganas al destruir los nueve tanques hostiles.
- Pierdes si tu integridad llega a cero o si termina el tiempo.
- Cada impacto suma **10 puntos**.
- Cada baja suma **100 × combo**; el combo sube hasta ×5 y se mantiene encadenando bajas en un intervalo de ocho segundos.
- Al vencer se añaden **5 puntos por segundo restante** y **2 puntos por cada punto de integridad**.
- El ranking local guarda las 50 mejores partidas y muestra el top 5. También se comparan la puntuación final y la mejor marca anterior del mismo nickname.

## Arena dinámica

- **Spawns aleatorios:** el jugador y los nueve hostiles aparecen cada partida en tiles libres distintos, separados entre sí y lejos de los muros. Las balizas del suelo se recolocan con ellos y se apagan con un fundido de 1,4 s para no dejar halos bajo las naves.
- **Mapa ampliado:** 37 × 27 tiles (74 × 54 unidades), con más cobertura, pasillos y rutas de flanqueo que la versión anterior. Todos los pasillos dejan al menos dos tiles libres, de modo que la nave cabe y puede girar sin quedarse enganchada.
- **Arquetipos enemigos:** cada partida elige nueve naves entre ocho modelos (algún arquetipo puede repetirse). El *Interceptor* es rápido y orbita; el *Fustigador* es equilibrado; el *Gemelo* dispara ráfagas dobles; el *Cañón* lanza proyectiles lentos y muy dañinos; el *Francotirador* mantiene distancia con tiros veloces; la *Metralla* dispara abanicos de cuatro; el *Enjambre* hostiga con fuego rápido; el *Coloso* acumula vida y ráfagas de tres. Los proyectiles anticipan tu movimiento y, con cada baja, los supervivientes ganan velocidad, cadencia, precisión y daño.
- **Drops de poder:** caen en puntos aleatorios del mapa a intervalos aleatorios (y algunos hostiles los sueltan al morir). Hay seis tipos: **Reparación** (+35 integridad), **Cadencia** (disparo rápido), **Sobrecarga** (doble daño), **Triple disparo**, **Escudo** (absorbe 60 de daño) y **Turbo** (movimiento acelerado). Los drops temporales aparecen en el HUD y en el minimapa, y caducan a los 22 segundos.

## Solución de problemas de WebGL

TRIADA intenta primero **WebGL 2** y, si el dispositivo no lo ofrece, utiliza **WebGL 1**. Si el navegador no puede crear ningún contexto gráfico, aparece una pantalla de diagnóstico con instrucciones.

Si ves el aviso de WebGL:

1. Activa la aceleración por hardware y reinicia el navegador:
   - **Chrome / Edge:** Configuración → Sistema → *Usar aceleración gráfica cuando esté disponible*.
   - **Firefox:** Configuración → General → Rendimiento → *Usar aceleración de hardware cuando esté disponible*.
   - **Safari:** en macOS suele estar activa; actualiza el sistema y el navegador.
2. Actualiza Chrome, Edge, Firefox o Safari a la última versión.
3. Actualiza los controladores de la tarjeta gráfica.
4. Evita abrir el juego dentro de otra aplicación (Instagram, Facebook, TikTok, etc.). Usa el navegador completo.
5. En escritorios remotos o máquinas virtuales, habilita la GPU o prueba en un equipo físico.
6. Comprueba el estado del navegador en <https://get.webgl.org/>.

El error no lo provoca Vercel: es una limitación del navegador, del sistema operativo o de la GPU del dispositivo.

## Tecnología

- HTML5, CSS3 y JavaScript con módulos ES.
- Three.js `0.162.0` cargado desde jsDelivr. Esta versión se eligió porque mantiene el renderizado de respaldo con WebGL 1; usa WebGL 2 cuando está disponible.
- Postprocesado con bloom en WebGL 2; en WebGL 1 se usa renderizado directo para mantener la compatibilidad y el rendimiento. Iluminación PBR, sombras, partículas y ondas de choque en ambos modos.
- Arena de 37 × 27 tiles, colisiones circulares, línea de visión y pathfinding A*.
- Audio sintetizado con Web Audio API, sin archivos externos.
- Persistencia con `localStorage`; no se envían datos a ningún servidor.

## Estructura

```text
index.html       Interfaz, HUD, menús, controles y pantalla de diagnóstico WebGL
styles.css       Diseño responsive y accesibilidad
game.js          Entrada, eventos, cámara y bucle principal
core.js          Configuración, almacenamiento y referencias de UI
world.js         Escena, arena, tiles, luces, spawns aleatorios y pathfinding
actors.js        Tanques y proyectiles
enemies.js       Arquetipos de nave hostil y sorteo de la formación
powerups.js      Catálogo y pesos de los drops de poder
effects.js       Modelos, partículas, escudos, pickups y efectos visuales
simulation.js    Combate, enemigos, drops, daño y puntuación
interface.js     HUD, minimapa, resultados y ranking
audio.js         Efectos de sonido sintetizados
favicon.svg      Icono del sitio
```

## Requisitos y privacidad

Navegador actualizado con **WebGL 1.0 o 2.0** y conexión a Internet para cargar Three.js y las fuentes desde el CDN. El juego funciona en escritorio y móvil; los controles táctiles aparecen automáticamente en pantallas compatibles.

El nickname, las preferencias de sonido y las puntuaciones permanecen únicamente en el almacenamiento local de ese navegador. Si el navegador bloquea `localStorage`, la partida sigue funcionando, pero el ranking no persistirá.
