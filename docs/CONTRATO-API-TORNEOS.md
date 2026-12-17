# Contrato de API — Torneos: Único y Por Categorías

Base: `http://localhost:8001/api`
Todos los endpoints requieren `Authorization: Bearer <token>` y `Accept: application/json`.
El token se obtiene de `POST /api/login`.

---

## 1. El concepto: Unidad de Competencia

El sistema tiene dos tipos de campeonato (`championships.type`):

| Tipo | Valor en BD | Qué es |
|---|---|---|
| Campeonato único | `unique` | Una sola modalidad con una sola categoría |
| Campeonato con categorías | `categories` | Más de una categoría (por edad, hombre/mujer, deporte…) |

Ambos se modelan sobre **la misma tabla**: `championship_categories`, que de aquí en adelante llamamos **unidad de competencia**.

> **Un torneo único es un campeonato con EXACTAMENTE UNA unidad de competencia cuyo `category_id` es `NULL`.**
> **Un torneo por categorías es un campeonato con N unidades, cada una con su `category_id`.**

Esto no es un detalle de implementación: `matches.championship_category_id` es **NOT NULL**, así que los partidos, los equipos inscritos, la tabla de posiciones y los goleadores **siempre** cuelgan de una unidad de competencia. Antes de este contrato, un torneo único no tenía unidad y por eso **no podía tener partidos**.

**Consecuencia para el frontend:** una vez dentro de una unidad de competencia, la pantalla es **la misma** para los dos tipos. No hace falta ningún `if (type === 'unique')` en las pantallas internas.

Para no tener que interpretar el `NULL`, toda respuesta trae `display_name`:
- Torneo único → `"Torneo Único"`
- Por categorías → `"Senior - Masculino"`

---

## 2. Objeto de navegación

Para que el usuario nunca se pierda, el backend indica a dónde ir. El frontend **arma su propia URL** a partir de `action` + los IDs.

```json
{ "action": "go_competition_unit", "label": "Ir a la competencia",
  "championship_id": 2, "championship_category_id": 4 }
```

| `action` | Significado | Pantalla sugerida |
|---|---|---|
| `go_championships` | Volver al listado de torneos | `/torneos` |
| `go_championship` | Ir a la cabecera del campeonato | `/torneos/{championship_id}` |
| `configure_categories` | Ir a configurar categorías y fases | `/torneos/{championship_id}/categorias` |
| `configure_unique` | Torneo único sin configurar: pedir fase y cupo | `/torneos/{championship_id}/configurar` |
| `go_competition_unit` | Entrar a la competencia | `/torneos/{championship_id}/competencia/{championship_category_id}` |
| `go_teams` | Inscribir equipos | `…/competencia/{id}/equipos` |
| `go_fixture` | Generar/ver el fixture | `…/competencia/{id}/fixture` |
| `go_standings` | Ver clasificación | `…/competencia/{id}/clasificacion` |

Aparece en tres lugares: `primary_action` (acción de una fila), `next_step` (qué hacer ahora) y `back` (botón Volver).

### Formato de errores

```jsonc
// 422 — validación o regla de negocio
{ "error": "Datos inválidos", "detalles": { "campo": ["Mensaje en español"] } }

// 404 — no existe
{ "status": "error", "error": "Campeonato no encontrado",
  "mensaje": "El campeonato solicitado no existe o fue eliminado" }

// 500 — error interno
{ "error": "No se pudo crear el campeonato", "detalles": "SQLSTATE[...]" }
```

---

## 3. Endpoints

### 3.1 `POST /championship-create` — Crear campeonato

Cuando `type = "unique"`, **`tournament_phases_id` y `max_teams` son obligatorios** y el backend crea el campeonato y su unidad de competencia en una sola transacción.
Cuando `type = "categories"`, esos dos campos **no se envían**: la fase y el cupo se definen después, una vez por cada categoría.

**Request — torneo único:**
```json
{ "name": "Campeonato Relámpago Agosto 2026",
  "type": "unique",
  "start_date": "2026-08-10",
  "end_date": "2026-09-15",
  "description": "Torneo relámpago de fin de semana",
  "tournament_phases_id": 3,
  "max_teams": 8 }
```

