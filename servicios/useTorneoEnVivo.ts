"use client";

import { useEffect, useRef, useState } from "react";
import { obtenerTokenSesion, URL_BASE_API } from "@/servicios/apiServicio";
import type { EventoActualizacionTorneo } from "@/types/gallera";

export type EstadoConexionTorneo = "enVivo" | "reconectando" | "respaldo";

interface OpcionesUseTorneoEnVivo {
  eventoId?: number | null;
  habilitado?: boolean;
  alRecibirActualizacion: (evento: EventoActualizacionTorneo) => void;
  alFallbackPeriodico?: () => void;
}

/**
 * Hook de suscripción SSE autenticada al stream del torneo (`/api/cotejo/transmision/{eventoId}`).
 * Pausa en segundo plano y usa sondeo lento solo cuando el canal SSE no está activo.
 */
export function useTorneoEnVivo({
  eventoId,
  habilitado = true,
  alRecibirActualizacion,
  alFallbackPeriodico,
}: OpcionesUseTorneoEnVivo) {
  const [estadoConexion, setEstadoConexion] =
    useState<EstadoConexionTorneo>("reconectando");
  const [ultimaActualizacion, setUltimaActualizacion] = useState<Date | null>(
    null
  );

  const callbackEventoRef = useRef(alRecibirActualizacion);
  const callbackFallbackRef = useRef(alFallbackPeriodico ?? alRecibirActualizacion);

  useEffect(() => {
    callbackEventoRef.current = alRecibirActualizacion;
    callbackFallbackRef.current = alFallbackPeriodico ?? alRecibirActualizacion;
  }, [alRecibirActualizacion, alFallbackPeriodico]);

  useEffect(() => {
    if (!eventoId || !habilitado) {
      return;
    }

    let cancelado = false;
    let detenerReintentos = false;
    let controladorActual: AbortController | null = null;
    let temporizadorReintento: number | null = null;
    let intentos = 0;

    const limpiarTemporizador = () => {
      if (temporizadorReintento !== null) {
        window.clearTimeout(temporizadorReintento);
        temporizadorReintento = null;
      }
    };

    const conectarSse = async () => {
      if (cancelado || detenerReintentos) return;
      limpiarTemporizador();
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        setEstadoConexion("respaldo");
        return;
      }

      const token = obtenerTokenSesion();
      if (!token) {
        setEstadoConexion("respaldo");
        return;
      }

      controladorActual?.abort();
      controladorActual = new AbortController();
      setEstadoConexion(intentos === 0 ? "reconectando" : "respaldo");

      try {
        const respuesta = await fetch(
          `${URL_BASE_API}/cotejo/transmision/${eventoId}`,
          {
            method: "GET",
            headers: {
              Accept: "text/event-stream",
              Authorization: `Bearer ${token}`,
            },
            cache: "no-store",
            signal: controladorActual.signal,
          }
        );

        if (
          respuesta.status === 400 ||
          respuesta.status === 401 ||
          respuesta.status === 403 ||
          respuesta.status === 404
        ) {
          detenerReintentos = true;
          setEstadoConexion("respaldo");
          return;
        }

        if (!respuesta.ok || !respuesta.body) {
          throw new Error(`SSE HTTP ${respuesta.status}`);
        }

        intentos = 0;
        setEstadoConexion("enVivo");
        setUltimaActualizacion(new Date());

        const lector = respuesta.body.getReader();
        const decodificador = new TextDecoder("utf-8");
        let buffer = "";

        while (!cancelado) {
          const { done, value } = await lector.read();
          if (done) break;

          buffer += decodificador.decode(value, { stream: true });
          const bloques = buffer.split(/\r?\n\r?\n/);
          buffer = bloques.pop() ?? "";

          for (const bloque of bloques) {
            const lineasDatos = bloque
              .split(/\r?\n/)
              .filter((linea) => linea.startsWith("data:"))
              .map((linea) => linea.slice(5).trim());

            if (lineasDatos.length === 0) continue;
            const jsonTexto = lineasDatos.join("\n");
            if (!jsonTexto) continue;

            try {
              const evento = JSON.parse(
                jsonTexto
              ) as EventoActualizacionTorneo;
              setUltimaActualizacion(new Date());

              if (evento.tipoEvento === "Conectado") {
                setEstadoConexion("enVivo");
                continue;
              }

              callbackEventoRef.current(evento);
            } catch {
              // Ignorar tramas incompletas o keep-alive
            }
          }
        }
      } catch {
        if (cancelado) return;
        setEstadoConexion("respaldo");
      }

      if (
        !cancelado &&
        !detenerReintentos &&
        (typeof document === "undefined" || document.visibilityState === "visible")
      ) {
        const esperaMs = Math.min(10000, 1000 * Math.pow(2, intentos));
        intentos += 1;
        temporizadorReintento = window.setTimeout(() => {
          void conectarSse();
        }, esperaMs);
      }
    };

    const manejarVisibilidad = () => {
      if (document.visibilityState === "visible") {
        if (detenerReintentos) return;
        limpiarTemporizador();
        callbackFallbackRef.current({
          eventoId,
          tipoEvento: "Reconexion",
          fechaUtc: new Date().toISOString(),
        });
        if (!controladorActual || controladorActual.signal.aborted) {
          intentos = 0;
          void conectarSse();
        }
      } else {
        limpiarTemporizador();
        controladorActual?.abort();
        setEstadoConexion("respaldo");
      }
    };

    void conectarSse();
    document.addEventListener("visibilitychange", manejarVisibilidad);

    return () => {
      cancelado = true;
      document.removeEventListener("visibilitychange", manejarVisibilidad);
      controladorActual?.abort();
      limpiarTemporizador();
    };
  }, [eventoId, habilitado]);

  // Sondeo de respaldo lento solo cuando el stream SSE no está conectado
  useEffect(() => {
    if (!eventoId || !habilitado || estadoConexion === "enVivo") return;

    const intervalo = window.setInterval(() => {
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "visible"
      ) {
        callbackFallbackRef.current({
          eventoId,
          tipoEvento: "RespaldoPeriodico",
          fechaUtc: new Date().toISOString(),
        });
      }
    }, 12000);

    return () => window.clearInterval(intervalo);
  }, [eventoId, habilitado, estadoConexion]);

  return {
    estadoConexion: !eventoId || !habilitado ? ("respaldo" as const) : estadoConexion,
    ultimaActualizacion,
  };
}
