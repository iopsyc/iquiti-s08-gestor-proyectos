import fs from "node:fs";
import path from "node:path";
import { PGlite } from "@electric-sql/pglite";
import { describe, expect, it } from "vitest";

const sql = fs.readFileSync(path.resolve(__dirname, "../db/migrations/001_init.sql"), "utf8");

describe("Esquema PostgreSQL y migración repetible desde base vacía", () => {
  it("aplica 001_init.sql desde cero y puede ejecutarse dos veces sin fallar", async () => {
    const db = new PGlite();
    await db.exec(sql);
    await db.exec(sql);

    const tablas = await db.query<{ table_name: string }>(
      "SELECT table_name FROM information_schema.tables WHERE table_schema = 'public' ORDER BY table_name",
    );
    expect(tablas.rows.map((r) => r.table_name)).toEqual([
      "proyectos",
      "schema_migrations",
      "sesiones",
      "tareas",
      "usuarios",
    ]);
    await db.close();
  });

  it("hace cumplir restricciones UNIQUE, CHECK y FOREIGN KEY con ON DELETE CASCADE", async () => {
    const db = new PGlite();
    await db.exec(sql);

    await db.query("INSERT INTO usuarios (id, correo, nombre, password_hash) VALUES ('u1', 'ana@ejemplo.test', 'Ana', 'salt:hash')");
    // Correo duplicado -> viola UNIQUE
    await expect(
      db.query("INSERT INTO usuarios (id, correo, nombre, password_hash) VALUES ('u2', 'ana@ejemplo.test', 'Otra', 'salt:hash')"),
    ).rejects.toThrow();

    // Estado fuera de catálogo -> viola CHECK
    await expect(
      db.query("INSERT INTO proyectos (id, usuario_id, nombre, estado) VALUES ('p1', 'u1', 'Demo', 'invalido')"),
    ).rejects.toThrow();

    // Inserción válida + cascada al borrar usuario
    await db.query("INSERT INTO proyectos (id, usuario_id, nombre) VALUES ('p1', 'u1', 'Proyecto Demo')");
    await db.query("INSERT INTO tareas (id, proyecto_id, usuario_id, titulo) VALUES ('t1', 'p1', 'u1', 'Primera tarea')");
    await db.query("DELETE FROM usuarios WHERE id = 'u1'");

    const restante = await db.query("SELECT count(*)::int AS total FROM tareas");
    expect((restante.rows[0] as { total: number }).total).toBe(0);
    await db.close();
  });
});
