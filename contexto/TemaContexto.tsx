"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";
import { usePathname } from "next/navigation";
import { RolUsuario } from "@/types/gallera";
import { useAutenticacion } from "./AutenticacionContexto";

export type TemaVisual = "claro" | "oscuro";

const EVENTO_TEMA = "tema-sistema-gallero-cambio";

/**
 * Obtiene la clave de almacenamiento exclusiva para cada rol de usuario.
 * Esto asegura que cada rol conserve su propio tema sin afectar a los demás.
 */
export function obtenerClaveTemaRol(rol?: RolUsuario | null): string {
  return rol ? `tema-sistema-gallero-rol-${rol}` : "tema-sistema-gallero-general";
}

/**
 * Define el tema predeterminado inicial según el rol operativo:
 * - Taquilla, Tesorería e Inscripción/Balanza inician en tema claro por ergonomía de luz diurna.
 * - Administrador, Jueces, Pactos y Apuestas inician en tema oscuro para contraste de ruedo.
 */
export function obtenerTemaPredeterminadoRol(rol?: RolUsuario | null): TemaVisual {
  if (
    rol === "Tesorero" ||
    rol === "MesaInscripcionBalanza" ||
    rol === "Taquilla"
  ) {
    return "claro";
  }
  return "oscuro";
}

function leerTemaStorage(rol?: RolUsuario | null): TemaVisual | null {
  if (typeof window === "undefined") return null;
  try {
    const clave = obtenerClaveTemaRol(rol);
    const valor = window.localStorage.getItem(clave);
    return valor === "claro" || valor === "oscuro" ? valor : null;
  } catch {
    return null;
  }
}

function suscribirCambioTema(callback: () => void) {
  if (typeof window === "undefined") return () => {};
  window.addEventListener(EVENTO_TEMA, callback);
  window.addEventListener("storage", callback);
  return () => {
    window.removeEventListener(EVENTO_TEMA, callback);
    window.removeEventListener("storage", callback);
  };
}

interface ContextoTemaTipo {
  temaActual: TemaVisual;
  temaPendiente: TemaVisual;
  setTemaPendiente: (tema: TemaVisual) => void;
  modalTemaAbierto: boolean;
  abrirModalTema: () => void;
  cerrarModalTema: () => void;
  aplicarTema: () => void;
  establecerTemaDirecto: (tema: TemaVisual) => void;
}

const ContextoTema = createContext<ContextoTemaTipo | undefined>(undefined);

export function ProveedorTema({ children }: { children: React.ReactNode }) {
  const rutaActual = usePathname();
  const { sesion, estaListo } = useAutenticacion();
  const rolActual = sesion?.rol ?? null;
  const esPortadaPublica = rutaActual === "/";

  const temaPredeterminado = useMemo(
    () => obtenerTemaPredeterminadoRol(rolActual),
    [rolActual]
  );

  const temaGuardado = useSyncExternalStore(
    suscribirCambioTema,
    () => leerTemaStorage(rolActual),
    () => null
  );

  const temaActual: TemaVisual = temaGuardado ?? temaPredeterminado;
  const temaEfectivo: TemaVisual = esPortadaPublica ? "oscuro" : temaActual;

  const [temaPendiente, setTemaPendiente] = useState<TemaVisual>("oscuro");
  const [modalTemaAbierto, setModalTemaAbierto] = useState(false);

  // Sincronizar el atributo data-tema y clases en documentElement y body
  useEffect(() => {
    if (!estaListo || typeof document === "undefined") return;

    document.documentElement.dataset.tema = temaEfectivo;
    document.body.dataset.tema = temaEfectivo;

    document.body.classList.toggle("tema-claro", temaEfectivo === "claro");
    document.body.classList.toggle("tema-oscuro", temaEfectivo === "oscuro");
    document.body.classList.toggle(
      "tema-operativo",
      !esPortadaPublica && temaEfectivo === "claro"
    );

    document.documentElement.style.colorScheme =
      temaEfectivo === "claro" ? "light" : "dark";
    document.body.style.colorScheme =
      temaEfectivo === "claro" ? "light" : "dark";
  }, [estaListo, temaEfectivo, esPortadaPublica]);

  const abrirModalTema = useCallback(() => {
    setTemaPendiente(temaActual);
    setModalTemaAbierto(true);
  }, [temaActual]);

  const cerrarModalTema = useCallback(() => {
    setModalTemaAbierto(false);
  }, []);

  const aplicarTema = useCallback(() => {
    const clave = obtenerClaveTemaRol(rolActual);
    try {
      window.localStorage.setItem(clave, temaPendiente);
      window.dispatchEvent(new Event(EVENTO_TEMA));
    } catch {
      // Ignorar errores en navegadores con cuotas bloqueadas
    }
    setModalTemaAbierto(false);
  }, [rolActual, temaPendiente]);

  const establecerTemaDirecto = useCallback(
    (nuevoTema: TemaVisual) => {
      const clave = obtenerClaveTemaRol(rolActual);
      try {
        window.localStorage.setItem(clave, nuevoTema);
        window.dispatchEvent(new Event(EVENTO_TEMA));
      } catch {
        // Ignorar errores en almacenamiento
      }
    },
    [rolActual]
  );

  return (
    <ContextoTema.Provider
      value={{
        temaActual,
        temaPendiente,
        setTemaPendiente,
        modalTemaAbierto,
        abrirModalTema,
        cerrarModalTema,
        aplicarTema,
        establecerTemaDirecto,
      }}
    >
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