**`201 Created`:**
```json
{ "mensaje": "Campeonato creado con éxito",
  "data": { "championship_id": 4, "name": "Campeonato Relámpago Agosto 2026",
            "type": "unique", "start_date": "2026-08-10", "end_date": "2026-09-15",
            "description": "Torneo relámpago de fin de semana", "user_id": 1,
            "status": "V", "status_championship": "AC",
            "created_at": "2026-08-04T10:14:11.000000Z",
            "updated_at": "2026-08-04T10:14:11.000000Z" },
  "competition_unit": { "championship_category_id": 3, "category_id": null,
                        "tournament_phases_id": 3, "max_teams": 8,
                        "display_name": "Torneo Único" },
  "next_step": { "action": "go_competition_unit", "label": "Ir a la competencia",
                 "championship_id": 4, "championship_category_id": 3 } }
```

**Request — por categorías:**
```json
{ "name": "Campeonato Apertura 2027", "type": "categories",
  "start_date": "2027-02-01", "end_date": "2027-12-01" }
```
**`201`** — igual, pero `"competition_unit": null` y:
```json
"next_step": { "action": "configure_categories", "label": "Agregar categorías",
               "championship_id": 5, "championship_category_id": null }
```

**`422`** — único sin fase ni cupo:
```json
{ "error": "Datos inválidos",
  "detalles": { "tournament_phases_id": ["Debe seleccionar la fase del torneo."],
                "max_teams": ["Debe indicar el número máximo de equipos."] } }
```

Otras validaciones: `name` obligatorio, `type` debe ser `unique` o `categories`, `end_date` no puede ser anterior a `start_date`, `max_teams` mínimo 2.

---

### 3.2 `GET /championship` — Listado de torneos

Alimenta la datatable de Gestión de Torneos. Devuelve un **array plano**.
La clave `primary_action` permite que la columna **Acciones sea idéntica para los dos tipos**: el botón principal lee `action` y `label`, sin lógica en el frontend.

```json
[
 { "championship_id": 1, "name": "Campeonato Apertura 2026", "type": "categories",
   "type_label": "Por Categorías", "start_date": "2026-02-01", "end_date": "2026-12-01",
   "status_championship": "AC", "status": "V",
   "total_categorias": 1, "championship_category_id": null, "is_configured": true,
   "primary_action": { "action": "configure_categories",
                       "label": "Configurar Categorías y Fases",
                       "championship_id": 1, "championship_category_id": null } },

 { "championship_id": 2, "name": "Campeonato Relampago 2026 UNICO", "type": "unique",
   "type_label": "Único", "total_categorias": 0,
   "championship_category_id": 4, "is_configured": true,
   "primary_action": { "action": "go_competition_unit", "label": "Ir a la competencia",
                       "championship_id": 2, "championship_category_id": 4 } }
]
```

| Caso | `primary_action.action` | `is_configured` |
|---|---|---|
| `categories` | `configure_categories` | `true` si tiene ≥1 categoría |
| `unique` configurado | `go_competition_unit` (con su `championship_category_id`) | `true` |
| `unique` sin unidad | `configure_unique` | `false` |

El último caso cubre los torneos únicos creados **antes** de este contrato: la fila ofrece "Configurar torneo" y el usuario completa fase y cupo con el endpoint 3.4.

`GET /championship-active` y `GET /championship-unique/{championship_id}` devuelven el mismo formato, filtrados por `status_championship = 'AC'`.

---

### 3.3 `GET /championship-category/{championship_id}` — Unidades de un campeonato

Alimenta la datatable de la pantalla "Configurar Categorías y Fases". Devuelve un **array plano**.

> **Corregido:** ahora usa `LEFT JOIN`. Con el `INNER JOIN` anterior la unidad de un torneo único (`category_id = NULL`) **no aparecía**. Además el `select` ya no colisiona: `status`, `description`, `created_at` y `updated_at` son los de la **configuración**, no los de la categoría (antes llegaban los de la categoría).

