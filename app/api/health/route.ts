import { NextResponse } from "next/server";
import { obtenerRepositorio } from "@/lib/repositorio";

export const dynamic = "force-dynamic";

export async function GET() {
  const repo = obtenerRepositorio();
  try {
    const ok = await repo.verificarSalud();
    return NextResponse.json({ ok, modo: repo.modo, timestamp: new Date().toISOString() }, { status: ok ? 200 : 503 });
  } catch {
    return NextResponse.json({ ok: false, modo: repo.modo, timestamp: new Date().toISOString() }, { status: 503 });
  }
}
