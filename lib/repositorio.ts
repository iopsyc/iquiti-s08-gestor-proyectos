import pg from "pg";
import type { EstadoProyecto, Prioridad, Proyecto, Sesion, Tarea, Usuario } from "./tipos";

export interface Repositorio {
  readonly modo: "postgres" | "memoria";
  verificarSalud(): Promise<boolean>;
  crearUsuario(u: Usuario): Promise<Usuario>;
  buscarUsuarioPorCorreo(correo: string): Promise<Usuario | null>;
  buscarUsuarioPorId(id: string): Promise<Usuario | null>;
  eliminarUsuario(id: string): Promise<boolean>;

  crearSesion(s: Sesion): Promise<Sesion>;
  buscarSesionPorTokenHash(tokenHash: string): Promise<Sesion | null>;
  revocarSesion(tokenHash: string, ahoraISO: string): Promise<void>;

  listarProyectosPorUsuario(usuarioId: string): Promise<Proyecto[]>;
  buscarProyectoPorId(id: string): Promise<Proyecto | null>;
  crearProyecto(p: Proyecto): Promise<Proyecto>;
  actualizarProyecto(id: string, usuarioId: string, cambios: { nombre?: string; descripcion?: string; estado?: EstadoProyecto }): Promise<Proyecto | null>;
  eliminarProyecto(id: string, usuarioId: string): Promise<boolean>;

  listarTareasPorProyecto(proyectoId: string, usuarioId: string): Promise<Tarea[]>;
  buscarTareaPorId(id: string): Promise<Tarea | null>;
  crearTarea(t: Tarea): Promise<Tarea>;
  actualizarTarea(id: string, usuarioId: string, cambios: { titulo?: string; completada?: boolean; prioridad?: Prioridad }): Promise<Tarea | null>;
  eliminarTarea(id: string, usuarioId: string): Promise<boolean>;
}

interface EstadoMemoria {
  usuarios: Map<string, Usuario>;
  sesiones: Map<string, Sesion>;
  proyectos: Map<string, Proyecto>;
  tareas: Map<string, Tarea>;
}

export class RepositorioMemoria implements Repositorio {
  readonly modo = "memoria" as const;
  private readonly st: EstadoMemoria;

  constructor(estado?: EstadoMemoria) {
    this.st = estado ?? {
      usuarios: new Map(),
      sesiones: new Map(),
      proyectos: new Map(),
      tareas: new Map(),
    };
  }

  async verificarSalud(): Promise<boolean> {
    return true;
  }

  async crearUsuario(u: Usuario): Promise<Usuario> {
    this.st.usuarios.set(u.id, { ...u });
    return { ...u };
  }

  async buscarUsuarioPorCorreo(correo: string): Promise<Usuario | null> {
    for (const u of this.st.usuarios.values()) {
      if (u.correo === correo) return { ...u };
    }
    return null;
  }

  async buscarUsuarioPorId(id: string): Promise<Usuario | null> {
    const u = this.st.usuarios.get(id);
    return u ? { ...u } : null;
  }

  async eliminarUsuario(id: string): Promise<boolean> {
    const existia = this.st.usuarios.delete(id);
    if (!existia) return false;
    for (const [sid, s] of this.st.sesiones.entries()) {
      if (s.usuarioId === id) this.st.sesiones.delete(sid);
    }
    for (const [pid, p] of this.st.proyectos.entries()) {
      if (p.usuarioId === id) this.st.proyectos.delete(pid);
    }
    for (const [tid, t] of this.st.tareas.entries()) {
      if (t.usuarioId === id) this.st.tareas.delete(tid);
    }
    return true;
  }

  async crearSesion(s: Sesion): Promise<Sesion> {
    this.st.sesiones.set(s.tokenHash, { ...s });
    return { ...s };
  }

  async buscarSesionPorTokenHash(tokenHash: string): Promise<Sesion | null> {
    const s = this.st.sesiones.get(tokenHash);
    return s ? { ...s } : null;
  }

  async revocarSesion(tokenHash: string, ahoraISO: string): Promise<void> {
    const s = this.st.sesiones.get(tokenHash);
    if (s && !s.revocadaEn) {
      this.st.sesiones.set(tokenHash, { ...s, revocadaEn: ahoraISO });
    }
  }

