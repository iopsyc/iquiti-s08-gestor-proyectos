import { generarTokenSesion, hashPassword, hashToken, nuevoId, verificarPassword } from "./seguridad";
import type { Repositorio } from "./repositorio";
import { ErrorApp, type Proyecto, type ProyectoConTareas, type Tarea, type Usuario, type UsuarioPublico } from "./tipos";
import {
  validarLogin,
  validarProyectoEdicion,
  validarProyectoNuevo,
  validarRegistro,
  validarTareaEdicion,
  validarTareaNueva,
} from "./validacion";

const DURACION_SESION_MS = 1000 * 60 * 60 * 24 * 7;

function aPublico(u: Usuario): UsuarioPublico {
  return { id: u.id, correo: u.correo, nombre: u.nombre, createdAt: u.createdAt };
}

export class ServicioGestor {
  constructor(private readonly repo: Repositorio) {}

  async registrar(entrada: Record<string, unknown>, ahora: Date = new Date()): Promise<{ usuario: UsuarioPublico; token: string }> {
    const { correo, nombre, password } = validarRegistro(entrada);
    const existente = await this.repo.buscarUsuarioPorCorreo(correo);
    if (existente) {
      throw new ErrorApp(409, "CORREO_DUPLICADO", "Ya existe una cuenta registrada con ese correo.");
    }

    const usuario: Usuario = {
      id: nuevoId("usr"),
      correo,
      nombre,
      passwordHash: hashPassword(password),
      createdAt: ahora.toISOString(),
    };
    await this.repo.crearUsuario(usuario);
    const { token } = await this.emitirSesion(usuario.id, ahora);
    return { usuario: aPublico(usuario), token };
  }

  async iniciarSesion(entrada: Record<string, unknown>, ahora: Date = new Date()): Promise<{ usuario: UsuarioPublico; token: string }> {
    const { correo, password } = validarLogin(entrada);
    const usuario = await this.repo.buscarUsuarioPorCorreo(correo);
    if (!usuario || !verificarPassword(password, usuario.passwordHash)) {
      throw new ErrorApp(401, "CREDENCIALES_INVALIDAS", "Correo o contraseña incorrectos.");
    }
    const { token } = await this.emitirSesion(usuario.id, ahora);
    return { usuario: aPublico(usuario), token };
  }

  private async emitirSesion(usuarioId: string, ahora: Date): Promise<{ token: string }> {
    const { token, tokenHash } = generarTokenSesion();
    await this.repo.crearSesion({
      id: nuevoId("ses"),
      usuarioId,
      tokenHash,
      expiraEn: new Date(ahora.getTime() + DURACION_SESION_MS).toISOString(),
      revocadaEn: null,
      createdAt: ahora.toISOString(),
    });
    return { token };
  }

  async autenticar(token: string | undefined, ahora: Date = new Date()): Promise<UsuarioPublico> {
    if (!token) {
      throw new ErrorApp(401, "NO_AUTENTICADO", "Inicia sesión para continuar.");
    }
    const sesion = await this.repo.buscarSesionPorTokenHash(hashToken(token));
    if (!sesion || sesion.revocadaEn !== null || sesion.expiraEn <= ahora.toISOString()) {
      throw new ErrorApp(401, "SESION_INVALIDA", "Tu sesión expiró o fue cerrada. Vuelve a iniciar sesión.");
    }
    const usuario = await this.repo.buscarUsuarioPorId(sesion.usuarioId);
    if (!usuario) {
      throw new ErrorApp(401, "SESION_INVALIDA", "Tu sesión ya no es válida.");
    }
    return aPublico(usuario);
  }

  async cerrarSesion(token: string | undefined, ahora: Date = new Date()): Promise<void> {
    if (!token) return;
    await this.repo.revocarSesion(hashToken(token), ahora.toISOString());
  }

  async eliminarCuenta(token: string | undefined, ahora: Date = new Date()): Promise<void> {
    const usuario = await this.autenticar(token, ahora);
    await this.repo.eliminarUsuario(usuario.id);
  }

  async listarProyectos(usuarioId: string): Promise<ProyectoConTareas[]> {
    const proyectos = await this.repo.listarProyectosPorUsuario(usuarioId);
    const resultado: ProyectoConTareas[] = [];
    for (const p of proyectos) {
      const tareas = await this.repo.listarTareasPorProyecto(p.id, usuarioId);
      resultado.push({ ...p, tareas });
    }
    return resultado;
  }

