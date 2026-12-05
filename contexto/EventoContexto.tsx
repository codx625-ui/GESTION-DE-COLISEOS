"use client";

import React, {
  createContext,
  useContext,
  useEffect,
  useState,
  useCallback,
  ReactNode,
} from "react";
import { usePathname } from "next/navigation";
import {
  EventoGallera,
  esEstadoEventoIniciado,
  esRolDirectivo,
  esRolOperativoBloqueadoEnEvento,
} from "@/types/gallera";
import {
  apiGallera,
  DetalleEventoConexionApi,
  NOMBRE_EVENTO_CONEXION_API,
} from "@/servicios/apiServicio";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";

interface ContextoEventoTipo {
  eventoActual: EventoGallera | null;
  eventos: EventoGallera[];
  eventoIniciado: boolean;
  cargando: boolean;
  error: string | null;
  seleccionarEvento: (id: number) => Promise<void>;
  recargarEventos: () => Promise<void>;
  actualizarEventoActual: (evento: EventoGallera) => void;
  inicializarEjemplo: () => Promise<void>;
}

const EventoContexto = createContext<ContextoEventoTipo | undefined>(undefined);

function obtenerClaveEventoActivo(empresaId?: number): string {
  return empresaId
    ? `coliseo_evento_activo_id_${empresaId}`
    : "coliseo_evento_activo_id";
}

function obtenerClaveEventoIniciado(empresaId?: number): string {
  return empresaId
    ? `coliseo_evento_iniciado_${empresaId}`
    : "coliseo_evento_iniciado";
}

function leerMarcaEventoIniciado(empresaId?: number): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(obtenerClaveEventoIniciado(empresaId)) === "1";
  } catch {
    return false;
  }
}

function guardarMarcaEventoIniciado(
  empresaId: number | undefined,
  iniciado: boolean
): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(
      obtenerClaveEventoIniciado(empresaId),
      iniciado ? "1" : "0"
    );
  } catch {
    // Ignorar errores de almacenamiento
  }
}

