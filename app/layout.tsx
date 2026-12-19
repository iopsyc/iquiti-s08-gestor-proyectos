import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Gestor autenticado de proyectos",
  description: "Gestor donde cada persona verificada administra sólo sus propios proyectos y tareas. Proyecto Semana 8, Academia Iquiti.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="es-MX">
      <body>
        <a className="saltar" href="#contenido">
          Saltar al contenido
        </a>
        <header className="cabecera">
          <div className="contenedor cabecera__barra">
            <span className="marca">Gestor de proyectos</span>
            <span className="submarca">Sesiones revocables · Propiedad en servidor</span>
          </div>
        </header>
        <main id="contenido" className="contenedor principal" tabIndex={-1}>
          {children}
        </main>
        <footer className="pie">
          <div className="contenedor">
            <p>Proyecto de aprendizaje de la Academia Iquiti (Semana 8). Usa correos ficticios para pruebas.</p>
          </div>
        </footer>
      </body>
    </html>
  );
}
