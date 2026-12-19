import { NextResponse } from "next/server";
import { leerJson, leerTokenCookie, obtenerServicio, responderError } from "@/lib/sesion-http";

export async function POST(req: Request, ctx: { params: Promise<{ id: string }> }) {
  try {
    const { id } = await ctx.params;
    const servicio = obtenerServicio();
    const usuario = await servicio.autenticar(await leerTokenCookie());
    const cuerpo = await leerJson(req);
    const tarea = await servicio.crearTarea(usuario.id, id, cuerpo);
    return NextResponse.json({ tarea }, { status: 201 });
  } catch (err) {
    return responderError(err);
  }
}
