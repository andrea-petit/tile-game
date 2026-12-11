# TRIADA // TANK PROTOCOL

Arena táctica 3D para navegador: pilota un tanque-nave triangular a través de una campaña de **cinco sectores**. Cada sector cambia el mapa, el tiempo límite, la dotación enemiga y la agresividad de los hostiles. Despeja el sector para desbloquear el siguiente, elige una mejora entre dos opciones sorteadas y conserva tu puntuación hasta el asalto final. Dentro de cada sector, las posiciones de inicio, los arquetipos enemigos y los drops de poder se sortean en cada partida.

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

- La campaña tiene cinco sectores. Ganas un sector al destruir a todos sus hostiles.
- Al despejar un sector recuperas toda la integridad y avanzas al siguiente conservando la puntuación acumulada.
- Entre sectores (salvo tras el último) eliges una de dos mejoras sorteadas. La mejora se conserva durante el resto de la campaña.
- Pierdes el sector si tu integridad llega a cero o si termina su cronómetro. Puedes reintentarlo o volver al menú.
- Al completar el sector final se registra la campaña completa en el ranking local y se muestra un mensaje de felicitación al piloto.
- Cada impacto suma **10 puntos**.
- Cada baja suma **100 × combo**; el combo sube hasta ×5 y se mantiene encadenando bajas en un intervalo de ocho segundos.
- Al despejar un sector se añaden **5 puntos por segundo restante** y **2 puntos por cada punto de integridad**.
- El ranking local guarda las 50 mejores partidas y muestra el top 5 con el sector alcanzado. También se comparan la puntuación final y la mejor marca anterior del mismo nickname.
- El progreso de campaña (sectores desbloqueados y mejor sector) se guarda en `localStorage`; desde el menú puedes empezar en cualquier sector desbloqueado.

## Campaña

| Sector | Nombre | Mapa | Hostiles | Tiempo | Notas |
|---|---|---|---|---|---|
| 01 | Iniciación | Arena abierta | 4 | 02:00 | Enemigos lentos, con poco daño y disparos imprecisos. |
| 02 | Laberinto | Pasillos rotos | 6 | 02:30 | Más cobertura y rutas de flanqueo; empiezan las ráfagas coordinadas. |
| 03 | Emboscada | Fortaleza central | 8 | 03:00 | Cañones y metralla cubren los cruces. |
| 04 | Fundición | Líneas de fuego | 10 | 03:30 | Francotiradores y pasillos largos castigan moverse en línea recta. |
| 05 | Núcleo | Asalto final | 12 | 04:00 | Todos los arquetipos y un **Titán** con vida, tamaño y daño propios. |

Cada sector aplica multiplicadores propios de vida, daño, velocidad, cadencia, dispersión, anticipación y enfurecimiento. Los mapas mantienen 37 × 27 tiles para reutilizar cámara, minimapa y colisiones, pero cambian por completo la rejilla, las instancias de suelo y muro y la paleta de color.

Entre sector y sector se abre una pantalla de intermedio con dos mejoras sorteadas de una lista fija de nueve. El jugador elige una y la conserva hasta el final de la partida; las mejoras repetidas se acumulan. El sorteo prioriza los módulos que aún no están instalados, de modo que cada campaña descubre combinaciones distintas. Al despejar el sector 05 se muestra la felicitación final de campaña.

| Mejora | Efecto |
|---|---|
| Blindaje reforzado | +30 de integridad máxima. |
| Placas reactivas | Recibes un 15 % menos de daño. |
| Núcleo sobrecargado | +25 % de daño de proyectil. |
| Servos de recarga | -16 % de espera entre disparos. |
| Propulsores mejorados | +15 % de velocidad de movimiento. |
| Munición acelerada | +30 % de velocidad de proyectil. |
| Generador de escudo | Empiezas cada sector con 60 de escudo. |
| Nanorreparación | Regeneras 1,2 de integridad por segundo. |
| Colector magnético | +70 % de radio para recoger poderes. |

## Arena dinámica

- **Spawns aleatorios:** el jugador y los hostiles del sector aparecen cada partida en tiles libres distintos, separados entre sí y lejos de los muros. Las balizas del suelo se recolocan con ellos y se apagan con un fundido de 1,4 s para no dejar halos bajo las naves. La separación mínima se relaja en los sectores avanzados para que quepan más naves.
- **Cinco mapas:** todos usan una rejilla de 37 × 27 tiles (74 × 54 unidades) y dejan al menos dos tiles libres en cada pasillo, de modo que la nave cabe y puede girar sin quedarse enganchada. Cambian los bloques, las rutas, la densidad de cobertura y la paleta: azul (Iniciación), verde (Laberinto), ámbar (Emboscada), rojo (Fundición) y violeta (Núcleo).
- **Arquetipos enemigos:** cada sector elige su dotación entre ocho modelos según su propio pool (algún arquetipo puede repetirse). El *Interceptor* es rápido y orbita; el *Fustigador* es equilibrado; el *Gemelo* dispara ráfagas dobles; el *Cañón* lanza proyectiles lentos y muy dañinos; el *Francotirador* mantiene distancia con tiros veloces; la *Metralla* dispara abanicos de cuatro; el *Enjambre* hostiga con fuego rápido; el *Coloso* acumula vida y ráfagas de tres. Los proyectiles anticipan tu movimiento y, con cada baja, los supervivientes ganan velocidad, cadencia, precisión y daño. El sector 05 añade un **Titán** como último hostil.
- **Drops de poder:** caen en puntos aleatorios del mapa a intervalos que se acortan en los sectores avanzados (y algunos hostiles los sueltan al morir). Hay seis tipos: **Reparación** (+35 integridad), **Cadencia** (disparo rápido), **Sobrecarga** (doble daño), **Triple disparo**, **Escudo** (absorbe 60 de daño) y **Turbo** (movimiento acelerado). Los drops temporales aparecen en el HUD y en el minimapa, y caducan a los 22 segundos.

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
- Cinco arenas de 37 × 27 tiles, colisiones circulares, línea de visión y pathfinding A*.
- Audio sintetizado con Web Audio API, sin archivos externos.
- Persistencia con `localStorage`; no se envían datos a ningún servidor.

## Estructura

```text
index.html       Interfaz, HUD, menús, controles y pantalla de diagnóstico WebGL
styles.css       Diseño responsive y accesibilidad
game.js          Entrada, eventos, cámara y bucle principal
core.js          Configuración, almacenamiento y referencias de UI
levels.js        Campaña: mapas, duración, pools y dificultad de cada sector
upgrades.js      Catálogo de mejoras permanentes y cálculo de modificadores
world.js         Escena, mapas, tiles, luces, spawns aleatorios y pathfinding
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

El nickname, las preferencias de sonido, las puntuaciones y el progreso de campaña permanecen únicamente en el almacenamiento local de ese navegador. Si el navegador bloquea `localStorage`, la partida sigue funcionando, pero el ranking y los sectores desbloqueados no persistirán.
