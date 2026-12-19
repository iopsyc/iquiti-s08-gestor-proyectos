import { describe, expect, it } from "vitest";
import { RepositorioMemoria } from "@/lib/repositorio";
import { ServicioGestor } from "@/lib/servicio";
import { ErrorApp } from "@/lib/tipos";

async function esperarError(p: Promise<unknown>): Promise<ErrorApp> {
  try {
    await p;
    throw new Error("Se esperaba un ErrorApp y la operación tuvo éxito.");
  } catch (err) {
    expect(err).toBeInstanceOf(ErrorApp);
    return err as ErrorApp;
  }
}

describe("Autenticación, revocación de sesión y propiedad en servidor", () => {
  it("registra, inicia sesión y rechaza una sesión revocada con 401", async () => {
    const svc = new ServicioGestor(new RepositorioMemoria());
    const { usuario, token } = await svc.registrar({
      correo: "ana@ejemplo.test",
      nombre: "Ana",
      password: "clave-segura-123",
    });
    expect(usuario.correo).toBe("ana@ejemplo.test");

    const verificado = await svc.autenticar(token);
    expect(verificado.id).toBe(usuario.id);

    await svc.cerrarSesion(token);
    const err = await esperarError(svc.autenticar(token));
    expect(err.status).toBe(401);
  });

  it("pruebas negativas: el usuario B no puede leer, editar ni borrar proyectos ni tareas del usuario A (403)", async () => {
    const svc = new ServicioGestor(new RepositorioMemoria());
    const a = await svc.registrar({ correo: "a@ejemplo.test", nombre: "Usuario A", password: "password-a-123" });
    const b = await svc.registrar({ correo: "b@ejemplo.test", nombre: "Usuario B", password: "password-b-123" });

    const proyectoA = await svc.crearProyecto(a.usuario.id, { nombre: "Proyecto Privado A", descripcion: "Solo de A" });
    const tareaA = await svc.crearTarea(a.usuario.id, proyectoA.id, { titulo: "Tarea privada de A", prioridad: "alta" });

    // Usuario B no ve el proyecto de A en su listado
    expect(await svc.listarProyectos(b.usuario.id)).toEqual([]);

    // Intentos directos de B sobre recursos de A -> 403
    expect((await esperarError(svc.obtenerProyecto(b.usuario.id, proyectoA.id))).status).toBe(403);
    expect((await esperarError(svc.actualizarProyecto(b.usuario.id, proyectoA.id, { nombre: "Hackeado" }))).status).toBe(403);
    expect((await esperarError(svc.eliminarProyecto(b.usuario.id, proyectoA.id))).status).toBe(403);
    expect((await esperarError(svc.crearTarea(b.usuario.id, proyectoA.id, { titulo: "Inyectada" }))).status).toBe(403);
    expect((await esperarError(svc.actualizarTarea(b.usuario.id, tareaA.id, { completada: true }))).status).toBe(403);
    expect((await esperarError(svc.eliminarTarea(b.usuario.id, tareaA.id))).status).toBe(403);

    // Los datos de A siguen intactos
    const intacto = await svc.obtenerProyecto(a.usuario.id, proyectoA.id);
    expect(intacto.nombre).toBe("Proyecto Privado A");
    expect(intacto.tareas).toHaveLength(1);
    expect(intacto.tareas[0]?.completada).toBe(false);
  });

  it("eliminar la cuenta borra proyectos, tareas y revoca el acceso", async () => {
    const svc = new ServicioGestor(new RepositorioMemoria());
    const a = await svc.registrar({ correo: "borrar@ejemplo.test", nombre: "Cuenta Temporal", password: "clave-temporal-99" });
    await svc.crearProyecto(a.usuario.id, { nombre: "Proyecto Temporal" });

    await svc.eliminarCuenta(a.token);
    expect((await esperarError(svc.autenticar(a.token))).status).toBe(401);
  });
});
