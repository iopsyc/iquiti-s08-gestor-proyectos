import { NextResponse } from "next/server";
import { leerJson, leerTokenCookie, obtenerServicio, responderError } from "@/lib/sesion-http";

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const servicio = obtenerServicio();
    const usuario = await servicio.autenticar(await leerTokenCookie());
    const cuerpo = await leerJson(req);
    const tarea = await servicio.actualizarTarea(usuario.id, id, cuerpo);
    return NextResponse.json({ tarea });
  } catch (err) {
    return responderError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const servicio = obtenerServicio();
    const usuario = await servicio.autenticar(await leerTokenCookie());
    await servicio.eliminarTarea(usuario.id, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return responderError(err);
  }
}
