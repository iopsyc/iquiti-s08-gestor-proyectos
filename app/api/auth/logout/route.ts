import { NextResponse } from "next/server";
import { leerTokenCookie, limpiarCookieSesion, obtenerServicio, responderError } from "@/lib/sesion-http";

export async function POST() {
  try {
    const token = await leerTokenCookie();
    await obtenerServicio().cerrarSesion(token);
    const res = NextResponse.json({ ok: true });
    limpiarCookieSesion(res);
    return res;
  } catch (err) {
    return responderError(err);
  }
}
