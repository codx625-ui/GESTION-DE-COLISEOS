"use client";

import React, { useState } from "react";
import { usePathname } from "next/navigation";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";
import { IconoEscudo } from "@/componentes/comunes/Iconos";

const RUTAS_OCULTAS = [
  "/",
  "/login",
  "/registro",
  "/sso-callback",
  "/pantalla-tv",
  "/usuario-comun",
];

/**
 * Pregunta al usuario, tras iniciar sesión en un dispositivo nuevo,
 * si desea guardar su acceso rápido para ingresar con un solo clic la próxima vez.
 */
export function AvisoGuardarAccesoRapido() {
  const rutaActual = usePathname();
  const {
    sesion,
    estaListo,
    ofrecerGuardarAccesoRapido,
    guardandoAccesoRapido,
    aceptarGuardarAccesoRapido,
    rechazarGuardarAccesoRapido,
  } = useAutenticacion();
  const [errorGuardado, setErrorGuardado] = useState<string | null>(null);

  const esRutaOculta = RUTAS_OCULTAS.some(
    (ruta) => rutaActual === ruta || Boolean(rutaActual?.startsWith(`${ruta}/`))
  );

  if (!estaListo || !sesion || !ofrecerGuardarAccesoRapido || esRutaOculta) {
    return null;
  }

  const manejarAceptar = async () => {
    setErrorGuardado(null);
    const ok = await aceptarGuardarAccesoRapido();
    if (!ok) {
      setErrorGuardado(
        "No se pudo guardar el acceso rápido en este momento. Intenta nuevamente."
      );
    }
  };

  return (
    <aside
      role="dialog"
      aria-label="Guardar acceso rápido en este dispositivo"
      className="fixed bottom-4 right-4 left-4 sm:left-auto sm:max-w-md z-50 rounded-2xl border border-slate-200 bg-white text-slate-900 p-4 shadow-xl"
    >
      <div className="flex items-start gap-3">
        <div className="w-10 h-10 shrink-0 rounded-xl bg-sky-50 border border-sky-200 flex items-center justify-center text-[#1b5a87]">
          <IconoEscudo className="w-5 h-5" />
        </div>
        <div className="flex-1 min-w-0 space-y-1.5">
          <p className="text-sm font-bold text-[#0c161c] leading-snug">
            ¿Guardar acceso rápido en este dispositivo?
          </p>
          <p className="text-xs text-slate-600 leading-relaxed">
            La próxima vez que entres con{" "}
            <strong className="text-[#1b5a87]">@{sesion.nombreUsuario}</strong> (
            {sesion.rolEtiqueta}), podrás iniciar sesión con un solo clic sin volver
            a escribir tus credenciales.
          </p>
          {errorGuardado && (
            <p className="text-xs text-rose-700 font-medium">{errorGuardado}</p>
          )}
          <div className="flex flex-wrap items-center gap-2 pt-2">
            <button
              type="button"
              onClick={() => void manejarAceptar()}
              disabled={guardandoAccesoRapido}
              className="px-3.5 py-2 rounded-lg bg-[#0c161c] hover:bg-[#172a36] disabled:opacity-60 text-white text-xs font-semibold transition cursor-pointer"
            >
              {guardandoAccesoRapido ? "Guardando..." : "Sí, guardar acceso"}
            </button>
            <button
              type="button"
              onClick={rechazarGuardarAccesoRapido}
              disabled={guardandoAccesoRapido}
              className="px-3.5 py-2 rounded-lg border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition cursor-pointer"
            >
              Ahora no
            </button>
          </div>
        </div>
      </div>
    </aside>
  );
}