**Unidad por categoría:**
```json
[
 { "championship_category_id": 1, "championship_id": 1, "category_id": 1,
   "max_teams": 12, "tournament_phases_id": 1, "status": "V",
   "created_at": "2026-07-02T11:24:42.000000Z", "updated_at": "2026-07-02T11:24:42.000000Z",

   "details": "Senior", "gender": "M", "description": "La categoria Senior es…",
   "category_details": "Senior", "category_gender": "M",
   "category_gender_label": "Masculino", "category_description": "La categoria Senior es…",

   "tournament_phase_details": "Todos contra todos",
   "tournament_phase_description": "Consiste en que todos los equipos se enfrentan…",
   "championship_name": "Campeonato Apertura 2026", "championship_type": "categories",

   "display_name": "Senior - Masculino",
   "teams_count": 0, "matches_count": 2, "slots_available": 12,
   "is_full": false, "can_delete": false,
   "primary_action": { "action": "go_competition_unit", "label": "Entrar",
                       "championship_id": 1, "championship_category_id": 1 } }
]
```

**Unidad de torneo único** — mismas claves, con `category_id`, `details`, `gender` y `description` en `null`, y `"display_name": "Torneo Único"`.

Las claves `details` / `gender` / `description` se mantienen por compatibilidad con el frontend actual; se recomienda migrar a `category_details` / `category_gender` / `category_description`.

**Para la columna Acciones de esta datatable** (las que hoy no hacen nada):
- **Entrar** → `primary_action`
- **Editar** → endpoint 3.5
- **Eliminar** → endpoint 3.6, **deshabilitar el botón si `can_delete` es `false`**

`teams_count` / `max_teams` / `slots_available` / `is_full` sirven para mostrar el cupo ("3 de 12 equipos").

---

### 3.4 `POST /championship-category-create` — Crear unidad de competencia

Sirve para dos cosas: **asignar una categoría** a un campeonato `categories`, y **configurar** un torneo `unique` que quedó sin unidad.

**Request — asignar categoría:**
```json
{ "championship_id": 1, "category_id": 2, "tournament_phases_id": 2, "max_teams": 10 }
```
**`201`:**
```json
{ "mensaje": "Categoría asignada al campeonato con éxito",
  "data": { "championship_category_id": 5, "championship_id": 1, "category_id": 2,
            "tournament_phases_id": 2, "max_teams": 10, "status": "V",
            "created_at": "…", "updated_at": "…" },
  "next_step": { "action": "go_competition_unit", "label": "Ir a la competencia",
                 "championship_id": 1, "championship_category_id": 5 } }
```

**Request — configurar un torneo único** (sin `category_id`):
```json
{ "championship_id": 2, "tournament_phases_id": 2, "max_teams": 16 }
```
**`201`** — igual, con `"mensaje": "Torneo único configurado con éxito"` y `"category_id": null`.

**Reglas de negocio — todas devuelven `422`** (antes estos casos daban `500`):

| Situación | Respuesta |
|---|---|
| Campeonato `unique` y se envía `category_id` | `{"category_id":["Un campeonato de tipo único no admite categorías."]}` |
| Campeonato `categories` sin `category_id` | `{"category_id":["Debe seleccionar una categoría para este campeonato."]}` |
| Torneo único que ya tiene su unidad | `{"championship_id":["Este campeonato de tipo único ya tiene su competencia configurada."]}` |
| Categoría ya asignada a ese campeonato | `{"category_id":["La categoría \"Senior - Masculino\" ya está asignada a este campeonato."]}` |
| Campeonato eliminado | `{"championship_id":["El campeonato indicado fue eliminado."]}` |

Campos obligatorios: `championship_id`, `tournament_phases_id`, `max_teams` (entero ≥ 2).

---

### 3.5 `POST /championship-category-update/{championship_category_id}`

**Request:** `{ "tournament_phases_id": 2, "max_teams": 14 }`

