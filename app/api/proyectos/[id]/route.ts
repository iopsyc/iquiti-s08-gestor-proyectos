import { NextResponse } from "next/server";
import { leerJson, leerTokenCookie, obtenerServicio, responderError } from "@/lib/sesion-http";

export const dynamic = "force-dynamic";

export async function GET(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const servicio = obtenerServicio();
    const usuario = await servicio.autenticar(await leerTokenCookie());
    const proyecto = await servicio.obtenerProyecto(usuario.id, id);
    return NextResponse.json({ proyecto });
  } catch (err) {
    return responderError(err);
  }
}

export async function PATCH(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const servicio = obtenerServicio();
    const usuario = await servicio.autenticar(await leerTokenCookie());
    const cuerpo = await leerJson(req);
    const proyecto = await servicio.actualizarProyecto(usuario.id, id, cuerpo);
    return NextResponse.json({ proyecto });
  } catch (err) {
    return responderError(err);
  }
}

export async function DELETE(_req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const servicio = obtenerServicio();
    const usuario = await servicio.autenticar(await leerTokenCookie());
    await servicio.eliminarProyecto(usuario.id, id);
    return NextResponse.json({ ok: true });
  } catch (err) {
    return responderError(err);
  }
}
