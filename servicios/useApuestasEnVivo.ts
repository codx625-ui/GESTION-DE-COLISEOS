"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import {
  apiGallera,
  obtenerTokenSesion,
  URL_BASE_API,
} from "@/servicios/apiServicio";
import type {
  ApostadorFrecuente,
  ElegibilidadGallo,
  EventoActualizacionApuestas,
  ResumenApuestasEventoLigero,
  ResumenApuestasPelea,
  ResumenCajaApuestas,
  ResumenPeleaApuestasLigero,
} from "@/types/gallera";
import { obtenerMensajeErrorApi } from "@/componentes/apuestas/utilidadesApuestas";

export type EstadoConexionApuestas = "enVivo" | "reconectando" | "respaldo";

function elegirPeleaParaApostar(
  peleas: ResumenPeleaApuestasLigero[]
): number | null {
  if (peleas.length === 0) return null;

  // Si hay una pelea combatiendo en el ruedo o pausada, mostrarla (bloqueada) en vivo
  const enRuedo = peleas.find(
    (p) => p.estadoPelea === "EnRuedo" || p.estadoPelea === "Pausada"
  );
  if (enRuedo) return enRuedo.peleaId;

  // Si el ruedo está libre, seleccionar automáticamente la próxima pelea Programada
  const programada = peleas.find((p) => p.estadoPelea === "Programada");
  if (programada) return programada.peleaId;

  return peleas[peleas.length - 1].peleaId;
}

function elegirPeleaParaPagar(
  peleas: ResumenPeleaApuestasLigero[]
): number | null {
  if (peleas.length === 0) return null;

  for (let i = peleas.length - 1; i >= 0; i--) {
    const p = peleas[i];
    if (
      p.estaFinalizada ||
      p.estadoPelea === "Finalizada" ||
      p.estadoPelea === "Descalificada"
    ) {
      return p.peleaId;
    }
  }

  return null;
}

