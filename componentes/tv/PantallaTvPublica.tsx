"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  IconoCruz,
  IconoTv,
} from "@/componentes/comunes/Iconos";
import { EscenarioCampeonTv } from "@/componentes/tv/EscenarioCampeonTv";
import { EscenarioDueloTv } from "@/componentes/tv/EscenarioDueloTv";
import { PanelProximosCombatesTv } from "@/componentes/tv/PanelProximosCombatesTv";
import { PanelRankingMotoGpTv } from "@/componentes/tv/PanelRankingMotoGpTv";
import { VisorCodigoQrSeguro } from "@/componentes/tv/VisorCodigoQrSeguro";
import { apiGallera, ErrorApi, URL_BASE_API } from "@/servicios/apiServicio";
import {
  ETIQUETAS_MOTIVO_FIN,
  ETIQUETAS_RESULTADO_PELEA,
  formatearDuracion,
  obtenerGanadorVisual,
} from "@/servicios/utilidadesTorneo";
import type {
  DatosTvPublico,
  PeleaTvPublica,
} from "@/types/gallera";

type EstadoSseTv = "enVivo" | "reconectando" | "respaldo";
type TipoAlertaSonora = "inicio" | "fin" | "campeon" | "prueba";

type VentanaConWebkitAudio = Window & {
  webkitAudioContext?: typeof AudioContext;
};

interface AnclaReloj {
  peleaId: number;
  estado: string;
  baseSegundos: number;
  recibidoEnMs: number;
  limiteSegundos: number;
}

interface AnclaVentanaApuestas {
  peleaId: number | null;
  baseRestantes: number;
  duracionTotal: number;
  recibidoEnMs: number;
}

interface EstadoPeleaPrevio {
  peleaId: number;
  estado: string;
}

const ESTILOS_LAYOUT_TV = `
  .tv-publico-main {
    flex: 0 0 auto;
    padding: 0.75rem;
  }
  .tv-publico-grid {
    display: flex;
    flex-direction: column;
    gap: 0.85rem;
    width: 100%;
    max-width: 1920px;
    margin: 0 auto;
  }
  .tv-publico-central {
    order: 1;
    min-width: 0;
  }
  .tv-publico-derecha {
    order: 2;
    min-width: 0;
    max-height: 32rem;
  }
  .tv-publico-izquierda {
    order: 3;
    min-width: 0;
    max-height: 32rem;
  }
  .tv-publico-reloj {
    font-size: clamp(2.25rem, min(4vw, 7.5vh), 4.75rem);
    line-height: 1;
    font-weight: 900;
    letter-spacing: -0.03em;
  }
  @media (min-width: 1024px) {
    .tv-publico-main {
      flex: 1 1 0%;
      min-height: 0;
      padding: 1rem 1.25rem 1.25rem;
    }
    .tv-publico-grid {
      display: grid;
      grid-template-columns: minmax(260px, 22%) minmax(0, 1fr) minmax(260px, 22%);
      grid-template-rows: minmax(0, 1fr);
      align-items: end;
      gap: 1.15rem;
      height: 100%;
    }
    .tv-publico-grid.tv-publico-grid-ceremonia {
      grid-template-columns: minmax(300px, 26%) minmax(0, 1fr);
    }
    .tv-publico-izquierda {
      order: 1;
      align-self: end;
      height: 74%;
      max-height: 74%;
    }
    .tv-publico-grid.tv-publico-grid-ceremonia .tv-publico-izquierda {
      align-self: stretch;
      height: 100%;
      max-height: none;
    }
    .tv-publico-central {
      order: 2;
      align-self: stretch;
      height: 100%;
    }
    .tv-publico-derecha {
      order: 3;
      align-self: end;
      height: 74%;
      max-height: 74%;
    }
  }
  @media (min-width: 1536px) {
    .tv-publico-main {
      padding: 1.25rem 1.75rem 1.75rem;
    }
    .tv-publico-grid {
      gap: 1.5rem;
    }
  }
  @media (prefers-reduced-motion: reduce) {
    .tv-publico-grid * {
      animation-duration: 0.01ms !important;
      animation-iteration-count: 1 !important;
    }
  }
`;

const suscribirVacio = () => () => {};
const obtenerOrigenCliente = () => (typeof window !== "undefined" ? window.location.origin : "");
const obtenerOrigenServidor = () => "";

