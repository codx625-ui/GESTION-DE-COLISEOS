"use client";

import React, {
  createContext,
  ReactNode,
  useCallback,
  useContext,
  useState,
} from "react";

export interface AccionPerfil {
  etiqueta: string;
  alEjecutar: () => void | Promise<void>;
  cargando?: boolean;
}

interface ContextoAccionPerfilTipo {
  accionPerfil: AccionPerfil | null;
  establecerAccionPerfil: (accion: AccionPerfil | null) => void;
}

const ContextoAccionPerfil = createContext<ContextoAccionPerfilTipo | undefined>(undefined);

export function ProveedorAccionPerfil({ children }: { children: ReactNode }) {
  const [accionPerfil, setAccionPerfil] = useState<AccionPerfil | null>(null);
  const establecerAccionPerfil = useCallback((accion: AccionPerfil | null) => {
    setAccionPerfil(accion);
  }, []);

  return (
    <ContextoAccionPerfil.Provider value={{ accionPerfil, establecerAccionPerfil }}>
      {children}
    </ContextoAccionPerfil.Provider>
  );
}

export function useAccionPerfil() {
  const contexto = useContext(ContextoAccionPerfil);
  if (!contexto) {
    throw new Error("useAccionPerfil debe usarse dentro de ProveedorAccionPerfil.");
  }
  return contexto;
}
