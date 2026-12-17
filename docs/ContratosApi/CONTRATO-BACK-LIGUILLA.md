# Respuesta del backend: fixture de eliminatoria (liguilla)

Respuesta a `CONTRATO-FIXTURE-LIGUILLA.md`. **Ya está implementado y probado** (e2e: 88 de 88 casos OK). Sin migraciones.

Antes que nada, una corrección a la premisa del §1: **la dependencia "bloqueante" ya no lo es.** `GET /championship-category-standings/{id}` existe desde la fase anterior (tabla de la fase regular filtrada por categoría, con ajustes de puntos incluidos), y la liguilla ya se genera desde esa tabla. Tampoco hay que agregar `qualifiers_count`: ya existe. Lo que cambió ahora son las rutas, los mensajes y algunos comportamientos.

---

## 1. Rutas: cambian de nombre

| Antes (ya no existen, dan 404) | Ahora |
|---|---|
| `POST /championship-category-eliminatoria-generate/{id}` | `POST /match-fixture-eliminatoria-generate/{id}` |
| `GET /championship-category-eliminatoria/{id}` | `GET /match-eliminatoria/{id}` |
| — | `POST /match-eliminatoria-delete/{id}` **(nuevo, no estaba en su contrato)** |

Si el frontend ya llamaba a las rutas viejas, hay que cambiarlas. Las tres llevan token.

`match-eliminatoria-delete` lo agregamos porque el mensaje que piden ("Elimínela antes de generar otra") no tenía forma de cumplirse: el borrado del fixture solo alcanza la fase regular.

---

## 2. Qué debe ajustar el frontend

### 2.1 `qualifiers_count`: sin cambios, **no** exigimos potencia de 2

Ya existe en `championship-category-create` / `-update` / `-detail`. El §3 pide que sea 4, 8, 16 o 32; **no lo aplicamos**. Aceptamos cualquier número de 2 a `max_teams`. Si el cuadro no es potencia de 2, **los mejores sembrados pasan directo** a la ronda siguiente (con 6 clasificados: el 1º y el 2º pasan directo a semifinales). Se decidió así antes, para no obligar a la liga a clasificar justo 4 u 8.

Consecuencias en pantalla:
- No pidan un selector limitado a 4/8/16. Un campo numérico (2 a `max_teams`) basta.
- Obligatorio solo con formato "Todos contra todos + Eliminatoria". En "Eliminatoria" sola pasan todos los inscritos, así que no hace falta enviarlo.
- Mensaje si falta: `"Debe indicar cuántos equipos clasifican a la eliminatoria."` (campo `qualifiers_count`).

### 2.2 Generar el cuadro (`POST /match-fixture-eliminatoria-generate/{id}`)

Sin body. **201:**

```json
{ "mensaje": "Eliminatoria generada: 7 partidos en 3 rondas",
  "data": { "rounds": [
    { "round_number": 1, "name": "Cuartos de final", "matches": [
        { "match_id": 101, "stage": "EL", "round_name": "Cuartos de final",
          "local_team":   { "equipo_id": 5, "nombre_completo": "…", "nombre_corto": "Ind. Cotocollao", "…": "…" },
          "visitor_team": { "equipo_id": 9, "…": "…" },
          "home_from_match_id": null, "away_from_match_id": null, "status_match": "PR", "…": "…" } ] },
    { "round_number": 2, "name": "Semifinales", "matches": [
        { "match_id": 105, "local_team": null, "visitor_team": null,
          "home_from_match_id": 101, "away_from_match_id": 102, "…": "…" } ] },
    { "round_number": 3, "name": "Final", "matches": [
        { "match_id": 107, "local_team": null, "visitor_team": null,
          "home_from_match_id": 105, "away_from_match_id": 106, "…": "…" } ] } ] } }
```

- Cada partido trae la **misma forma completa** que `GET /match-category` (más campos que su ejemplo, que es un subconjunto): `nombre_corto`, `nombre_completo`, `imagen`, `status_match`, `is_complete`, etc.
- Las rondas traen además `round_number`.
- `local_team` / `visitor_team` en `null` + `home_from_match_id` / `away_from_match_id` con el id del partido previo: pinten "Ganador de Cuartos 2" con eso.
- Con pase directo, el equipo que pasa aparece **ya ubicado** en la ronda siguiente (por ejemplo, la final con `local_team` definido y `visitor_team: null`, y `away_from_match_id` apuntando a la semifinal).
- Los partidos nacen **sin fecha, horario ni cancha**: se asignan con `match-update` (mismo flujo de la fase regular).
- Ida única siempre (`leg: 1`), aunque la categoría tenga `two_legs`.

**422** — forma `{ "error": "Datos inválidos", "detalles": { "<campo>": ["mensaje"] } }`:

