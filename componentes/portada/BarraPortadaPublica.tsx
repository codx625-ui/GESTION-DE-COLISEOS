"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { EscudoMarcaColiseo } from "@/componentes/comunes/EscudoMarcaColiseo";

const ENLACES_PORTADA = [
  { href: "#roles", etiqueta: "Puestos y roles" },
  { href: "#planes", etiqueta: "Planes" },
  { href: "#dispositivos", etiqueta: "Dispositivos" },
  { href: "#preguntas", etiqueta: "Preguntas" },
] as const;

export function BarraPortadaPublica() {
  const [conScroll, setConScroll] = useState(false);
  const [menuAbierto, setMenuAbierto] = useState(false);

  useEffect(() => {
    const alDesplazar = () => {
      setConScroll(window.scrollY > 24);
    };
    alDesplazar();
    window.addEventListener("scroll", alDesplazar, { passive: true });
    return () => window.removeEventListener("scroll", alDesplazar);
  }, []);

  useEffect(() => {
    if (!menuAbierto) return;
    const alTecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") setMenuAbierto(false);
    };
    document.addEventListener("keydown", alTecla);
    return () => document.removeEventListener("keydown", alTecla);
  }, [menuAbierto]);

  return (
    <>
      <header
        className={`portada-barra ${conScroll || menuAbierto ? "portada-barra-solida" : ""}`}
      >
        <div className="portada-contenedor portada-barra-fila">
          <Link
            href="/"
            className="portada-marca"
            aria-label="COLISEO PRO — Ir al inicio"
            onClick={() => setMenuAbierto(false)}
          >
            <span className="portada-emblema" aria-hidden="true">
              <EscudoMarcaColiseo className="w-11 h-11" />
            </span>
            <span className="portada-marca-texto">
              <span className="portada-marca-nombre">COLISEO PRO</span>
              <span className="portada-marca-sub">Gestión Gallera Perú</span>
            </span>
          </Link>

          <nav className="portada-nav" aria-label="Secciones de la portada">
            {ENLACES_PORTADA.map((enlace) => (
              <a
                key={enlace.href}
                href={enlace.href}
                className="portada-nav-enlace"
              >
                {enlace.etiqueta}
              </a>
            ))}
          </nav>

          <div className="portada-barra-acciones">
            <div className="portada-barra-acciones portada-barra-acciones-escritorio">
              <Link href="/login" className="portada-btn-contorno">
                Iniciar sesión
              </Link>
              <Link href="/login?modo=crear" className="portada-btn-volt">
                Registrar coliseo
              </Link>
            </div>

            <button
              type="button"
              className="portada-btn-menu-movil"
              aria-expanded={menuAbierto}
              aria-label={menuAbierto ? "Cerrar menú" : "Abrir menú de navegación"}
              onClick={() => setMenuAbierto((prev) => !prev)}
            >
              {menuAbierto ? (
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  aria-hidden="true"
                >
                  <path d="M18 6L6 18M6 6l12 12" strokeLinecap="round" />
                </svg>
              ) : (
                <svg
                  width="20"
                  height="20"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.2"
                  aria-hidden="true"
                >
                  <path d="M4 6h16M4 12h16M4 18h16" strokeLinecap="round" />
                </svg>
              )}
            </button>
          </div>
        </div>
      </header>

      {menuAbierto && (
        <nav
          className="portada-menu-movil"
          aria-label="Menú móvil de la portada"
        >
          {ENLACES_PORTADA.map((enlace) => (
            <a
              key={enlace.href}
              href={enlace.href}
              className="portada-menu-movil-enlace"
              onClick={() => setMenuAbierto(false)}
            >
              {enlace.etiqueta}
            </a>
          ))}

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 10,
              marginTop: 12,
            }}
          >
            <Link
              href="/login?modo=crear"
              className="portada-btn-volt"
              onClick={() => setMenuAbierto(false)}
            >
              Registrar coliseo
            </Link>
            <Link
              href="/login"
              className="portada-btn-contorno"
              onClick={() => setMenuAbierto(false)}
            >
              Iniciar sesión
            </Link>
          </div>
        </nav>
      )}
    </>
  );
}
