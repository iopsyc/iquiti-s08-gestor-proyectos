# Gestor autenticado de proyectos (Semana 8)

Aplicación web construida con **Next.js App Router**, **TypeScript** y **PostgreSQL** donde cada persona verificada administra **sólo sus propios proyectos y tareas**. Incluye registro, acceso con contraseña cifrada (`scrypt`), sesiones revocables en servidor, verificación estricta de propiedad en cada operación, errores recuperables y eliminación simple de datos (tareas, proyectos y cuenta completa).

## Demo publicada

- Aplicación en Vercel: https://iquiti-s08-gestor-proyectos.vercel.app
- Chequeo de salud: https://iquiti-s08-gestor-proyectos.vercel.app/api/health
- Repositorio: https://github.com/iopsyc/iquiti-s08-gestor-proyectos

> En la demo pública sin `DATABASE_URL`, la aplicación usa un adaptador en memoria con la misma lógica de autorización y revocación de sesiones para que el recorrido completo funcione de inmediato. Al configurar `DATABASE_URL`, persiste automáticamente en PostgreSQL.

## Instalación local

Requisitos: Node.js 20+ y npm (y PostgreSQL si deseas persistencia real).

```bash
git clone https://github.com/iopsyc/iquiti-s08-gestor-proyectos.git
cd iquiti-s08-gestor-proyectos
npm ci
cp .env.example .env.local
# Opcional con PostgreSQL:
# npm run migrate
npm run dev   # http://localhost:3000
```

## Pruebas automatizadas

```bash
npm run typecheck
npm test
npm run build
```

Las pruebas cubren:
1. **Migración PostgreSQL desde una base vacía (`pruebas/migracion.test.ts`):** ejecuta `db/migrations/001_init.sql` contra un motor PostgreSQL real (PGlite) desde cero, verifica idempotencia ejecutándola dos veces y comprueba restricciones `UNIQUE`, `CHECK` y `FOREIGN KEY ... ON DELETE CASCADE`.
2. **Autenticación y pruebas negativas de autorización (`pruebas/autorizacion.test.ts`):**
   - Registro, inicio de sesión, cierre de sesión y rechazo con **HTTP 401** al reutilizar una sesión revocada.
   - El usuario B intenta leer, editar o eliminar un proyecto del usuario A, y crear, editar o eliminar una tarea del usuario A: **todas las operaciones devuelven HTTP 403** y los datos de A permanecen intactos.
   - Eliminación completa de cuenta y revocación inmediata del acceso.

## Arquitectura

```
db/
  migrations/001_init.sql   Esquema PostgreSQL (usuarios, sesiones, proyectos, tareas, índices)
  migrate.mjs               Ejecutor repetible con tabla schema_migrations
lib/
  tipos.ts                  Tipos de dominio y ErrorApp con códigos HTTP
  seguridad.ts              scrypt + salt, timingSafeEqual, tokens aleatorios SHA-256
  validacion.ts             Validación de entradas antes de persistir
  repositorio.ts            Interfaz Repositorio (RepositorioPostgres + RepositorioMemoria)
  servicio.ts               Reglas de negocio, sesiones revocables y propiedad en servidor
  sesion-http.ts            Cookie HttpOnly/SameSite=Lax y manejo seguro de errores
app/api/
  health/route.ts           GET /api/health
  auth/*                    registro, login, logout, yo, cuenta
  proyectos/*               CRUD de proyectos y creación de tareas
  tareas/[id]/route.ts      Edición y borrado de tareas
components/GestorApp.tsx    Interfaz accesible (acceso, proyectos, tareas, cierre y borrado)
```

### Decisiones clave

- **Sesiones revocables en servidor:** la cookie guarda un token aleatorio y la base guarda sólo su hash SHA-256. Al cerrar sesión se marca `revocada_en`; el token deja de servir de inmediato incluso si alguien lo conserva.
- **Propiedad aplicada en servidor:** cada consulta y mutación verifica `usuario_id`. Nunca se confía en identificadores enviados desde el cliente.
- **Errores seguros:** los errores inesperados se registran sin credenciales ni contraseñas y devuelven un mensaje genérico recuperable al cliente.

## Guía de Railway y operación

### 1. Variables de entorno
| Variable | Obligatoria en Railway | Propósito |
| --- | --- | --- |
| `DATABASE_URL` | Sí | Cadena de conexión PostgreSQL provista por el servicio Postgres de Railway. |
| `SESSION_SECRET` | Recomendada | Secreto aleatorio (32+ bytes) para configuración de sesión. |
| `NODE_ENV` | Automática (`production`) | Activa la bandera `Secure` en la cookie HttpOnly. |

### 2. Chequeo de salud (`/api/health`)
Configura el *Healthcheck Path* de Railway en `/api/health`. Ejecuta `SELECT 1` contra PostgreSQL (o verifica el almacén en memoria) y responde `200 OK` con `{ ok: true, modo, timestamp }` o `503` si la base no responde.

### 3. Migración desde una base vacía
Ejecuta como *Pre-deploy Command* en Railway o desde tu terminal con `DATABASE_URL`:

```bash
npm run migrate
```

El script crea `schema_migrations` si no existe, aplica cada archivo `.sql` dentro de una transacción (`BEGIN / COMMIT / ROLLBACK`) y omite versiones ya registradas, por lo que es seguro repetirlo en cada despliegue.

### 4. Respaldo y restauración
Antes de una migración riesgosa o de forma programada:

```bash
pg_dump "$DATABASE_URL" --format=custom --file="respaldo-$(date +%Y%m%d-%H%M).dump"
```

Para restaurar en una base limpia:

```bash
pg_restore --clean --if-exists --dbname="$DATABASE_URL" respaldo-YYYYMMDD-HHMM.dump
```

### 5. Rollback
1. **Aplicación:** en Railway o Vercel, vuelve a promover el despliegue anterior estable desde el historial de *Deployments*.
2. **Esquema:** prefiere migraciones aditivas (agregar columnas o tablas antes de retirar las viejas) para que el código anterior siga funcionando durante el rollback. Si una migración destructiva falló, restaura el último `pg_dump` verificado.

## Reflexión técnica

Lo más valioso fue comprobar que la autorización real ocurre en el servidor y no ocultando botones en la interfaz. Escribir pruebas negativas (un segundo usuario intentando leer, editar o borrar recursos ajenos y reutilizar una sesión cerrada) dio evidencia concreta de que las reglas se cumplen. También ayudó probar el archivo SQL de migración directamente contra un motor PostgreSQL real desde una base vacía. Como siguiente mejora concreta, añadiría rotación automática de sesiones y límites de intentos en `/api/auth/login`.