export function PantallaTvPublica({
  codigoPublico,
}: {
  codigoPublico: string;
}) {
  const [datosTv, setDatosTv] = useState<DatosTvPublico | null>(null);
  const [cargandoInicial, setCargandoInicial] = useState<boolean>(true);
  const [eventoFinalizado, setEventoFinalizado] = useState<boolean>(false);
  const [errorCarga, setErrorCarga] = useState<string | null>(null);
  const [estadoSse, setEstadoSse] = useState<EstadoSseTv>("reconectando");
  const [segundosRelojLocal, setSegundosRelojLocal] = useState<number>(0);
  const [segundosVentanaLocal, setSegundosVentanaLocal] = useState<number>(0);
  const [bannerResultado, setBannerResultado] = useState<PeleaTvPublica | null>(null);

  const origenNavegador = useSyncExternalStore(
    suscribirVacio,
    obtenerOrigenCliente,
    obtenerOrigenServidor
  );

  const anclaRelojRef = useRef<AnclaReloj | null>(null);
  const anclaVentanaRef = useRef<AnclaVentanaApuestas | null>(null);
  const ultimoIdFinalizadoVistoRef = useRef<number | null>(null);
  const temporizadorBannerRef = useRef<number | null>(null);
  const primerSnapshotRef = useRef<boolean>(false);
  const estadoPeleaAnteriorRef = useRef<EstadoPeleaPrevio | null>(null);
  const sonidoActivoRef = useRef<boolean>(false);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const eventoCampeonAnunciadoRef = useRef<string | null>(null);

  const codigoRealParaEnlace =
    datosTv?.evento?.codigoPublico ||
    (codigoPublico !== "activo" ? codigoPublico : "");

  const urlParaQr = useMemo(() => {
    const base = origenNavegador || "https://coliseo.pe";
    const rutaRelativa = codigoRealParaEnlace
      ? `/tv/${codigoRealParaEnlace}`
      : "/tv";
    return `${base}${rutaRelativa}`;
  }, [origenNavegador, codigoRealParaEnlace]);

  const reproducirAlertaSonora = useCallback((tipo: TipoAlertaSonora) => {
    if (typeof window === "undefined") return;

    const AudioCtx =
      window.AudioContext ||
      (window as VentanaConWebkitAudio).webkitAudioContext;
    if (!AudioCtx) return;

    try {
      if (!audioCtxRef.current || audioCtxRef.current.state === "closed") {
        audioCtxRef.current = new AudioCtx();
      }
      const ctx = audioCtxRef.current;
      if (ctx.state === "suspended") {
        void ctx.resume();
      }

      const ahora = ctx.currentTime;
      const emitirTono = (
        frecuencia: number,
        inicio: number,
        duracion: number,
        gananciaPico: number,
        forma: OscillatorType = "sine"
      ) => {
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.type = forma;
        osc.frequency.setValueAtTime(frecuencia, inicio);

        gain.gain.setValueAtTime(0.0001, inicio);
        gain.gain.exponentialRampToValueAtTime(gananciaPico, inicio + 0.015);
        gain.gain.exponentialRampToValueAtTime(0.0001, inicio + duracion);

        osc.connect(gain);
        gain.connect(ctx.destination);
        osc.start(inicio);
        osc.stop(inicio + duracion + 0.03);
      };

      if (tipo === "inicio") {
        emitirTono(880, ahora, 0.95, 0.22, "triangle");
        emitirTono(1318.5, ahora, 0.75, 0.12, "sine");
        emitirTono(1760, ahora, 0.55, 0.08, "sine");
      } else if (tipo === "fin") {
        emitirTono(587.33, ahora, 0.35, 0.18, "triangle");
        emitirTono(880, ahora + 0.16, 0.65, 0.22, "triangle");
        emitirTono(1174.66, ahora + 0.16, 0.5, 0.09, "sine");
      } else if (tipo === "campeon") {
        // Fanfarria triunfal de 3 notas (Do5 - Mi5 - Sol5/Do6)
        emitirTono(523.25, ahora, 0.28, 0.18, "triangle");
        emitirTono(659.25, ahora + 0.18, 0.32, 0.20, "triangle");
        emitirTono(783.99, ahora + 0.36, 0.85, 0.22, "triangle");
        emitirTono(1046.5, ahora + 0.36, 0.85, 0.12, "sine");
      } else {
        emitirTono(660, ahora, 0.22, 0.12, "sine");
      }
    } catch {
      // Ignorar bloqueos de audio por política de autoplay del navegador
    }
  }, []);

  useEffect(() => {
    return () => {
      if (audioCtxRef.current && audioCtxRef.current.state !== "closed") {
        void audioCtxRef.current.close().catch(() => {});
      }
    };
  }, []);

  const procesarSnapshot = useCallback(
    (respuesta: DatosTvPublico) => {
      setDatosTv(respuesta);
      setCargandoInicial(false);

      if (
        typeof window !== "undefined" &&
        respuesta.evento?.codigoPublico &&
        /^ev_[0-9a-f]{16}$/.test(respuesta.evento.codigoPublico)
      ) {
        try {
          localStorage.setItem(
            "tv_ultimo_codigo_publico",
            respuesta.evento.codigoPublico
          );
        } catch {
          // Ignorar almacenamiento no disponible o bloqueado en modo incognito
        }
      }

      const pelea = respuesta.hayPeleaEnEjecucion ? respuesta.peleaActual : null;
      const ahora = Date.now();
      const limite = pelea?.sinLimiteTiempo
        ? 7200
        : Math.max(
            60,
            pelea?.tiempoLimitePersonalizadoSegundos ||
              respuesta.evento?.tiempoLimiteSegundos ||
              600
          );

      const previo = estadoPeleaAnteriorRef.current;
      if (primerSnapshotRef.current && pelea && pelea.estado === "EnRuedo") {
        const acabaDeIniciar =
          !previo ||
          previo.peleaId !== pelea.id ||
          previo.estado !== "EnRuedo";

        if (acabaDeIniciar && sonidoActivoRef.current) {
          reproducirAlertaSonora("inicio");
        }
      }
      estadoPeleaAnteriorRef.current = pelea
        ? { peleaId: pelea.id, estado: pelea.estado }
        : null;
      primerSnapshotRef.current = true;

      if (!pelea) {
        anclaRelojRef.current = null;
        setSegundosRelojLocal(0);
      } else {
        const actual = anclaRelojRef.current;
        const estimadoActual = actual
          ? actual.estado === "EnRuedo"
            ? Math.min(
                actual.limiteSegundos,
                actual.baseSegundos +
                  Math.floor((ahora - actual.recibidoEnMs) / 1000)
              )
            : actual.baseSegundos
          : null;

        const cambiaPeleaOEstado =
          !actual ||
          actual.peleaId !== pelea.id ||
          actual.estado !== pelea.estado;
        const desfase =
          estimadoActual === null
            ? 999
            : Math.abs(pelea.duracionSegundos - estimadoActual);

        if (cambiaPeleaOEstado || desfase > 2 || pelea.estado !== "EnRuedo") {
          anclaRelojRef.current = {
            peleaId: pelea.id,
            estado: pelea.estado,
            baseSegundos: pelea.duracionSegundos,
            recibidoEnMs: ahora,
            limiteSegundos: limite,
          };
          setSegundosRelojLocal(pelea.duracionSegundos);
        }
      }

      const ventana = respuesta.ventanaApuestas;
      const ventanaConCuentaRegresiva =
        ventana &&
        (ventana.estado === "CuentaRegresivaCierre" ||
          (ventana.estado === "Abierta" && Boolean(ventana.fechaFinProgramadaUtc))) &&
        ventana.segundosRestantes > 0;
      if (ventanaConCuentaRegresiva && ventana) {
        anclaVentanaRef.current = {
          peleaId: ventana.peleaId ?? null,
          baseRestantes: ventana.segundosRestantes,
          duracionTotal: Math.max(1, ventana.duracionSegundos || 300),
          recibidoEnMs: ahora,
        };
        setSegundosVentanaLocal(ventana.segundosRestantes);
      } else {
        anclaVentanaRef.current = null;
        setSegundosVentanaLocal(0);
      }

      const ultimaFin = respuesta.ultimaPeleaFinalizada;
      if (ultimaFin) {
        const prevId = ultimoIdFinalizadoVistoRef.current;
        ultimoIdFinalizadoVistoRef.current = ultimaFin.id;

        const edadMs = ultimaFin.fechaFinalizacion
          ? ahora - new Date(ultimaFin.fechaFinalizacion).getTime()
          : Number.POSITIVE_INFINITY;

        const recienTermino =
          (prevId !== null && prevId !== ultimaFin.id) ||
          (prevId === null && edadMs >= 0 && edadMs <= 10000);

        if (recienTermino) {
          setBannerResultado(ultimaFin);
          if (sonidoActivoRef.current) {
            reproducirAlertaSonora("fin");
          }
          if (temporizadorBannerRef.current !== null) {
            window.clearTimeout(temporizadorBannerRef.current);
          }
          temporizadorBannerRef.current = window.setTimeout(() => {
            setBannerResultado(null);
          }, 7000);
        }
      }
    },
    [reproducirAlertaSonora]
  );

  // Conexión anónima y en tiempo real a /api/tv/publico/{codigoPublico}/transmision
  useEffect(() => {
    if (!codigoPublico) return;

    let cancelado = false;
    let detenerReintentos = false;
    let controlador: AbortController | null = null;
    let reintentoTimeout: number | null = null;
    let intentos = 0;

    const limpiarReintento = () => {
      if (reintentoTimeout !== null) {
        window.clearTimeout(reintentoTimeout);
        reintentoTimeout = null;
      }
    };

    const cargarSnapshotRest = async () => {
      if (detenerReintentos) return;
      try {
        const snapshot = await apiGallera.obtenerDatosTvPublicos(codigoPublico);
        if (!cancelado) {
          procesarSnapshot(snapshot);
        }
      } catch (err: unknown) {
        if (cancelado) return;
        if (err instanceof ErrorApi && err.eventoFinalizado) {
          detenerReintentos = true;
          setEventoFinalizado(true);
          setDatosTv(null);
          setCargandoInicial(false);
          return;
        }
        if (err instanceof ErrorApi && (err.estadoHttp === 400 || err.estadoHttp === 404)) {
          detenerReintentos = true;
          setErrorCarga("La pantalla solicitada no existe o el enlace es incorrecto.");
          setCargandoInicial(false);
          return;
        }
        setErrorCarga("No se pudo conectar con la transmisión del coliseo.");
        setCargandoInicial(false);
      }
    };

    const conectarSse = async () => {
      if (cancelado || eventoFinalizado || detenerReintentos) return;
      limpiarReintento();
      if (
        typeof document !== "undefined" &&
        document.visibilityState === "hidden"
      ) {
        setEstadoSse("respaldo");
        return;
      }

      controlador?.abort();
      controlador = new AbortController();
      setEstadoSse(intentos === 0 ? "reconectando" : "respaldo");

      try {
        const respuesta = await fetch(
          `${URL_BASE_API}/tv/publico/${encodeURIComponent(codigoPublico)}/transmision`,
          {
            method: "GET",
            headers: {
              Accept: "text/event-stream",
            },
            cache: "no-store",
            signal: controlador.signal,
          }
        );

        if (respuesta.status === 410) {
          detenerReintentos = true;
          setEventoFinalizado(true);
          setDatosTv(null);
          setCargandoInicial(false);
          return;
        }

        if (respuesta.status === 400 || respuesta.status === 404) {
          detenerReintentos = true;
          setErrorCarga("La pantalla solicitada no existe o el enlace es incorrecto.");
          setCargandoInicial(false);
          setEstadoSse("respaldo");
          return;
        }

        if (!respuesta.ok || !respuesta.body) {
          throw new Error(`HTTP ${respuesta.status}`);
        }

        intentos = 0;
        setEstadoSse("enVivo");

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
            const lineas = bloque.split(/\r?\n/);
            const esEventoCierre = lineas.some((l) => l.startsWith("event: cierre"));
            if (esEventoCierre) {
              setEventoFinalizado(true);
              setDatosTv(null);
              return;
            }

            const lineasDatos = lineas
              .filter((l) => l.startsWith("data:"))
              .map((l) => l.slice(5).trim());
            if (lineasDatos.length === 0) continue;

            const json = lineasDatos.join("\n");
            if (!json) continue;

            try {
              const parseado = JSON.parse(json) as
                | DatosTvPublico
                | { eventoFinalizado?: boolean };

              if (parseado && "eventoFinalizado" in parseado && parseado.eventoFinalizado) {
                setEventoFinalizado(true);
                setDatosTv(null);
                return;
              }

              const snapshot = parseado as DatosTvPublico;
              if (snapshot && snapshot.evento) {
                setEstadoSse("enVivo");
                procesarSnapshot(snapshot);
              }
            } catch {
              // Ignorar tramas incompletas
            }
          }
        }
      } catch {
        if (cancelado) return;
        setEstadoSse("respaldo");
      }

      if (
        !cancelado &&
        !eventoFinalizado &&
        !detenerReintentos &&
        (typeof document === "undefined" || document.visibilityState === "visible")
      ) {
        const esperaMs = Math.min(10000, 1000 * Math.pow(2, intentos));
        intentos += 1;
        reintentoTimeout = window.setTimeout(() => {
          void conectarSse();
        }, esperaMs);
      }
    };

    const manejarVisibilidad = () => {
      if (document.visibilityState === "visible") {
        if (detenerReintentos) return;
        limpiarReintento();
        void cargarSnapshotRest();
        if (!controlador || controlador.signal.aborted) {
          intentos = 0;
          void conectarSse();
        }
      } else {
        limpiarReintento();
        controlador?.abort();
        setEstadoSse("respaldo");
      }
    };

    void cargarSnapshotRest();
    void conectarSse();
    document.addEventListener("visibilitychange", manejarVisibilidad);

    return () => {
      cancelado = true;
      document.removeEventListener("visibilitychange", manejarVisibilidad);
      controlador?.abort();
      limpiarReintento();
      if (temporizadorBannerRef.current !== null) {
        window.clearTimeout(temporizadorBannerRef.current);
      }
    };
  }, [codigoPublico, eventoFinalizado, procesarSnapshot]);

  // Sondeo de respaldo: si el evento está Finalizado se espacia a 60 s solo para detectar revocación;
  // si sigue activo y el SSE está desconectado, refresca cada 6 s.
  const estadoEventoActual = datosTv?.estadoEvento ?? datosTv?.evento?.estado;
  useEffect(() => {
    if (!codigoPublico || eventoFinalizado || errorCarga) return;
    if (estadoSse === "enVivo" && estadoEventoActual !== "Finalizado") return;

    const intervaloMs = estadoEventoActual === "Finalizado" ? 60000 : 6000;
    const intervalo = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void apiGallera
          .obtenerDatosTvPublicos(codigoPublico)
          .then((snapshot) => procesarSnapshot(snapshot))
          .catch((err: unknown) => {
            if (err instanceof ErrorApi && err.eventoFinalizado) {
              setEventoFinalizado(true);
              setDatosTv(null);
            }
          });
      }
    }, intervaloMs);

    return () => window.clearInterval(intervalo);
  }, [codigoPublico, estadoSse, eventoFinalizado, errorCarga, estadoEventoActual, procesarSnapshot]);

  // Tictac dinámico del reloj cuando hay combate activo en ruedo
  useEffect(() => {
    if (
      !datosTv?.hayPeleaEnEjecucion ||
      datosTv.peleaActual?.estado !== "EnRuedo"
    ) {
      return;
    }

    const intervalo = window.setInterval(() => {
      const ancla = anclaRelojRef.current;
      if (!ancla || ancla.estado !== "EnRuedo") return;
      const transcurrido = Math.floor((Date.now() - ancla.recibidoEnMs) / 1000);
      setSegundosRelojLocal(
        Math.min(ancla.limiteSegundos, ancla.baseSegundos + Math.max(0, transcurrido))
      );
    }, 250);

    return () => window.clearInterval(intervalo);
  }, [datosTv?.hayPeleaEnEjecucion, datosTv?.peleaActual?.estado]);

  // Cuenta regresiva en tiempo real cuando el juez dispara el cierre de apuestas
  useEffect(() => {
    const estadoVentana = datosTv?.ventanaApuestas?.estado;
    const tieneFin = Boolean(datosTv?.ventanaApuestas?.fechaFinProgramadaUtc);
    if (
      estadoVentana !== "CuentaRegresivaCierre" &&
      !(estadoVentana === "Abierta" && tieneFin)
    ) {
      return;
    }

    const intervalo = window.setInterval(() => {
      const ancla = anclaVentanaRef.current;
      if (!ancla) return;
      const transcurrido = Math.floor((Date.now() - ancla.recibidoEnMs) / 1000);
      setSegundosVentanaLocal(Math.max(0, ancla.baseRestantes - Math.max(0, transcurrido)));
    }, 250);

    return () => window.clearInterval(intervalo);
  }, [datosTv?.ventanaApuestas?.estado, datosTv?.ventanaApuestas?.fechaFinProgramadaUtc]);

  const tiempoFormateado = formatearDuracion(segundosRelojLocal);
  const pelea = datosTv?.hayPeleaEnEjecucion ? datosTv?.peleaActual : null;
  const hayPeleaEnEjecucion = Boolean(pelea);

  const esModoTiempoLibre = Boolean(pelea?.sinLimiteTiempo);
  const limiteSegundos = Math.max(
    60,
    pelea?.tiempoLimitePersonalizadoSegundos ||
      datosTv?.evento?.tiempoLimiteSegundos ||
      600
  );
  const progresoReloj = esModoTiempoLibre
    ? pelea?.estado === "EnRuedo"
      ? 100
      : 0
    : Math.min(100, Math.max(0, (segundosRelojLocal / limiteSegundos) * 100));

  const peleasFinalizadas =
    datosTv?.peleasOficialesConcluidas ?? datosTv?.totalPeleasFinalizadas ?? 0;
  const peleasTotales =
    datosTv?.totalPeleasOficiales ?? datosTv?.totalPeleasTorneo ?? 0;

  const ganadorBanner = bannerResultado
    ? obtenerGanadorVisual(bannerResultado)
    : null;

  const ultimaPelea = datosTv?.ultimaPeleaFinalizada;
  const ranking = useMemo(
    () => datosTv?.topLeaderboard ?? [],
    [datosTv?.topLeaderboard]
  );

  const hayClasificadoConMerito = useMemo(
    () =>
      ranking.some(
        (item) =>
          item.puntosTotales > 0 ||
          (typeof item.peleasDisputadas === "number" &&
            item.peleasDisputadas > 0)
      ),
    [ranking]
  );

  // Condición automática y reversible del Modo Ceremonia de Campeón
  const esModoCeremoniaCampeon =
    !hayPeleaEnEjecucion &&
    !datosTv?.peleaSiguiente &&
    !datosTv?.peleaEnPreparacion &&
    peleasTotales > 0 &&
    peleasFinalizadas >= peleasTotales &&
    ranking.length > 0 &&
    (hayClasificadoConMerito || peleasFinalizadas > 0);

  // Fanfarria protegida: se dispara una sola vez por evento al proclamarse el campeón
  const claveEventoCampeon =
    datosTv?.evento?.id !== undefined && datosTv.evento.id > 0
      ? String(datosTv.evento.id)
      : datosTv?.evento?.codigoPublico || codigoPublico;

  useEffect(() => {
    if (!esModoCeremoniaCampeon || !claveEventoCampeon) return;
    if (eventoCampeonAnunciadoRef.current === claveEventoCampeon) return;

    eventoCampeonAnunciadoRef.current = claveEventoCampeon;
    if (sonidoActivoRef.current) {
      reproducirAlertaSonora("campeon");
    }
  }, [esModoCeremoniaCampeon, claveEventoCampeon, reproducirAlertaSonora]);

  const ventanaApuestas = datosTv?.ventanaApuestas ?? null;
  const enCuentaRegresivaEnTv =
    Boolean(ventanaApuestas) &&
    (ventanaApuestas?.estado === "CuentaRegresivaCierre" ||
      (ventanaApuestas?.estado === "Abierta" &&
        Boolean(ventanaApuestas?.fechaFinProgramadaUtc))) &&
    segundosVentanaLocal > 0;
  const apuestasAbiertasSinLimiteEnTv =
    ventanaApuestas?.estado === "Abierta" &&
    !ventanaApuestas?.fechaFinProgramadaUtc;
  const apuestasCerradasEnTv =
    Boolean(ventanaApuestas) &&
    !enCuentaRegresivaEnTv &&
    !apuestasAbiertasSinLimiteEnTv &&
    ventanaApuestas?.estado !== "SinAbrir";
  const duracionTotalVentana = Math.max(
    1,
    ventanaApuestas?.duracionSegundos || 300
  );
  const progresoVentanaPct = enCuentaRegresivaEnTv
    ? Math.min(
        100,
        Math.max(0, Math.round((segundosVentanaLocal / duracionTotalVentana) * 100))
      )
    : 0;

  // Pantalla cuando el evento finalizó (enlace y QR desactivados irreversiblemente)
  if (eventoFinalizado) {
    return (
      <div className="rol-tv-pantalla fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center select-none antialiased bg-zinc-950 text-zinc-100">
        <style>{ESTILOS_LAYOUT_TV}</style>
        <div className="w-full max-w-xl rounded-3xl border border-red-500/30 bg-zinc-900/90 p-8 shadow-2xl backdrop-blur-md">
          <div className="mx-auto mb-6 flex h-20 w-20 items-center justify-center rounded-3xl border border-red-500/40 bg-red-500/15 text-red-400 shadow-xl">
            <IconoTv className="h-10 w-10" />
          </div>
          <span className="inline-flex items-center gap-2 rounded-full border border-red-500/40 bg-red-500/15 px-3.5 py-1 text-xs font-black uppercase tracking-widest text-red-300">
            Transmisión concluida
          </span>
          <h1 className="mt-4 mb-2 text-2xl font-black tracking-tight sm:text-3xl">
            Evento finalizado
          </h1>
          <p className="m-0 text-sm leading-relaxed text-zinc-400 sm:text-base">
            La pantalla oficial y el código QR de este evento han sido desactivados
            permanentemente tras la clausura oficial del campeonato.
          </p>
          <div className="mt-6 rounded-2xl border border-zinc-800 bg-zinc-950/70 p-4 font-mono text-xs text-zinc-500">
            Código: {codigoPublico}
          </div>
        </div>
      </div>
    );
  }

  // Pantalla de error o código inválido
  if (errorCarga) {
    return (
      <div className="rol-tv-pantalla fixed inset-0 z-50 flex flex-col items-center justify-center p-6 text-center select-none antialiased bg-zinc-950 text-zinc-100">
        <style>{ESTILOS_LAYOUT_TV}</style>
        <div className="w-full max-w-lg rounded-3xl border border-zinc-800 bg-zinc-900 p-8 shadow-2xl">
          <div className="mx-auto mb-5 flex h-16 w-16 items-center justify-center rounded-2xl border border-amber-500/40 bg-amber-500/15 text-amber-400">
            <IconoTv className="h-8 w-8" />
          </div>
          <h1 className="mb-2 text-xl font-black sm:text-2xl">
            Pantalla no disponible
          </h1>
          <p className="m-0 text-sm text-zinc-400">{errorCarga}</p>
        </div>
      </div>
    );
  }

  return (
    <>
      <style>{ESTILOS_LAYOUT_TV}</style>

      <div className="rol-tv-pantalla fixed inset-0 z-50 flex flex-col overflow-x-hidden overflow-y-auto select-none antialiased lg:overflow-hidden bg-[var(--tv-fondo,#030712)] text-[var(--tv-texto,#f8fafc)]">
        {/* Banner flotante de resultado oficial */}
        {bannerResultado && (
          <div
            key={bannerResultado.id}
            role="status"
            aria-live="polite"
            className="pointer-events-none fixed inset-x-0 top-3 z-[60] flex justify-center px-4"
          >
            <div className="tv-anim-banner pointer-events-auto relative w-full max-w-3xl overflow-hidden rounded-2xl border-2 border-[var(--tv-acento)] bg-[var(--tv-panel)] px-4 py-3.5 shadow-2xl sm:px-5">
              <div className="flex items-center justify-between gap-4">
                <div className="flex min-w-0 flex-wrap items-center gap-x-3 gap-y-1">
                  <span className="rounded-md bg-[var(--tv-acento)] px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-[var(--tv-acento-texto)]">
                    Pelea #{bannerResultado.numeroPelea}
                  </span>
                  <strong className="text-sm font-extrabold tracking-tight text-[var(--tv-texto)] sm:text-base">
                    {ETIQUETAS_RESULTADO_PELEA[bannerResultado.resultado]}
                  </strong>
                  {ganadorBanner === "roja" && (
                    <span className="truncate text-sm font-bold text-[var(--tv-roja-texto)]">
                      · {bannerResultado.galloRojo?.galpon?.nombreGalpon}
                    </span>
                  )}
                  {ganadorBanner === "azul" && (
                    <span className="truncate text-sm font-bold text-[var(--tv-azul-texto)]">
                      · {bannerResultado.galloAzul?.galpon?.nombreGalpon}
                    </span>
                  )}
                  <span className="font-mono text-xs tabular-nums text-[var(--tv-texto-sec)]">
                    {formatearDuracion(bannerResultado.duracionSegundos)} ·{" "}
                    {ETIQUETAS_MOTIVO_FIN[bannerResultado.motivoFin]}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setBannerResultado(null)}
                  aria-label="Ocultar aviso de resultado"
                  className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-lg border border-[var(--tv-borde)] text-[var(--tv-texto-sec)] transition hover:text-[var(--tv-texto)]"
                >
                  <IconoCruz className="h-3.5 w-3.5" />
                </button>
              </div>

              <div
                className="tv-banner-progreso absolute inset-x-0 bottom-0 h-1 bg-[var(--tv-acento)]"
                aria-hidden="true"
              />
            </div>
          </div>
        )}

        {/* Escenario de 3 columnas (2 columnas en modo ceremonia para dar amplitud al podio) */}
        <main className="tv-publico-main">
          <div
            className={`tv-publico-grid ${
              esModoCeremoniaCampeon ? "tv-publico-grid-ceremonia" : ""
            }`}
          >
            {/* COLUMNA IZQUIERDA: RANKING ESTILO MOTOGP */}
            <PanelRankingMotoGpTv
              ranking={ranking}
              esModoCeremoniaCampeon={esModoCeremoniaCampeon}
            />

            {/* COLUMNA CENTRAL: VERSUS O CEREMONIA O QR + RELOJ (SIN MARCO CONTENEDOR) */}
            <section
              aria-label="Pelea en vivo o código QR"
              className="tv-publico-central relative flex min-h-0 flex-col gap-3.5"
            >
                {/* ZONA CENTRAL: COMBATE EN VIVO (SPLIT DIAGONAL VS), CEREMONIA DE CAMPEÓN O MODO ESPERA */}
                {hayPeleaEnEjecucion && pelea ? (
                  <EscenarioDueloTv key={pelea.id} pelea={pelea} />
                ) : esModoCeremoniaCampeon ? (
                  <EscenarioCampeonTv
                    ranking={ranking}
                    peleaMasRapida={datosTv?.peleaMasRapida}
                    urlParaQr={urlParaQr}
                  />
                ) : (
                  <div className="tv-anim-pelea flex min-h-0 flex-1 flex-col items-center justify-between gap-5 rounded-2xl border-2 border-dashed border-amber-400/35 bg-gradient-to-b from-amber-500/5 via-transparent to-blue-500/5 p-5 sm:p-7 text-center">
                    {/* ZONA SUPERIOR: MENSAJE GRANDE DE ESTADO DE APUESTAS */}
                    {enCuentaRegresivaEnTv && ventanaApuestas && (
                      <div
                        role="status"
                        aria-live="polite"
                        className="w-full shrink-0 rounded-2xl border-2 border-amber-400/80 bg-amber-950/70 px-6 py-4 text-left shadow-2xl"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-4">
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-3">
                              <span
                                className="h-3.5 w-3.5 shrink-0 animate-pulse rounded-full bg-amber-400"
                                aria-hidden="true"
                              />
                              <h2
                                className="m-0 font-black italic uppercase tracking-wider text-amber-300"
                                style={{ fontSize: "clamp(1.5rem, 3vw, 2.65rem)", lineHeight: 1.05 }}
                              >
                                Cerrando apuestas
                              </h2>
                              {ventanaApuestas.numeroPelea && (
                                <span className="rounded-lg bg-amber-400 px-3 py-1 font-mono text-xs font-black uppercase tracking-wider text-zinc-950 sm:text-sm">
                                  Pelea #{ventanaApuestas.numeroPelea}
                                </span>
                              )}
                            </div>
                            {(ventanaApuestas.nombreGalponRoja ||
                              ventanaApuestas.nombreGalponAzul) && (
                              <p className="m-0 mt-1.5 truncate text-sm font-extrabold text-amber-100 sm:text-base">
                                <span className="text-red-300">
                                  {ventanaApuestas.nombreGalponRoja ?? "Rojo"}
                                </span>{" "}
                                <span className="opacity-65">vs</span>{" "}
                                <span className="text-sky-300">
                                  {ventanaApuestas.nombreGalponAzul ?? "Azul"}
                                </span>
                              </p>
                            )}
                            <p className="m-0 mt-0.5 text-xs font-semibold text-amber-200/90 sm:text-sm">
                              Últimos minutos para apostar antes del cierre automático
                            </p>
                          </div>

                          <div className="shrink-0 text-right">
                            <span className="block text-[10px] font-bold uppercase tracking-widest text-amber-300/85">
                              Cierra en
                            </span>
                            <strong className="font-mono text-3xl font-black tabular-nums text-amber-300 sm:text-4xl">
                              {formatearDuracion(segundosVentanaLocal)}
                            </strong>
                          </div>
                        </div>

                        <div
                          className="mt-3 h-2 w-full overflow-hidden rounded-full bg-amber-950"
                          aria-hidden="true"
                        >
                          <div
                            className="h-full rounded-full bg-amber-400 transition-all duration-300"
                            style={{ width: `${progresoVentanaPct}%` }}
                          />
                        </div>
                      </div>
                    )}

                    {/* Banner 2: Apuestas abiertas sin límite (MENSAJE GRANDE EN CABECERA) */}
                    {apuestasAbiertasSinLimiteEnTv && ventanaApuestas && (
                      <div
                        role="status"
                        aria-live="polite"
                        className="w-full shrink-0 rounded-2xl border-2 border-emerald-400/75 bg-emerald-950/65 px-6 py-4 text-center shadow-2xl"
                      >
                        <div className="flex flex-wrap items-center justify-center gap-3">
                          <span
                            className="h-3.5 w-3.5 shrink-0 animate-pulse rounded-full bg-emerald-400 shadow-lg"
                            aria-hidden="true"
                          />
                          <h2
                            className="m-0 font-black italic uppercase tracking-wider text-emerald-300"
                            style={{ fontSize: "clamp(1.65rem, 3.2vw, 2.85rem)", lineHeight: 1.05 }}
                          >
                            Apuestas abiertas
                          </h2>
                          {ventanaApuestas.numeroPelea && (
                            <span className="rounded-lg bg-emerald-400 px-3 py-1 font-mono text-xs font-black uppercase tracking-wider text-zinc-950 sm:text-sm">
                              Pelea #{ventanaApuestas.numeroPelea}
                            </span>
                          )}
                        </div>
                        {(ventanaApuestas.nombreGalponRoja ||
                          ventanaApuestas.nombreGalponAzul) && (
                          <p className="m-0 mt-1.5 truncate text-sm font-extrabold text-emerald-100 sm:text-base">
                            <span className="text-red-300">
                              {ventanaApuestas.nombreGalponRoja ?? "Rojo"}
                            </span>{" "}
                            <span className="opacity-65">vs</span>{" "}
                            <span className="text-sky-300">
                              {ventanaApuestas.nombreGalponAzul ?? "Azul"}
                            </span>
                          </p>
                        )}
                        <p className="m-0 mt-0.5 text-xs font-semibold text-emerald-200/85 sm:text-sm">
                          Acérquese al puesto de apuestas · Abiertas hasta el llamado del juez
                        </p>
                      </div>
                    )}

                    {apuestasCerradasEnTv && ventanaApuestas && (
                      <div
                        role="status"
                        className="w-full shrink-0 rounded-2xl border-2 border-amber-400/55 bg-amber-950/45 px-6 py-4 text-center shadow-xl"
                      >
                        <div className="flex flex-wrap items-center justify-center gap-3">
                          <h2
                            className="m-0 font-black italic uppercase tracking-wider text-amber-300"
                            style={{ fontSize: "clamp(1.5rem, 2.8vw, 2.4rem)", lineHeight: 1.05 }}
                          >
                            Apuestas cerradas
                          </h2>
                          {ventanaApuestas.numeroPelea && (
                            <span className="rounded-lg bg-amber-400/20 px-3 py-1 font-mono text-xs font-black uppercase tracking-wider text-amber-200 sm:text-sm">
                              Pelea #{ventanaApuestas.numeroPelea}
                            </span>
                          )}
                        </div>
                        <p className="m-0 mt-1.5 text-xs font-semibold text-amber-100/85 sm:text-sm">
                          Pagos habilitados para peleas finalizadas · Pactos entre dueños disponibles
                        </p>
                      </div>
                    )}

                    {/* ZONA PRINCIPAL: CÓDIGO QR GRANDE + ESCANEA EL QR */}
                    <div className="flex min-h-0 w-full max-w-4xl flex-1 flex-col items-center justify-center gap-6 lg:flex-row lg:gap-10">
                      <div className="relative shrink-0 rounded-3xl border-4 border-amber-400/65 bg-white p-5 shadow-2xl">
                        <div
                          style={{
                            width: "clamp(260px, 46vh, 460px)",
                            height: "clamp(260px, 46vh, 460px)",
                          }}
                        >
                          <VisorCodigoQrSeguro
                            valor={urlParaQr}
                            colorOscuro="#0a0a0c"
                            colorClaro="#ffffff"
                          />
                        </div>
                      </div>

                      <div className="flex items-center justify-center rounded-2xl border border-amber-400/35 bg-black/30 px-7 py-6 text-center shadow-lg">
                        <h2
                          className="m-0 font-black uppercase tracking-wider text-[#f8fafc]"
                          style={{ fontSize: "clamp(1.75rem, 3vw, 2.75rem)" }}
                        >
                          Escanea el <span className="text-amber-400">QR</span>
                        </h2>
                      </div>
                    </div>
                  </div>
                )}

                {/* RELOJ OFICIAL: solo se renderiza cuando hay una pelea activa en ruedo o pausada */}
                {hayPeleaEnEjecucion && (
                  <div
                    className={`flex shrink-0 flex-col items-center justify-center rounded-2xl border bg-[var(--tv-panel-elevado)] px-5 py-2.5 text-center transition-colors duration-300 ${
                      pelea?.estado === "EnRuedo"
                        ? "tv-reloj-activo border-amber-400/60"
                        : "border-[var(--tv-borde)]"
                    }`}
                  >
                    <div className="mb-1 flex items-center gap-2.5">
                      <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--tv-texto-sec)]">
                        Reloj oficial
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-wider ${
                          pelea?.estado === "EnRuedo"
                            ? "border-emerald-400/50 bg-emerald-500/15 text-emerald-300"
                            : "border-amber-400/50 bg-amber-500/15 text-amber-300"
                        }`}
                      >
                        {pelea?.estado === "EnRuedo" && (
                          <span
                            className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-400"
                            aria-hidden="true"
                          />
                        )}
                        {pelea?.estado === "EnRuedo" ? "En ruedo" : "Pausado"}
                      </span>
                    </div>

                    <div className="tv-publico-reloj font-mono tabular-nums text-[var(--tv-acento)]">
                      {tiempoFormateado}
                    </div>

                    <div
                      className="mt-2.5 h-1.5 w-full max-w-md overflow-hidden rounded-full"
                      style={{ backgroundColor: "rgba(255, 255, 255, 0.1)" }}
                    >
                      <div
                        className={`h-full rounded-full transition-all duration-300 ${
                          pelea?.estado === "EnRuedo"
                            ? "bg-[var(--tv-acento)]"
                            : "bg-amber-400"
                        }`}
                        style={{
                          width: `${progresoReloj}%`,
                        }}
                      />
                    </div>
                  </div>
                )}
            </section>

            {/* COLUMNA DERECHA: PRÓXIMOS A PELEAR (BANNER HORIZONTAL ROJO VS AZUL) + PELEA ACTUAL + ÚLTIMO RESULTADO */}
            {!esModoCeremoniaCampeon && (
              <PanelProximosCombatesTv
                peleaActual={pelea}
                peleaSiguiente={datosTv?.peleaSiguiente}
                peleaEnPreparacion={datosTv?.peleaEnPreparacion}
                ultimaPelea={ultimaPelea}
                cargandoInicial={cargandoInicial}
              />
            )}
          </div>
        </main>
      </div>
    </>
  );
}
