"use client";

import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { TarjetaInicioSesion } from "@/componentes/autenticacion/TarjetaInicioSesion";
import { useAutenticacion, obtenerRutaPorRol } from "@/contexto/AutenticacionContexto";
import { IconoCheck, IconoEscudo } from "@/componentes/comunes/Iconos";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";

export default function PaginaLogin() {
  const router = useRouter();
  const { sesion, estaListo } = useAutenticacion();

  // Redirige automáticamente al puesto asignado si ya hay sesión activa
  useEffect(() => {
    if (estaListo && sesion) {
      router.replace(obtenerRutaPorRol(sesion.rol));
    }
  }, [estaListo, sesion, router]);

  if (!estaListo) {
    return (
      <div className="pagina-acceso">
        <EsqueletoCarga
          variante="formulario"
          mensaje="Verificando credenciales del puesto..."
        />
      </div>
    );
  }

  // Mientras redirige (sesión activa), muestra el estado actual en vez de parpadear
  if (sesion) {
    return (
      <div className="pagina-acceso">
        <div className="max-w-md mx-auto p-8 bg-zinc-900 border border-zinc-800 rounded-3xl shadow-2xl text-center space-y-6">
          <div className="w-16 h-16 mx-auto bg-emerald-500/10 border border-emerald-500/30 rounded-2xl flex items-center justify-center text-emerald-400">
            <IconoCheck className="w-8 h-8" />
          </div>

          <div className="space-y-1">
            <span className="inline-block px-3 py-1 bg-emerald-950/80 border border-emerald-800/60 rounded-full text-xs font-black text-emerald-400 uppercase tracking-wider">
              Sesión Iniciada
            </span>
            <h2 className="text-2xl font-black text-white pt-2">
              {sesion.nombreCompleto}
            </h2>
            <p className="text-xs text-zinc-400">
              Usuario: <strong className="text-zinc-200">@{sesion.nombreUsuario}</strong>
            </p>
          </div>

          <div className="p-4 bg-zinc-950 border border-zinc-800 rounded-2xl flex items-center justify-between gap-3 text-left">
            <div className="flex items-center gap-2.5">
              <IconoEscudo className="w-5 h-5 text-amber-400" />
              <div>
                <p className="text-[11px] text-zinc-500 uppercase font-black tracking-wider">
                  Puesto asignado
                </p>
                <p className="text-xs font-bold text-amber-400">{sesion.rolEtiqueta}</p>
              </div>
            </div>
            <span className="text-[11px] text-emerald-400 font-bold">Activo</span>
          </div>

          <div className="flex flex-col gap-3 pt-2">
            <button
              onClick={() => router.push(obtenerRutaPorRol(sesion.rol))}
              className="w-full py-3.5 bg-amber-500 hover:bg-amber-400 text-zinc-950 text-xs font-black uppercase tracking-wider rounded-xl transition shadow cursor-pointer"
            >
              Ir a mi Puesto ({sesion.rolEtiqueta})
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Sin sesión activa — mostrar el formulario de inicio de sesión
  return (
    <div className="pagina-acceso">
      <TarjetaInicioSesion />
    </div>
  );
}