  async listarProyectosPorUsuario(usuarioId: string): Promise<Proyecto[]> {
    return [...this.st.proyectos.values()]
      .filter((p) => p.usuarioId === usuarioId)
      .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  }

  async buscarProyectoPorId(id: string): Promise<Proyecto | null> {
    const p = this.st.proyectos.get(id);
    return p ? { ...p } : null;
  }

  async crearProyecto(p: Proyecto): Promise<Proyecto> {
    this.st.proyectos.set(p.id, { ...p });
    return { ...p };
  }

  async actualizarProyecto(id: string, usuarioId: string, cambios: { nombre?: string; descripcion?: string; estado?: EstadoProyecto }): Promise<Proyecto | null> {
    const p = this.st.proyectos.get(id);
    if (!p || p.usuarioId !== usuarioId) return null;
    const actualizado: Proyecto = {
      ...p,
      nombre: cambios.nombre ?? p.nombre,
      descripcion: cambios.descripcion ?? p.descripcion,
      estado: cambios.estado ?? p.estado,
    };
    this.st.proyectos.set(id, actualizado);
    return { ...actualizado };
  }

  async eliminarProyecto(id: string, usuarioId: string): Promise<boolean> {
    const p = this.st.proyectos.get(id);
    if (!p || p.usuarioId !== usuarioId) return false;
    this.st.proyectos.delete(id);
    for (const [tid, t] of this.st.tareas.entries()) {
      if (t.proyectoId === id) this.st.tareas.delete(tid);
    }
    return true;
  }

  async listarTareasPorProyecto(proyectoId: string, usuarioId: string): Promise<Tarea[]> {
    return [...this.st.tareas.values()]
      .filter((t) => t.proyectoId === proyectoId && t.usuarioId === usuarioId)
      .sort((a, b) => a.createdAt.localeCompare(b.createdAt));
  }

  async buscarTareaPorId(id: string): Promise<Tarea | null> {
    const t = this.st.tareas.get(id);
    return t ? { ...t } : null;
  }

  async crearTarea(t: Tarea): Promise<Tarea> {
    this.st.tareas.set(t.id, { ...t });
    return { ...t };
  }

  async actualizarTarea(id: string, usuarioId: string, cambios: { titulo?: string; completada?: boolean; prioridad?: Prioridad }): Promise<Tarea | null> {
    const t = this.st.tareas.get(id);
    if (!t || t.usuarioId !== usuarioId) return null;
    const actualizada: Tarea = {
      ...t,
      titulo: cambios.titulo ?? t.titulo,
      completada: cambios.completada ?? t.completada,
      prioridad: cambios.prioridad ?? t.prioridad,
    };
    this.st.tareas.set(id, actualizada);
    return { ...actualizada };
  }

  async eliminarTarea(id: string, usuarioId: string): Promise<boolean> {
    const t = this.st.tareas.get(id);
    if (!t || t.usuarioId !== usuarioId) return false;
    return this.st.tareas.delete(id);
  }
}

export class RepositorioPostgres implements Repositorio {
  readonly modo = "postgres" as const;
  private readonly pool: pg.Pool;

  constructor(connectionString: string) {
    this.pool = new pg.Pool({ connectionString, max: 5, idleTimeoutMillis: 15000 });
  }

  async verificarSalud(): Promise<boolean> {
    const r = await this.pool.query("SELECT 1 AS ok");
    return r.rowCount === 1;
  }

  async crearUsuario(u: Usuario): Promise<Usuario> {
    const r = await this.pool.query(
      "INSERT INTO usuarios (id, correo, nombre, password_hash, created_at) VALUES ($1, $2, $3, $4, $5) RETURNING id, correo, nombre, password_hash, created_at",
      [u.id, u.correo, u.nombre, u.passwordHash, u.createdAt],
    );
    const row = r.rows[0]!;
    return { id: row.id, correo: row.correo, nombre: row.nombre, passwordHash: row.password_hash, createdAt: new Date(row.created_at).toISOString() };
  }

