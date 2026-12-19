import { NextResponse } from "next/server";
import { leerJson, leerTokenCookie, obtenerServicio, responderError } from "@/lib/sesion-http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const servicio = obtenerServicio();
    const usuario = await servicio.autenticar(await leerTokenCookie());
    const proyectos = await servicio.listarProyectos(usuario.id);
    return NextResponse.json({ proyectos });
  } catch (err) {
    return responderError(err);
  }
}

export async function POST(req: Request) {
  try {
    const servicio = obtenerServicio();
    const usuario = await servicio.autenticar(await leerTokenCookie());
    const cuerpo = await leerJson(req);
    const proyecto = await servicio.crearProyecto(usuario.id, cuerpo);
    return NextResponse.json({ proyecto }, { status: 201 });
  } catch (err) {
    return responderError(err);
  }
}
