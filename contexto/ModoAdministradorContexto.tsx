"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";
import {
  guardarUltimaRutaDeRol,
  limpiarUltimasRutasDeRol,
  type ModoAdministrador,
} from "@/servicios/navegacionModos";
import { esRolDirectivo } from "@/types/gallera";

export type { ModoAdministrador };

const CLAVE_MODO_ADMIN_BASE = "modo_administrador_coliseo";
const CLAVE_MODO_ADMIN_LEGADA = CLAVE_MODO_ADMIN_BASE;

function obtenerClaveModoAdministrador(
  usuarioId?: number,
  empresaId?: number
): string {
  if (usuarioId && usuarioId > 0) {
    return `${CLAVE_MODO_ADMIN_BASE}:${empresaId ?? 0}:${usuarioId}`;
  }
  return CLAVE_MODO_ADMIN_BASE;
}

let modoAdministradorMemoria: ModoAdministrador = "supervision";

export function obtenerModoAdministradorActual(): ModoAdministrador {
  if (typeof window !== "undefined") {
    try {
      const sesionGuardada =
        localStorage.getItem("sesion_usuario_gallera") ||
        sessionStorage.getItem("sesion_usuario_gallera");
      let clave = CLAVE_MODO_ADMIN_BASE;
      if (sesionGuardada) {
        const sesion = JSON.parse(sesionGuardada) as {
          id?: number;
          empresaId?: number;
        };
        clave = obtenerClaveModoAdministrador(sesion.id, sesion.empresaId);
      }
      const guardado =
        localStorage.getItem(clave) ??
        localStorage.getItem(CLAVE_MODO_ADMIN_LEGADA);
      if (
        guardado === "editor" ||
        guardado === "supervision" ||
        guardado === "gobierno"
      ) {
        modoAdministradorMemoria = guardado;
        return guardado;
      }
    } catch {
      // Ignorar restricciones de almacenamiento del navegador
    }
  }
  return modoAdministradorMemoria;
}

interface ContextoModoAdministradorTipo {
  modoAdministrador: ModoAdministrador;
  modoListo: boolean;
  cambiarModoAdministrador: (modo: ModoAdministrador) => void;
  esModoSupervision: boolean;
  esModoEditor: boolean;
  esModoGobierno: boolean;
}

const ModoAdministradorContexto = createContext<
  ContextoModoAdministradorTipo | undefined
>(undefined);

export function ProveedorModoAdministrador({
  children,
}: {
  children: React.ReactNode;
}) {
  const rutaActual = usePathname();
  const { sesion, estaListo } = useAutenticacion();
  const [modoGuardado, setModoGuardado] =
    useState<ModoAdministrador>("supervision");
  const [claveHidratada, setClaveHidratada] = useState<string | null>(null);

  const esAdmin = esRolDirectivo(sesion?.rol);
  const esDuenio = sesion?.rol === "Duenio";
  const claveSesionModo = !estaListo
    ? null
    : `${sesion?.id ?? "anon"}:${sesion?.rol ?? "sin-rol"}`;

  useEffect(() => {
    if (!claveSesionModo) return;
    let cancelado = false;
    Promise.resolve().then(() => {
      if (cancelado) return;
      if (!esAdmin) {
        modoAdministradorMemoria = "supervision";
        setModoGuardado("supervision");
        limpiarUltimasRutasDeRol();
        try {
          localStorage.removeItem(
            obtenerClaveModoAdministrador(sesion?.id, sesion?.empresaId)
          );
        } catch {
          // Ignorar errores de almacenamiento
        }
        setClaveHidratada(claveSesionModo);
        return;
      }

      try {
        const claveModo = obtenerClaveModoAdministrador(sesion?.id, sesion?.empresaId);
        const almacenado =
          localStorage.getItem(claveModo) ??
          localStorage.getItem(CLAVE_MODO_ADMIN_LEGADA);
        let valido: ModoAdministrador = "supervision";
        if (almacenado === "editor") {
          valido = "editor";
        } else if (almacenado === "gobierno" && esDuenio) {
          valido = "gobierno";
        }
        modoAdministradorMemoria = valido;
        setModoGuardado(valido);
        if (almacenado === "gobierno" && !esDuenio) {
          localStorage.setItem(claveModo, "supervision");
        }
      } catch {
        modoAdministradorMemoria = "supervision";
        setModoGuardado("supervision");
      } finally {
        setClaveHidratada(claveSesionModo);
      }
    });

    return () => {
      cancelado = true;
    };
  }, [
    claveSesionModo,
    esAdmin,
    esDuenio,
    sesion?.id,
    sesion?.empresaId,
  ]);

  const cambiarModoAdministrador = useCallback(
    (nuevoModo: ModoAdministrador) => {
      let efectivo: ModoAdministrador = "supervision";
      if (esAdmin) {
        if (nuevoModo === "gobierno") {
          efectivo = esDuenio ? "gobierno" : "supervision";
        } else {
          efectivo = nuevoModo;
        }
      }

      modoAdministradorMemoria = efectivo;
      setModoGuardado(efectivo);
      if (typeof window !== "undefined") {
        try {
          if (esAdmin) {
                const claveModo = obtenerClaveModoAdministrador(sesion?.id, sesion?.empresaId);
                localStorage.setItem(claveModo, efectivo);
          } else {
                localStorage.removeItem(
                  obtenerClaveModoAdministrador(sesion?.id, sesion?.empresaId)
                );
          }
        } catch {
          // Ignorar errores de almacenamiento
        }
      }
    },
    [esAdmin, esDuenio, sesion]
  );

  const modoAdministrador: ModoAdministrador = !esAdmin
    ? "supervision"
    : modoGuardado === "gobierno" && !esDuenio
      ? "supervision"
      : modoGuardado;

  const modoListo = Boolean(
    claveSesionModo && claveHidratada === claveSesionModo
  );

  useEffect(() => {
    if (!modoListo || !esAdmin || !rutaActual) return;
    guardarUltimaRutaDeRol(rutaActual, modoAdministrador, esDuenio);
  }, [modoListo, esAdmin, esDuenio, rutaActual, modoAdministrador]);

  return (
    <ModoAdministradorContexto.Provider
      value={{
        modoAdministrador,
        modoListo,
        cambiarModoAdministrador,
        esModoSupervision: esAdmin && modoAdministrador === "supervision",
        esModoEditor: esAdmin && modoAdministrador === "editor",
        esModoGobierno: esDuenio && modoAdministrador === "gobierno",
      }}
    >
      {children}
    </ModoAdministradorContexto.Provider>
  );
}

export function useModoAdministrador(): ContextoModoAdministradorTipo {
  const contexto = useContext(ModoAdministradorContexto);
  if (!contexto) {
    throw new Error(
      "useModoAdministrador debe utilizarse dentro de ProveedorModoAdministrador."
    );
  }
  return contexto;
}