  async buscarUsuarioPorCorreo(correo: string): Promise<Usuario | null> {
    const r = await this.pool.query("SELECT id, correo, nombre, password_hash, created_at FROM usuarios WHERE correo = $1", [correo]);
    const row = r.rows[0];
    if (!row) return null;
    return { id: row.id, correo: row.correo, nombre: row.nombre, passwordHash: row.password_hash, createdAt: new Date(row.created_at).toISOString() };
  }

  async buscarUsuarioPorId(id: string): Promise<Usuario | null> {
    const r = await this.pool.query("SELECT id, correo, nombre, password_hash, created_at FROM usuarios WHERE id = $1", [id]);
    const row = r.rows[0];
    if (!row) return null;
    return { id: row.id, correo: row.correo, nombre: row.nombre, passwordHash: row.password_hash, createdAt: new Date(row.created_at).toISOString() };
  }

  async eliminarUsuario(id: string): Promise<boolean> {
    const r = await this.pool.query("DELETE FROM usuarios WHERE id = $1", [id]);
    return (r.rowCount ?? 0) > 0;
  }

  async crearSesion(s: Sesion): Promise<Sesion> {
    await this.pool.query(
      "INSERT INTO sesiones (id, usuario_id, token_hash, expira_en, revocada_en, created_at) VALUES ($1, $2, $3, $4, $5, $6)",
      [s.id, s.usuarioId, s.tokenHash, s.expiraEn, s.revocadaEn, s.createdAt],
    );
    return s;
  }