export function useApuestasEnVivo(eventoId?: number | null) {
  const [resumenLigero, setResumenLigero] =
    useState<ResumenApuestasEventoLigero | null>(null);
  const [peleaActiva, setPeleaActiva] = useState<ResumenApuestasPelea | null>(
    null
  );
  const [peleaLiquidacion, setPeleaLiquidacion] =
    useState<ResumenApuestasPelea | null>(null);
  const [caja, setCaja] = useState<ResumenCajaApuestas | null>(null);
  const [apostadoresFrecuentes, setApostadoresFrecuentes] = useState<
    ApostadorFrecuente[]
  >([]);
  const [elegibilidadGallos, setElegibilidadGallos] = useState<
    ElegibilidadGallo[]
  >([]);
  const [peleaIdSeleccionada, setPeleaIdSeleccionada] = useState<number | null>(
    null
  );
  const [cargandoPelea, setCargandoPelea] = useState<boolean>(false);
  const [actualizando, setActualizando] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [estadoConexion, setEstadoConexion] =
    useState<EstadoConexionApuestas>("reconectando");
  const [ultimaActualizacion, setUltimaActualizacion] = useState<Date | null>(
    null
  );
  const [ultimoDictamenRecibidoId, setUltimoDictamenRecibidoId] = useState<
    number | null
  >(null);

  const cachePeleasRef = useRef<Map<number, ResumenApuestasPelea>>(new Map());
  const peleaIdRef = useRef<number | null>(null);
  const seleccionManualRef = useRef<boolean>(false);
  const eventoIdRef = useRef<number | null | undefined>(eventoId);
  const solicitudEnCursoRef = useRef<boolean>(false);
  const refrescoPendienteRef = useRef<boolean>(false);

  useEffect(() => {
    peleaIdRef.current = peleaIdSeleccionada;
  }, [peleaIdSeleccionada]);

  useEffect(() => {
    if (eventoIdRef.current !== eventoId) {
      eventoIdRef.current = eventoId;
      cachePeleasRef.current.clear();
      peleaIdRef.current = null;
      seleccionManualRef.current = false;
    }
  }, [eventoId]);

  const cargarDetallePelea = useCallback(
    async (idEvento: number, idPelea: number, silencioso: boolean = false) => {
      const enCache = cachePeleasRef.current.get(idPelea);
      if (enCache && !silencioso) {
        setPeleaActiva(enCache);
      } else if (!silencioso) {
        setCargandoPelea(true);
      }

      try {
        const detalle = await apiGallera.obtenerApuestasPelea(idEvento, idPelea);
        if (eventoIdRef.current !== idEvento) return;
        cachePeleasRef.current.set(idPelea, detalle);
        if (peleaIdRef.current === idPelea || peleaIdRef.current === null) {
          setPeleaActiva(detalle);
        }
      } catch (err: unknown) {
        if (!silencioso) {
          setError(obtenerMensajeErrorApi(err));
        }
      } finally {
        if (!silencioso) {
          setCargandoPelea(false);
        }
      }
    },
    []
  );

  const refrescarTodo = useCallback(
    async (silencioso: boolean = false) => {
      if (!eventoId) return;
      if (solicitudEnCursoRef.current) {
        refrescoPendienteRef.current = true;
        return;
      }

      solicitudEnCursoRef.current = true;

      try {
        do {
          refrescoPendienteRef.current = false;

          const [ligero, cajaData, apostadoresData, elegibilidadData] =
            await Promise.all([
              apiGallera.obtenerResumenLigeroApuestas(eventoId),
              apiGallera.obtenerCajaApuestas(eventoId),
              apiGallera.buscarApostadoresApuestas(eventoId, ""),
              apiGallera
                .obtenerElegibilidadGallos(eventoId)
                .catch(() => [] as ElegibilidadGallo[]),
            ]);

          if (eventoIdRef.current !== eventoId) break;

          setResumenLigero(ligero);
          setCaja(cajaData);
          setApostadoresFrecuentes(apostadoresData.apostadores);
          setElegibilidadGallos(elegibilidadData);

          // Preserva la pelea elegida manualmente si sigue existiendo en la cartelera;
          // de lo contrario sincroniza con la pelea activa o próxima programada.
          const actualManual = seleccionManualRef.current ? peleaIdRef.current : null;
          const sigueExistiendo =
            actualManual !== null &&
            ligero.peleas.some((p) => p.peleaId === actualManual);
          const idApostar = sigueExistiendo
            ? actualManual
            : elegirPeleaParaApostar(ligero.peleas);
          const idPagar = elegirPeleaParaPagar(ligero.peleas);

          setPeleaIdSeleccionada(idApostar);
          peleaIdRef.current = idApostar;

          if (idApostar !== null && idPagar !== null && idApostar === idPagar) {
            const detalleUnico = await apiGallera.obtenerApuestasPelea(
              eventoId,
              idApostar
            );
            if (eventoIdRef.current !== eventoId) break;
            cachePeleasRef.current.set(idApostar, detalleUnico);
            setPeleaActiva(detalleUnico);
            setPeleaLiquidacion(detalleUnico);
          } else {
            const [detalleApostar, detallePagar] = await Promise.all([
              idApostar !== null
                ? apiGallera.obtenerApuestasPelea(eventoId, idApostar)
                : Promise.resolve(null),
              idPagar !== null
                ? apiGallera.obtenerApuestasPelea(eventoId, idPagar)
                : Promise.resolve(null),
            ]);
            if (eventoIdRef.current !== eventoId) break;
            if (idApostar !== null && detalleApostar) {
              cachePeleasRef.current.set(idApostar, detalleApostar);
            }
            if (idPagar !== null && detallePagar) {
              cachePeleasRef.current.set(idPagar, detallePagar);
            }
            setPeleaActiva(detalleApostar);
            setPeleaLiquidacion(detallePagar);
          }

          setUltimaActualizacion(new Date());
          setError(null);
        } while (refrescoPendienteRef.current);
      } catch (err: unknown) {
        if (!silencioso) {
          setError(obtenerMensajeErrorApi(err));
        }
      } finally {
        solicitudEnCursoRef.current = false;
      }
    },
    [eventoId]
  );

  const recargarConIndicador = useCallback(async () => {
    setActualizando(true);
    try {
      await refrescarTodo(false);
    } finally {
      setActualizando(false);
    }
  }, [refrescarTodo]);

  useEffect(() => {
    if (!eventoId) return;
    let cancelado = false;
    void Promise.resolve().then(() => {
      if (!cancelado) {
        void refrescarTodo(false);
      }
    });
    return () => {
      cancelado = true;
    };
  }, [eventoId, refrescarTodo]);

  const seleccionarPelea = useCallback(
    (nuevoPeleaId: number) => {
      seleccionManualRef.current = true;
      setPeleaIdSeleccionada(nuevoPeleaId);
      peleaIdRef.current = nuevoPeleaId;
      if (eventoId) {
        void cargarDetallePelea(eventoId, nuevoPeleaId, false);
      }
    },
    [eventoId, cargarDetallePelea]
  );

  // Conexión SSE autenticada mediante fetch + ReadableStream
  useEffect(() => {
    if (!eventoId) return;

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
          `${URL_BASE_API}/apuestas/eventos/${eventoId}/transmision`,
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
              .filter((l) => l.startsWith("data:"))
              .map((l) => l.slice(5).trim());
            if (lineasDatos.length === 0) continue;

            const jsonTexto = lineasDatos.join("\n");
            if (!jsonTexto) continue;

            try {
              const evento = JSON.parse(
                jsonTexto
              ) as EventoActualizacionApuestas;
              if (evento.tipoEvento === "Conectado") {
                setEstadoConexion("enVivo");
                continue;
              }
              if (evento.peleaId) {
                cachePeleasRef.current.delete(evento.peleaId);
              }
              if (
                (evento.tipoEvento === "DictamenRegistrado" ||
                  evento.tipoEvento === "PeleaLiquidada") &&
                evento.peleaId
              ) {
                setUltimoDictamenRecibidoId(evento.peleaId);
              }
              void refrescarTodo(true);
            } catch {
              // Ignorar tramas no válidas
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
        void refrescarTodo(true);
        if (!controladorActual || controladorActual.signal.aborted) {
          intentos = 0;
          void conectarSse();
        }
      } else {
        limpiarTemporizador();
        controladorActual?.abort();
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
  }, [eventoId, refrescarTodo]);

  // Respaldo periódico solo si el canal SSE no está activo
  useEffect(() => {
    if (!eventoId || estadoConexion === "enVivo") return;

    const intervalo = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refrescarTodo(true);
      }
    }, 10000);

    return () => window.clearInterval(intervalo);
  }, [eventoId, estadoConexion, refrescarTodo]);

  const perteneceAlEvento =
    Boolean(eventoId) && resumenLigero?.eventoId === eventoId;
  const cargandoInicial =
    Boolean(eventoId) && !perteneceAlEvento && error === null;

  return {
    resumenLigero: perteneceAlEvento ? resumenLigero : null,
    peleaActiva: perteneceAlEvento ? peleaActiva : null,
    peleaLiquidacion: perteneceAlEvento ? peleaLiquidacion : null,
    caja: perteneceAlEvento ? caja : null,
    apostadoresFrecuentes: perteneceAlEvento ? apostadoresFrecuentes : [],
    elegibilidadGallos: perteneceAlEvento ? elegibilidadGallos : [],
    peleaIdSeleccionada: perteneceAlEvento ? peleaIdSeleccionada : null,
    ultimoDictamenRecibidoId: perteneceAlEvento
      ? ultimoDictamenRecibidoId
      : null,
    cargandoInicial,
    cargandoPelea,
    actualizando,
    error,
    setError,
    estadoConexion,
    ultimaActualizacion,
    seleccionarPelea,
    refrescarTodo,
    recargarConIndicador,
  };
}
