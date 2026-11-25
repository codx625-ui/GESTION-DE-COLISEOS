"use client";

import React, { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import {
  obtenerRutaPorRol,
  useAutenticacion,
} from "@/contexto/AutenticacionContexto";
import { useEvento } from "@/contexto/EventoContexto";
import {
  esRolConCierreAutomaticoEnPortada,
  esRolOperativoBloqueadoEnEvento,
} from "@/types/gallera";

interface GuardiaPortadaPublicaPropiedades {
  children: React.ReactNode;
}

/**
 * Controla la permanencia de sesiones en la portada pública (/):
 * - Propietario de Plataforma, Dueño y Administrador: cierra sesión automáticamente al llegar a /.
 * - Roles operativos con evento iniciado: bloquea el acceso a / y los devuelve a su puesto.
 * - Roles operativos sin evento iniciado: cierra sesión automáticamente para mantener / pública.
 */
export function GuardiaPortadaPublica({
  children,
}: GuardiaPortadaPublicaPropiedades) {
  const router = useRouter();
  const { sesion, estaListo, cerrarSesion } = useAutenticacion();
  const { eventoIniciado, cargando: cargandoEvento } = useEvento();
  const cierreDisparadoRef = useRef(false);

  const esGestion = esRolConCierreAutomaticoEnPortada(sesion?.rol);
  const esOperativo = esRolOperativoBloqueadoEnEvento(sesion?.rol);

  useEffect(() => {
    if (!sesion) {
      cierreDisparadoRef.current = false;
      return;
    }
    if (!estaListo) return;

    if (esGestion) {
      if (!cierreDisparadoRef.current) {
        cierreDisparadoRef.current = true;
        cerrarSesion({ redirigir: false });
      }
      return;
    }

    if (esOperativo) {
      if (eventoIniciado) {
        router.replace(obtenerRutaPorRol(sesion.rol));
        return;
      }
      if (!cargandoEvento && !cierreDisparadoRef.current) {
        cierreDisparadoRef.current = true;
        cerrarSesion({ redirigir: false });
      }
    }
  }, [
    estaListo,
    sesion,
    esGestion,
    esOperativo,
    eventoIniciado,
    cargandoEvento,
    cerrarSesion,
    router,
  ]);

  if (estaListo && sesion && esOperativo && (cargandoEvento || eventoIniciado)) {
    return (
      <div
        className="min-h-screen flex items-center justify-center bg-[#0c161c] text-zinc-100 px-6"
        role="status"
        aria-live="polite"
      >
        <div className="max-w-sm w-full rounded-2xl border border-zinc-800 bg-zinc-900/90 p-6 text-center space-y-2 shadow-2xl">
          <p className="text-sm font-bold text-amber-400 uppercase tracking-wider">
            Evento en curso
          </p>
          <p className="text-sm text-zinc-200">
            Regresando a tu puesto de trabajo ({sesion.rolEtiqueta})...
          </p>
        </div>
      </div>
    );
  }

  return <>{children}</>;
}
