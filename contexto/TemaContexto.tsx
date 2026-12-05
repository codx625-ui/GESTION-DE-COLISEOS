"use client";

import React, { createContext, useContext, useEffect } from "react";
import { usePathname } from "next/navigation";
import { useAutenticacion } from "./AutenticacionContexto";

export type TemaVisual = "claro";

interface ContextoTemaTipo {
  temaActual: TemaVisual;
}

const ContextoTema = createContext<ContextoTemaTipo | undefined>(undefined);

/**
 * Proveedor global de apariencia visual única en modo claro.
 */
export function ProveedorTema({ children }: { children: React.ReactNode }) {
  const rutaActual = usePathname();
  const { estaListo } = useAutenticacion();
  const esPortadaPublica = rutaActual === "/";
  const temaActual: TemaVisual = "claro";

  useEffect(() => {
    if (!estaListo || typeof document === "undefined") return;

    document.documentElement.dataset.tema = "claro";
    document.body.dataset.tema = "claro";

    document.body.classList.add("tema-claro");
    document.body.classList.remove("tema-oscuro");
    document.body.classList.toggle("tema-operativo", !esPortadaPublica);

    document.documentElement.style.colorScheme = "light";
    document.body.style.colorScheme = "light";
  }, [estaListo, esPortadaPublica]);

  return (
    <ContextoTema.Provider value={{ temaActual }}>
      {children}
    </ContextoTema.Provider>
  );
}

export function useTema() {
  const contexto = useContext(ContextoTema);
  if (!contexto) {
    throw new Error("useTema debe ser utilizado dentro de un ProveedorTema");
  }
  return contexto;
}