export function ProveedorEvento({ children }: { children: ReactNode }) {
  const { sesion, estaListo } = useAutenticacion();
  const rutaActual = usePathname();
  const esPropietarioPlataforma = sesion?.rol === "PropietarioPlataforma";
  const esOperativoEnPortada =
    rutaActual === "/" && esRolOperativoBloqueadoEnEvento(sesion?.rol);
  const esRutaSinCargaEventos =
    esPropietarioPlataforma ||
    sesion?.rol === "UsuarioComun" ||
    (rutaActual === "/" && !esOperativoEnPortada) ||
    rutaActual === "/propietario" ||
    rutaActual?.startsWith("/propietario/") ||
    rutaActual === "/login" ||
    rutaActual === "/registro" ||
    rutaActual === "/sso-callback" ||
    rutaActual === "/pantalla-tv" ||
    rutaActual?.startsWith("/pantalla-tv/") ||
    rutaActual?.startsWith("/aceptar-invitacion");
  const [eventos, setEventos] = useState<EventoGallera[]>([]);
  const [eventoActual, setEventoActual] = useState<EventoGallera | null>(null);
  const [cargando, setCargando] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const claveAlmacenamiento = obtenerClaveEventoActivo(sesion?.empresaId);

  const recargarEventos = useCallback(async (mostrarCarga: boolean = true) => {
    if (!estaListo) return;
    if (!sesion || esRutaSinCargaEventos) {
      setEventos([]);
      setEventoActual(null);
      if (mostrarCarga) setCargando(false);
      return;
    }

    if (mostrarCarga) setCargando(true);
    try {
      const listaEventos = await apiGallera.obtenerEventos();
      setEventos(listaEventos);

      if (listaEventos.length > 0) {
        const idGuardado = typeof window !== "undefined"
          ? localStorage.getItem(claveAlmacenamiento)
          : null;

        const idNumero = idGuardado ? parseInt(idGuardado, 10) : null;
        const encontrado = idNumero
          ? listaEventos.find((e) => e.id === idNumero)
          : null;

        const puedeConservarFinalizado =
          sesion?.rol === "Tesorero" || esRolDirectivo(sesion?.rol);

        const eventoSeleccionado =
          (encontrado &&
          (encontrado.estado !== "Finalizado" || puedeConservarFinalizado)
            ? encontrado
            : null) ||
          listaEventos.find((evento) => evento.estado !== "Finalizado") ||
          encontrado ||
          listaEventos[0];

        setEventoActual((actual) =>
          actual && JSON.stringify(actual) === JSON.stringify(eventoSeleccionado)
            ? actual
            : eventoSeleccionado
        );
        if (typeof window !== "undefined") {
          localStorage.setItem(
            claveAlmacenamiento,
            eventoSeleccionado.id.toString()
          );
        }
      } else {
        setEventoActual(null);
      }
      setError(null);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo conectar con el servidor. Verifique su conexión e intente nuevamente."
      );
    } finally {
      if (mostrarCarga) setCargando(false);
    }
  }, [estaListo, sesion, claveAlmacenamiento, esRutaSinCargaEventos]);

  const seleccionarEvento = useCallback(
    async (id: number) => {
      const encontrado = eventos.find((e) => e.id === id);
      if (encontrado) {
        setEventoActual(encontrado);
        if (typeof window !== "undefined") {
          localStorage.setItem(claveAlmacenamiento, encontrado.id.toString());
        }
      } else {
        try {
          const ev = await apiGallera.obtenerEventoPorId(id);
          setEventoActual(ev);
          if (typeof window !== "undefined") {
            localStorage.setItem(claveAlmacenamiento, ev.id.toString());
          }
        } catch {
          // Ignorar error transitorio al validar evento almacenado
        }
      }
    },
    [eventos, claveAlmacenamiento]
  );

  const actualizarEventoActual = useCallback((evento: EventoGallera) => {
    setEventoActual(evento);
    setEventos((prev) => prev.map((e) => (e.id === evento.id ? evento : e)));
  }, []);

  const inicializarEjemplo = useCallback(async () => {
    setCargando(true);
    try {
      await apiGallera.inicializarEjemplo();
      await recargarEventos();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al generar torneo de demostración."
      );
    } finally {
      setCargando(false);
    }
  }, [recargarEventos]);

  // Carga inicial asíncrona respetando el ciclo de vida de React 19
  useEffect(() => {
    if (!estaListo) return;
    let cancelado = false;
    if (!sesion || esRutaSinCargaEventos) {
      Promise.resolve().then(() => {
        if (cancelado) return;
        setEventos([]);
        setEventoActual(null);
        setCargando(false);
      });
      return () => {
        cancelado = true;
      };
    }

    const cargarInicial = async () => {
      try {
        const listaEventos = await apiGallera.obtenerEventos();
        if (cancelado) return;
        setEventos(listaEventos);

        if (listaEventos.length > 0) {
          const idGuardado = typeof window !== "undefined"
            ? localStorage.getItem(claveAlmacenamiento)
            : null;

          const idNumero = idGuardado ? parseInt(idGuardado, 10) : null;
          const encontrado = idNumero
            ? listaEventos.find((e) => e.id === idNumero)
            : null;

          const puedeConservarFinalizado =
            sesion?.rol === "Tesorero" || esRolDirectivo(sesion?.rol);

          const eventoSeleccionado =
            (encontrado &&
            (encontrado.estado !== "Finalizado" || puedeConservarFinalizado)
              ? encontrado
              : null) ||
            listaEventos.find((evento) => evento.estado !== "Finalizado") ||
            encontrado ||
            listaEventos[0];

          setEventoActual(eventoSeleccionado);
          if (typeof window !== "undefined") {
            localStorage.setItem(
              claveAlmacenamiento,
              eventoSeleccionado.id.toString()
            );
          }
        } else {
          setEventoActual(null);
        }
        setError(null);
      } catch (err: unknown) {
        if (!cancelado) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo conectar con el servidor de la API."
          );
        }
      } finally {
        if (!cancelado) setCargando(false);
      }
    };

    void cargarInicial();
    return () => {
      cancelado = true;
    };
  }, [estaListo, sesion, claveAlmacenamiento, esRutaSinCargaEventos]);

  useEffect(() => {
    if (!estaListo || !sesion || esRutaSinCargaEventos) return;
    let actualizando = false;

    const dispararRecarga = () => {
      if (
        actualizando ||
        (typeof document !== "undefined" &&
          document.visibilityState === "hidden")
      ) {
        return;
      }
      actualizando = true;
      void recargarEventos(false).finally(() => {
        actualizando = false;
      });
    };

    const intervalo = window.setInterval(dispararRecarga, 10000);
    const manejarVisibilidad = () => {
      if (document.visibilityState === "visible") {
        dispararRecarga();
      }
    };
    document.addEventListener("visibilitychange", manejarVisibilidad);

    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", manejarVisibilidad);
    };
  }, [estaListo, sesion, recargarEventos, esRutaSinCargaEventos]);

  // Refleja de inmediato caídas o recuperaciones de conectividad desde cualquier petición API.
  useEffect(() => {
    if (typeof window === "undefined") return;
    const manejarConexion = (evento: Event) => {
      const detalle = (evento as CustomEvent<DetalleEventoConexionApi>).detail;
      if (!detalle) return;
      if (!detalle.conectado) {
        setError(
          detalle.mensaje ||
            "No se pudo conectar con el servidor de la API."
        );
      } else {
        setError((actual) => (actual ? null : actual));
      }
    };
    window.addEventListener(NOMBRE_EVENTO_CONEXION_API, manejarConexion);
    return () => {
      window.removeEventListener(NOMBRE_EVENTO_CONEXION_API, manejarConexion);
    };
  }, []);

  const hayEventoIniciadoEnLista =
    esEstadoEventoIniciado(eventoActual?.estado) ||
    eventos.some((ev) => esEstadoEventoIniciado(ev.estado));

  const eventoIniciado =
    !sesion || esPropietarioPlataforma
      ? false
      : cargando
        ? leerMarcaEventoIniciado(sesion.empresaId)
        : hayEventoIniciadoEnLista;

  useEffect(() => {
    if (!estaListo || !sesion || esPropietarioPlataforma || cargando) return;
    if (esRutaSinCargaEventos) return;
    guardarMarcaEventoIniciado(sesion.empresaId, hayEventoIniciadoEnLista);
  }, [
    estaListo,
    sesion,
    esPropietarioPlataforma,
    cargando,
    esRutaSinCargaEventos,
    hayEventoIniciadoEnLista,
  ]);

  return (
    <EventoContexto.Provider
      value={{
        eventoActual,
        eventos,
        eventoIniciado,
        cargando,
        error,
        seleccionarEvento,
        recargarEventos,
        actualizarEventoActual,
        inicializarEjemplo,
      }}
    >
      {children}
    </EventoContexto.Provider>
  );
}

export function useEvento(): ContextoEventoTipo {
  const contexto = useContext(EventoContexto);
  if (!contexto) {
    throw new Error("useEvento debe ser utilizado dentro de un ProveedorEvento");
  }
  return contexto;
}
