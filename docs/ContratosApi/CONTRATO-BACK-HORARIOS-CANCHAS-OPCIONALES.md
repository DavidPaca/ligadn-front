# Respuesta del backend: horarios y canchas opcionales en el fixture

Respuesta a `FIXTURE-HORARIOS-CANCHAS-OPCIONALES.md`. **Ya está implementado y probado** (e2e: 71 de 71 casos OK). No hay endpoints nuevos ni migraciones: cambió la validación de `match-fixture-preview` y `match-fixture-generate`, y la forma en que se arman los partidos cuando faltan horario o cancha.

Este documento dice qué tienen que ajustar ustedes para conectar contra la API ya editada.

---

## 1. Qué cambió en el backend

| Antes | Ahora |
|---|---|
| `playing_schedule_ids` obligatorio, `422` si faltaba | **Opcional.** Ausente o `null` = sin horarios |
| `field_numbers` obligatorio, `422` si faltaba | **Opcional.** Ausente o `null` = sin canchas |
| Validación de capacidad siempre | Solo si se envían **horarios y canchas a la vez** |
| Cada partido salía con horario y cancha | Lo que no se envía sale `null` |

Rutas y nombres de campos: **sin cambios**.

Body mínimo, el que hoy manda el frontend y que **ya no da error**:

```json
{ "start_date": "2026-03-14", "match_days": [6] }
```

---

## 2. Qué debe ajustar el frontend

### 2.1 Enviar el body sin las claves (o con `null`)

- Si el usuario no eligió horarios ni canchas: **no manden la clave**, o mándenla en `null`. Ambas cosas valen lo mismo.
- **No manden `[]`.** Una lista vacía sigue siendo `422` (`"Seleccione al menos un horario."` / `"Indique al menos una cancha."`), porque la regla es "si la envías, no puede ir vacía". Si guardan el estado en un array, conviértanlo: `ids.length ? ids : undefined`.
- Si en el futuro quieren fijar horarios o canchas desde el inicio, siguen funcionando igual que antes.

### 2.2 Manejar `null` en la vista previa (`match-fixture-preview`)

Con horarios y canchas ausentes, cada partido de `data.rounds[].matches[]` llega así:

```json
{ "match_date": "2026-03-14", "playing_schedule_id": null, "schedule_details": null,
  "field_number": null,
  "local_team":   { "equipo_id": 5, "nombre_corto": "Ind. Cotocollao" },
  "visitor_team": { "equipo_id": 8, "nombre_corto": "Real S. Roque" } }
```

`playing_schedule_id`, `schedule_details` y `field_number` pueden ser `null`. Muestren un texto tipo "Por definir" en vez de dejar la celda vacía o romper.

### 2.3 Manejar `null` en la pantalla del fixture (`GET /match-category/{id}`)

Los partidos generados sin turno llegan con:

```json
{ "match_id": 67, "round_number": 1, "match_date": "2026-03-14",
  "playing_schedule": null, "field_number": null,
  "is_complete": false, "can_edit": true, "can_delete": true, "...": "…" }
```

- `playing_schedule` es `null` (no un objeto vacío): antes de leer `playing_schedule.details` o `.start_time`, comprueben que no sea `null`.
- `is_complete` es `false` mientras falte fecha, horario o cancha. Úsenlo para marcar el partido como "pendiente de programar".
- **Orden:** el backend ordena por `round_number`, `match_date`, `playing_schedule_id`, `field_number`. Con todo en `null`, los partidos de la misma fecha quedan en el orden en que se crearon. No dependan de un orden más fino.

### 2.4 Completar horario y cancha después (`POST /match-update/{match_id}`)

Este es el flujo de la reunión de dirigentes. **No cambió**, pero es el que ahora se usa para todos los partidos:

```json
{ "playing_schedule_id": 3, "field_number": "Cancha 1" }
```

- Devuelve `200` con el partido completo (`is_complete: true` cuando ya tiene fecha, horario y cancha).
- Puede fallar con `422` si esa cancha ya está ocupada ese día y horario **por cualquier partido de la liga**, no solo de esta categoría: `"Cancha 1 ya está ocupada el 30 ago a las 17:00."` (campo `field_number`). Muéstrenlo junto al campo cancha.
- Para dejar un dato sin definir se envía `null` (`playing_schedule_id: null`, `field_number: null`).
- El choque de cancha solo se valida cuando fecha, horario y cancha están definidos. Con datos a medias no hay choque.

### 2.5 Indicador de progreso en el detalle de la categoría

`GET /championship-category-detail/{id}` ya trae `fixture.incomplete_count`: la cantidad de partidos a los que todavía les falta fecha, horario o cancha. Con un fixture recién generado sin turnos vale igual que `matches_count`. Sirve para un aviso como "15 partidos por programar".

