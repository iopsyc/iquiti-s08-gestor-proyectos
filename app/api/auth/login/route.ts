import { NextResponse } from "next/server";
import { adjuntarCookieSesion, leerJson, obtenerServicio, responderError } from "@/lib/sesion-http";

export async function POST(req: Request) {
  try {
    const cuerpo = await leerJson(req);
    const { usuario, token } = await obtenerServicio().iniciarSesion(cuerpo);
    const res = NextResponse.json({ usuario }, { status: 200 });
    adjuntarCookieSesion(res, token);
    return res;
  } catch (err) {
    return responderError(err);
  }
}
