# PLAYBOOK_NIVELES

Guía de diseño de la campaña de **TRIADA // TANK PROTOCOL**. Define la estructura de los cinco sectores, la secuencia especial del sector final (oleada básica → aparición dramática del jefe → duelo exclusivo) y el "puente" obligatorio entre nivel y nivel para que la partida fluya y el jugador sienta que avanza dentro de la historia.

> Documento de diseño **implementado**. La sección [Estado actual vs. objetivo](#6-estado-actual-vs-objetivo) resume el resultado final y la sección [Criterios de aceptación](#7-criterios-de-aceptación) define cómo se verifica.

---

## 1. Pilares de diseño

1. **Escalada legible.** Cada sector sube un eje distinto (mapa, dotación, agresividad). El jugador debe notar por qué el siguiente nivel es más duro sin leer estadísticas.
2. **Continuidad, no reinicio.** La puntuación, las mejoras y el rol narrativo del piloto sobreviven a cada transición. Nunca se siente "otra partida": se siente el mismo asalto.
3. **Un clímax, no un pico más.** El sector 05 no es "el nivel 5": es la culminación en dos actos con un jefe que merece una pelea propia.
4. **El puente es contenido.** La pantalla entre sectores no es una sala de espera; es donde se explica el avance de la historia y se toma la única decisión estratégica de la campaña.
5. **Rejugable pero justo.** Spawns, arquetipos y drops se sortean; la estructura, los tiempos y las reglas de transición son fijos.

---

## 2. Estructura general de la campaña

| Sector | Nombre | Rol narrativo | Mapa | Hostiles | Tiempo | Dotación |
|---|---|---|---|---|---|---|
| 01 | Iniciación | Patrulla de reconocimiento | Arena abierta | 4 | 02:00 | striker, drone, twin |
| 02 | Laberinto | Ruptura de comunicaciones | Pasillos rotos | 6 | 02:30 | + interceptor, shotgun |
| 03 | Emboscada | Fortaleza central | Fortaleza | 8 | 03:00 | + cannon |
| 04 | Fundición | Líneas de fuego | Pasillos largos | 10 | 03:30 | + sniper, juggernaut |
| 05 | Núcleo | Asalto final en dos actos | Arena cerrada | 8 + jefe | 02:30 + jefe | básicos y después **Titán** |

### Curva de dificultad

| Sector | Vida | Daño | Velocidad | Cadencia | Dispersión | Anticipación | Enfurecimiento |
|---|---|---|---|---|---|---|---|
| 01 | 0.72 | 0.72 | 0.90 | 1.35 | 1.45 | 0.65 | 0.03 / 0.24 |
| 02 | 0.88 | 0.85 | 0.95 | 1.15 | 1.20 | 0.80 | 0.05 / 0.32 |
| 03 | 1.00 | 1.00 | 1.00 | 1.00 | 1.00 | 0.95 | 0.07 / 0.40 |
| 04 | 1.12 | 1.12 | 1.05 | 0.86 | 0.82 | 1.05 | 0.09 / 0.48 |
| 05 | 1.25 | 1.25 | 1.10 | 0.76 | 0.70 | 1.15 | 0.11 / 0.56 |

**Reglas de la curva**

- Ningún multiplicador salta más de ~20 % respecto al sector anterior: la dificultad se acumula, no se rompe.
- La cadencia y la dispersión son los ejes de "presión"; la vida y el daño son los de "castigo". No subir ambos a la vez más de lo indicado.
- El enfurecimiento (`rage` por baja) convierte limpiar rápido en un riesgo: matar al último enemigo de una oleada deja al resto más agresivo. En el sector 05 esto prepara el clímax.
- El tiempo límite crece con el número de hostiles, salvo en el sector 05, que se parte en dos fases con relojes propios.

---

## 3. Ficha por nivel

Cada nivel debe declarar, como mínimo: `code`, `name`, `tagline`, `description`, `duration`, `enemies`, `pool`, `spawn`, `pickup`, `difficulty`, `walls`, `theme`.

### Sector 01 — Iniciación
- **Objetivo didáctico:** aprender a moverse, usar cobertura y recoger drops. Enemigos lentos, imprecisos y con poco daño.
- **Dotación:** solo arquetipos básicos. Ningún hostil que obligue a reaccionar a ráfagas coordinadas.
- **Riesgo de diseño:** que sea aburrido. Se compensa con arena abierta y drops frecuentes, no con más enemigos.
- **Cierre:** el jugador debe terminar con la sensación de "controlo esto".

### Sector 02 — Laberinto
- **Objetivo:** introducir flanqueo y línea de visión rota. Los muros convierten el mapa en el segundo enemigo.
- **Dotación:** entra el *Interceptor* (orbita) y la *Metralla* (abanicos). Primeras ráfagas coordinadas.
- **Riesgo de diseño:** atascos en pasillos. Los layouts deben dejar siempre dos tiles libres.
- **Cierre:** el jugador aprende a no quedarse quieto.

### Sector 03 — Emboscada
- **Objetivo:** combatir en cruces cubiertos. La fortaleza central obliga a rodear, no a atravesar.
- **Dotación:** entra el *Cañón*. Proyectiles lentos y muy dañinos: enseñan a leer el campo, no solo a esquivar.
- **Riesgo de diseño:** daño percibido como injusto. El cañón debe telegrafiar con tamaño y sonido.
- **Cierre:** el jugador empieza a priorizar blancos.

### Sector 04 — Fundición
- **Objetivo:** castigar la línea recta. Pasillos largos con *Francotirador* y *Coloso*.
- **Dotación:** pool casi completo (sin *Enjambre*). El jugador ya conoce todos los lenguajes de ataque salvo el enjambre.
- **Riesgo de diseño:** picos de daño por foco de francotiradores. Limitar su número simultáneo por oleada.
- **Cierre:** el jugador llega al Núcleo con las herramientas mentales completas.

### Sector 05 — Núcleo (nivel final, dos actos)
Ver [sección 4](#4-sector-05--el-clímax-en-dos-actos). Es el único nivel con guion de fases y no debe comportarse como los anteriores.

---

## 4. Sector 05 — el clímax en dos actos

El último nivel **no** es una arena con un enemigo más duro mezclado en la formación. Es una secuencia cerrada de dos fases con una regla inquebrantable: **la pelea contra el jefe es exclusiva, sin acompañantes**.

### 4.1 Fase 1 — Oleada de enemigos básicos

| Parámetro | Valor |
|---|---|
| Arquetipos permitidos | `striker`, `drone`, `twin`, `interceptor` (solo básicos) |
| Arquetipos prohibidos | `cannon`, `sniper`, `shotgun`, `juggernaut` |
| Hostiles | 8, repartidos en 2 oleadas de 4 (4 + 4) |
| Tiempo de fase | 02:30 |
| Drops | normales, con probabilidad extra al cerrar la primera oleada |
| Condición de avance | **eliminar al último enemigo de la segunda oleada** |

**Reglas de la fase 1**

- El jugador **empieza siempre con enemigos básicos**. Nada de jefe en pantalla al inicio.
- Las oleadas se encadenan con un aviso breve ("Oleada 2/2") y una pausa de 2 s, no con una pantalla de carga.
- El jefe no existe en el mundo hasta que muere el último hostil: ni barra, ni modelo, ni sonido de fondo.
- Si el jugador muere o se agota el tiempo en fase 1, el sector se pierde y se reintenta desde el inicio del sector (o desde el checkpoint del jefe si ya se desbloqueó; ver 4.5).

### 4.2 Transición — aparición dramática del jefe

Secuencia obligatoria, ~3 s, sin control del jugador pero sin cortar el render:

| t | Evento |
|---|---|
| 0.0 s | Muere el último enemigo. *Hitstop* de 120 ms y caída de la música a un zumbido. |
| 0.2 s | La arena se oscurece: baja la luz ambiental y las balizas del suelo pasan a rojo. |
| 0.5 s | Alarma de núcleo + temblor de cámara creciente. El HUD oculta los pips de hostiles. |
| 0.8 s | Se abre el suelo/techo en el centro y desciende el **Titán** con onda de choque y polvo. |
| 1.6 s | Fundido de la barra de jefe: nombre "TITÁN", vida completa, marco rojo. |
| 2.2 s | Subtítulo de una línea (ej. *"El Núcleo no se rinde. Se defiende."*). |
| 3.0 s | Vuelve la música de combate, se devuelve el control y arranca el duelo. |

**Reglas de la transición**

- El reloj de la fase 1 se detiene al morir el último enemigo; el de la fase de jefe arranca al devolver el control.
- Durante la cinemática no se recibe daño y no se puede disparar: es un respiro, no una emboscada.
- La secuencia debe ser **la misma siempre** (no aleatoria) para que el clímax sea reconocible y rejugable.
- Si el jugador ya vio la secuencia en un reintento, se permite acortarla a 1 s, pero nunca omitirla del todo.

### 4.3 Fase 2 — Duelo exclusivo contra el Titán

| Parámetro | Valor |
|---|---|
| Enemigos presentes | **Solo el Titán**. Cero adds, cero oleadas de apoyo. |
| Vida | ~6–8× la de un *Coloso* ya ajustado por dificultad del sector |
| Escala | 1.4 (ya aplicada sobre el arquetipo base) |
| Daño | 1.5× |
| Velocidad | 0.9× |
| Tiempo | Reloj propio de 02:00 (o sin límite si se prefiere tensión pura) |
| Condición de victoria | Vida del Titán a cero |

**Diseño del duelo**

- **Sin acompañantes por diseño, no por rendimiento.** Añadir adds diluye el clímax y rompe la fantasía de "tú contra el Núcleo".
- El Titán debe tener **2–3 patrones legibles** que cambien por umbrales de vida (100 % → 66 % → 33 %): p. ej. cañón lento → abanico + carga → ráfagas rápidas con invocación de columnas de energía (peligro ambiental, **no** enemigos).
- Cada cambio de fase del jefe se anuncia con un golpe de cámara, cambio de color de la barra y 1 s de gracia.
- El espacio de la arena debe ser suficiente para orbitarlo: el Titán ocupa el centro y el jugador usa los cuatro cuadrantes.
- Si el jugador muere, no hay "victoria parcial": se pierde el sector (con checkpoint opcional, ver 4.5).

### 4.4 Cierre de campaña

- Al morir el Titán: *hitstop*, explosión en cadena, la paleta vuelve a tonos fríos y aparece el epílogo ("Los cinco sectores están asegurados y el Núcleo ha caído").
- Se registra la campaña completa en el ranking local y se muestra la felicitación al piloto.
- **No** hay pantalla de mejoras después del jefe: el puente final es un epílogo, no una transición.

### 4.5 Reintentos y checkpoints

| Situación | Comportamiento |
|---|---|
| Muerte en fase 1 | Reintentar sector desde el inicio (oleada 1). |
| Muerte en fase de jefe tras superar la fase 1 | Reintentar **desde el asalto al jefe** (checkpoint), conservando mejoras de la campaña. |
| Tiempo agotado en fase 1 | Igual que muerte en fase 1. |
| Tiempo agotado en fase de jefe | Igual que muerte en fase de jefe. |
| Abandono al menú | Se pierde el intento; el progreso de campaña desbloqueado se conserva. |

El checkpoint del jefe es una recomendación de fluidez: evita repetir 2:30 de oleada tras un intento perdido y mantiene el foco en el clímax.

---

## 5. El puente entre nivel y nivel

**Definición:** el *puente* es todo lo que ocurre entre el último enemigo de un sector y el primer disparo del siguiente. No es una pantalla: es un tramo de juego con funciones propias. Debe existir entre **todos** los niveles (01→02, 02→03, 03→04, 04→05) y resolverse en **15–20 s** como máximo.

### 5.1 Componentes obligatorios

| # | Componente | Función | Regla |
|---|---|---|---|
| 1 | **Confirmación de victoria** | El jugador sabe que ganó | Título "Sector NN despejado" + estadísticas del asalto |
| 2 | **Recompensa** | Se premia el desempeño | +5 pts/s restante, +2 pts/integridad, integridad restaurada |
| 3 | **Decisión** | Única elección estratégica | Dos mejoras sorteadas, se elige una; repetidas se acumulan |
| 4 | **Latido narrativo** | La historia avanza | Una línea de texto que conecta el sector cerrado con el siguiente |
| 5 | **Transición visual** | Continuidad espacial | Fundido + banner de sector con código, nombre y dotación |
| 6 | **Continuidad de estado** | Nada se resetea | Puntuación, kills, mejoras y nickname persisten |

### 5.2 Reglas de fluidez

- **Nunca dejar al jugador sin acción disponible.** Siempre hay un botón claro: "Desplegar en sector NN".
- **La decisión es obligatoria, la lectura no.** Las mejoras se pueden elegir al instante; el texto narrativo es breve y no bloquea.
- **Sin tiempos muertos.** El banner de sector dura ~1,7 s y se puede acelerar con la primera entrada de movimiento.
- **Continuidad de identidad.** El HUD mantiene puntuación acumulada y mejoras instaladas visibles durante el puente.
- **Continuidad de color.** El tema del siguiente sector se insinúa en el banner y en el fundido, para que el cambio de paleta no sea un golpe.
- **Fallo = volver al puente, no al menú.** Al reintentar, el jugador vuelve al mismo sector con las mismas mejoras.
- **El puente se guarda.** Sector desbloqueado y mejoras quedan en `localStorage` en cuanto se cruza.

### 5.3 Latido narrativo por transición

| Puente | Texto de continuidad (ejemplo) | Intención |
|---|---|---|
| 01 → 02 | "La patrulla era la punta del iceberg. La señal viene del laberinto." | De tutorial a amenaza real |
| 02 → 03 | "El laberinto guardaba una fortaleza. Y la fortaleza ya te esperaba." | De exploración a asedio |
| 03 → 04 | "La fortaleza alimentaba una fundición. Allí forjan lo que viene." | De asedio a producción de guerra |
| 04 → 05 | "La fundición alimenta el Núcleo. Es el último salto. No hay vuelta." | De guerra a clímax |
| 05 → fin | Epílogo: "Los cinco sectores están asegurados y el Núcleo ha caído." | Cierre, no transición |

### 5.4 Checklist del puente (por cada transición)

- [x] Se muestra el sector recién despejado y sus estadísticas.
- [x] La puntuación acumulada es visible y correcta.
- [x] Se ofrecen exactamente dos mejoras válidas y se exige elegir una.
- [x] La integridad se restaura al 100 % (y el escudo inicial, si aplica).
- [x] Aparece una línea narrativa que conecta ambos sectores.
- [x] El banner del siguiente sector muestra código, nombre, hostiles y tiempo.
- [x] El paso al siguiente sector no recarga la página ni pierde estado.
- [x] El progreso queda persistido antes de empezar el nuevo sector.
- [x] El puente completo dura menos de 20 s.
- [x] No hay ningún callejón sin salida: siempre existe una acción para continuar.

---

## 6. Estado actual vs. objetivo

> **Estado: implementado.** La campaña cumple los diez criterios de aceptación de la sección 7. La tabla siguiente conserva el análisis original y marca el resultado final.

| Elemento | Estado en el código | Acción |
|---|---|---|
| Cinco sectores con mapas, pools y dificultad | ✅ `levels.js` | Mantener |
| Curva de dificultad acumulativa | ✅ `levels.js` | Mantener |
| Puente con victoria, recompensa, mejora y banner | ✅ `main.js` (`handleFinish`, `loadLevel`) + `index.html` | Mantener y añadir latido narrativo |
| Persistencia de progreso y mejoras | ✅ `core.js` | Mantener |
| Sector 05 con jefe | ✅ `levels.js` (`TITAN`, `bossSequence`) | Titán reservado al segundo acto |
| Fase 1 solo con enemigos básicos | ✅ `bossSequence.phase1` (2 oleadas de 4) | Implementado |
| Aparición dramática tras la última baja | ✅ `simulation.js` (`boss_entrance`) + `effects.js`/`audio.js` | Implementado |
| Duelo exclusivo contra el jefe | ✅ `simulation.js` (`boss_fight`) | Sin refuerzos |
| Checkpoint de jefe | ✅ `main.js` (`sectorStart` + reintento en `startGame`) | Implementado |

### 6.1 Modelo de datos propuesto

```js
// levels.js — sector 05
{
  code: "05",
  // ...campos actuales...
  bossSequence: {
    phase1: {
      waves: [
        { enemies: 4, pool: ["striker", "drone", "twin", "interceptor"] },
        { enemies: 4, pool: ["striker", "drone", "twin", "interceptor"] },
      ],
      duration: 150,
    },
    entrance: {
      duration: 3.0,
      hitstop: 0.12,
      subtitle: "El Núcleo no se rinde. Se defiende.",
      bossBarLabel: "TITÁN",
    },
    boss: {
      name: "Titán",
      health: 7.0,      // multiplicador sobre el perfil base ya ajustado
      scale: 1.4,
      damage: 1.5,
      speed: 0.9,
      color: 0xff3c78,
      duration: 120,     // reloj propio; null = sin límite
      phases: [1, 0.66, 0.33],
    },
  },
}
```

### 6.2 Máquina de estados sugerida (`simulation.js`)

```text
intro → phase1_wave_1 → phase1_wave_2 → boss_entrance → boss_fight → victory
                 └──────────── derrota / tiempo ───────────┘
```

- `reset(level)`: si el nivel tiene `bossSequence`, arranca en `phase1_wave_1` y **no** crea al jefe.
- Al morir el último hostil de la última oleada: `boss_entrance`, congelar reloj y entrada, y no procesar daño.
- Al terminar la entrada: crear **solo** al jefe, arrancar su reloj y devolver el control.
- `finish("victory")` únicamente cuando muere el jefe (o cuando no hay `bossSequence` y no quedan hostiles).

### 6.3 Archivos a tocar

| Archivo | Cambio |
|---|---|
| `levels.js` | Añadir `bossSequence` y separar la dotación de la fase 1 |
| `simulation.js` | Máquina de estados de fases, congelar reloj, spawn exclusivo del jefe |
| `game.js` | Checkpoint de jefe, textos del puente, banner de oleada |
| `interface.js` | Barra de vida del jefe y aviso de oleada |
| `effects.js` | Onda de choque, apertura del suelo, polvo de la entrada |
| `audio.js` | Alarma de núcleo, *sting* de aparición y tema de jefe |
| `index.html` / `styles.css` | Contenedor de la barra de jefe y subtítulo de la entrada |

---

## 7. Criterios de aceptación

1. El sector 05 empieza con **8 enemigos básicos en 2 oleadas** y ningún rastro del jefe.
2. Al morir el último enemigo de la fase 1 se reproduce **siempre** la secuencia de aparición (≤ 3 s) sin daño al jugador.
3. La fase de jefe contiene **exactamente un enemigo**: el Titán.
4. El reloj de la fase 1 se detiene durante la entrada; el del jefe arranca al recuperar el control.
5. Vencer al Titán cierra la campaña y registra la partida completa; no hay mejoras posteriores.
6. Morir en la fase de jefe tras superar la fase 1 reanuda el duelo, no la oleada.
7. Cada transición 01→02, 02→03, 03→04 y 04→05 incluye los seis componentes del puente y dura menos de 20 s.
8. La puntuación, las mejoras y el progreso persisten en cada puente y en cada reintento.
9. El jugador siempre tiene una acción visible para continuar; ningún puente termina en pantalla muerta.
10. El cambio de paleta entre sectores se anticipa en el banner/fundido, sin saltos bruscos.