`next_step` **no** depende de ese contador: tras generar el fixture sigue apuntando a `go_fixture` / "Ver la fecha N".

### 2.6 Quitar el campo de capacidad en el flujo sin turnos

El error `"Cada fecha tiene N partidos y solo hay M horarios disponibles…"` solo aparece si se envían horarios **y** canchas. Si ya no envían ninguno, no hay que manejarlo. Si mantienen la opción de fijarlos, sigue llegando como antes, con el detalle en `field_numbers`.

---

## 3. Qué pasa según lo que se envíe

| Se envía | Fecha | `playing_schedule_id` | `field_number` | Capacidad |
|---|---|---|---|---|
| Nada (solo `start_date` y `match_days`) | sí | `null` | `null` | No se valida |
| Solo `playing_schedule_ids` | sí | asignado (rota dentro del día) | `null` | No se valida |
| Solo `field_numbers` | sí | `null` | asignada (rota) | No se valida |
| Ambos | sí | asignado | asignada | **Se valida** (`422` si no alcanza) |

### Varios días de juego sin horarios ni canchas

Cuando hay varios `match_days` y no hay turnos que repartir, los partidos de cada fecha se reparten **en bloques** entre esos días, en el orden en que los enviaron. Ejemplo: 3 partidos por fecha y `match_days: [6, 7]` → 2 el sábado y 1 el domingo. Cada fecha (jornada) sigue avanzando una semana respecto a la anterior. Este reparto lo decidió el backend porque el contrato original no lo definía. Si necesitan otro (por ejemplo, todo en el primer día), avísennos.

---

## 4. Errores que siguen vigentes en `preview` y `generate`

Todos `422` con la forma `{ "error": "Datos inválidos", "detalles": { "<campo>": ["mensaje"] } }`.

| Situación | Campo | Mensaje |
|---|---|---|
| `playing_schedule_ids` enviado como `[]` | `playing_schedule_ids` | `"Seleccione al menos un horario."` |
| `field_numbers` enviado como `[]` | `field_numbers` | `"Indique al menos una cancha."` |
| Un horario no existe o está eliminado | `playing_schedule_ids` | `"El horario seleccionado no existe o fue eliminado."` |
| No alcanzan los huecos (solo con horarios **y** canchas) | `field_numbers` | `"Cada fecha tiene 6 partidos y solo hay 4 horarios disponibles (1 día × 2 horarios × 2 canchas). Agregue horarios o canchas."` |
| `match_days` vacío o fuera de 1–7 | `match_days` | `"Seleccione al menos un día de juego."` |
| `start_date` inválida | `start_date` | `"La fecha de inicio no es válida."` |
| Menos de 2 equipos inscritos | `championship_category_id` | `"Inscriba al menos 2 equipos para generar el fixture."` |
| Ya hay fixture vigente (solo `generate`) | `championship_category_id` | `"Esta categoría ya tiene un fixture de N partidos. Elimínelo antes de generar uno nuevo."` |

---

## 5. Checklist para el frontend

- [ ] `preview` y `generate` se llaman con `{ start_date, match_days }` y responden 200 / 201 sin error de horarios
- [ ] Nunca se envía `playing_schedule_ids: []` ni `field_numbers: []` (omitir la clave o `null`)
- [ ] La vista previa muestra "Por definir" cuando `playing_schedule_id`, `schedule_details` o `field_number` son `null`
- [ ] La pantalla del fixture tolera `playing_schedule: null` y `field_number: null`
- [ ] Los partidos con `is_complete: false` se distinguen visualmente (pendientes de programar)
- [ ] La edición de partido llama a `match-update` con `playing_schedule_id` y `field_number`, y muestra el `422` de cancha ocupada en el campo cancha
- [ ] (Opcional) Aviso de progreso con `fixture.incomplete_count`

## 6. Probado

E2E contra la API real (transacción revertida al final). Casos cubiertos:

- Preview y generate sin horarios ni canchas → 200 / 201.
- Claves en `null` equivalen a ausentes.
- `[]` sigue dando 422 con el mensaje esperado.
- Horario inexistente sigue rechazado.
- Con horarios y canchas, la capacidad sigue bloqueando.
- Solo horario y solo cancha.
- Dos días de juego reparten 2 + 1.
- En BD quedan `playing_schedule_id` y `field_number` en `null`.
- `GET /match-category` devuelve `is_complete: false`.
- `incomplete_count` vale igual que los partidos generados.
- `match-update` completa horario y cancha después.

Referencia completa de la API: `docs/contrato-api.md`, sección Fixture.