**`200`:**
```json
{ "mensaje": "Configuración actualizada con éxito",
  "data": { "championship_category_id": 5, "championship_id": 1, "category_id": 2,
            "max_teams": 14, "tournament_phases_id": 2, "status": "V",
            "created_at": "…", "updated_at": "…" } }
```

Solo se aceptan `category_id`, `tournament_phases_id` y `max_teams`. **`championship_id` se ignora**: una unidad no se mueve de campeonato.

Reglas (`422`):
- `max_teams` menor que los equipos ya inscritos → *"No puede reducir el máximo a 8 porque ya hay 10 equipos inscritos."*
- Cambiar la fase con fixture ya generado → *"No puede cambiar la fase porque ya existen 2 partidos programados. Elimine el fixture primero."*
- Cambiar a una categoría ya usada en el mismo campeonato → *"Esa categoría ya está asignada a este campeonato."*
- Poner categoría en un torneo único → *"Un campeonato de tipo único no admite categorías."*

**`404`:** `{"status":"error","error":"Registro no encontrado","mensaje":"La configuración solicitada no existe"}`

---

### 3.6 `POST /championship-category-delete/{championship_category_id}`

Borrado lógico (`status = 'E'`).

**`200`:**
```json
{ "status": "success", "mensaje": "Categoría desvinculada del campeonato correctamente",
  "data": { "championship_category_id": 5, "status": "E", "…": "…" } }
```

Reglas (`422`):
- Con partidos registrados → *"Esta competencia tiene 2 partidos registrados. Elimine el fixture antes de desvincularla."*
- Es la unidad de un torneo único → *"Es la única competencia de un torneo único. Elimine el campeonato completo en su lugar."*

El campo `can_delete` del endpoint 3.3 anticipa estas dos reglas: úsalo para deshabilitar el botón.

---

### 3.7 `GET /championship-context/{championship_id}` — NUEVO

Cabecera de un campeonato: alimenta el título, el breadcrumb, los contadores y el listado de unidades. Es la pantalla intermedia del camino "por categorías".

```json
{ "data": {
    "championship_id": 1, "name": "Campeonato Apertura 2026",
    "type": "categories", "type_label": "Por Categorías",
    "start_date": "2026-02-01", "end_date": "2026-12-01",
    "status_championship": "AC", "status": "V",

    "breadcrumb": [
      { "label": "Torneos", "action": "go_championships", "championship_id": null },
      { "label": "Campeonato Apertura 2026", "action": null, "championship_id": null } ],

    "competition_units": [ /* mismas filas que el endpoint 3.3 */ ],

    "totals": { "categorias": 1, "equipos": 0, "partidos": 2 },

    "next_step": { "action": "configure_categories", "label": "Gestionar categorías",
                   "championship_id": 1, "championship_category_id": null } } }
```

Para un torneo único **sin configurar**, `competition_units` es `[]` y `next_step.action` es `configure_unique`.
Para uno **ya configurado**, `next_step.action` es `go_competition_unit` con su `championship_category_id`.

**`404`** si el campeonato no existe o fue eliminado.

---

### 3.8 `GET /championship-category-detail/{championship_category_id}` — NUEVO

**La pantalla interna de la competencia.** Es el equivalente al sidebar contextual de Copa Fácil, y es **el mismo componente para los dos tipos de torneo**: la diferencia (breadcrumb con o sin el nivel "Categorías", texto del botón Volver) la calcula el backend.

