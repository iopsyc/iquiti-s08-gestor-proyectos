import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { obtenerRepositorio } from "./repositorio";
import { ServicioGestor } from "./servicio";
import { ErrorApp } from "./tipos";

export const NOMBRE_COOKIE = "gestor_sesion";

export function obtenerServicio(): ServicioGestor {
  return new ServicioGestor(obtenerRepositorio());
}

export async function leerTokenCookie(): Promise<string | undefined> {
  const store = await cookies();
  return store.get(NOMBRE_COOKIE)?.value;
}

export function adjuntarCookieSesion(res: NextResponse, token: string): void {
  res.cookies.set(NOMBRE_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 7,
  });
}

export function limpiarCookieSesion(res: NextResponse): void {
  res.cookies.set(NOMBRE_COOKIE, "", {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 0,
  });
}

export async function leerJson(req: Request): Promise<Record<string, unknown>> {
  try {
    const body = await req.json();
    return body && typeof body === "object" ? (body as Record<string, unknown>) : {};
  } catch {
    throw new ErrorApp(400, "JSON_INVALIDO", "El cuerpo de la solicitud debe ser JSON válido.");
  }
}

export function responderError(err: unknown): NextResponse {
  if (err instanceof ErrorApp) {
    return NextResponse.json({ error: err.message, codigo: err.codigo }, { status: err.status });
  }
  console.error("Error interno en API:", err instanceof Error ? err.name : "desconocido");
  return NextResponse.json({ error: "Ocurrió un error interno. Intenta de nuevo.", codigo: "ERROR_INTERNO" }, { status: 500 });
}
