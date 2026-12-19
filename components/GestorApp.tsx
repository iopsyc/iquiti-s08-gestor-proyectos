"use client";

import { useCallback, useEffect, useState } from "react";
import type { EstadoProyecto, Prioridad, ProyectoConTareas, UsuarioPublico } from "@/lib/tipos";

async function api<T>(url: string, opciones?: RequestInit): Promise<T> {
  const res = await fetch(url, {
    ...opciones,
    headers: { "Content-Type": "application/json", ...(opciones?.headers ?? {}) },
  });
  const datos = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(datos.error ?? "No se pudo completar la operación.");
  }
  return datos;
}

export function GestorApp() {
  const [cargando, setCargando] = useState(true);
  const [usuario, setUsuario] = useState<UsuarioPublico | null>(null);
  const [proyectos, setProyectos] = useState<ProyectoConTareas[]>([]);
  const [seleccionadoId, setSeleccionadoId] = useState<string | null>(null);
  const [modoAuth, setModoAuth] = useState<"login" | "registro">("registro");
  const [error, setError] = useState("");
  const [aviso, setAviso] = useState("");
  const [ocupado, setOcupado] = useState(false);

  // Campos de autenticación
  const [correo, setCorreo] = useState("");
  const [nombre, setNombre] = useState("");
  const [password, setPassword] = useState("");

  // Nuevo proyecto
  const [nuevoNombre, setNuevoNombre] = useState("");
  const [nuevaDesc, setNuevaDesc] = useState("");

  // Nueva tarea
  const [tituloTarea, setTituloTarea] = useState("");
  const [prioridadTarea, setPrioridadTarea] = useState<Prioridad>("media");

  const cargarTodo = useCallback(async () => {
    setCargando(true);
    try {
      const { usuario: u } = await api<{ usuario: UsuarioPublico }>("/api/auth/yo");
      setUsuario(u);
      const { proyectos: lista } = await api<{ proyectos: ProyectoConTareas[] }>("/api/proyectos");
      setProyectos(lista);
      setSeleccionadoId((prev) => (prev && lista.some((p) => p.id === prev) ? prev : (lista[0]?.id ?? null)));
    } catch {
      setUsuario(null);
      setProyectos([]);
      setSeleccionadoId(null);
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    void cargarTodo();
  }, [cargarTodo]);

  async function enviarAuth(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setAviso("");
    setOcupado(true);
    try {
      const ruta = modoAuth === "registro" ? "/api/auth/registro" : "/api/auth/login";
      const payload = modoAuth === "registro" ? { correo, nombre, password } : { correo, password };
      const { usuario: u } = await api<{ usuario: UsuarioPublico }>(ruta, { method: "POST", body: JSON.stringify(payload) });
      setUsuario(u);
      setPassword("");
      const { proyectos: lista } = await api<{ proyectos: ProyectoConTareas[] }>("/api/proyectos");
      setProyectos(lista);
      setSeleccionadoId(lista[0]?.id ?? null);
      setAviso(modoAuth === "registro" ? "Cuenta creada y sesión iniciada." : "Sesión iniciada.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo iniciar sesión.");
    } finally {
      setOcupado(false);
    }
  }

  async function cerrarSesion() {
    setError("");
    setAviso("");
    await fetch("/api/auth/logout", { method: "POST" });
    setUsuario(null);
    setProyectos([]);
    setSeleccionadoId(null);
    setAviso("Sesión cerrada y revocada en el servidor.");
  }

  async function eliminarCuenta() {
    if (!confirm("Se eliminará tu cuenta y todos tus proyectos y tareas. ¿Continuar?")) return;
    setError("");
    setAviso("");
    try {
      await api("/api/auth/cuenta", { method: "DELETE" });
      setUsuario(null);
      setProyectos([]);
      setSeleccionadoId(null);
      setAviso("Tu cuenta y todos tus datos fueron eliminados.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar la cuenta.");
    }
  }

  async function crearProyecto(e: React.FormEvent) {
    e.preventDefault();
    setError("");
    setAviso("");
    setOcupado(true);
    try {
      const { proyecto } = await api<{ proyecto: ProyectoConTareas }>("/api/proyectos", {
        method: "POST",
        body: JSON.stringify({ nombre: nuevoNombre, descripcion: nuevaDesc }),
      });
      setProyectos((prev) => [proyecto, ...prev]);
      setSeleccionadoId(proyecto.id);
      setNuevoNombre("");
      setNuevaDesc("");
      setAviso("Proyecto creado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo crear el proyecto.");
    } finally {
      setOcupado(false);
    }
  }

  async function cambiarEstadoProyecto(id: string, estado: EstadoProyecto) {
    setError("");
    try {
      const { proyecto } = await api<{ proyecto: ProyectoConTareas }>("/api/proyectos/" + id, {
        method: "PATCH",
        body: JSON.stringify({ estado }),
      });
      setProyectos((prev) => prev.map((p) => (p.id === id ? { ...p, estado: proyecto.estado } : p)));
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar el estado.");
    }
  }

  async function eliminarProyecto(id: string) {
    setError("");
    try {
      await api("/api/proyectos/" + id, { method: "DELETE" });
      setProyectos((prev) => {
        const resto = prev.filter((p) => p.id !== id);
        if (seleccionadoId === id) setSeleccionadoId(resto[0]?.id ?? null);
        return resto;
      });
      setAviso("Proyecto eliminado.");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar el proyecto.");
    }
  }

  async function crearTarea(e: React.FormEvent) {
    e.preventDefault();
    if (!seleccionadoId) return;
    setError("");
    setOcupado(true);
    try {
      const { tarea } = await api<{ tarea: ProyectoConTareas["tareas"][number] }>("/api/proyectos/" + seleccionadoId + "/tareas", {
        method: "POST",
        body: JSON.stringify({ titulo: tituloTarea, prioridad: prioridadTarea }),
      });
      setProyectos((prev) => prev.map((p) => (p.id === seleccionadoId ? { ...p, tareas: [...p.tareas, tarea] } : p)));
      setTituloTarea("");
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo agregar la tarea.");
    } finally {
      setOcupado(false);
    }
  }

  async function alternarTarea(proyectoId: string, tareaId: string, completada: boolean) {
    setError("");
    try {
      const { tarea } = await api<{ tarea: ProyectoConTareas["tareas"][number] }>("/api/tareas/" + tareaId, {
        method: "PATCH",
        body: JSON.stringify({ completada }),
      });
      setProyectos((prev) =>
        prev.map((p) => (p.id === proyectoId ? { ...p, tareas: p.tareas.map((t) => (t.id === tareaId ? tarea : t)) } : p)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo actualizar la tarea.");
    }
  }

  async function eliminarTarea(proyectoId: string, tareaId: string) {
    setError("");
    try {
      await api("/api/tareas/" + tareaId, { method: "DELETE" });
      setProyectos((prev) =>
        prev.map((p) => (p.id === proyectoId ? { ...p, tareas: p.tareas.filter((t) => t.id !== tareaId) } : p)),
      );
    } catch (err) {
      setError(err instanceof Error ? err.message : "No se pudo eliminar la tarea.");
    }
  }

  if (cargando) {
    return (
      <p role="status" aria-live="polite">
        Verificando sesión…
      </p>
    );
  }

  const seleccionado = proyectos.find((p) => p.id === seleccionadoId) ?? null;

  if (!usuario) {
    return (
      <section className="panel auth-caja" aria-labelledby="titulo-auth">
        <h1 id="titulo-auth">Accede a tus proyectos</h1>
        <p className="meta">Cada cuenta administra únicamente sus propios proyectos y tareas. Usa un correo ficticio para probar.</p>

        <div className="tabs" role="tablist" aria-label="Modo de acceso">
          <button type="button" role="tab" aria-selected={modoAuth === "registro"} className={"tab" + (modoAuth === "registro" ? " tab--activa" : "")} onClick={() => { setModoAuth("registro"); setError(""); }}>
            Crear cuenta
          </button>
          <button type="button" role="tab" aria-selected={modoAuth === "login"} className={"tab" + (modoAuth === "login" ? " tab--activa" : "")} onClick={() => { setModoAuth("login"); setError(""); }}>
            Iniciar sesión
          </button>
        </div>

        {error && <div className="alerta alerta--error" role="alert">{error}</div>}
        {aviso && <div className="alerta alerta--ok" role="status">{aviso}</div>}

        <form onSubmit={enviarAuth}>
          {modoAuth === "registro" && (
            <div className="campo">
              <label htmlFor="nombre">Nombre</label>
              <input id="nombre" type="text" value={nombre} onChange={(e) => setNombre(e.target.value)} placeholder="Ej. Ana Demo" required minLength={2} />
            </div>
          )}
          <div className="campo">
            <label htmlFor="correo">Correo electrónico</label>
            <input id="correo" type="email" value={correo} onChange={(e) => setCorreo(e.target.value)} placeholder="ana@ejemplo.test" required />
          </div>
          <div className="campo">
            <label htmlFor="password">Contraseña</label>
            <input id="password" type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Mínimo 8 caracteres" required minLength={8} />
          </div>
          <button type="submit" className="boton boton--primario" disabled={ocupado}>
            {ocupado ? "Procesando…" : modoAuth === "registro" ? "Registrarme" : "Entrar"}
          </button>
        </form>
      </section>
    );
  }

  return (
    <>
      <div className="panel barra-usuario">
        <div>
          <h1>Mis proyectos</h1>
          <p className="meta">
            Sesión verificada: <strong>{usuario.nombre}</strong> ({usuario.correo})
          </p>
        </div>
        <div className="acciones">
          <button type="button" className="boton boton--secundario boton--chico" onClick={cerrarSesion}>
            Cerrar sesión
          </button>
          <button type="button" className="boton boton--peligro boton--chico" onClick={eliminarCuenta}>
            Eliminar mi cuenta
          </button>
        </div>
      </div>

      {error && <div className="alerta alerta--error" role="alert">{error}</div>}
      {aviso && <div className="alerta alerta--ok" role="status">{aviso}</div>}

      <div className="tablero">
        <section className="panel" aria-labelledby="titulo-nuevo-proyecto">
          <h2 id="titulo-nuevo-proyecto">Nuevo proyecto</h2>
          <form onSubmit={crearProyecto}>
            <div className="campo">
              <label htmlFor="nombre-proyecto">Nombre *</label>
              <input id="nombre-proyecto" type="text" value={nuevoNombre} onChange={(e) => setNuevoNombre(e.target.value)} placeholder="Ej. Sitio comunitario" required minLength={3} />
            </div>
            <div className="campo">
              <label htmlFor="desc-proyecto">Descripción (opcional)</label>
              <textarea id="desc-proyecto" rows={2} value={nuevaDesc} onChange={(e) => setNuevaDesc(e.target.value)} placeholder="Meta breve del proyecto" />
            </div>
            <button type="submit" className="boton boton--primario boton--chico" disabled={ocupado}>
              Crear proyecto
            </button>
          </form>

          <h2 style={{ marginTop: "1.4rem" }}>Tus proyectos ({proyectos.length})</h2>
          {proyectos.length === 0 ? (
            <p className="meta">Aún no tienes proyectos. Crea el primero arriba.</p>
          ) : (
            <ul className="lista-proyectos">
              {proyectos.map((p) => (
                <li key={p.id}>
                  <button
                    type="button"
                    className={"item-proyecto" + (p.id === seleccionadoId ? " item-proyecto--activo" : "")}
                    onClick={() => setSeleccionadoId(p.id)}
                  >
                    <strong>{p.nombre}</strong>
                    <span className="meta">
                      {p.estado} · {p.tareas.length} {p.tareas.length === 1 ? "tarea" : "tareas"}
                    </span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel" aria-labelledby="titulo-detalle-proyecto">
          {!seleccionado ? (
            <div>
              <h2 id="titulo-detalle-proyecto">Selecciona o crea un proyecto</h2>
              <p className="meta">Las tareas de cada proyecto se muestran aquí y solo tú puedes leerlas o modificarlas.</p>
            </div>
          ) : (
            <div>
              <div className="barra-usuario" style={{ marginBottom: "0.75rem" }}>
                <div>
                  <h2 id="titulo-detalle-proyecto">{seleccionado.nombre}</h2>
                  {seleccionado.descripcion && <p className="meta">{seleccionado.descripcion}</p>}
                </div>
                <div className="acciones">
                  <label htmlFor="estado-proyecto" className="meta">Estado:</label>
                  <select
                    id="estado-proyecto"
                    value={seleccionado.estado}
                    onChange={(e) => void cambiarEstadoProyecto(seleccionado.id, e.target.value as EstadoProyecto)}
                  >
                    <option value="activo">Activo</option>
                    <option value="completado">Completado</option>
                    <option value="archivado">Archivado</option>
                  </select>
                  <button type="button" className="boton boton--peligro boton--chico" onClick={() => void eliminarProyecto(seleccionado.id)}>
                    Eliminar proyecto
                  </button>
                </div>
              </div>

              <form onSubmit={crearTarea} className="fila-inline">
                <div className="campo crece" style={{ marginBottom: 0 }}>
                  <label htmlFor="titulo-tarea">Nueva tarea</label>
                  <input id="titulo-tarea" type="text" value={tituloTarea} onChange={(e) => setTituloTarea(e.target.value)} placeholder="Ej. Configurar migraciones" required minLength={3} />
                </div>
                <div className="campo" style={{ marginBottom: 0 }}>
                  <label htmlFor="prioridad-tarea">Prioridad</label>
                  <select id="prioridad-tarea" value={prioridadTarea} onChange={(e) => setPrioridadTarea(e.target.value as Prioridad)}>
                    <option value="baja">Baja</option>
                    <option value="media">Media</option>
                    <option value="alta">Alta</option>
                  </select>
                </div>
                <button type="submit" className="boton boton--primario boton--chico" disabled={ocupado}>
                  Agregar
                </button>
              </form>

              {seleccionado.tareas.length === 0 ? (
                <p className="meta" style={{ marginTop: "1rem" }}>Sin tareas todavía.</p>
              ) : (
                <ul className="lista-tareas">
                  {seleccionado.tareas.map((t) => (
                    <li key={t.id} className="tarea">
                      <label className="tarea__izq">
                        <input
                          type="checkbox"
                          checked={t.completada}
                          onChange={(e) => void alternarTarea(seleccionado.id, t.id, e.target.checked)}
                        />
                        <span className={t.completada ? "tarea__titulo--hecha" : ""}>{t.titulo}</span>
                      </label>
                      <div className="acciones">
                        <span className={"etiqueta etiqueta--" + t.prioridad}>{t.prioridad}</span>
                        <button type="button" className="boton boton--peligro boton--chico" onClick={() => void eliminarTarea(seleccionado.id, t.id)}>
                          Borrar
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </section>
      </div>
    </>
  );
}