```json
{ "data": {
    "championship_category_id": 1, "championship_id": 1, "category_id": 1,
    "max_teams": 12, "tournament_phases_id": 1, "status": "V",
    "display_name": "Senior - Masculino",
    "championship_name": "Campeonato Apertura 2026", "championship_type": "categories",
    "tournament_phase_details": "Todos contra todos",
    "teams_count": 0, "matches_count": 2, "slots_available": 12, "is_full": false,

    "breadcrumb": [
      { "label": "Torneos", "action": "go_championships", "championship_id": null },
      { "label": "Campeonato Apertura 2026", "action": "go_championship", "championship_id": 1 },
      { "label": "Categorías", "action": "configure_categories", "championship_id": 1 },
      { "label": "Senior - Masculino", "action": null, "championship_id": null } ],

    "menu": [
      { "key": "inicio",        "label": "Inicio",        "enabled": true,  "disabled_reason": null },
      { "key": "equipos",       "label": "Equipos",       "enabled": true,  "disabled_reason": null },
      { "key": "fixture",       "label": "Fixture",       "enabled": false,
        "disabled_reason": "Inscriba al menos 2 equipos para generar el fixture." },
      { "key": "clasificacion", "label": "Clasificación", "enabled": false,
        "disabled_reason": "Aún no hay partidos jugados." },
      { "key": "rankings",      "label": "Rankings",      "enabled": false,
        "disabled_reason": "Aún no hay partidos jugados." },
      { "key": "configuracion", "label": "Configuración", "enabled": true,  "disabled_reason": null } ],

    "next_step": { "action": "go_teams", "label": "Inscribir equipos",
                   "championship_id": 1, "championship_category_id": 1 },

    "back": { "action": "configure_categories", "label": "Volver a Categorías",
              "championship_id": 1 } } }
```

Para un **torneo único** el breadcrumb tiene solo 2 niveles (`Torneos > Nombre del campeonato`) y `back` es `{"action":"go_championships","label":"Volver a Torneos"}`.

**El `menu` es la pieza clave contra la desorientación:** se pinta tal cual, incluidas las opciones deshabilitadas. El usuario ve qué existirá y, en `disabled_reason`, **por qué** todavía no puede entrar — en lugar de encontrarse con pantallas vacías o botones que no responden.

`next_step` es la acción destacada de la pantalla: `go_teams` si hay menos de 2 equipos, `go_fixture` si hay equipos pero no partidos, `go_standings` si ya hay partidos.

**`404`** si la unidad no existe o fue eliminada.

---

## 4. Mapa de navegación

### Camino A — Torneo Único

```
[1] /torneos                        GET /championship
      │                             Breadcrumb: Torneos
      │ "+ Nuevo Torneo"
      ▼
[2] Modal "Añadir Nuevo Torneo"
      Tipo de Torneo = "Torneo Único"  →  aparecen 2 campos más:
         · Fase del torneo        ← GET /tournament-phase
         · Nº máximo de equipos
      Guardar → POST /championship-create
      201 → navegar según next_step  (go_competition_unit)
      ▼
[3] /torneos/{id}/competencia/{unitId}      ★ PANTALLA INTERNA
      GET /championship-category-detail/{unitId}
      Breadcrumb: Torneos > Campeonato Relámpago Agosto 2026
      Sidebar: se pinta desde data.menu
      Volver: data.back  →  Torneos
```

### Camino B — Por Categorías

```
[1] /torneos                        GET /championship
      │ "+ Nuevo Torneo", Tipo = "Torneo Por Categorías" (sin campos extra)
      ▼
[2] POST /championship-create  →  201, next_step = configure_categories
      ▼
[3] /torneos/{id}/categorias                ★ CONFIGURAR CATEGORÍAS Y FASES
      GET /championship-context/{id}     (cabecera, breadcrumb, contadores)
      GET /championship-category/{id}    (la datatable)
      GET /category  ·  GET /tournament-phase   (los selects)
      Breadcrumb: Torneos > Campeonato Apertura 2026
      Formulario: Categoría · Fase de campeonato · Nº máximo de equipos
                  Guardar → POST /championship-category-create
      Datatable, columna Acciones:
         · Entrar   → fila.primary_action
         · Editar   → POST /championship-category-update/{id}
         · Eliminar → POST /championship-category-delete/{id}   (según fila.can_delete)
      Volver → /torneos
      │ clic en una categoría
      ▼
[4] /torneos/{id}/competencia/{unitId}      ★ MISMA PANTALLA QUE [3] DEL CAMINO A
      GET /championship-category-detail/{unitId}
      Breadcrumb: Torneos > Campeonato Apertura 2026 > Categorías > Senior - Masculino
      Volver: data.back  →  Categorías
```

### Camino de recuperación — torneo único sin configurar