| Situación | Campo | Mensaje |
|---|---|---|
| El formato no incluye eliminatoria | `championship_category_id` | `"Esta competencia no tiene eliminatoria en su formato."` |
| Ya hay un cuadro vigente | `championship_category_id` | `"Esta competencia ya tiene una eliminatoria generada. Elimínela antes de generar otra."` |
| La fase regular no tiene fixture | `championship_category_id` | `"Genere y juegue el fixture de la fase regular antes de armar la eliminatoria."` |
| Quedan partidos regulares sin jugar | `championship_category_id` | `"Faltan 8 partidos por jugar en la fase regular para generar la eliminatoria."` (singular: `"Falta 1 partido por jugar…"`) |
| Sin `qualifiers_count` | `qualifiers_count` | `"Defina cuántos equipos clasifican antes de generar la eliminatoria."` |
| Menos inscritos que clasificados | `qualifiers_count` | `"Hay menos equipos inscritos (6) que clasificados definidos (8)."` |
| Menos de 2 equipos | `teams` | `"Se necesitan al menos 2 equipos para armar la eliminatoria."` |

Con "Faltan N partidos", el estado vacío de la pestaña Liguilla puede mostrar ese mismo mensaje.

### 2.3 Consultar el cuadro (`GET /match-eliminatoria/{id}`)

Misma forma de `data` que el 201 de arriba. **Cambio importante:** si no hay cuadro generado responde **`404`**, no `200` con lista vacía:

```json
{ "status": "error", "error": "Eliminatoria no generada", "mensaje": "Esta competencia todavía no tiene eliminatoria generada" }
```

Traten ese `404` como el estado vacío ("todavía no se generó"), no como un error de red. Si la categoría no existe, también es `404`, pero con `"error": "Competencia no encontrada"`.

### 2.4 Borrar el cuadro (`POST /match-eliminatoria-delete/{id}`) — nuevo

Sin body. Borrado lógico de todo el cuadro; la fase regular no se toca. **200:**

```json
{ "status": "success", "mensaje": "Eliminatoria eliminada: 7 partidos", "data": { "championship_category_id": 2, "deleted_count": 7 } }
```

**422** (campo `championship_category_id`): `"Esta competencia no tiene eliminatoria generada."` · `"No se puede eliminar la eliminatoria: 1 partidos ya se jugaron."` · `"No se puede eliminar la eliminatoria: hay partidos con goles o tarjetas registrados."`

Pidan confirmación en pantalla antes de llamarlo. Sirve para el flujo "regenerar".

### 2.5 Cómo avanza el cuadro (importante para la pantalla de Vocalía)

El contrato dice que "eso corre por cuenta de quien cierre el partido anterior". Así funciona:

- Un partido se cierra con **`POST /match-close/{match_id}`**, no con `match-update`. `match-update` rechaza `status_match: 'JU'`.
- El marcador sale de los goles cargados en `match_details`.
- **El ganador pasa solo** al partido siguiente: no hay que hacer ninguna llamada extra. Una siguiente consulta a `GET /match-eliminatoria/{id}` ya trae `local_team` / `visitor_team` rellenados.
- Si el partido termina empatado, `match-close` exige penales: `{ "home_penalties": 5, "away_penalties": 4 }`. Sin penales, `422`: `"El partido terminó empatado (1-1): indique el resultado de los penales para definir el cruce."`.
- `POST /match-reopen/{match_id}` corrige un acta: saca al ganador del cruce siguiente. Se bloquea si ese cruce ya se jugó.

### 2.6 Reprogramar partidos de liguilla (`POST /match-update/{match_id}`)

Confirmado con test: funciona igual que en la fase regular, sin distinguir `stage`. Acepta `match_date`, `playing_schedule_id`, `field_number`. **Funciona aunque uno o ambos equipos sean `null`** (rondas futuras); el choque de cancha (`422` en `field_number`) se sigue validando contra toda la liga.

---

## 3. Checklist para el frontend

- [ ] Cambiar las dos rutas al nombre nuevo
- [ ] Tratar `404` de `GET /match-eliminatoria/{id}` como "todavía no generada" (estado vacío)
- [ ] Pintar "Ganador de …" cuando `local_team`/`visitor_team` son `null`, usando `home_from_match_id` / `away_from_match_id`
- [ ] Mostrar el mensaje de "Faltan N partidos…" como estado vacío de la pestaña Liguilla
- [ ] `qualifiers_count` como número libre (2 a `max_teams`), sin selector 4/8/16
- [ ] Botón "Eliminar eliminatoria" con confirmación, contra `match-eliminatoria-delete`
- [ ] Vocalía: cerrar con `match-close` y pedir penales si hay empate en liguilla

Referencia completa: `docs/contrato-api.md`, sección Eliminatoria.
