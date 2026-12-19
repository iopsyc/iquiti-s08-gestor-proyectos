import { NextResponse } from "next/server";
import { leerTokenCookie, obtenerServicio, responderError } from "@/lib/sesion-http";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const token = await leerTokenCookie();
    const usuario = await obtenerServicio().autenticar(token);
    return NextResponse.json({ usuario });
  } catch (err) {
    return responderError(err);
  }
}
