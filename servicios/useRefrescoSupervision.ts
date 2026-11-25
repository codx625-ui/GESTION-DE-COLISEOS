"use client";

import { useEffect, useRef } from "react";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";

export function useRefrescoSupervision(
  habilitado: boolean,
  actualizarDatos: () => Promise<void>
) {
  const { sesion } = useAutenticacion();
  const actualizarDatosRef = useRef(actualizarDatos);

  useEffect(() => {
    actualizarDatosRef.current = actualizarDatos;
  }, [actualizarDatos]);

  useEffect(() => {
    if (
      !habilitado ||
      (sesion?.rol !== "Duenio" &&
        sesion?.rol !== "Administrador" &&
        sesion?.rol !== "JuezPelea" &&
        sesion?.rol !== "Tesorero" &&
        sesion?.rol !== "OperadorEmparejamientosPactos" &&
        sesion?.rol !== "OperadorApuestas")
    ) return;

    let actualizando = false;
    const intervalo = window.setInterval(() => {
      if (
        actualizando ||
        (typeof document !== "undefined" &&
          document.visibilityState !== "visible")
      ) {
        return;
      }
      actualizando = true;
      void actualizarDatosRef.current()
        .catch((error: unknown) => {
          console.error("Error al actualizar los datos de supervisión:", error);
        })
        .finally(() => {
          actualizando = false;
        });
    }, 5000);

    return () => window.clearInterval(intervalo);
  }, [habilitado, sesion?.rol]);
}
