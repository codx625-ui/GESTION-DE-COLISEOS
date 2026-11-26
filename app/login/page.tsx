"use client";

import React, { Suspense, useEffect } from "react";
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
      <div className="pagina-acceso pagina-acceso-centrada">
        <div className="w-full max-w-[440px]">
          <EsqueletoCarga
            variante="formulario"
            mensaje="Verificando credenciales..."
          />
        </div>
      </div>
    );
  }

  // Mientras redirige (sesión activa), muestra estado coherente con la página de acceso
  if (sesion) {
    return (
      <div className="pagina-acceso pagina-acceso-centrada">
        <div className="tarjeta-acceso max-w-[440px] mx-auto text-center space-y-5">
          <div className="w-12 h-12 mx-auto bg-emerald-50 border border-emerald-200 rounded-2xl flex items-center justify-center text-emerald-600">
            <IconoCheck className="w-6 h-6" />
          </div>

          <div className="space-y-1">
            <span className="inline-block px-2.5 py-0.5 bg-emerald-50 border border-emerald-200 rounded-full text-[11px] font-semibold text-emerald-700">
              Sesión activa
            </span>
            <h2 className="text-xl font-bold text-slate-900 pt-1">
              {sesion.nombreCompleto}
            </h2>
            <p className="text-xs text-slate-500">
              Usuario: <strong className="text-slate-700">@{sesion.nombreUsuario}</strong>
            </p>
          </div>

          <div className="p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center justify-between gap-3 text-left">
            <div className="flex items-center gap-2.5">
              <IconoEscudo className="w-5 h-5 text-[#1b5a87]" />
              <div>
                <p className="text-[11px] text-slate-500 font-semibold">
                  Puesto asignado
                </p>
                <p className="text-xs font-bold text-slate-900">{sesion.rolEtiqueta}</p>
              </div>
            </div>
            <span className="text-[11px] text-emerald-600 font-semibold">Conectado</span>
          </div>

          <button
            type="button"
            onClick={() => router.push(obtenerRutaPorRol(sesion.rol))}
            className="boton-acceso-primario"
          >
            Ir a mi puesto ({sesion.rolEtiqueta})
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pagina-acceso">
      <Suspense
        fallback={
          <div className="w-full max-w-[440px] mx-auto self-center px-4">
            <EsqueletoCarga
              variante="formulario"
              mensaje="Cargando acceso..."
            />
          </div>
        }
      >
        <TarjetaInicioSesion />
      </Suspense>
    </div>
  );
}