  async buscarSesionPorTokenHash(tokenHash: string): Promise<Sesion | null> {
    const r = await this.pool.query(
      "SELECT id, usuario_id, token_hash, expira_en, revocada_en, created_at FROM sesiones WHERE token_hash = $1",
      [tokenHash],
    );
    const row = r.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      usuarioId: row.usuario_id,
      tokenHash: row.token_hash,
      expiraEn: new Date(row.expira_en).toISOString(),
      revocadaEn: row.revocada_en ? new Date(row.revocada_en).toISOString() : null,
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  async revocarSesion(tokenHash: string, ahoraISO: string): Promise<void> {
    await this.pool.query("UPDATE sesiones SET revocada_en = $2 WHERE token_hash = $1 AND revocada_en IS NULL", [tokenHash, ahoraISO]);
  }

  async listarProyectosPorUsuario(usuarioId: string): Promise<Proyecto[]> {
    const r = await this.pool.query(
      "SELECT id, usuario_id, nombre, descripcion, estado, created_at FROM proyectos WHERE usuario_id = $1 ORDER BY created_at DESC",
      [usuarioId],
    );
    return r.rows.map((row) => ({
      id: row.id,
      usuarioId: row.usuario_id,
      nombre: row.nombre,
      descripcion: row.descripcion,
      estado: row.estado,
      createdAt: new Date(row.created_at).toISOString(),
    }));
  }

  async buscarProyectoPorId(id: string): Promise<Proyecto | null> {
    const r = await this.pool.query("SELECT id, usuario_id, nombre, descripcion, estado, created_at FROM proyectos WHERE id = $1", [id]);
    const row = r.rows[0];
    if (!row) return null;
    return { id: row.id, usuarioId: row.usuario_id, nombre: row.nombre, descripcion: row.descripcion, estado: row.estado, createdAt: new Date(row.created_at).toISOString() };
  }

  async crearProyecto(p: Proyecto): Promise<Proyecto> {
    await this.pool.query(
      "INSERT INTO proyectos (id, usuario_id, nombre, descripcion, estado, created_at) VALUES ($1, $2, $3, $4, $5, $6)",
      [p.id, p.usuarioId, p.nombre, p.descripcion, p.estado, p.createdAt],
    );
    return p;
  }

  async actualizarProyecto(id: string, usuarioId: string, cambios: { nombre?: string; descripcion?: string; estado?: EstadoProyecto }): Promise<Proyecto | null> {
    const actual = await this.buscarProyectoPorId(id);
    if (!actual || actual.usuarioId !== usuarioId) return null;
    const nombre = cambios.nombre ?? actual.nombre;
    const descripcion = cambios.descripcion ?? actual.descripcion;
    const estado = cambios.estado ?? actual.estado;
    const r = await this.pool.query(
      "UPDATE proyectos SET nombre = $3, descripcion = $4, estado = $5 WHERE id = $1 AND usuario_id = $2 RETURNING id, usuario_id, nombre, descripcion, estado, created_at",
      [id, usuarioId, nombre, descripcion, estado],
    );
    const row = r.rows[0];
    if (!row) return null;
    return { id: row.id, usuarioId: row.usuario_id, nombre: row.nombre, descripcion: row.descripcion, estado: row.estado, createdAt: new Date(row.created_at).toISOString() };
  }

  async eliminarProyecto(id: string, usuarioId: string): Promise<boolean> {
    const r = await this.pool.query("DELETE FROM proyectos WHERE id = $1 AND usuario_id = $2", [id, usuarioId]);
    return (r.rowCount ?? 0) > 0;
  }

  async listarTareasPorProyecto(proyectoId: string, usuarioId: string): Promise<Tarea[]> {
    const r = await this.pool.query(
      "SELECT id, proyecto_id, usuario_id, titulo, completada, prioridad, created_at FROM tareas WHERE proyecto_id = $1 AND usuario_id = $2 ORDER BY created_at ASC",
      [proyectoId, usuarioId],
    );
    return r.rows.map((row) => ({
      id: row.id,
      proyectoId: row.proyecto_id,
      usuarioId: row.usuario_id,
      titulo: row.titulo,
      completada: row.completada,
      prioridad: row.prioridad,
      createdAt: new Date(row.created_at).toISOString(),
    }));
  }

  async buscarTareaPorId(id: string): Promise<Tarea | null> {
    const r = await this.pool.query("SELECT id, proyecto_id, usuario_id, titulo, completada, prioridad, created_at FROM tareas WHERE id = $1", [id]);
    const row = r.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      proyectoId: row.proyecto_id,
      usuarioId: row.usuario_id,
      titulo: row.titulo,
      completada: row.completada,
      prioridad: row.prioridad,
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  async crearTarea(t: Tarea): Promise<Tarea> {
    await this.pool.query(
      "INSERT INTO tareas (id, proyecto_id, usuario_id, titulo, completada, prioridad, created_at) VALUES ($1, $2, $3, $4, $5, $6, $7)",
      [t.id, t.proyectoId, t.usuarioId, t.titulo, t.completada, t.prioridad, t.createdAt],
    );
    return t;
  }

  async actualizarTarea(id: string, usuarioId: string, cambios: { titulo?: string; completada?: boolean; prioridad?: Prioridad }): Promise<Tarea | null> {
    const actual = await this.buscarTareaPorId(id);
    if (!actual || actual.usuarioId !== usuarioId) return null;
    const titulo = cambios.titulo ?? actual.titulo;
    const completada = cambios.completada ?? actual.completada;
    const prioridad = cambios.prioridad ?? actual.prioridad;
    const r = await this.pool.query(
      "UPDATE tareas SET titulo = $3, completada = $4, prioridad = $5 WHERE id = $1 AND usuario_id = $2 RETURNING id, proyecto_id, usuario_id, titulo, completada, prioridad, created_at",
      [id, usuarioId, titulo, completada, prioridad],
    );
    const row = r.rows[0];
    if (!row) return null;
    return {
      id: row.id,
      proyectoId: row.proyecto_id,
      usuarioId: row.usuario_id,
      titulo: row.titulo,
      completada: row.completada,
      prioridad: row.prioridad,
      createdAt: new Date(row.created_at).toISOString(),
    };
  }

  async eliminarTarea(id: string, usuarioId: string): Promise<boolean> {
    const r = await this.pool.query("DELETE FROM tareas WHERE id = $1 AND usuario_id = $2", [id, usuarioId]);
    return (r.rowCount ?? 0) > 0;
  }
}

const g = globalThis as typeof globalThis & { __repoS08?: Repositorio };

export function obtenerRepositorio(): Repositorio {
  if (!g.__repoS08) {
    g.__repoS08 = process.env.DATABASE_URL ? new RepositorioPostgres(process.env.DATABASE_URL) : new RepositorioMemoria();
  }
  return g.__repoS08;
}
