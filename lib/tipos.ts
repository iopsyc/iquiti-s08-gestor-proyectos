export const ESTADOS_PROYECTO = ["activo", "completado", "archivado"] as const;
export type EstadoProyecto = (typeof ESTADOS_PROYECTO)[number];

export const PRIORIDADES = ["baja", "media", "alta"] as const;
export type Prioridad = (typeof PRIORIDADES)[number];

export interface Usuario {
  id: string;
  correo: string;
  nombre: string;
  passwordHash: string;
  createdAt: string;
}

export interface UsuarioPublico {
  id: string;
  correo: string;
  nombre: string;
  createdAt: string;
}

export interface Sesion {
  id: string;
  usuarioId: string;
  tokenHash: string;
  expiraEn: string;
  revocadaEn: string | null;
  createdAt: string;
}

export interface Proyecto {
  id: string;
  usuarioId: string;
  nombre: string;
  descripcion: string;
  estado: EstadoProyecto;
  createdAt: string;
}

export interface Tarea {
  id: string;
  proyectoId: string;
  usuarioId: string;
  titulo: string;
  completada: boolean;
  prioridad: Prioridad;
  createdAt: string;
}

export interface ProyectoConTareas extends Proyecto {
  tareas: Tarea[];
}

export class ErrorApp extends Error {
  readonly status: number;
  readonly codigo: string;

  constructor(status: number, codigo: string, mensaje: string) {
    super(mensaje);
    this.status = status;
    this.codigo = codigo;
  }
}

export function esEstadoProyecto(v: unknown): v is EstadoProyecto {
  return typeof v === "string" && (ESTADOS_PROYECTO as readonly string[]).includes(v);
}

export function esPrioridad(v: unknown): v is Prioridad {
  return typeof v === "string" && (PRIORIDADES as readonly string[]).includes(v);
}