Un torneo único creado antes de este contrato aparece en el listado con `primary_action.action = "configure_unique"`:

```
[1] /torneos  →  botón "Configurar torneo"
      ▼
[2] /torneos/{id}/configurar
      GET /championship-context/{id}   (competition_units: [])
      Formulario: Fase + Nº máximo de equipos
      Guardar → POST /championship-category-create { championship_id, tournament_phases_id, max_teams }
      201 → navegar según next_step  (go_competition_unit)
```

### Tabla pantalla → endpoint

| Pantalla | Endpoint(s) |
|---|---|
| Listado de Torneos | `GET /championship` |
| Modal nuevo torneo | `GET /tournament-phase`, `POST /championship-create` |
| Configurar torneo único (recuperación) | `GET /championship-context/{id}`, `POST /championship-category-create` |
| Configurar Categorías y Fases | `GET /championship-context/{id}`, `GET /championship-category/{id}`, `GET /category`, `GET /tournament-phase` |
| Pantalla interna de la competencia | `GET /championship-category-detail/{unitId}` |

---

## 5. Qué debe implementar o modificar el FRONTEND

Esta sección es la lista de trabajo del frontend para acoplarse al contrato. El backend ya está implementado y verificado; **el frontend se adapta a lo que aquí se describe**.

### 5.1 Modal "Añadir Nuevo Torneo" — MODIFICAR

El `<select>` **Tipo de Torneo** pasa a controlar la visibilidad de dos campos nuevos.

| Tipo seleccionado | Valor a enviar en `type` | Campos adicionales |
|---|---|---|
| Torneo Único | `"unique"` | **Sí** — Fase del torneo + Nº máximo de equipos |
| Torneo Por Categorías | `"categories"` | **No** |

1. Añadir `<select>` **Fase del torneo**, visible solo si `type === "unique"`. Se llena con `GET /tournament-phase`; `value` = `tournament_phases_id`, texto = `details` (*Todos contra todos*, *Todos contra todos + Eliminatoria*, *Eliminatoria*).
2. Añadir `<input type="number">` **Nº máximo de equipos**, visible solo si `type === "unique"`, mínimo 2.
3. Ambos son **obligatorios** cuando el tipo es único: si no se envían, la API responde `422` y **no** crea el campeonato.
4. Al recibir `201`, **no volver a la datatable**: navegar usando `response.next_step` (ver 5.5). Es el cambio que replica el comportamiento de Copa Fácil.

> Al enviar el formulario ya **no hace falta** mandar `status`, `status_championship`, `user_id`, `created_at` ni `updated_at`: el backend los asigna. El `user_id` sale del token.

### 5.2 Datatable "Gestión de Torneos" — MODIFICAR

Hoy la columna **Acciones** es distinta según el tipo (por categorías tiene "Configurar Categorías y Fases", único solo Editar/Borrar). **Eliminar esa lógica condicional.**

Cada fila trae `primary_action`. La columna Acciones queda:

```
[ botón primario: fila.primary_action.label ]  [ Editar ]  [ Borrar ]
```

El botón primario navega según `fila.primary_action.action` (tabla de la sección 2). No se debe inspeccionar `fila.type` para decidir a dónde ir. Con esto:
- Un torneo **por categorías** abre la pantalla de categorías.
- Un torneo **único ya configurado** entra directo a su competencia.
- Un torneo **único sin configurar** abre la pantalla de configuración (5.4).

Opcionalmente, mostrar `type_label` en la columna Tipo (ya viene traducido: *Único* / *Por Categorías*) y una marca de "sin configurar" cuando `is_configured === false`.

### 5.3 Pantalla "Configurar Categorías y Fases" — MODIFICAR

La pantalla actual se mantiene; hay que completarla:

1. **Cabecera y breadcrumb:** llamar a `GET /championship-context/{championship_id}` y pintar `data.breadcrumb`. Hoy la pantalla solo muestra *"Configuración de: Campeonato Apertura 2026 : 3"*; con el breadcrumb el usuario sabe dónde está y puede volver a cualquier nivel.
2. **Columna Acciones de la datatable interna — implementar (hoy no hace nada):**
   - **Entrar** → navegar con `fila.primary_action` a la pantalla interna (5.5).
   - **Editar** → `POST /championship-category-update/{championship_category_id}`.
   - **Eliminar** → `POST /championship-category-delete/{championship_category_id}`, **deshabilitado cuando `fila.can_delete === false`** (tiene partidos, o es un torneo único).
3. **Mostrar el cupo** con los campos ya disponibles: `teams_count` / `max_teams`, `slots_available`, `is_full`.
4. **Nombre de la fila:** usar `display_name` en lugar de componer `details` + `gender` en el frontend.
5. El botón **Volver** se mantiene hacia el listado de torneos.

### 5.4 Pantalla "Configurar torneo único" — NUEVA

Para torneos únicos sin unidad de competencia (`primary_action.action === "configure_unique"`).

- Alimentar la cabecera con `GET /championship-context/{championship_id}` (devolverá `competition_units: []`).
- Formulario con los mismos dos campos que el modal: Fase del torneo + Nº máximo de equipos.
- Guardar → `POST /championship-category-create` con `{ championship_id, tournament_phases_id, max_teams }` — **sin `category_id`**.
- Al recibir `201`, navegar con `response.next_step`.

### 5.5 Pantalla interna de la competencia — NUEVA (la más importante)

Es el equivalente a la página con sidebar contextual de Copa Fácil, y **es un solo componente compartido por los dos caminos**. Ruta sugerida: `/torneos/{championship_id}/competencia/{championship_category_id}`.

Se alimenta **por completo** de `GET /championship-category-detail/{championship_category_id}`:

| Elemento de la pantalla | Campo de la respuesta |
|---|---|
| Título | `data.display_name` |
| Subtítulo | `data.championship_name` |
| Breadcrumb | `data.breadcrumb` (recorrer y pintar; `action: null` = elemento actual, sin enlace) |
| Sidebar contextual | `data.menu` |
| Botón de acción destacado | `data.next_step` |
| Botón Volver | `data.back` |
| Fase y cupo | `data.tournament_phase_details`, `data.teams_count` / `data.max_teams` |

**Reglas de pintado del sidebar (`data.menu`):**
- Recorrer el array y pintar **todas** las opciones, también las deshabilitadas.
- Si `enabled === false`: mostrar la opción atenuada y **no navegable**, con `disabled_reason` como tooltip o texto de ayuda.
- **No ocultar** las opciones deshabilitadas: verlas junto al motivo es justamente lo que evita que el usuario se pierda.

> **Importante:** esta pantalla **no debe contener ningún `if (type === 'unique')`**. El backend ya calcula la diferencia entre los dos caminos (breadcrumb de 2 o 4 niveles, texto del botón Volver). Si el frontend bifurca por tipo aquí, se rompe el objetivo del contrato.

### 5.6 Navegación: cómo interpretar `action` — TRANSVERSAL

El backend **no devuelve URLs**, devuelve `action` + IDs. Centralizar la traducción en **una sola función** del frontend, para no repetir rutas por toda la aplicación:

```js
// Única fuente de verdad de las rutas. Si cambian, se cambian aquí.
function resolverAccion(nav) {
  const { action, championship_id: id, championship_category_id: unitId } = nav;
  switch (action) {
    case 'go_championships':     return '/torneos';
    case 'go_championship':      return `/torneos/${id}`;
    case 'configure_categories': return `/torneos/${id}/categorias`;
    case 'configure_unique':     return `/torneos/${id}/configurar`;
    case 'go_competition_unit':  return `/torneos/${id}/competencia/${unitId}`;
    case 'go_teams':             return `/torneos/${id}/competencia/${unitId}/equipos`;
    case 'go_fixture':           return `/torneos/${id}/competencia/${unitId}/fixture`;
    case 'go_standings':         return `/torneos/${id}/competencia/${unitId}/clasificacion`;
    default:                     return '/torneos';
  }
}
```

