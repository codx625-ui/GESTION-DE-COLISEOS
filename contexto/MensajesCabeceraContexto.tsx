"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { usePathname } from "next/navigation";
import {
  esErrorConexionApi,
  notificarEstadoConexionApi,
} from "@/servicios/apiServicio";

export type TipoMensajeCabecera = "error" | "exito" | "aviso" | "info";

export interface AccionMensajeCabecera {
  etiqueta: string;
  alEjecutar?: () => void;
  enlaceHref?: string;
  cargando?: boolean;
}

export interface OpcionesMensajeCabecera {
  tipo: TipoMensajeCabecera;
  texto: string;
  titulo?: string;
  claveOrigen?: string;
  persistente?: boolean;
  duracionMs?: number;
  acciones?: AccionMensajeCabecera[];
  alCerrar?: () => void;
}

export interface DatosMensajeCabecera extends OpcionesMensajeCabecera {
  id: number;
}

interface ValorContextoMensajesCabecera {
  mensajeActivo: DatosMensajeCabecera | null;
  publicarMensaje: (opciones: OpcionesMensajeCabecera) => void;
  limpiarMensaje: (claveOrigen?: string) => void;
  cerrarMensajeActivo: () => void;
}

const DURACION_DEFECTO_EXITO_MS = 5500;

const MensajesCabeceraContexto = createContext<ValorContextoMensajesCabecera>({
  mensajeActivo: null,
  publicarMensaje: () => {},
  limpiarMensaje: () => {},
  cerrarMensajeActivo: () => {},
});

export function ProveedorMensajesCabecera({
  children,
}: {
  children: React.ReactNode;
}) {
  const rutaActual = usePathname();
  const [mensajeActivo, setMensajeActivo] =
    useState<DatosMensajeCabecera | null>(null);
  const contadorIdRef = useRef(0);
  const temporizadorRef = useRef<number | null>(null);
  const mensajeActivoRef = useRef<DatosMensajeCabecera | null>(null);

  useEffect(() => {
    mensajeActivoRef.current = mensajeActivo;
  }, [mensajeActivo]);

  const cancelarTemporizador = useCallback(() => {
    if (temporizadorRef.current !== null && typeof window !== "undefined") {
      window.clearTimeout(temporizadorRef.current);
      temporizadorRef.current = null;
    }
  }, []);

  const limpiarMensaje = useCallback(
    (claveOrigen?: string) => {
      setMensajeActivo((actual) => {
        if (!actual) return null;
        if (claveOrigen && actual.claveOrigen !== claveOrigen) {
          return actual;
        }
        cancelarTemporizador();
        return null;
      });
    },
    [cancelarTemporizador]
  );

  const cerrarMensajeActivo = useCallback(() => {
    const actual = mensajeActivoRef.current;
    cancelarTemporizador();
    setMensajeActivo(null);
    actual?.alCerrar?.();
  }, [cancelarTemporizador]);

  const publicarMensaje = useCallback(
    (opciones: OpcionesMensajeCabecera) => {
      const textoLimpio = opciones.texto.trim();
      if (!textoLimpio) return;

      // Los errores de conectividad con el backend se consolidan en la alerta única de API.
      if (opciones.tipo === "error" && esErrorConexionApi(textoLimpio)) {
        notificarEstadoConexionApi(false, textoLimpio);
        return;
      }

      cancelarTemporizador();
      const nuevoId = ++contadorIdRef.current;
      const persistente =
        opciones.persistente ??
        (opciones.tipo === "error" || opciones.tipo === "aviso");

      const nuevoMensaje: DatosMensajeCabecera = {
        ...opciones,
        id: nuevoId,
        texto: textoLimpio,
        persistente,
      };
      setMensajeActivo(nuevoMensaje);

      const duracion =
        opciones.duracionMs ?? (!persistente ? DURACION_DEFECTO_EXITO_MS : 0);
      if (duracion > 0 && typeof window !== "undefined") {
        temporizadorRef.current = window.setTimeout(() => {
          temporizadorRef.current = null;
          const vigente = mensajeActivoRef.current;
          if (vigente && vigente.id === nuevoId) {
            setMensajeActivo(null);
            vigente.alCerrar?.();
          }
        }, duracion);
      }
    },
    [cancelarTemporizador]
  );

  // Al cambiar de ruta, limpia mensajes de la vista anterior para evitar arrastre visual.
  useEffect(() => {
    let cancelado = false;
    void Promise.resolve().then(() => {
      if (!cancelado) {
        cancelarTemporizador();
        setMensajeActivo(null);
      }
    });
    return () => {
      cancelado = true;
    };
  }, [rutaActual, cancelarTemporizador]);

  useEffect(() => {
    return () => {
      cancelarTemporizador();
    };
  }, [cancelarTemporizador]);

  const valor = useMemo(
    () => ({
      mensajeActivo,
      publicarMensaje,
      limpiarMensaje,
      cerrarMensajeActivo,
    }),
    [mensajeActivo, publicarMensaje, limpiarMensaje, cerrarMensajeActivo]
  );

  return (
    <MensajesCabeceraContexto.Provider value={valor}>
      {children}
    </MensajesCabeceraContexto.Provider>
  );
}

export function useMensajesCabecera(): ValorContextoMensajesCabecera {
  return useContext(MensajesCabeceraContexto);
}

export function useSincronizarMensajeCabecera(
  claveOrigen: string,
  mensaje: Omit<OpcionesMensajeCabecera, "claveOrigen"> | null
) {
  const { publicarMensaje, limpiarMensaje } = useMensajesCabecera();
  const mensajeRef = useRef(mensaje);

  useEffect(() => {
    mensajeRef.current = mensaje;
  });

  const textoNormalizado = mensaje?.texto?.trim() ?? "";
  const firmaAcciones = (mensaje?.acciones ?? [])
    .map(
      (accion) =>
        `${accion.etiqueta}|${accion.enlaceHref ?? ""}|${
          accion.cargando ? "1" : "0"
        }`
    )
    .join(";");

  const firma = textoNormalizado
    ? `${mensaje?.tipo ?? ""}|${mensaje?.titulo ?? ""}|${textoNormalizado}|${
        mensaje?.persistente === undefined ? "" : mensaje.persistente ? "1" : "0"
      }|${mensaje?.duracionMs ?? ""}|${firmaAcciones}`
    : "";

  useEffect(() => {
    if (!firma) {
      limpiarMensaje(claveOrigen);
      return;
    }

    const actual = mensajeRef.current;
    if (!actual || !actual.texto.trim()) {
      limpiarMensaje(claveOrigen);
      return;
    }

    const accionesEnvueltas = actual.acciones?.map((accion, indice) => ({
      etiqueta: accion.etiqueta,
      enlaceHref: accion.enlaceHref,
      cargando: accion.cargando,
      alEjecutar: accion.alEjecutar
        ? () => {
            mensajeRef.current?.acciones?.[indice]?.alEjecutar?.();
          }
        : undefined,
    }));

    publicarMensaje({
      tipo: actual.tipo,
      texto: actual.texto,
      titulo: actual.titulo,
      claveOrigen,
      persistente: actual.persistente,
      duracionMs: actual.duracionMs,
      acciones: accionesEnvueltas,
      alCerrar: () => {
        mensajeRef.current?.alCerrar?.();
      },
    });
  }, [claveOrigen, firma, publicarMensaje, limpiarMensaje]);

  useEffect(() => {
    return () => {
      limpiarMensaje(claveOrigen);
    };
  }, [claveOrigen, limpiarMensaje]);
}