  async obtenerProyecto(usuarioId: string, proyectoId: string): Promise<ProyectoConTareas> {
    const p = await this.repo.buscarProyectoPorId(proyectoId);
    if (!p) throw new ErrorApp(404, "NO_ENCONTRADO", "No encontramos ese proyecto.");
    if (p.usuarioId !== usuarioId) {
      throw new ErrorApp(403, "PROHIBIDO", "No tienes permiso para acceder a este proyecto.");
    }
    const tareas = await this.repo.listarTareasPorProyecto(p.id, usuarioId);
    return { ...p, tareas };
  }

  async crearProyecto(usuarioId: string, entrada: Record<string, unknown>, ahora: Date = new Date()): Promise<ProyectoConTareas> {
    const { nombre, descripcion } = validarProyectoNuevo(entrada);
    const p: Proyecto = {
      id: nuevoId("prj"),
      usuarioId,
      nombre,
      descripcion,
      estado: "activo",
      createdAt: ahora.toISOString(),
    };
    await this.repo.crearProyecto(p);
    return { ...p, tareas: [] };
  }

  async actualizarProyecto(usuarioId: string, proyectoId: string, entrada: Record<string, unknown>): Promise<Proyecto> {
    const p = await this.repo.buscarProyectoPorId(proyectoId);
    if (!p) throw new ErrorApp(404, "NO_ENCONTRADO", "No encontramos ese proyecto.");
    if (p.usuarioId !== usuarioId) {
      throw new ErrorApp(403, "PROHIBIDO", "No tienes permiso para editar este proyecto.");
    }
    const cambios = validarProyectoEdicion(entrada);
    const actualizado = await this.repo.actualizarProyecto(proyectoId, usuarioId, cambios);
    if (!actualizado) throw new ErrorApp(404, "NO_ENCONTRADO", "No encontramos ese proyecto.");
    return actualizado;
  }

  async eliminarProyecto(usuarioId: string, proyectoId: string): Promise<void> {
    const p = await this.repo.buscarProyectoPorId(proyectoId);
    if (!p) throw new ErrorApp(404, "NO_ENCONTRADO", "No encontramos ese proyecto.");
    if (p.usuarioId !== usuarioId) {
      throw new ErrorApp(403, "PROHIBIDO", "No tienes permiso para eliminar este proyecto.");
    }
    await this.repo.eliminarProyecto(proyectoId, usuarioId);
  }

  async crearTarea(usuarioId: string, proyectoId: string, entrada: Record<string, unknown>, ahora: Date = new Date()): Promise<Tarea> {
    const p = await this.repo.buscarProyectoPorId(proyectoId);
    if (!p) throw new ErrorApp(404, "NO_ENCONTRADO", "No encontramos ese proyecto.");
    if (p.usuarioId !== usuarioId) {
      throw new ErrorApp(403, "PROHIBIDO", "No tienes permiso para agregar tareas a este proyecto.");
    }
    const { titulo, prioridad } = validarTareaNueva(entrada);
    const tarea: Tarea = {
      id: nuevoId("tar"),
      proyectoId: p.id,
      usuarioId,
      titulo,
      completada: false,
      prioridad,
      createdAt: ahora.toISOString(),
    };
    return this.repo.crearTarea(tarea);
  }

  async actualizarTarea(usuarioId: string, tareaId: string, entrada: Record<string, unknown>): Promise<Tarea> {
    const t = await this.repo.buscarTareaPorId(tareaId);
    if (!t) throw new ErrorApp(404, "NO_ENCONTRADO", "No encontramos esa tarea.");
    if (t.usuarioId !== usuarioId) {
      throw new ErrorApp(403, "PROHIBIDO", "No tienes permiso para editar esta tarea.");
    }
    const cambios = validarTareaEdicion(entrada);
    const actualizada = await this.repo.actualizarTarea(tareaId, usuarioId, cambios);
    if (!actualizada) throw new ErrorApp(404, "NO_ENCONTRADO", "No encontramos esa tarea.");
    return actualizada;
  }

  async eliminarTarea(usuarioId: string, tareaId: string): Promise<void> {
    const t = await this.repo.buscarTareaPorId(tareaId);
    if (!t) throw new ErrorApp(404, "NO_ENCONTRADO", "No encontramos esa tarea.");
    if (t.usuarioId !== usuarioId) {
      throw new ErrorApp(403, "PROHIBIDO", "No tienes permiso para eliminar esta tarea.");
    }
    await this.repo.eliminarTarea(tareaId, usuarioId);
  }
}
