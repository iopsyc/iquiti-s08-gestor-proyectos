import { ErrorApp, esEstadoProyecto, esPrioridad, type EstadoProyecto, type Prioridad } from "./tipos";

const RE_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

function texto(v: unknown): string {
  return typeof v === "string" ? v.replace(/\s+/g, " ").trim() : "";
}

export function validarRegistro(entrada: Record<string, unknown>): { correo: string; nombre: string; password: string } {
  const correo = texto(entrada.correo).toLowerCase();
  const nombre = texto(entrada.nombre);
  const password = typeof entrada.password === "string" ? entrada.password : "";

  if (!RE_CORREO.test(correo) || correo.length > 120) {
    throw new ErrorApp(400, "CORREO_INVALIDO", "Escribe un correo válido (ejemplo: ana@ejemplo.test).");
  }
  if (nombre.length < 2 || nombre.length > 60) {
    throw new ErrorApp(400, "NOMBRE_INVALIDO", "El nombre debe tener entre 2 y 60 caracteres.");
  }
  if (password.length < 8 || password.length > 100) {
    throw new ErrorApp(400, "PASSWORD_INVALIDA", "La contraseña debe tener al menos 8 caracteres.");
  }
  return { correo, nombre, password };
}

export function validarLogin(entrada: Record<string, unknown>): { correo: string; password: string } {
  const correo = texto(entrada.correo).toLowerCase();
  const password = typeof entrada.password === "string" ? entrada.password : "";
  if (!RE_CORREO.test(correo) || password.length < 1) {
    throw new ErrorApp(400, "CREDENCIALES_INCOMPLETAS", "Escribe tu correo y contraseña.");
  }
  return { correo, password };
}

export function validarProyectoNuevo(entrada: Record<string, unknown>): { nombre: string; descripcion: string } {
  const nombre = texto(entrada.nombre);
  const descripcion = typeof entrada.descripcion === "string" ? entrada.descripcion.trim().slice(0, 400) : "";
  if (nombre.length < 3 || nombre.length > 100) {
    throw new ErrorApp(400, "NOMBRE_PROYECTO", "El nombre del proyecto debe tener entre 3 y 100 caracteres.");
  }
  return { nombre, descripcion };
}

export function validarProyectoEdicion(entrada: Record<string, unknown>): { nombre?: string; descripcion?: string; estado?: EstadoProyecto } {
  const cambios: { nombre?: string; descripcion?: string; estado?: EstadoProyecto } = {};
  if (entrada.nombre !== undefined) {
    const nombre = texto(entrada.nombre);
    if (nombre.length < 3 || nombre.length > 100) {
      throw new ErrorApp(400, "NOMBRE_PROYECTO", "El nombre del proyecto debe tener entre 3 y 100 caracteres.");
    }
    cambios.nombre = nombre;
  }
  if (entrada.descripcion !== undefined) {
    cambios.descripcion = typeof entrada.descripcion === "string" ? entrada.descripcion.trim().slice(0, 400) : "";
  }
  if (entrada.estado !== undefined) {
    if (!esEstadoProyecto(entrada.estado)) {
      throw new ErrorApp(400, "ESTADO_INVALIDO", "El estado debe ser activo, completado o archivado.");
    }
    cambios.estado = entrada.estado;
  }
  if (Object.keys(cambios).length === 0) {
    throw new ErrorApp(400, "SIN_CAMBIOS", "Indica al menos un campo para actualizar.");
  }
  return cambios;
}

export function validarTareaNueva(entrada: Record<string, unknown>): { titulo: string; prioridad: Prioridad } {
  const titulo = texto(entrada.titulo);
  const prioridad = entrada.prioridad === undefined ? "media" : entrada.prioridad;
  if (titulo.length < 3 || titulo.length > 140) {
    throw new ErrorApp(400, "TITULO_TAREA", "El título de la tarea debe tener entre 3 y 140 caracteres.");
  }
  if (!esPrioridad(prioridad)) {
    throw new ErrorApp(400, "PRIORIDAD_INVALIDA", "La prioridad debe ser baja, media o alta.");
  }
  return { titulo, prioridad };
}

export function validarTareaEdicion(entrada: Record<string, unknown>): { titulo?: string; completada?: boolean; prioridad?: Prioridad } {
  const cambios: { titulo?: string; completada?: boolean; prioridad?: Prioridad } = {};
  if (entrada.titulo !== undefined) {
    const titulo = texto(entrada.titulo);
    if (titulo.length < 3 || titulo.length > 140) {
      throw new ErrorApp(400, "TITULO_TAREA", "El título de la tarea debe tener entre 3 y 140 caracteres.");
    }
    cambios.titulo = titulo;
  }
  if (entrada.completada !== undefined) {
    if (typeof entrada.completada !== "boolean") {
      throw new ErrorApp(400, "COMPLETADA_INVALIDA", "El campo completada debe ser verdadero o falso.");
    }
    cambios.completada = entrada.completada;
  }
  if (entrada.prioridad !== undefined) {
    if (!esPrioridad(entrada.prioridad)) {
      throw new ErrorApp(400, "PRIORIDAD_INVALIDA", "La prioridad debe ser baja, media o alta.");
    }
    cambios.prioridad = entrada.prioridad;
  }
  if (Object.keys(cambios).length === 0) {
    throw new ErrorApp(400, "SIN_CAMBIOS", "Indica al menos un cambio para la tarea.");
  }
  return cambios;
}
