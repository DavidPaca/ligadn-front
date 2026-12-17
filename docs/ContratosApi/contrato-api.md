# Contrato de API — LigaDN Backend

Referencia de los endpoints disponibles hoy: método, autenticación, cuerpo de la petición y forma exacta de la respuesta — leída directamente del código de los controllers (`app/Http/Controllers`), los modelos (`app/Models`) y `routes/api.php`.

> Generado el 31 ago 2026, rama `devBackendDavid`. Si el backend cambia, este documento puede quedar desactualizado — ante la duda, el código manda.

## Convenciones generales

| | |
|---|---|
| **Base URL** | `http://<host>/api` |
| **Autenticación** | `Authorization: Bearer <token>` (Sanctum) |
| **Escrituras** | Siempre `POST` — no hay verbos `PUT`/`DELETE` reales. Crear/actualizar/eliminar son todos `POST` con distinto sufijo en la URL (`-create`, `-update/{id}`, `-delete/{id}`) |
| **Listas (GET índice)** | Devuelven un **arreglo JSON directo**, nunca envuelto en `{ data }` |
| **Detalle de un recurso** | Se envuelve como `{ "data": {…} }` |
| **Crear / Actualizar** | Responden `{ "mensaje", "data" }` (201 / 200) |
| **Eliminar** | La forma varía por controller — revisa cada endpoint, no asumas una estructura única |
| **Borrado lógico** | La mayoría usa `status`/`estado` con `'V'` = vigente, `'E'` = eliminado. `equipos` usa `estado`; `championship_teams` usa `A/I/E/D/R` (ver [Modelo de datos](#modelo-de-datos)) |
| **Errores típicos** | `404` no encontrado · `422` validación · `500` con `{ "error", "detalles" }` (mensaje crudo de la excepción) |

## ⚠️ Antes de integrar — 5 cosas reales, no hipotéticas

1. **[ROTO]** `/match-create`, `/match-update`, `/match-delete` y los tres equivalentes de `/match-detail-*` fallan **siempre con 500**. A los modelos `matches` y `match_details` les falta la lista `$fillable`, así que Laravel rechaza cualquier guardado (`MassAssignmentException`). Confirmado ejecutando el código directamente, no es una sospecha. **No integres Partidos todavía.**
2. **[DATO IGNORADO]** `/player-create` descarta el `birthdate` que envíes: el backend siempre graba la fecha del día del servidor. Si tu formulario pide fecha de nacimiento, hoy no sirve de nada — repórtalo.
3. **[SOLO LECTURA]** Fases de Torneo (`tournament_phases`) no tiene `create`/`update`/`delete` expuestos — solo `GET /tournament-phase`. Las fases se cargan hoy por seeder.
4. **[SIN VALIDAR]** `category`, `rol`, `vocalia`, `playing-schedule` y `referee-sanction` no validan campos obligatorios en el backend: aceptan casi cualquier cosa. Valida en el formulario antes de enviar.
5. **[FORMATO]** No existe verbo `DELETE` ni `PUT`: todo lo que no es `GET` se manda por `POST`, incluyendo actualizar y eliminar.

## Índice

- [Autenticación](#autenticación)
- [Equipos](#equipos)
- [Jugadores](#jugadores)
- [Campeonatos](#campeonatos)
- [Categorías de Campeonato](#categorías-de-campeonato)
- [Equipos por Campeonato](#equipos-por-campeonato)
- [Partidos](#partidos-️-escritura-rota) ⚠️
- [Detalle de Partidos](#detalle-de-partidos-️-escritura-rota) ⚠️
- [Categorías](#categorías)
- [Fases de Torneo](#fases-de-torneo)
- [Horarios de Juego](#horarios-de-juego)
- [Sanciones a Árbitros](#sanciones-a-árbitros)
- [Vocalías](#vocalías)
- [Roles](#roles)
- [Estadísticas Públicas](#estadísticas-públicas)
- [Modelo de datos](#modelo-de-datos)

---

## Autenticación

Único grupo con rutas públicas. El token de `/login` es un Personal Access Token de Sanctum: mándalo en cada llamada protegida como `Authorization: Bearer <token>`.

### `POST /login` — 🌐 pública

Autentica con email + password y devuelve un token Sanctum (no expira salvo logout).

**Cuerpo de la petición**

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `email` | string | sí | formato email |
| `password` | string | sí | |

**200 OK**
```json
{
  "status": "success",
  "message": "¡Bienvenido al sistema!",
  "data": {
    "token": "1|Xh3k...",
    "user": { "id": 1, "nombre": "Liga Deportiva Barrial", "email": "..." }
  }
}
```
Otras respuestas: `404` email no registrado · `401` contraseña incorrecta · `422` faltan campos.

### `POST /logout` — 🔒 token

Revoca el token actual (el que se usó para autenticar esta llamada). Sin cuerpo.

**200 OK**
```json
{ "message": "Sesión cerrada correctamente" }
```

### `GET /user` — 🔒 token

Devuelve el usuario autenticado (según el token). `password` y `remember_token` vienen ocultos por el modelo.

**200 OK**
```json
{
  "id": 1, "ci": "0000000000", "name": "Liga Deportiva Barrial",
  "last_name": "Divino Niño", "email": "...", "rol": "Administrador", "...": "…"
}
```

---

## Equipos

Entidad global del equipo. El estado de participación en un campeonato concreto **no** vive aquí — vive en [Equipos por Campeonato](#equipos-por-campeonato).

### `GET /equipo` — 🔒 token

Lista equipos con `estado = 'V'`.

**200 OK**
```json
[
  { "equipo_id": 3, "nombre_completo": "Club Atlético Ciclón", "nombre_corto": "C.A. Ciclón",
    "abrebiatura": "AC", "genre": "M", "estado": "V", "...": "…" }
]
```

### `POST /equipo-create` — 🔒 token

Crea un equipo. Valida y rechaza con 422 si faltan datos.

**Cuerpo de la petición**

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `nombre_completo` | string | sí | máx 255 |
| `nombre_corto` | string | no | |
| `abrebiatura` | string | no | |
| `descripcion` | string | no | máx 500 |
| `imagen` | string (URL) | no | |
| `genre` | `'M'` \| `'F'` | no | |
| `estado` | string | no | default `'V'` |

**201 Created**
```json
{ "mensaje": "Equipo creado con éxito", "data": { "equipo_id": 9, "nombre_completo": "…", "estado": "V", "...": "…" } }
```
Otras respuestas: `422` falta `nombre_completo` o `genre` inválido · `500` error de BD.

### `POST /equipo-update/{equipo_id}` — 🔒 token

Actualiza cualquier campo permitido (protegido por `$fillable`: nombre_completo, nombre_corto, abrebiatura, descripcion, imagen, genre, estado).

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `genre` | `'M'` \| `'F'` | no | único campo validado |
| …otros | — | no | aceptados sin validar |

**200 OK**
```json
{ "mensaje": "Equipo actualizado con éxito", "data": { "equipo_id": 9, "...": "…" } }
```
Otras respuestas: `404` no existe · `422` genre inválido.

### `POST /equipo-delete/{equipo_id}` — 🔒 token

Borrado lógico: pone `estado = 'E'`. Sin cuerpo.

**200 OK**
```json
{ "status": "success", "mensaje": "Equipo eliminado correctamente (lógicamente)", "data": {"...":"…","estado":"E"} }
```
Otras respuestas: `404` no existe.

---

## Jugadores

### `GET /player` — 🔒 token

Lista jugadores con `status = 'V'`.

**200 OK**
```json
[ { "player_id": 1, "equipo_id": 3, "name": "…", "shirt_number": 10, "status": "V", "...": "…" } ]
```

### `GET /player-team/{equipo_id}` — 🔒 token

Lista los jugadores (`status='V'`) de un equipo concreto.

**200 OK**
```json
[ { "player_id": 1, "equipo_id": 3, "name": "…" } ]
```

### `POST /player-create` — 🔒 token

Crea un jugador. Rechaza duplicados por CI o por dorsal repetido dentro del mismo equipo.

**Cuerpo de la petición**

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `equipo_id` | int | no | no se valida que exista |
| `ci` | string | no | usado para chequear duplicado |
| `name` / `last_name` | string | no | |
| `birthdate` | date | no | ⚠️ ignorado, ver aviso #2 |
| `shirt_number` | int | no | único por equipo |
| `player_position` | string | no | |
| `genre` | `'M'` \| `'F'` | no | |
| `is_captain` | bool | no | |

**201 Created**
```json
{ "mensaje": "Jugador creado", "data": { "player_id": 5, "birthdate": "2026-08-31", "...": "…" } }
```
Otras respuestas: `400` CI o dorsal duplicado · `422` genre inválido.

> ⚠️ El campo `birthdate` que envías se descarta: el controller siempre sobreescribe con la fecha de hoy del servidor.

### `POST /player-update/{player_id}` — 🔒 token

Actualiza cualquier campo `$fillable` del jugador.

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `genre` | `'M'` \| `'F'` | no | único campo validado |

**200 OK**
```json
{ "mensaje": "Actualizado", "data": {"...":"…"} }
```
Otras respuestas: `404` no encontrado · `422` genre inválido.

### `POST /player-delete/{player_id}` — 🔒 token

Borrado lógico: `status = 'E'`. Sin cuerpo.

**200 OK**
```json
{ "mensaje": "Eliminado lógicamente" }
```
Otras respuestas: `404` no existe.

> ⚠️ A diferencia de casi todos los demás `delete`, esta respuesta **no** trae `data` con el registro actualizado.

---

## Campeonatos

Un campeonato es `type: 'unique'` (una sola competencia) o `'categories'` (varias, una por categoría). Crear uno `unique` crea también su unidad de competencia en la misma transacción.

### `GET /championship` — 🔒 token

Lista campeonatos (`status='V'`) con campos calculados: `type_label`, `total_categorias`, `is_configured`, `primary_action`.

**200 OK**
```json
[ { "championship_id": 1, "name": "Campeonato Apertura 2026", "type": "categories", "total_categorias": 3, "primary_action": {"action":"configure_categories","...":"…"} } ]
```

### `GET /championship-active` — 🔒 token

Igual que arriba, filtrado además por `status_championship = 'AC'` (en curso). Misma forma que `/championship`.

### `GET /championship-unique/{championship_id}` — 🔒 token

Igual filtro que arriba + `championship_id`.

> ⚠️ Sigue devolviendo un **arreglo** (de 0 o 1 elementos), no un objeto suelto — a pesar del nombre "unique".

### `GET /championship-context/{championship_id}` — 🔒 token

Cabecera de contexto para la pantalla interna: breadcrumb, unidades de competencia y siguiente paso sugerido.

**200 OK**
```json
{
  "data": {
    "championship_id": 1, "name": "…", "breadcrumb": [ {"label":"Torneos","...":"…"} ],
    "competition_units": [ {"...":"…"} ],
    "totals": { "categorias": 3, "equipos": 8, "partidos": 2 },
    "next_step": { "action": "configure_categories", "label": "…" }
  }
}
```
Otras respuestas: `404` no existe o fue eliminado.

### `POST /championship-create` — 🔒 token

`user_id` se toma del token, no se envía. Si `type=unique` exige fase y cupo y crea la unidad de competencia junto con el campeonato.

**Cuerpo de la petición**

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `name` | string | sí | máx 255 |
| `type` | `'unique'` \| `'categories'` | sí | |
| `start_date` / `end_date` | date | no | end ≥ start |
| `description` | string | no | máx 500 |
| `image` | string | no | sin validar formato |
| `tournament_phases_id` | int | si `type=unique` | debe existir |
| `max_teams` | int | si `type=unique` | mín 2 |

**201 Created**
```json
{
  "mensaje": "Campeonato creado con éxito",
  "data": { "championship_id": 5, "...": "…" },
  "competition_unit": { "championship_category_id": 9, "display_name": "Torneo Único" },
  "next_step": { "action": "go_competition_unit", "...": "…" }
}
```
Otras respuestas: `422` con `detalles` por campo.

### `POST /championship-update/{championship_id}` — 🔒 token

No permite cambiar `type`, `championship_id` ni `user_id`.

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `name` | string | no | |
| `start_date` / `end_date` | date | no | end ≥ start |
| `description` | string | no | máx 500 |

**200 OK**
```json
{ "message": "Actualizado correctamente", "mensaje": "Actualizado correctamente", "data": {"...":"…"} }
```
Otras respuestas: `404` · `422`.

> ⚠️ La respuesta trae `message` **y** `mensaje` a la vez (duplicado, no es error tuyo) — usa el que te convenga.

### `POST /championship-delete/{championship_id}` — 🔒 token

Pone `status = 'E'` y en cascada también elimina (lógicamente) todas sus unidades de competencia vigentes.

**200 OK**
```json
{ "message": "Campeonato eliminado (Lógico)", "mensaje": "Campeonato eliminado (Lógico)" }
```
Otras respuestas: `404`.

> ⚠️ Esta respuesta no incluye `data`.

---

## Categorías de Campeonato

"Unidad de competencia": una fila de `championship_categories`. En torneos por categorías hay varias; en torneos únicos hay exactamente una, con `category_id = null`.

### `GET /championship-category/{championship_id}` — 🔒 token

Unidades vigentes de un campeonato, con `teams_count`, `matches_count`, `slots_available`, `is_full`, `can_delete`.

**200 OK**
```json
[ { "championship_category_id": 2, "display_name": "Senior - Masculino", "teams_count": 2, "max_teams": 8, "slots_available": 6, "is_full": false } ]
```

### `GET /championship-category-detail/{championship_category_id}` — 🔒 token

Detalle de una unidad: breadcrumb, menú lateral contextual (qué está habilitado y por qué no lo demás) y siguiente paso.

**200 OK**
```json
{ "data": { "championship_category_id": 2, "menu": [ {"key":"fixture","enabled":false,"disabled_reason":"Inscriba al menos 2 equipos…"} ], "next_step": {"...":"…"} } }
```
Otras respuestas: `404` no existe o fue eliminada.

### `POST /championship-category-create` — 🔒 token

Reglas de negocio activas: el campeonato debe estar vigente; único no admite `category_id` ni más de una unidad; por-categorías exige `category_id` y no permite duplicarla.

**Cuerpo de la petición**

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `championship_id` | int | sí | debe existir y estar vigente |
| `category_id` | int | si no es único | prohibido si es único |
| `tournament_phases_id` | int | sí | debe existir |
| `max_teams` | int | sí | mín 2 |

**201 Created**
```json
{ "mensaje": "Categoría asignada al campeonato con éxito", "data": {"...":"…"}, "next_step": {"...":"…"} }
```
Otras respuestas: `422` reglas de negocio (campeonato ya configurado, categoría duplicada, etc.) con `detalles` por campo.

### `POST /championship-category-update/{championship_category_id}` — 🔒 token

No permite mover la unidad de campeonato (`championship_id` se ignora). Bloquea reducir `max_teams` por debajo de los equipos ya inscritos y cambiar de fase si ya hay partidos.

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `category_id` | int | no | |
| `tournament_phases_id` | int | no | |
| `max_teams` | int | no | mín 2 |

**200 OK**
```json
{ "mensaje": "Configuración actualizada con éxito", "data": {"...":"…"} }
```
Otras respuestas: `404` · `422` con `detalles` (cupo insuficiente, fixture ya generado, categoría duplicada).

### `POST /championship-category-delete/{championship_category_id}` — 🔒 token

Bloquea si ya hay partidos registrados, o si es la única unidad de un torneo único.

**200 OK**
```json
{ "status": "success", "mensaje": "Categoría desvinculada del campeonato correctamente", "data": {"...":"…","status":"E"} }
```
Otras respuestas: `404` · `422` si tiene partidos o es la unidad de un torneo único.

---

## Equipos por Campeonato

Tabla de inscripción (`championship_teams`). Cada fila liga un `equipo_id` a una unidad de competencia con su propio `status`: un mismo equipo puede estar **Activo** en un campeonato y **Retirado** en otro.

### `GET /championship-team` — 🔒 token

Lista inscripciones en estado `A` o `I` (las que siguen "dentro"), con `equipo` y `championship_category` cargados.

**200 OK**
```json
[ { "championship_team_id": 1, "equipo_id": 3, "status": "A", "equipo": {"...":"…"}, "championship_category": {"...":"…"} } ]
```

### `POST /championship-team-create` — 🔒 token

Inscribe un equipo a una unidad de competencia.

**Cuerpo de la petición**

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `championship_category_id` | int | sí | debe existir |
| `equipo_id` | int | sí | debe existir |
| `status` | `'A'\|'I'\|'E'\|'D'\|'R'` | no | default `'A'` (Activo) |

**201 Created**
```json
{ "mensaje": "Equipo inscrito en el campeonato con éxito", "data": { "championship_team_id": 4, "status": "A" } }
```
Otras respuestas: `422` IDs inexistentes o status fuera de catálogo.

### `POST /championship-team-update/{championship_team_id}` — 🔒 token

Solo se puede cambiar el `status` (p. ej. marcar `D` tras una sanción).

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `status` | `'A'\|'I'\|'E'\|'D'\|'R'` | no | |

**200 OK**
```json
{ "mensaje": "Inscripción actualizada con éxito", "data": {"...":"…"} }
```
Otras respuestas: `404` · `422`.

### `POST /championship-team-delete/{championship_team_id}` — 🔒 token

"Eliminar" es un cambio de estado, no un borrado. Por defecto es Retiro voluntario.

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `status` | `'E'\|'D'\|'R'` | no | default `'R'` (Retirado) — motivo real de salida |

**200 OK**
```json
{ "status": "success", "mensaje": "Equipo retirado del campeonato (R)", "data": {"...":"…","status":"R"} }
```
Otras respuestas: `404` · `422` si envías un status que no es de salida.

---

## Partidos ⚠️ (escritura rota)

🛑 Los endpoints de escritura de este grupo no funcionan hoy (ver aviso #1). Solo el `GET` de listado responde correctamente.

### `GET /match` — 🔒 token

Único endpoint funcional del grupo. Lista partidos (`status='V'`) con equipo local, visitante y categoría.

**200 OK**
```json
[ { "match_id": 1, "match_date": "2026-09-05", "local_team": {"...":"…"}, "visitor_team": {"...":"…"} } ]
```

### `POST /match-create` — 🔒 token — ❌ no funciona

Debería crear un partido.

**Cuerpo de la petición (intención)**

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `championship_category_id` | int | sí | |
| `local_team_id` / `visitor_team_id` | int | no | |
| `playing_schedule_id` / `vocalia_id` / `referee_id` | int | no | |
| `match_date` | date | no | |
| `field_number` | string | no | |
| `observations` | string | no | |

**500 (siempre)**
```json
{ "error": "Error al programar", "detalles": "Add [championship_category_id] to fillable property to allow mass assignment on [App\\Models\\matches]." }
```

### `POST /match-update/{match_id}` — 🔒 token — ❌ no funciona

Debería actualizar un partido.

**500 (siempre)**
```json
{ "error": "Error al actualizar", "detalles": "Add […] to fillable property […]" }
```

### `POST /match-delete/{match_id}` — 🔒 token — ❌ no funciona

Debería marcar `status='E'`.

**500 (siempre)**
```json
{ "error": "Error al eliminar" }
```

---

## Detalle de Partidos ⚠️ (escritura rota)

Goles, tarjetas y cambios dentro de un partido. 🛑 Igual que Partidos: solo el `GET` funciona.

### `GET /match-detail` — 🔒 token

Único endpoint funcional del grupo. Lista eventos (`status='V'`) con jugador y equipo.

**200 OK**
```json
[ { "match_detail_id": 1, "event_type": "GOL", "minute": 34, "player": {"...":"…"}, "equipo": {"...":"…"} } ]
```

### `POST /match-detail-create` — 🔒 token — ❌ no funciona

Debería registrar un gol/tarjeta/cambio.

**Cuerpo de la petición (intención)**

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `match_id` / `player_id` / `equipo_id` | int | sí | |
| `event_type` | `'GOL'\|'SANCTION'\|'CAMBIO'` | sí | |
| `minute` | int | no | |
| `is_own_goal` | bool | no | default 0 |
| `referee_sanction_id` | int | no | solo si es sanción |

**500 (siempre)**
```json
{ "error": "Error al registrar evento", "detalles": "Add [match_id] to fillable property […]" }
```

### `POST /match-detail-update/{match_detail_id}` — 🔒 token — ❌ no funciona

Debería corregir un evento.

**500 (siempre)**
```json
{ "error": "Error al actualizar", "detalles": "…" }
```

### `POST /match-detail-delete/{match_detail_id}` — 🔒 token — ❌ no funciona

Debería marcar `status='E'`.

**500 (siempre)**
```json
{ "error": "Error al eliminar" }
```

---

## Categorías

Catálogo de categorías de jugadores (ej. Senior). No confundir con "Categorías de Campeonato".

### `GET /category` — 🔒 token

Lista con `status = 'V'`.

**200 OK**
```json
[ { "category_id": 1, "details": "…", "gender": "…", "description": "…", "status": "V" } ]
```

### `POST /category-create` — 🔒 token

Crea el registro. **No valida campos obligatorios** — cualquier payload (incluso vacío) se acepta si no choca con una restricción de BD.

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `details` | string | no | sin validar |
| `gender` | string | no | sin validar |
| `description` | string | no | sin validar |
| `status` | string | no | default `'V'` |

**201 Created**
```json
{ "mensaje": "Category creado con éxito", "data": { "category_id": 9, "status": "V" } }
```
Otras respuestas: `500` solo si la BD rechaza el insert.

### `POST /category-update/{category_id}` — 🔒 token

Actualiza sin validar — cualquier campo `$fillable` enviado se aplica tal cual.

**200 OK**
```json
{ "mensaje": "Category actualizado con éxito", "data": { "category_id": 9, "...": "…" } }
```
Otras respuestas: `404` no encontrado.

### `POST /category-delete/{category_id}` — 🔒 token

Borrado lógico: `status = 'E'`. Sin cuerpo.

**200 OK**
```json
{ "status": "success", "mensaje": "Category eliminado correctamente (lógicamente)", "data": {"...":"…","status":"E"} }
```
Otras respuestas: `404` no existe.

---

## Fases de Torneo

Catálogo de fases (grupos, eliminación directa, etc.). **Solo lectura por API** — no hay rutas de escritura registradas.

### `GET /tournament-phase` — 🔒 token

Lista fases con `status = 'V'`.

**200 OK**
```json
[ { "tournament_phases_id": 1, "details": "Fase de Grupos", "description": "…", "status": "V" } ]
```

> ⚠️ No existen `tournament-phase-create/update/delete` en `routes/api.php`. Para dar de alta una fase nueva hoy hay que hacerlo directo en base de datos o por seeder.

---

## Horarios de Juego

### `GET /playing-schedule` — 🔒 token

Lista con `status = 'V'`.

**200 OK**
```json
[ { "playing_schedule_id": 1, "details": "…", "description": "…", "status": "V" } ]
```

### `POST /playing-schedule-create` — 🔒 token

Crea el registro. No valida campos obligatorios.

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `details` | string | no | sin validar |
| `description` | string | no | sin validar |
| `status` | string | no | default `'V'` |

**201 Created**
```json
{ "mensaje": "Playing schedule creado con éxito", "data": { "playing_schedule_id": 9, "status": "V" } }
```
Otras respuestas: `500` solo si la BD rechaza el insert.

### `POST /playing-schedule-update/{playing_schedule_id}` — 🔒 token

Actualiza sin validar.

**200 OK**
```json
{ "mensaje": "Playing schedule actualizado con éxito", "data": { "playing_schedule_id": 9, "...": "…" } }
```
Otras respuestas: `404` no encontrado.

### `POST /playing-schedule-delete/{playing_schedule_id}` — 🔒 token

Borrado lógico: `status = 'E'`. Sin cuerpo.

**200 OK**
```json
{ "status": "success", "mensaje": "Playing schedule eliminado correctamente (lógicamente)", "data": {"...":"…","status":"E"} }
```
Otras respuestas: `404` no existe.

---

## Sanciones a Árbitros

### `GET /referee-sanction` — 🔒 token

Lista con `status = 'V'`.

**200 OK**
```json
[ { "referee_sanction_id": 1, "details": "…", "date_sanction": "…", "description": "…", "price": "…", "word_initials": "…", "status": "V" } ]
```

### `POST /referee-sanction-create` — 🔒 token

Crea el registro. No valida campos obligatorios.

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `details` | string | no | sin validar |
| `date_sanction` | string | no | sin validar formato |
| `description` | string | no | sin validar |
| `price` | string | no | sin validar |
| `word_initials` | string | no | sin validar |
| `status` | string | no | default `'V'` |

**201 Created**
```json
{ "mensaje": "Referee sanction creado con éxito", "data": { "referee_sanction_id": 9, "status": "V" } }
```
Otras respuestas: `500` solo si la BD rechaza el insert.

### `POST /referee-sanction-update/{referee_sanction_id}` — 🔒 token

Actualiza sin validar.

**200 OK**
```json
{ "mensaje": "Referee sanction actualizado con éxito", "data": { "referee_sanction_id": 9, "...": "…" } }
```
Otras respuestas: `404` no encontrado.

### `POST /referee-sanction-delete/{referee_sanction_id}` — 🔒 token

Borrado lógico: `status = 'E'`. Sin cuerpo.

**200 OK**
```json
{ "status": "success", "mensaje": "Referee sanction eliminado correctamente (lógicamente)", "data": {"...":"…","status":"E"} }
```
Otras respuestas: `404` no existe.

---

## Vocalías

### `GET /vocalia` — 🔒 token

Lista con `status = 'V'`.

**200 OK**
```json
[ { "vocalia_id": 1, "details": "…", "price": "…", "description": "…", "status": "V" } ]
```

### `POST /vocalia-create` — 🔒 token

Crea el registro. No valida campos obligatorios.

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `details` | string | no | sin validar |
| `price` | string | no | sin validar |
| `description` | string | no | sin validar |
| `status` | string | no | default `'V'` |

**201 Created**
```json
{ "mensaje": "Vocalia creado con éxito", "data": { "vocalia_id": 9, "status": "V" } }
```
Otras respuestas: `500` solo si la BD rechaza el insert.

> ⚠️ El controller intenta grabar la fecha del día en `date_vocalia`, pero la columna real es `date_vacalia` (así está en la tabla). Por el nombre distinto, ese dato se pierde — la fecha solo queda guardada si tú envías `date_vacalia` explícitamente.

### `POST /vocalia-update/{vocalia_id}` — 🔒 token

Actualiza sin validar.

**200 OK**
```json
{ "mensaje": "Vocalia actualizado con éxito", "data": { "vocalia_id": 9, "...": "…" } }
```
Otras respuestas: `404` no encontrado.

### `POST /vocalia-delete/{vocalia_id}` — 🔒 token

Borrado lógico: `status = 'E'`. Sin cuerpo.

**200 OK**
```json
{ "status": "success", "mensaje": "Vocalia eliminado correctamente (lógicamente)", "data": {"...":"…","status":"E"} }
```
Otras respuestas: `404` no existe.

---

## Roles

### `GET /rol` — 🔒 token

Lista con `status = 'V'`.

**200 OK**
```json
[ { "rol_id": 1, "name": "…", "description": "…", "status": "V" } ]
```

### `POST /rol-create` — 🔒 token

Crea el registro. No valida campos obligatorios.

| Campo | Tipo | Oblig. | Notas |
|---|---|---|---|
| `name` | string | no | sin validar |
| `description` | string | no | sin validar |
| `status` | string | no | default `'V'` |

**201 Created**
```json
{ "mensaje": "Rol creado con éxito", "data": { "rol_id": 9, "status": "V" } }
```
Otras respuestas: `500` solo si la BD rechaza el insert.

### `POST /rol-update/{rol_id}` — 🔒 token

Actualiza sin validar.

**200 OK**
```json
{ "mensaje": "Rol actualizado con éxito", "data": { "rol_id": 9, "...": "…" } }
```
Otras respuestas: `404` no encontrado.

### `POST /rol-delete/{rol_id}` — 🔒 token

Borrado lógico: `status = 'E'`. Sin cuerpo.

**200 OK**
```json
{ "status": "success", "mensaje": "Rol eliminado correctamente (lógicamente)", "data": {"...":"…","status":"E"} }
```
Otras respuestas: `404` no existe.

---

## Estadísticas Públicas

Las únicas rutas fuera de `auth:sanctum` además de `/login`. Leen directo de vistas SQL (`view_*`), de solo lectura.

### `GET /view-posiciones` — 🌐 pública

Tabla de posiciones por equipo.

**200 OK**
```json
[ { "equipo_id": 3, "nombre_equipo": "…", "PJ": 4, "PG": 3, "PE": 0, "PP": 1, "GF": 10, "GC": 4, "GD": 6, "PTS": 9 } ]
```

### `GET /view-goleadores` — 🌐 pública

Tabla de goleadores.

**200 OK**
```json
[ { "player_id": 1, "nombre": "…", "apellido": "…", "equipo": "…", "goles_totales": 5 } ]
```

### `GET /view-sanciones` — 🌐 pública

Sanciones acumuladas por jugador (tarjetas + deuda económica).

**200 OK**
```json
[ { "player_id": 2, "nombre": "…", "total_amarillas": 3, "total_rojas": 1, "total_deuda_economica": "45.00" } ]
```

---

## Modelo de datos

Las 21 tablas de `ligadn_db` — solo lectura, tomado directo de `DESCRIBE`. Las vistas SQL (`view_*`) son de solo lectura por naturaleza.

| Tabla | Nota | Columnas clave | Enum / notas |
|---|---|---|---|
| `users` | usuarios/admins | id (PK), ci, name, last_name, email (UNI), rol, password | |
| `equipos` | equipos globales | equipo_id (PK), nombre_completo, nombre_corto, abrebiatura, genre (char1), estado | estado: V=Vigente, E=Eliminado |
| `players` | jugadores | player_id (PK), equipo_id (FK*), ci, name/last_name, shirt_number, genre, status | status: V=Vigente, E=Eliminado |
| `championships` | campeonatos | championship_id (PK), name, type (enum), start_date/end_date, status_championship, status, user_id (FK*) | type: unique \| categories · status: V/E · status_championship: AC=En curso |
| `championship_categories` | unidades de competencia | championship_category_id (PK), championship_id (FK*), category_id (FK*, null=único), max_teams, tournament_phases_id (FK*), status | status: V=Vigente, E=Eliminado |
| `championship_teams` | inscripción equipo↔campeonato | championship_team_id (PK), championship_category_id (FK*), equipo_id (FK*), status | status: A=Activo · I=Inactivo · E=Eliminado(resultado) · D=Descalificado · R=Retirado |
| `categories` | catálogo categorías jugador | category_id (PK), details, gender, status | status: V/E |
| `tournament_phases` | fases de juego — solo lectura por API | tournament_phases_id (PK), details, description, status | status: V/E |
| `playing_schedules` | horarios de juego | playing_schedule_id (PK), details, description, status | status: V/E |
| `referee_sanctions` | sanciones a árbitros | referee_sanction_id (PK), details, date_sanction, price, word_initials, status | status: V/E |
| `vocalias` | vocalías de mesa/control | vocalia_id (PK), details, price, date_vacalia, status | status: V/E · nota: columna se llama `date_vacalia` (no vocalia) |
| `matches` | partidos — **escritura rota** | match_id (PK), championship_category_id (FK*), local_team_id/visitor_team_id (FK*), playing_schedule_id/vocalia_id/referee_id (FK*), match_date, status (default V) | status: V/E · modelo sin `$fillable` |
| `match_details` | goles/tarjetas/cambios — **escritura rota** | match_detail_id (PK), match_id/player_id/equipo_id (FK*), referee_sanction_id (FK* nullable), event_type, minute, is_own_goal, status (default V) | event_type: GOL/SANCTION/CAMBIO · modelo sin `$fillable` |
| `rols` | roles de usuario | rol_id (PK), name, description, status | status: V/E |
| `view_posiciones` | vista SQL — tabla de posiciones | equipo_id, nombre_equipo, PJ/PG/PE/PP, GF/GC/GD/PTS | |
| `view_goleadores` | vista SQL — goleadores | player_id, nombre/apellido, equipo, goles_totales | |
| `view_sanciones_jugadores` | vista SQL — sanciones | player_id, nombre/apellido, total_amarillas/total_rojas, total_deuda_economica | |

`FK*` = clave foránea sin constraint real en el motor (columnas `unsignedBigInteger` sueltas, sin `foreign()`); la integridad referencial la garantiza la aplicación, no MySQL.

---

*Generado a partir del código en `app/Http/Controllers`, `app/Models` y `routes/api.php`.*
