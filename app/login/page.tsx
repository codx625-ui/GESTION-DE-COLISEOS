"use client";

import React, { Suspense, useEffect } from "react";
import { useRouter } from "next/navigation";
import { TarjetaInicioSesion } from "@/componentes/autenticacion/TarjetaInicioSesion";
import { useAutenticacion, obtenerRutaPorRol } from "@/contexto/AutenticacionContexto";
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

  // Mientras redirige una sesión activa, informa el puesto de destino
  if (sesion) {
    return (
      <div className="pagina-acceso pagina-acceso-centrada">
        <div
          role="status"
          aria-live="polite"
          className="flex flex-col items-center gap-3 px-6 text-center"
        >
          <span
            aria-hidden="true"
            className="h-8 w-8 animate-spin rounded-full border-4 border-slate-200 border-t-[#1b5a87]"
          />
          <p className="text-sm font-semibold text-slate-800">
            Redirigiendo a tu puesto: {sesion.rolEtiqueta}...
          </p>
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