Usarla en los tres sitios donde aparece un objeto de navegación: `primary_action`, `next_step` y `back`. Las rutas del ejemplo son una sugerencia — si el proyecto usa otras, se cambian **solo** en esta función.

### 5.7 Manejo de errores — MODIFICAR

Antes, varios errores de negocio llegaban como `500` con un mensaje SQL. Ahora llegan como **`422` con mensajes en español listos para mostrar**.

```js
if (respuesta.status === 422) {
  // detalles es un objeto { campo: [mensajes...] }
  Object.entries(error.response.data.detalles).forEach(([campo, mensajes]) => {
    mostrarErrorEnCampo(campo, mensajes[0]);   // resaltar el input correspondiente
  });
}
```

Los mensajes ya están redactados para el usuario final (*"La categoría 'Senior - Masculino' ya está asignada a este campeonato."*, *"No puede cambiar la fase porque ya existen 2 partidos programados. Elimine el fixture primero."*). **No traducirlos ni reescribirlos** en el frontend.

Para `404`, el texto a mostrar está en la clave `mensaje`.

### 5.8 Cambios que NO rompen el frontend actual

Para planificar el despliegue:

| Endpoint | ¿Rompe? |
|---|---|
| `GET /championship` | No — sigue siendo un array plano, solo se **añaden** claves |
| `GET /championship-category/{id}` | No — se **añaden** claves; `details`/`gender`/`description` siguen apuntando a la categoría. Corrección: `status` y las fechas ahora son de la configuración, no de la categoría (antes era un bug) |
| `POST /championship-category-create` | No — el payload actual sigue siendo válido; se añade `next_step` |
| `POST /championship-create` | **Sí, solo para `type = "unique"`**: ahora exige `tournament_phases_id` y `max_teams`. Backend y frontend deben desplegarse juntos, o el modal debe actualizarse primero |

---

## 6. Pendientes conocidos

Los siguientes puntos **no forman parte de este contrato** y están documentados para el próximo ciclo.

### 6.1 Datos duplicados por doble ejecución del seeder

Por eso el select de categorías muestra **"Senior - Masculino" dos veces**, y `tournament_phases` tiene 6 filas para 3 fases.

```sql
-- EJECUTAR CON BACKUP PREVIO DE ligadn_db
-- 1. Reapuntar las configuraciones a la categoría original
UPDATE championship_categories SET category_id = 1 WHERE category_id = 2;
-- 2. Marcar la categoría duplicada como eliminada
UPDATE categories SET status = 'E' WHERE category_id = 2;
-- 3. Reapuntar y desactivar las fases duplicadas (4,5,6 son copias de 1,2,3)
UPDATE championship_categories SET tournament_phases_id = tournament_phases_id - 3
  WHERE tournament_phases_id IN (4,5,6);
UPDATE tournament_phases SET status = 'E' WHERE tournament_phases_id IN (4,5,6);
```

Mientras no se limpien, el guardarraíl de categoría duplicada **no detecta** que asignar la categoría 1 y la 2 es asignar la misma categoría.

### 6.2 Endpoints que devuelven 500 hoy

`GET /championship-team`, `GET /match` y `GET /match-detail` llaman `->with([...])` sobre relaciones Eloquent que **ningún modelo define**. Hay que definir las relaciones o reescribirlos con `join`, como el resto del proyecto.

### 6.3 Clasificación y goleadores por competencia

`view_posiciones` y `view_goleadores` agregan sobre **toda** la tabla `matches`, sin distinguir campeonato ni categoría. Las opciones "Clasificación" y "Rankings" del menú necesitarán endpoints propios filtrados por `championship_category_id`.

### 6.4 Integridad referencial

No existe **ninguna foreign key** en la base y no hay índices sobre las FK lógicas (`championship_id`, `category_id`, `equipo_id`, `match_id`). Hay datos huérfanos reales: `matches.match_id = 1` apunta a los equipos 1 y 2, que no existen. Además `championship_categories.tournament_phases_id` es `int(11)` mientras su tabla origen usa `bigint unsigned`, lo que impide crear la FK sin alinear los tipos primero.
