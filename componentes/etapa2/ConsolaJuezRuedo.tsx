"use client";

import React, { useEffect, useLayoutEffect, useRef, useState } from "react";

const useEfectoLayoutSeguro =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;
import { GalloCombate, PeleaCombate } from "@/types/gallera";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import {
  IconoAlerta,
  IconoBalanza,
  IconoCandado,
  IconoCheck,
  IconoCruz,
  IconoEspadas,
  IconoPausa,
  IconoPlay,
  IconoReloj,
} from "../comunes/Iconos";

export interface AnclaReloj {
  peleaId: number;
  estado: PeleaCombate["estado"];
  versionRegistro?: number;
  fechaInicioReloj?: string;
  duracionBase: number;
  marcaMs: number;
}

interface PropiedadesConsolaJuez {
  pelea: PeleaCombate | null;
  anclaReloj?: AnclaReloj | null;
  tiempoLimiteSegundos: number;
  duracionVentanaApuestasSegundos?: number;
  soloLectura?: boolean;
  siguientePeleaPendiente?: PeleaCombate | null;
  alSeleccionarPelea?: (pelea: PeleaCombate) => void;
  alRecargarLista?: () => Promise<void>;
  alActualizarReloj: (
    id: number,
    nuevoEstado: string,
    segundos: number,
    versionRegistro?: number
  ) => Promise<PeleaCombate>;
  alConfigurarTiempo: (
    id: number,
    datos: {
      sinLimiteTiempo: boolean;
      minutosLimite?: number;
      versionRegistro?: number;
    }
  ) => Promise<PeleaCombate>;
  alIniciarCierreApuestas?: (id: number) => Promise<PeleaCombate>;
  alRegistrarDictamen: (
    id: number,
    datos: {
      resultado: string;
      galloGanadorId?: number;
      duracionSegundos: number;
      motivoFin: string;
      notasJuez?: string;
      versionRegistro?: number;
    }
  ) => Promise<void>;
}

type ConfirmacionPendiente =
  | {
      tipo: "Victoria";
      esquina: "Roja" | "Azul";
      motivo: "Nocaut" | "Abandono";
      previoAlInicio: boolean;
      notaOpcional: string;
    }
  | {
      tipo: "Tablas";
    };

const ETIQUETAS_MOTIVO_FIN: Record<string, string> = {
  Pendiente: "Pendiente",
  LimiteTiempo: "Límite de tiempo",
  Nocaut: "Nocaut",
  Abandono: "Abandono / Huida",
  Descalificacion: "Descalificación reglamentaria",
  PactoFinalizado: "Pacto finalizado",
};

const OPCIONES_MINUTOS_RELOJ = [3, 5, 6, 8, 10, 12, 15, 20, 25, 30, 45, 60];

const MOTIVOS_DESCALIFICACION_RAPIDOS = [
  "No presentación en ruedo (W.O.)",
  "Huida antes del careo",
  "Alteración reglamentaria de espuela",
  "Sustancia extraña detectada",
  "Intervención indebida de manejador",
];

function formatearTiempoMmSs(totalSegundos: number): string {
  const limpio = Math.max(0, Math.floor(totalSegundos));
  const minutos = Math.floor(limpio / 60);
  const segundos = limpio % 60;
  return `${String(minutos).padStart(2, "0")}:${String(segundos).padStart(2, "0")}`;
}

function formatearSolesPeru(monto: number): string {
  return `S/ ${new Intl.NumberFormat("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(monto)}`;
}

function formatearPesoGramos(peso?: number): string {
  if (typeof peso !== "number" || Number.isNaN(peso)) return "Sin peso";
  return `${new Intl.NumberFormat("es-PE", { maximumFractionDigits: 2 }).format(peso)} g`;
}

function formatearFechaHoraLima(fechaIso?: string): string | null {
  if (!fechaIso) return null;
  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) return null;
  return new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).format(fecha);
}

interface PropiedadesFichaEsquina {
  esquina: "Roja" | "Azul";
  gallo?: GalloCombate;
  esGanador: boolean;
}

function FichaVerificacionEsquina({
  esquina,
  gallo,
  esGanador,
}: PropiedadesFichaEsquina) {
  const esRoja = esquina === "Roja";
  const nombreGalpon =
    gallo?.galpon?.nombreGalpon || (esRoja ? "Esquina Roja" : "Esquina Azul");
  const nombreDuenio = gallo?.galpon?.nombreDuenio || "Dueño no registrado";

  return (
    <div
      className={`cj-ficha-esquina relative overflow-hidden flex flex-col justify-between ${
        esRoja
          ? "ruedo-esquina-roja bg-red-950/25"
          : "ruedo-esquina-azul bg-blue-950/25"
      } ${esGanador ? "ring-1 ring-inset ring-emerald-400/80" : ""}`}
    >
      <div
        className="absolute inset-x-0 top-0 h-1"
        style={{ backgroundColor: esRoja ? "#dc2626" : "#2563eb" }}
        aria-hidden="true"
      />

      <div className="flex items-start justify-between gap-2 pt-0.5 min-w-0">
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-1.5 min-w-0">
            <span
              className={`cj-esquina-etiqueta font-bold uppercase tracking-wider truncate ${
                esRoja ? "text-red-400" : "text-blue-400"
              }`}
            >
              <span className="cj-solo-amplio">Esquina </span>
              {esquina}
            </span>
            {esGanador && (
              <span className="inline-flex items-center gap-0.5 text-[10px] font-bold uppercase text-emerald-400 shrink-0">
                <IconoCheck className="w-3 h-3" />
                <span className="cj-solo-amplio">Ganador</span>
              </span>
            )}
          </div>
          <h3
            className="cj-esquina-titulo font-extrabold text-white truncate leading-tight"
            title={nombreGalpon}
          >
            {nombreGalpon}
          </h3>
          <p
            className="cj-esquina-duenio text-zinc-400 truncate leading-tight"
            title={nombreDuenio}
          >
            {nombreDuenio}
          </p>
        </div>

        <span
          className={`cj-anillo-badge shrink-0 rounded-md font-mono font-bold border tabular-nums ${
            esRoja
              ? "ruedo-badge-anillo-roja bg-red-950/60 border-red-800/60 text-red-200"
              : "ruedo-badge-anillo-azul bg-blue-950/60 border-blue-800/60 text-blue-200"
          }`}
        >
          #{gallo?.numeroAnillo || "S/N"}
        </span>
      </div>

      <dl className="cj-ficha-datos border-t border-white/10">
        <div className="flex items-center justify-between gap-1.5 min-w-0">
          <dt className="text-zinc-500">Peso</dt>
          <dd className="font-bold text-zinc-100 tabular-nums truncate">
            {formatearPesoGramos(gallo?.pesoGramos)}
          </dd>
        </div>
        <div className="flex items-center justify-between gap-1.5 min-w-0">
          <dt className="text-zinc-500">Cas.</dt>
          <dd className="font-bold text-zinc-100 truncate">
            {gallo?.casillaJaula || "N/A"}
          </dd>
        </div>
        <div className="cj-dato-extra flex items-center justify-between gap-1.5 min-w-0">
          <dt className="text-zinc-500">Pluma</dt>
          <dd className="font-semibold text-zinc-200 truncate">
            {gallo?.colorPluma || "Sin dato"}
          </dd>
        </div>
        <div className="cj-dato-extra flex items-center justify-between gap-1.5 min-w-0">
          <dt className="text-zinc-500">Arma</dt>
          <dd className="font-semibold text-zinc-200 truncate">
            {gallo?.tipoArma || "Estándar"}
          </dd>
        </div>
      </dl>
    </div>
  );
}

export function ConsolaJuezRuedo({
  pelea,
  anclaReloj,
  tiempoLimiteSegundos,
  duracionVentanaApuestasSegundos = 300,
  soloLectura = false,
  siguientePeleaPendiente = null,
  alSeleccionarPelea,
  alRecargarLista,
  alActualizarReloj,
  alConfigurarTiempo,
  alIniciarCierreApuestas,
  alRegistrarDictamen,
}: PropiedadesConsolaJuez) {
  const raizRef = useRef<HTMLDivElement | null>(null);

  const [modalDescalificar, setModalDescalificar] = useState(false);
  const [esquinaDescalificada, setEsquinaDescalificada] = useState<
    "Roja" | "Azul" | "Doble"
  >("Roja");
  const [motivoDescalificacion, setMotivoDescalificacion] = useState("");
  const [confirmacionPendiente, setConfirmacionPendiente] =
    useState<ConfirmacionPendiente | null>(null);
  const [guardandoFallo, setGuardandoFallo] = useState(false);
  const [guardandoReloj, setGuardandoReloj] = useState(false);
  const [guardandoTiempo, setGuardandoTiempo] = useState(false);
  const [iniciandoCierreApuestas, setIniciandoCierreApuestas] = useState(false);
  const [errorReloj, setErrorReloj] = useState<string | null>(null);
  const [errorDictamen, setErrorDictamen] = useState<string | null>(null);
  const [marcaFallbackMs] = useState(() => Date.now());
  const [ahora, setAhora] = useState(() => Date.now());
  const [relojVentanaApuestas, setRelojVentanaApuestas] = useState<{
    firma: string;
    segundosTranscurridos: number;
  }>({ firma: "", segundosTranscurridos: 0 });

  const corriendo = pelea?.estado === "EnRuedo";
  const pausado = pelea?.estado === "Pausada";
  const sinIniciar = pelea?.estado === "Programada";

  // Lee automáticamente el espacio exacto permitido por el entorno y actualiza las variables de escala
  useEfectoLayoutSeguro(() => {
    const el = raizRef.current;
    if (!el || typeof window === "undefined") return;

    let midiendo = false;
    let rafId: number | null = null;
    let ultimoH = -1;
    let ultimoW = -1;

    const ajustarATamanoPermitido = () => {
      if (midiendo) return;
      midiendo = true;

      try {
        el.style.height = "0px";

        const elRect = el.getBoundingClientRect();
        const anchoReal = Math.max(280, Math.floor(elRect.width));

        let alturaEnContenedor = Number.POSITIVE_INFINITY;
        let extraBottomContenedor = 0;
        let extraBottomViewport = 0;
        let encontroContenedor = false;

        let nodo: HTMLElement | null = el.parentElement;
        while (nodo && nodo !== document.documentElement) {
          const estilo = window.getComputedStyle(nodo);
          const padBottom = parseFloat(estilo.paddingBottom) || 0;
          const borderBottom = parseFloat(estilo.borderBottomWidth) || 0;
          const marginBottom = parseFloat(estilo.marginBottom) || 0;

          if (!encontroContenedor) {
            const esScrollOClip =
              estilo.overflowY === "auto" ||
              estilo.overflowY === "scroll" ||
              estilo.overflowY === "hidden";
            const maxH = parseFloat(estilo.maxHeight);
            const tieneAlturaFija = nodo.clientHeight > 220;
            const tieneMaxAltura = !Number.isNaN(maxH) && maxH > 220;

            if (esScrollOClip && (tieneAlturaFija || tieneMaxAltura)) {
              const rectNodo = nodo.getBoundingClientRect();
              const borderTop = parseFloat(estilo.borderTopWidth) || 0;
              const altoInterior = tieneAlturaFija
                ? nodo.clientHeight
                : maxH - borderTop - borderBottom;
              const offsetTop =
                elRect.top - (rectNodo.top + borderTop) + nodo.scrollTop;
              alturaEnContenedor =
                altoInterior - offsetTop - padBottom - extraBottomContenedor;
              encontroContenedor = true;
            } else {
              extraBottomContenedor += padBottom + borderBottom + marginBottom;
            }
          }

          extraBottomViewport += padBottom + borderBottom + marginBottom;
          nodo = nodo.parentElement;
        }

        const alturaEnViewport =
          window.innerHeight - elRect.top - extraBottomViewport;

        const disponible = Math.floor(
          Math.min(alturaEnContenedor, alturaEnViewport) - 6
        );

        const modoScrollEmergencia = disponible < 340;
        const altoEfectivo = modoScrollEmergencia ? 440 : disponible;

        el.style.height = modoScrollEmergencia ? "auto" : `${disponible}px`;
        el.style.overflowY = modoScrollEmergencia ? "auto" : "hidden";

        if (
          Math.abs(altoEfectivo - ultimoH) >= 1 ||
          Math.abs(anchoReal - ultimoW) >= 1
        ) {
          ultimoH = altoEfectivo;
          ultimoW = anchoReal;
          el.style.setProperty("--cj-h", `${altoEfectivo}px`);
          el.style.setProperty("--cj-w", `${anchoReal}px`);
          el.dataset.compactoH = altoEfectivo < 530 ? "1" : "0";
          el.dataset.muyBajo = altoEfectivo < 440 ? "1" : "0";
          el.dataset.compactoW = anchoReal < 640 ? "1" : "0";
        }
      } finally {
        midiendo = false;
      }
    };

    const programarAjuste = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(ajustarATamanoPermitido);
    };

    ajustarATamanoPermitido();
    programarAjuste();

    let observador: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observador = new ResizeObserver((entradas) => {
        if (midiendo) return;
        for (const entrada of entradas) {
          if (entrada.target !== el) {
            programarAjuste();
            break;
          }
        }
      });
      if (el.parentElement) observador.observe(el.parentElement);
      observador.observe(document.documentElement);
    }

    window.addEventListener("resize", programarAjuste);
    window.addEventListener("orientationchange", programarAjuste);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observador?.disconnect();
      window.removeEventListener("resize", programarAjuste);
      window.removeEventListener("orientationchange", programarAjuste);
    };
  }, [pelea?.id]);

  const [idPeleaPrevia, setIdPeleaPrevia] = useState(pelea?.id);
  if (pelea?.id !== idPeleaPrevia) {
    setIdPeleaPrevia(pelea?.id);
    setConfirmacionPendiente(null);
    setErrorReloj(null);
    setErrorDictamen(null);
    setModalDescalificar(false);
    setMotivoDescalificacion("");
  }

  const ventanaApuestas = pelea?.ventanaApuestas ?? null;
  const enCuentaRegresivaApuestas =
    Boolean(ventanaApuestas) &&
    (ventanaApuestas?.estado === "CuentaRegresivaCierre" ||
      (ventanaApuestas?.estado === "Abierta" &&
        Boolean(ventanaApuestas?.fechaFinProgramadaUtc))) &&
    (ventanaApuestas?.segundosRestantes ?? 0) > 0;

  const firmaVentanaApuestas = `${ventanaApuestas?.id ?? 0}:${
    ventanaApuestas?.peleaId ?? pelea?.id ?? 0
  }:${ventanaApuestas?.estado ?? ""}:${ventanaApuestas?.segundosRestantes ?? 0}:${
    ventanaApuestas?.fechaFinProgramadaUtc ?? ""
  }`;
  const segundosBaseVentanaApuestas = enCuentaRegresivaApuestas
    ? Math.max(0, ventanaApuestas?.segundosRestantes ?? 0)
    : 0;

  useEffect(() => {
    if (!corriendo) return;
    const intervalo = setInterval(() => {
      setAhora(Date.now());
    }, 250);
    return () => clearInterval(intervalo);
  }, [corriendo]);

  useEffect(() => {
    if (!enCuentaRegresivaApuestas || segundosBaseVentanaApuestas <= 0) return;
    const inicioMs = Date.now();
    const intervalo = setInterval(() => {
      const transcurridos = Math.max(
        0,
        Math.floor((Date.now() - inicioMs) / 1000)
      );
      setRelojVentanaApuestas((prev) =>
        prev.firma === firmaVentanaApuestas &&
        prev.segundosTranscurridos === transcurridos
          ? prev
          : { firma: firmaVentanaApuestas, segundosTranscurridos: transcurridos }
      );
    }, 250);
    return () => clearInterval(intervalo);
  }, [
    enCuentaRegresivaApuestas,
    segundosBaseVentanaApuestas,
    firmaVentanaApuestas,
  ]);

  useEffect(() => {
    if (!modalDescalificar) return;
    const manejarTecla = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !guardandoFallo) {
        setModalDescalificar(false);
      }
    };
    document.addEventListener("keydown", manejarTecla);
    return () => document.removeEventListener("keydown", manejarTecla);
  }, [modalDescalificar, guardandoFallo]);

  const mensajeErrorConsola =
    errorReloj || (errorDictamen && !modalDescalificar ? errorDictamen : null);

  useSincronizarMensajeCabecera(
    "consola-juez-error",
    mensajeErrorConsola
      ? {
          tipo: "error",
          texto: mensajeErrorConsola,
          alCerrar: () => {
            setErrorReloj(null);
            setErrorDictamen(null);
          },
        }
      : null
  );

  if (!pelea) {
    return (
      <div
        ref={raizRef}
        className="ruedo-tarjeta bg-zinc-900 border border-zinc-800 rounded-2xl p-6 text-center text-zinc-400 flex flex-col items-center justify-center gap-3 overflow-hidden box-border"
      >
        <IconoReloj className="w-12 h-12 opacity-50 text-amber-400" />
        <p className="text-base sm:text-lg font-bold text-zinc-100">
          No hay combates cargados en la lista del ruedo
        </p>
        <p className="text-xs sm:text-sm max-w-md">
          Esperando que Mesa de Cotejo o Administración programen los combates de la jornada.
        </p>
        {alRecargarLista && (
          <button
            type="button"
            onClick={() => void alRecargarLista()}
            className="px-4 py-2 rounded-lg bg-zinc-800 hover:bg-zinc-700 border border-zinc-700 text-xs sm:text-sm font-semibold text-zinc-200 transition cursor-pointer"
          >
            Actualizar programa de combates
          </button>
        )}
      </div>
    );
  }

  const rojo = pelea.galloRojo;
  const azul = pelea.galloAzul;
  const galponRoja = rojo?.galpon?.nombreGalpon || "Esquina Roja";
  const galponAzul = azul?.galpon?.nombreGalpon || "Esquina Azul";
  const finalizada =
    pelea.estado === "Finalizada" || pelea.estado === "Descalificada";
  const esPactadaLibre = pelea.tipoPelea === "PactadaLibre";

  const esModoLibre = Boolean(pelea.sinLimiteTiempo);
  const tiempoLimiteEfectivoSegundos =
    pelea.tiempoLimitePersonalizadoSegundos &&
    pelea.tiempoLimitePersonalizadoSegundos >= 60
      ? pelea.tiempoLimitePersonalizadoSegundos
      : tiempoLimiteSegundos;
  const minutosSeleccionados = Math.max(
    1,
    Math.round(tiempoLimiteEfectivoSegundos / 60)
  );
  const opcionesMinutos = OPCIONES_MINUTOS_RELOJ.includes(minutosSeleccionados)
    ? OPCIONES_MINUTOS_RELOJ
    : [...OPCIONES_MINUTOS_RELOJ, minutosSeleccionados].sort((a, b) => a - b);

  const baseSegundos =
    anclaReloj && anclaReloj.peleaId === pelea.id
      ? anclaReloj.duracionBase
      : pelea.duracionSegundos || 0;
  const marcaBaseMs =
    anclaReloj && anclaReloj.peleaId === pelea.id
      ? anclaReloj.marcaMs
      : marcaFallbackMs;
  const incrementoActivo = corriendo
    ? Math.max(0, Math.floor((ahora - marcaBaseMs) / 1000))
    : 0;

  const segundosEfectivos = finalizada
    ? pelea.duracionSegundos || 0
    : esModoLibre
      ? Math.min(7200, baseSegundos + incrementoActivo)
      : Math.min(tiempoLimiteEfectivoSegundos, baseSegundos + incrementoActivo);
  const tiempoFormateado = formatearTiempoMmSs(segundosEfectivos);
  const tiempoRestante = esModoLibre
    ? null
    : Math.max(0, tiempoLimiteEfectivoSegundos - segundosEfectivos);
  const limiteCumplido = !esModoLibre && tiempoRestante === 0;
  const tiempoRestanteFormateado =
    tiempoRestante === null ? null : formatearTiempoMmSs(tiempoRestante);
  const progresoTiempo = esModoLibre
    ? corriendo
      ? 100
      : 0
    : tiempoLimiteEfectivoSegundos > 0
      ? Math.min(
          100,
          Math.max(0, (segundosEfectivos / tiempoLimiteEfectivoSegundos) * 100)
        )
      : 0;
  const bloqueoOperacion =
    soloLectura ||
    guardandoFallo ||
    guardandoReloj ||
    guardandoTiempo ||
    iniciandoCierreApuestas;
  const bloqueoTiempo = bloqueoOperacion || finalizada;

  const segundosTranscurridosApuestas =
    relojVentanaApuestas.firma === firmaVentanaApuestas
      ? relojVentanaApuestas.segundosTranscurridos
      : 0;
  const segundosRestantesApuestas = Math.max(
    0,
    segundosBaseVentanaApuestas - segundosTranscurridosApuestas
  );
  const cuentaRegresivaActiva =
    enCuentaRegresivaApuestas && segundosRestantesApuestas > 0;
  const apuestasCerradas =
    ventanaApuestas?.estado === "CerradaPorTiempo" ||
    ventanaApuestas?.estado === "CerradaManual" ||
    ventanaApuestas?.estado === "CerradaPorInicioPelea" ||
    (enCuentaRegresivaApuestas && segundosRestantesApuestas === 0);
  const minutosAvisoCierre = Math.max(
    1,
    Math.round((duracionVentanaApuestasSegundos || 300) / 60)
  );

  const dispararCierreApuestas = async () => {
    if (!alIniciarCierreApuestas || bloqueoOperacion || finalizada) return;
    setIniciandoCierreApuestas(true);
    setErrorReloj(null);
    try {
      await alIniciarCierreApuestas(pelea.id);
      setAhora(Date.now());
    } catch (err: unknown) {
      setErrorReloj(
        err instanceof Error
          ? err.message
          : "No se pudo iniciar la cuenta regresiva de cierre de apuestas."
      );
    } finally {
      setIniciandoCierreApuestas(false);
    }
  };

  const configurarTiempoCombate = async (datos: {
    sinLimiteTiempo: boolean;
    minutosLimite?: number;
  }) => {
    if (bloqueoTiempo) return;
    setGuardandoTiempo(true);
    setErrorReloj(null);
    setConfirmacionPendiente(null);
    try {
      await alConfigurarTiempo(pelea.id, {
        ...datos,
        versionRegistro: pelea.versionRegistro,
      });
      setAhora(Date.now());
    } catch (err: unknown) {
      setErrorReloj(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar la modalidad de tiempo del combate."
      );
    } finally {
      setGuardandoTiempo(false);
    }
  };

  const abrirModalDescalificacion = () => {
    setErrorDictamen(null);
    setConfirmacionPendiente(null);
    setEsquinaDescalificada("Roja");
    setMotivoDescalificacion("");
    setModalDescalificar(true);
  };

  const iniciarReloj = async () => {
    if (soloLectura) return;
    setGuardandoReloj(true);
    setErrorReloj(null);
    setConfirmacionPendiente(null);
    try {
      await alActualizarReloj(
        pelea.id,
        "EnRuedo",
        segundosEfectivos,
        pelea.versionRegistro
      );
      setAhora(Date.now());
    } catch (err: unknown) {
      setErrorReloj(
        err instanceof Error ? err.message : "No se pudo iniciar el reloj."
      );
    } finally {
      setGuardandoReloj(false);
    }
  };

  const pausarReloj = async () => {
    if (soloLectura) return;
    setGuardandoReloj(true);
    setErrorReloj(null);
    try {
      await alActualizarReloj(
        pelea.id,
        "Pausada",
        segundosEfectivos,
        pelea.versionRegistro
      );
      setAhora(Date.now());
    } catch (err: unknown) {
      setErrorReloj(
        err instanceof Error ? err.message : "No se pudo pausar el reloj."
      );
    } finally {
      setGuardandoReloj(false);
    }
  };

  const ejecutarDictamenConfirmado = async () => {
    if (!confirmacionPendiente || soloLectura) return;
    setGuardandoFallo(true);
    setErrorDictamen(null);

    try {
      if (confirmacionPendiente.tipo === "Tablas") {
        const nota = esPactadaLibre
          ? "Desafío Libre Extra-Torneo: Empate oficial al límite reglamentario."
          : "Combate Oficial: Empate en tablas al límite reglamentario.";

        await alRegistrarDictamen(pelea.id, {
          resultado: "Tablas",
          duracionSegundos: segundosEfectivos,
          motivoFin: "LimiteTiempo",
          notasJuez: nota,
          versionRegistro: pelea.versionRegistro,
        });
      } else {
        const { esquina, motivo, notaOpcional, previoAlInicio } =
          confirmacionPendiente;
        const resultado = esquina === "Roja" ? "VictoriaRoja" : "VictoriaAzul";
        const galloGanadorId =
          esquina === "Roja" ? pelea.galloRojoId : pelea.galloAzulId;
        const notaLimpia = notaOpcional.trim();
        const prefijo = esPactadaLibre
          ? "Desafío Libre Extra-Torneo"
          : "Combate Oficial";
        const detalleTiempo = previoAlInicio
          ? " previo al inicio del reloj"
          : "";
        const notaFinal = notaLimpia
          ? `${prefijo}: ${motivo}${detalleTiempo}. ${notaLimpia}`
          : `${prefijo}: Fallo emitido en ruedo por ${motivo}${detalleTiempo}.`;

        await alRegistrarDictamen(pelea.id, {
          resultado,
          galloGanadorId,
          duracionSegundos: segundosEfectivos,
          motivoFin: motivo,
          notasJuez: notaFinal,
          versionRegistro: pelea.versionRegistro,
        });
      }
      setConfirmacionPendiente(null);
    } catch (err: unknown) {
      setErrorDictamen(
        err instanceof Error ? err.message : "No se pudo registrar el dictamen."
      );
    } finally {
      setGuardandoFallo(false);
    }
  };

  const confirmarDescalificacion = async () => {
    if (soloLectura) return;
    const motivoLimpio = motivoDescalificacion.trim();
    if (!motivoLimpio) {
      setErrorDictamen(
        "Ingrese o seleccione el motivo reglamentario de la descalificación."
      );
      return;
    }

    setGuardandoFallo(true);
    setErrorDictamen(null);
    try {
      let resultado = "DobleDescalificacion";
      let ganadorId: number | undefined;

      if (esquinaDescalificada === "Roja") {
        resultado = "DescalificacionRoja";
        ganadorId = pelea.galloAzulId;
      } else if (esquinaDescalificada === "Azul") {
        resultado = "DescalificacionAzul";
        ganadorId = pelea.galloRojoId;
      }

      await alRegistrarDictamen(pelea.id, {
        resultado,
        galloGanadorId: ganadorId,
        duracionSegundos: segundosEfectivos,
        motivoFin: "Descalificacion",
        notasJuez: `Descalificación aplicada: ${motivoLimpio}`,
        versionRegistro: pelea.versionRegistro,
      });

      setModalDescalificar(false);
      setMotivoDescalificacion("");
    } catch (err: unknown) {
      setErrorDictamen(
        err instanceof Error
          ? err.message
          : "No se pudo registrar la descalificación."
      );
    } finally {
      setGuardandoFallo(false);
    }
  };

  const estadoVisualTexto = finalizada
    ? `Cerrado · ${tiempoFormateado}`
    : limiteCumplido
      ? "Límite cumplido"
      : corriendo
        ? "En ruedo"
        : pausado
          ? "Pausa técnica"
          : "Listo para suelta";

  const ganadorRoja =
    pelea.resultado === "VictoriaRoja" ||
    pelea.resultado === "DescalificacionAzul";
  const ganadorAzul =
    pelea.resultado === "VictoriaAzul" ||
    pelea.resultado === "DescalificacionRoja";
  const fechaDictamenFormateada = formatearFechaHoraLima(
    pelea.fechaDictamen || pelea.fechaFinalizacion
  );
  const motivoLegible =
    ETIQUETAS_MOTIVO_FIN[pelea.motivoFin] || pelea.motivoFin;

  const colorBarraProgreso = limiteCumplido
    ? "#ef4444"
    : esModoLibre && corriendo
      ? "#a855f7"
      : corriendo
        ? "#fbbf24"
        : pausado
          ? "#f59e0b"
          : "#71717a";

  return (
    <div
      ref={raizRef}
      className="cj-boceto-raiz ruedo-tarjeta bg-zinc-900 border border-zinc-800 rounded-2xl shadow-xl"
    >
      <style>{`
        .cj-boceto-raiz {
          --cj-h: 620px;
          --cj-w: 1100px;
          display: flex;
          flex-direction: column;
          gap: clamp(6px, calc(var(--cj-h) * 0.015), 16px);
          width: 100%;
          min-height: 0;
          padding: clamp(6px, calc(var(--cj-h) * 0.016), 18px) clamp(8px, calc(var(--cj-w) * 0.015), 22px);
          overflow: hidden;
          box-sizing: border-box;
        }
        .cj-solo-amplio {
          display: inline;
        }
        .cj-solo-corto {
          display: none;
        }
        .cj-bloque-superior {
          display: flex;
          flex-direction: column;
          align-items: center;
          flex-shrink: 0;
          width: 100%;
        }
        .cj-duelo-superior {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          width: 100%;
          max-width: min(1040px, calc(var(--cj-w) * 0.88));
          border-radius: 0.85rem;
          overflow: hidden;
          border: 1px solid rgba(255, 255, 255, 0.16);
        }
        .cj-duelo-divisor {
          border-left: 1px solid rgba(255, 255, 255, 0.16);
          min-width: 0;
        }
        .cj-ficha-esquina {
          padding: clamp(6px, calc(var(--cj-h) * 0.014), 16px) clamp(8px, calc(var(--cj-w) * 0.014), 20px);
          gap: clamp(4px, calc(var(--cj-h) * 0.01), 10px);
          height: 100%;
          min-width: 0;
        }
        .cj-esquina-etiqueta {
          font-size: clamp(9px, calc(var(--cj-h) * 0.015), 12px);
        }
        .cj-esquina-titulo {
          font-size: clamp(13px, min(calc(var(--cj-h) * 0.028), calc(var(--cj-w) * 0.026)), 22px);
          margin-top: 1px;
        }
        .cj-esquina-duenio {
          font-size: clamp(10px, calc(var(--cj-h) * 0.018), 13px);
          margin-top: 1px;
        }
        .cj-anillo-badge {
          font-size: clamp(10px, calc(var(--cj-h) * 0.016), 12px);
          padding: clamp(2px, calc(var(--cj-h) * 0.004), 4px) clamp(6px, calc(var(--cj-w) * 0.008), 10px);
        }
        .cj-ficha-datos {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: clamp(2px, calc(var(--cj-h) * 0.005), 5px) clamp(8px, calc(var(--cj-w) * 0.015), 18px);
          padding-top: clamp(4px, calc(var(--cj-h) * 0.009), 9px);
          font-size: clamp(10px, calc(var(--cj-h) * 0.0175), 13px);
          margin: 0;
        }
        .cj-dato-extra {
          display: flex;
        }
        .cj-proxima-pelea {
          width: min(620px, calc(var(--cj-w) * 0.56));
          min-width: min(260px, 86%);
          margin-top: -1px;
          border-radius: 0 0 0.8rem 0.8rem;
          border: 1px solid rgba(255, 255, 255, 0.16);
          padding: clamp(4px, calc(var(--cj-h) * 0.01), 10px) 14px;
          display: flex;
          align-items: center;
          justify-content: center;
        }
        .cj-proxima-texto {
          font-size: clamp(12px, calc(var(--cj-h) * 0.022), 16px);
          line-height: 1.2;
        }

        /* Panel inferior con grilla estricta: cabecera | reloj flexible | 3 cajas */
        .cj-panel-inferior {
          position: relative;
          display: grid;
          grid-template-rows: auto minmax(0, 1fr) auto;
          gap: clamp(6px, calc(var(--cj-h) * 0.015), 14px);
          flex: 1 1 0%;
          min-height: 0;
          width: 100%;
          border-radius: 1rem;
          border: 1.5px solid rgba(59, 130, 246, 0.5);
          padding: clamp(8px, calc(var(--cj-h) * 0.018), 18px) clamp(8px, calc(var(--cj-w) * 0.016), 22px);
          overflow: hidden;
          box-sizing: border-box;
        }
        .cj-reloj-fila {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: clamp(5px, calc(var(--cj-h) * 0.016), 14px);
          min-height: 0;
          overflow: hidden;
        }
        .cj-reloj-meta {
          flex-shrink: 0;
          font-size: clamp(10px, calc(var(--cj-h) * 0.019), 14px);
          line-height: 1.1;
        }
        .cj-reloj-digitos {
          flex-shrink: 0;
          font-size: clamp(28px, min(calc(var(--cj-h) * 0.115), calc(var(--cj-w) * 0.14)), 92px);
          line-height: 0.94;
          font-weight: 900;
          letter-spacing: -0.03em;
        }
        .cj-reloj-barra {
          flex-shrink: 0;
          width: 100%;
          max-width: min(560px, 88%);
          height: clamp(5px, calc(var(--cj-h) * 0.01), 9px);
          background-color: rgba(255, 255, 255, 0.14);
        }
        .cj-reloj-accion {
          flex-shrink: 0;
          width: 100%;
          max-width: min(440px, 88%);
        }
        .cj-btn-reloj {
          height: clamp(32px, calc(var(--cj-h) * 0.068), 54px);
          font-size: clamp(12px, min(calc(var(--cj-h) * 0.022), calc(var(--cj-w) * 0.024)), 16px);
        }
        .cj-dictamen-zona {
          position: relative;
          min-width: 0;
          width: 100%;
        }
        .cj-dictamen-grid {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: clamp(6px, calc(var(--cj-w) * 0.012), 16px);
          width: 100%;
        }
        .cj-caja-dictamen {
          padding: clamp(6px, calc(var(--cj-h) * 0.015), 14px) clamp(6px, calc(var(--cj-w) * 0.011), 15px);
          gap: clamp(5px, calc(var(--cj-h) * 0.012), 10px);
          min-width: 0;
        }
        .cj-caja-titulo {
          font-size: clamp(9px, calc(var(--cj-h) * 0.016), 12px);
          line-height: 1.1;
        }
        .cj-btn-principal {
          height: clamp(30px, calc(var(--cj-h) * 0.064), 52px);
          padding-inline: 8px;
          font-size: clamp(10px, min(calc(var(--cj-h) * 0.019), calc(var(--cj-w) * 0.015)), 14px);
          line-height: 1.1;
        }
        .cj-btn-secundario {
          height: clamp(26px, calc(var(--cj-h) * 0.053), 44px);
          padding-inline: 6px;
          font-size: clamp(9.5px, min(calc(var(--cj-h) * 0.017), calc(var(--cj-w) * 0.0135)), 13px);
          line-height: 1.1;
        }
        .cj-alerta-flotante {
          position: absolute;
          left: 12px;
          right: 12px;
          top: clamp(42px, calc(var(--cj-h) * 0.08), 58px);
          z-index: 20;
          margin: 0 auto;
          max-width: 520px;
        }
        .cj-confirmacion-overlay {
          position: absolute;
          left: 0;
          right: 0;
          bottom: 0;
          z-index: 25;
          display: flex;
          flex-direction: row;
          align-items: center;
          justify-content: space-between;
          gap: 0.75rem;
          border-radius: 0.9rem;
          padding: 0.8rem 1rem;
          max-height: 100%;
          overflow-y: auto;
          backdrop-filter: blur(8px);
        }

        /* Adaptación automática cuando el alto permitido es compacto */
        .cj-boceto-raiz[data-compacto-h="1"] .cj-esquina-duenio {
          display: none;
        }
        .cj-boceto-raiz[data-muy-bajo="1"] .cj-dato-extra {
          display: none;
        }

        /* Adaptación automática cuando el ancho permitido es angosto (móvil / split-screen) */
        .cj-boceto-raiz[data-compacto-w="1"] .cj-solo-amplio {
          display: none;
        }
        .cj-boceto-raiz[data-compacto-w="1"] .cj-solo-corto {
          display: inline;
        }
        .cj-boceto-raiz[data-compacto-w="1"] .cj-duelo-superior {
          max-width: 100%;
        }
        .cj-boceto-raiz[data-compacto-w="1"] .cj-proxima-pelea {
          width: 86%;
        }
        .cj-boceto-raiz[data-compacto-w="1"] .cj-esquina-duenio,
        .cj-boceto-raiz[data-compacto-w="1"] .cj-dato-extra {
          display: none;
        }
        .cj-boceto-raiz[data-compacto-w="1"] .cj-ficha-datos {
          grid-template-columns: 1fr;
        }
        .cj-boceto-raiz[data-compacto-w="1"] .cj-confirmacion-overlay {
          flex-direction: column;
          align-items: stretch;
        }
      `}</style>

      {/* ZONA SUPERIOR: [ROJO | AZUL] + [NOMBRE VS NOMBRE] */}
      <section className="cj-bloque-superior" aria-label="Combate actual y próxima pelea">
        <div className="cj-duelo-superior bg-zinc-950/70">
          <FichaVerificacionEsquina
            esquina="Roja"
            gallo={rojo}
            esGanador={finalizada && ganadorRoja}
          />
          <div className="cj-duelo-divisor">
            <FichaVerificacionEsquina
              esquina="Azul"
              gallo={azul}
              esGanador={finalizada && ganadorAzul}
            />
          </div>
        </div>

        {/* Bloque de próxima pelea: ÚNICAMENTE Nombre vs Nombre */}
        <div className="cj-proxima-pelea ruedo-panel-interno bg-zinc-950">
          {siguientePeleaPendiente ? (
            <p className="cj-proxima-texto m-0 flex items-center justify-center gap-2 min-w-0 max-w-full font-extrabold">
              <span className="truncate text-red-300">
                {siguientePeleaPendiente.galloRojo?.galpon?.nombreGalpon || "Esquina Roja"}
              </span>
              <span className="shrink-0 text-xs font-black uppercase text-zinc-500">
                vs
              </span>
              <span className="truncate text-blue-300">
                {siguientePeleaPendiente.galloAzul?.galpon?.nombreGalpon || "Esquina Azul"}
              </span>
            </p>
          ) : (
            <p className="cj-proxima-texto m-0 text-zinc-500 font-semibold">—</p>
          )}
        </div>
      </section>

      {/* PANEL INFERIOR: CONTROL DE RELOJ + 3 BLOQUES DE DICTAMEN */}
      <section className="cj-panel-inferior ruedo-cronometro-caja bg-zinc-950/90">
        {/* Fila 1: Cabecera del combate */}
        <div className="flex items-center justify-between gap-2 pb-1.5 border-b border-zinc-800/90 min-w-0">
          <div className="min-w-0 flex items-center gap-2 overflow-hidden">
            <h2 className="text-sm sm:text-base font-extrabold text-white tracking-tight shrink-0">
              <span className="cj-solo-amplio">Combate </span>#{pelea.numeroPelea}
            </h2>
            <span
              className={`ruedo-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border truncate ${
                esPactadaLibre
                  ? "bg-purple-950/50 border-purple-700/50 text-purple-200"
                  : "bg-zinc-800/80 border-zinc-700/80 text-zinc-300"
              }`}
            >
              {esPactadaLibre && (
                <IconoEspadas className="w-3.5 h-3.5 text-purple-400 shrink-0" />
              )}
              <span className="truncate">
                {esPactadaLibre ? "Pactada libre" : "Oficial"}
              </span>
            </span>
            {pelea.montoApuestaPactadaSoles &&
              pelea.montoApuestaPactadaSoles > 0 && (
                <span className="cj-solo-amplio ruedo-chip px-2 py-0.5 rounded-md text-xs font-semibold bg-amber-950/40 border border-amber-700/40 text-amber-300 tabular-nums shrink-0">
                  {formatearSolesPeru(pelea.montoApuestaPactadaSoles)}
                </span>
              )}
            {pelea.diferenciaPesoGramos > 0 && (
              <span className="cj-solo-amplio ruedo-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-xs font-medium bg-zinc-800/70 border border-zinc-700/70 text-zinc-300 tabular-nums shrink-0">
                <IconoBalanza className="w-3.5 h-3.5 text-amber-400" />
                <span>Dif. {formatearPesoGramos(pelea.diferenciaPesoGramos)}</span>
              </span>
            )}
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2 shrink-0 flex-wrap justify-end">
            {/* Opción 1: Elegir tiempo límite en minutos */}
            <div
              className={`ruedo-chip inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold border transition ${
                !esModoLibre
                  ? "bg-amber-500/20 border-amber-500/60 text-amber-200"
                  : "bg-zinc-800/80 border-zinc-700/80 text-zinc-400 hover:text-zinc-200"
              } ${bloqueoTiempo ? "opacity-65" : ""}`}
            >
              <button
                type="button"
                onClick={() =>
                  void configurarTiempoCombate({
                    sinLimiteTiempo: false,
                    minutosLimite: Math.max(
                      minutosSeleccionados,
                      Math.ceil(segundosEfectivos / 60) || 1
                    ),
                  })
                }
                disabled={bloqueoTiempo || !esModoLibre}
                aria-pressed={!esModoLibre}
                title="Establecer tiempo límite en minutos para este combate"
                className="inline-flex items-center gap-1 cursor-pointer disabled:cursor-default focus:outline-none"
              >
                <IconoReloj className="w-3.5 h-3.5 shrink-0 text-amber-400" />
                <span className="cj-solo-amplio">Tiempo</span>
              </button>
              <select
                aria-label="Elegir duración del combate en minutos"
                value={minutosSeleccionados}
                disabled={bloqueoTiempo}
                onChange={(e) => {
                  const valor = Number(e.target.value);
                  if (!Number.isNaN(valor) && valor >= 1) {
                    void configurarTiempoCombate({
                      sinLimiteTiempo: false,
                      minutosLimite: valor,
                    });
                  }
                }}
                className="bg-transparent text-inherit font-mono font-bold text-[11px] focus:outline-none cursor-pointer disabled:cursor-not-allowed pr-0.5"
              >
                {opcionesMinutos.map((min) => (
                  <option
                    key={min}
                    value={min}
                    disabled={min * 60 < segundosEfectivos}
                    className="bg-zinc-900 text-zinc-100"
                  >
                    {min} min
                  </option>
                ))}
              </select>
            </div>

            {/* Opción 2: Tiempo libre hasta que haya un ganador */}
            <button
              type="button"
              onClick={() =>
                void configurarTiempoCombate({ sinLimiteTiempo: true })
              }
              disabled={bloqueoTiempo || esModoLibre}
              aria-pressed={esModoLibre}
              title="Dejar libre sin límite de tiempo hasta que haya un ganador"
              className={`ruedo-chip inline-flex items-center gap-1 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border transition cursor-pointer disabled:cursor-not-allowed ${
                esModoLibre
                  ? "bg-purple-500/25 border-purple-400/70 text-purple-100"
                  : "bg-zinc-800/80 border-zinc-700/80 text-zinc-300 hover:bg-zinc-700/80 hover:text-white"
              } ${bloqueoTiempo && !esModoLibre ? "opacity-55" : ""}`}
            >
              <span className="cj-solo-amplio">Libre · Hasta ganador</span>
              <span className="cj-solo-corto">Libre</span>
            </button>

            {soloLectura && (
              <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-md text-[11px] font-semibold bg-zinc-800 border border-zinc-700 text-zinc-300">
                <IconoCandado className="w-3.5 h-3.5" />
                <span className="cj-solo-amplio">Solo lectura</span>
              </span>
            )}
            <div
              className={`ruedo-chip inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-md text-[11px] font-semibold border ${
                finalizada
                  ? "bg-emerald-950/50 border-emerald-700/50 text-emerald-300"
                  : limiteCumplido
                    ? "bg-red-950/50 border-red-700/50 text-red-300"
                    : corriendo
                      ? "bg-emerald-950/40 border-emerald-700/50 text-emerald-300"
                      : pausado
                        ? "bg-amber-950/40 border-amber-700/50 text-amber-300"
                        : "bg-zinc-800 border-zinc-700 text-zinc-200"
              }`}
            >
              {finalizada ? (
                <IconoCheck className="w-3.5 h-3.5 text-emerald-400" />
              ) : (
                <span
                  className={`w-2 h-2 rounded-full ${
                    corriendo
                      ? "bg-emerald-400 animate-pulse"
                      : pausado
                        ? "bg-amber-400"
                        : limiteCumplido
                          ? "bg-red-400"
                          : "bg-zinc-500"
                  }`}
                />
              )}
              <span>{estadoVisualTexto}</span>
            </div>
          </div>
        </div>

        {/* Fila 2: Cronómetro oficial centrado */}
        <div className="cj-reloj-fila">
          <div className="cj-reloj-meta flex flex-wrap items-center justify-center gap-3 uppercase font-bold tracking-wider text-zinc-400">
            <span className="inline-flex items-center gap-1.5">
              <IconoReloj className="w-4 h-4 text-amber-400" />
              <span>Reloj oficial</span>
            </span>
            <span className="font-mono text-zinc-400 tabular-nums">
              {esModoLibre ? (
                <strong className="text-purple-300">
                  Tiempo libre · Hasta ganador
                </strong>
              ) : (
                <>
                  {minutosSeleccionados}m · Rest.{" "}
                  <strong className="text-zinc-100">
                    {tiempoRestanteFormateado}
                  </strong>
                </>
              )}
            </span>
          </div>

          <div className="cj-reloj-digitos ruedo-reloj-digitos font-mono text-amber-400 select-none tabular-nums">
            {tiempoFormateado}
          </div>

          <div className="cj-reloj-barra rounded-full overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${progresoTiempo}%`,
                backgroundColor: colorBarraProgreso,
              }}
            />
          </div>

          {!finalizada ? (
            <div className="cj-reloj-accion space-y-1.5">
              {sinIniciar && cuentaRegresivaActiva && (
                <div
                  role="status"
                  className="flex items-center justify-between gap-2 rounded-xl border border-amber-500/60 bg-amber-950/50 px-3 py-1.5 text-xs font-bold text-amber-200"
                >
                  <span className="truncate">
                    Cierre de apuestas en curso · TV y Apuestas notificados
                  </span>
                  <span className="shrink-0 font-mono text-sm font-black tabular-nums text-amber-300">
                    {formatearTiempoMmSs(segundosRestantesApuestas)}
                  </span>
                </div>
              )}

              {sinIniciar && !cuentaRegresivaActiva && apuestasCerradas && (
                <div
                  role="status"
                  className="rounded-xl border border-emerald-500/45 bg-emerald-950/35 px-3 py-1 text-center text-[11px] font-bold text-emerald-300"
                >
                  Apuestas cerradas · Listo para iniciar suelta
                </div>
              )}

              {!corriendo ? (
                <div
                  className={
                    sinIniciar &&
                    !cuentaRegresivaActiva &&
                    !apuestasCerradas &&
                    alIniciarCierreApuestas
                      ? "grid grid-cols-1 sm:grid-cols-2 gap-2"
                      : ""
                  }
                >
                  {sinIniciar &&
                    !cuentaRegresivaActiva &&
                    !apuestasCerradas &&
                    alIniciarCierreApuestas && (
                      <button
                        type="button"
                        onClick={() => void dispararCierreApuestas()}
                        disabled={bloqueoOperacion}
                        title={`Notificar a TV, Apuestas y jueces que quedan ${minutosAvisoCierre} min para cerrar apuestas`}
                        className="cj-btn-reloj w-full px-4 rounded-xl border border-amber-400/70 bg-amber-500/15 hover:bg-amber-500/25 text-amber-200 font-extrabold uppercase tracking-wide active:scale-[0.99] transition flex items-center justify-center gap-1.5 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        <IconoReloj className="w-4 h-4 shrink-0 text-amber-300" />
                        <span className="truncate">
                          {iniciandoCierreApuestas
                            ? "Notificando..."
                            : `Avisar cierre (${minutosAvisoCierre}m)`}
                        </span>
                      </button>
                    )}

                  <button
                    type="button"
                    onClick={() => void iniciarReloj()}
                    disabled={
                      soloLectura ||
                      guardandoReloj ||
                      guardandoTiempo ||
                      iniciandoCierreApuestas ||
                      limiteCumplido
                    }
                    className="cj-btn-reloj w-full px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 font-extrabold uppercase tracking-wide active:scale-[0.99] transition flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
                  >
                    <IconoPlay className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                    <span className="truncate">
                      {guardandoReloj
                        ? "Sincronizando..."
                        : limiteCumplido
                          ? "Tiempo límite"
                          : pausado
                            ? "Reanudar reloj"
                            : cuentaRegresivaActiva
                              ? "Iniciar suelta ahora"
                              : "Iniciar suelta"}
                    </span>
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => void pausarReloj()}
                  disabled={soloLectura || guardandoReloj || guardandoTiempo}
                  className="cj-btn-reloj w-full px-5 rounded-xl bg-amber-500 hover:bg-amber-400 text-zinc-950 font-extrabold uppercase tracking-wide active:scale-[0.99] transition flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <IconoPausa className="w-4 h-4 sm:w-5 sm:h-5 shrink-0" />
                  <span className="truncate">
                    {guardandoReloj
                      ? "Guardando..."
                      : limiteCumplido
                        ? "Detener en límite"
                        : "Pausar reloj"}
                  </span>
                </button>
              )}
            </div>
          ) : (
            <div className="ruedo-panel-interno rounded-xl bg-zinc-900 border border-zinc-800 px-4 py-1.5 text-center text-xs text-zinc-400">
              Cronómetro bloqueado tras dictamen final
            </div>
          )}
        </div>

        {/* Fila 3: 3 cajas horizontales de dictamen */}
        <div className="cj-dictamen-zona">
          {!finalizada ? (
            <div className="cj-dictamen-grid">
              {/* Caja 1: Esquina Roja */}
              <div className="cj-caja-dictamen ruedo-esquina-roja bg-red-950/20 border border-red-900/55 rounded-2xl flex flex-col">
                <span className="cj-caja-titulo font-bold uppercase tracking-wider text-red-400 truncate">
                  Roja · {galponRoja}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setErrorDictamen(null);
                    setConfirmacionPendiente({
                      tipo: "Victoria",
                      esquina: "Roja",
                      motivo: "Nocaut",
                      previoAlInicio: false,
                      notaOpcional: "",
                    });
                  }}
                  disabled={bloqueoOperacion || sinIniciar}
                  className="cj-btn-principal rounded-xl bg-red-600 hover:bg-red-500 active:scale-[0.99] text-white font-extrabold uppercase tracking-wide transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 truncate"
                >
                  <span className="cj-solo-amplio">Victoria Roja (Nocaut)</span>
                  <span className="cj-solo-corto">Roja · KO</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorDictamen(null);
                    setConfirmacionPendiente({
                      tipo: "Victoria",
                      esquina: "Roja",
                      motivo: "Abandono",
                      previoAlInicio: sinIniciar && segundosEfectivos === 0,
                      notaOpcional: "",
                    });
                  }}
                  disabled={bloqueoOperacion}
                  className="cj-btn-secundario rounded-xl border border-red-800/55 bg-red-950/50 hover:bg-red-900/50 text-red-100 font-bold uppercase transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 truncate"
                >
                  <span className="cj-solo-amplio">
                    {sinIniciar
                      ? "Roja (Abandono previo)"
                      : "Victoria Roja (Abandono)"}
                  </span>
                  <span className="cj-solo-corto">Abandono</span>
                </button>
              </div>

              {/* Caja 2: Neutral / Sanción */}
              <div className="cj-caja-dictamen ruedo-panel-interno bg-zinc-900/80 border border-zinc-700/80 rounded-2xl flex flex-col justify-center">
                <span className="cj-caja-titulo font-bold uppercase tracking-wider text-zinc-400 text-center truncate">
                  <span className="cj-solo-amplio">Neutral / Sanción</span>
                  <span className="cj-solo-corto">Neutral</span>
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setErrorDictamen(null);
                    setConfirmacionPendiente({ tipo: "Tablas" });
                  }}
                  disabled={bloqueoOperacion || esModoLibre || !limiteCumplido}
                  title={
                    esModoLibre
                      ? "No disponible en modo tiempo libre (hasta ganador)"
                      : undefined
                  }
                  className="cj-btn-principal rounded-xl bg-zinc-700 hover:bg-zinc-600 active:scale-[0.99] text-white font-extrabold uppercase tracking-wide transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 truncate"
                >
                  <span className="cj-solo-amplio">
                    {esModoLibre
                      ? "Tablas (No aplica · Libre)"
                      : "Tablas (Límite tiempo)"}
                  </span>
                  <span className="cj-solo-corto">Tablas</span>
                </button>
                <button
                  type="button"
                  onClick={abrirModalDescalificacion}
                  disabled={bloqueoOperacion}
                  className="cj-btn-secundario rounded-xl border border-zinc-700/80 bg-zinc-950 hover:bg-zinc-800 text-zinc-200 font-bold uppercase flex items-center justify-center gap-1.5 transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 truncate"
                >
                  <IconoAlerta className="w-3.5 h-3.5 text-amber-400 shrink-0" />
                  <span className="cj-solo-amplio truncate">
                    Descalificación / W.O.
                  </span>
                  <span className="cj-solo-corto truncate">Descalif.</span>
                </button>
              </div>

              {/* Caja 3: Esquina Azul */}
              <div className="cj-caja-dictamen ruedo-esquina-azul bg-blue-950/20 border border-blue-900/55 rounded-2xl flex flex-col">
                <span className="cj-caja-titulo font-bold uppercase tracking-wider text-blue-400 truncate">
                  Azul · {galponAzul}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setErrorDictamen(null);
                    setConfirmacionPendiente({
                      tipo: "Victoria",
                      esquina: "Azul",
                      motivo: "Nocaut",
                      previoAlInicio: false,
                      notaOpcional: "",
                    });
                  }}
                  disabled={bloqueoOperacion || sinIniciar}
                  className="cj-btn-principal rounded-xl bg-blue-600 hover:bg-blue-500 active:scale-[0.99] text-white font-extrabold uppercase tracking-wide transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 truncate"
                >
                  <span className="cj-solo-amplio">Victoria Azul (Nocaut)</span>
                  <span className="cj-solo-corto">Azul · KO</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setErrorDictamen(null);
                    setConfirmacionPendiente({
                      tipo: "Victoria",
                      esquina: "Azul",
                      motivo: "Abandono",
                      previoAlInicio: sinIniciar && segundosEfectivos === 0,
                      notaOpcional: "",
                    });
                  }}
                  disabled={bloqueoOperacion}
                  className="cj-btn-secundario rounded-xl border border-blue-800/55 bg-blue-950/50 hover:bg-blue-900/50 text-blue-100 font-bold uppercase transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-40 truncate"
                >
                  <span className="cj-solo-amplio">
                    {sinIniciar
                      ? "Azul (Abandono previo)"
                      : "Victoria Azul (Abandono)"}
                  </span>
                  <span className="cj-solo-corto">Abandono</span>
                </button>
              </div>
            </div>
          ) : (
            /* Resumen del fallo registrado */
            <div className="ruedo-panel-interno p-3 rounded-2xl bg-zinc-900 border border-emerald-500/35 flex flex-wrap sm:flex-nowrap items-center justify-between gap-3">
              <div className="space-y-0.5 min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="ruedo-badge-dictamen px-2 py-0.5 rounded-md text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-300 border border-emerald-500/35">
                    Dictamen inapelable
                  </span>
                  <span className="text-xs text-zinc-400">
                    <strong className="text-amber-400 font-mono tabular-nums">
                      {tiempoFormateado}
                    </strong>{" "}
                    · <strong className="text-zinc-200">{motivoLegible}</strong>
                  </span>
                </div>

                <h3 className="text-sm font-bold text-white truncate">
                  {pelea.resultado === "VictoriaRoja"
                    ? `Victoria Roja (${galponRoja})`
                    : pelea.resultado === "VictoriaAzul"
                      ? `Victoria Azul (${galponAzul})`
                      : pelea.resultado === "Tablas"
                        ? "Tablas (Empate Oficial)"
                        : pelea.resultado === "DescalificacionRoja"
                          ? "Victoria Azul por Descalificación Roja"
                          : pelea.resultado === "DescalificacionAzul"
                            ? "Victoria Roja por Descalificación Azul"
                            : "Doble Descalificación Oficial"}
                </h3>

                {(pelea.nombreJuezDictamen ||
                  fechaDictamenFormateada ||
                  pelea.notasJuez) && (
                  <p className="cj-solo-amplio m-0 text-[11px] text-zinc-400 truncate">
                    {pelea.nombreJuezDictamen && (
                      <>
                        Juez:{" "}
                        <strong className="text-zinc-200">
                          {pelea.nombreJuezDictamen}
                        </strong>
                      </>
                    )}
                    {pelea.nombreJuezDictamen && fechaDictamenFormateada && " · "}
                    {fechaDictamenFormateada}
                    {pelea.notasJuez && (
                      <span className="italic">
                        {pelea.nombreJuezDictamen || fechaDictamenFormateada
                          ? " · "
                          : ""}
                        &quot;{pelea.notasJuez}&quot;
                      </span>
                    )}
                  </p>
                )}
              </div>

              {siguientePeleaPendiente && alSeleccionarPelea && (
                <button
                  type="button"
                  onClick={() => alSeleccionarPelea(siguientePeleaPendiente)}
                  className="shrink-0 h-9 px-4 rounded-xl bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold uppercase tracking-wide transition cursor-pointer"
                >
                  Siguiente (#{siguientePeleaPendiente.numeroPelea})
                </button>
              )}
            </div>
          )}
        </div>

        {/* Confirmación de 2 toques superpuesta sobre la base del panel inferior */}
        {confirmacionPendiente && !finalizada && (
          <div
            role="region"
            aria-label="Confirmación de dictamen"
            className="cj-confirmacion-overlay border-2 border-amber-500/80 bg-zinc-950/95 shadow-2xl"
          >
            <div className="flex flex-wrap items-center gap-2.5 flex-1 min-w-0">
              <p className="m-0 text-xs sm:text-sm font-bold text-white flex items-center gap-1.5">
                <IconoAlerta className="w-4 h-4 text-amber-400 shrink-0" />
                {confirmacionPendiente.tipo === "Tablas" ? (
                  <span>
                    Confirmar Tablas ·{" "}
                    <span className="font-mono text-amber-300 tabular-nums">
                      {tiempoFormateado}
                    </span>
                  </span>
                ) : (
                  <span>
                    Victoria {confirmacionPendiente.esquina} (
                    {confirmacionPendiente.esquina === "Roja"
                      ? galponRoja
                      : galponAzul}
                    ) · {ETIQUETAS_MOTIVO_FIN[confirmacionPendiente.motivo]}{" "}
                    <span className="font-mono text-amber-300 tabular-nums">
                      {tiempoFormateado}
                    </span>
                  </span>
                )}
              </p>

              {confirmacionPendiente.tipo === "Victoria" && (
                <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[180px]">
                  {!confirmacionPendiente.previoAlInicio && (
                    <div className="inline-flex rounded-lg bg-zinc-900 p-0.5 border border-zinc-700">
                      {(["Nocaut", "Abandono"] as const).map((motivoOpt) => (
                        <button
                          key={motivoOpt}
                          type="button"
                          onClick={() =>
                            setConfirmacionPendiente({
                              ...confirmacionPendiente,
                              motivo: motivoOpt,
                            })
                          }
                          className={`px-2.5 py-1 rounded-md text-xs font-semibold transition cursor-pointer ${
                            confirmacionPendiente.motivo === motivoOpt
                              ? "bg-amber-500 text-zinc-950"
                              : "text-zinc-300 hover:text-white"
                          }`}
                        >
                          {motivoOpt}
                        </button>
                      ))}
                    </div>
                  )}
                  <input
                    type="text"
                    maxLength={250}
                    value={confirmacionPendiente.notaOpcional}
                    onChange={(e) =>
                      setConfirmacionPendiente({
                        ...confirmacionPendiente,
                        notaOpcional: e.target.value,
                      })
                    }
                    placeholder={
                      confirmacionPendiente.previoAlInicio
                        ? "Observación (ej. Retiro antes de suelta)"
                        : "Nota breve opcional"
                    }
                    className="flex-1 min-w-[140px] px-3 py-1.5 rounded-lg bg-zinc-900 border border-zinc-700 text-xs text-zinc-100 placeholder:text-zinc-500 focus:outline-none focus:border-amber-400"
                  />
                </div>
              )}
            </div>

            <div className="flex items-center justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setConfirmacionPendiente(null)}
                disabled={guardandoFallo}
                className="h-9 px-4 rounded-xl bg-zinc-800 hover:bg-zinc-700 text-zinc-200 text-xs font-semibold cursor-pointer disabled:opacity-50"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void ejecutarDictamenConfirmado()}
                disabled={guardandoFallo || soloLectura}
                className="h-9 px-5 rounded-xl bg-emerald-500 hover:bg-emerald-400 text-zinc-950 text-xs font-extrabold uppercase tracking-wide cursor-pointer disabled:opacity-50"
              >
                {guardandoFallo ? "Guardando..." : "Confirmar fallo"}
              </button>
            </div>
          </div>
        )}
      </section>

      {/* Modal de Descalificación / W.O. */}
      {modalDescalificar && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4"
          onClick={(evento) => {
            if (evento.target === evento.currentTarget && !guardandoFallo) {
              setModalDescalificar(false);
            }
          }}
        >
          <div
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-modal-descalificacion"
            className="ruedo-tarjeta w-full max-w-md max-h-[90dvh] flex flex-col rounded-2xl border border-zinc-800 bg-zinc-900 shadow-2xl overflow-hidden"
          >
            <div className="flex items-center justify-between px-4 py-3.5 border-b border-zinc-800 shrink-0">
              <h3
                id="titulo-modal-descalificacion"
                className="text-sm sm:text-base font-bold text-white flex items-center gap-2"
              >
                <IconoAlerta className="w-4 h-4 text-red-400" />
                <span>
                  Descalificación / W.O. · Combate #{pelea.numeroPelea}
                </span>
              </h3>
              <button
                type="button"
                aria-label="Cerrar modal de descalificación"
                disabled={guardandoFallo}
                onClick={() => setModalDescalificar(false)}
                className="p-1 rounded-lg text-zinc-400 hover:text-white hover:bg-zinc-800 cursor-pointer"
              >
                <IconoCruz className="w-4 h-4" />
              </button>
            </div>

            <div className="p-4 space-y-3.5 overflow-y-auto">
              <div className="space-y-1.5">
                {[
                  {
                    id: "Roja",
                    label: `Descalificar Esquina Roja (${galponRoja})`,
                  },
                  {
                    id: "Azul",
                    label: `Descalificar Esquina Azul (${galponAzul})`,
                  },
                  {
                    id: "Doble",
                    label: "Doble Descalificación (Ambas Esquinas)",
                  },
                ].map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() =>
                      setEsquinaDescalificada(
                        opt.id as typeof esquinaDescalificada
                      )
                    }
                    aria-pressed={esquinaDescalificada === opt.id}
                    className={`w-full h-10 px-3 rounded-xl border text-xs font-semibold text-left transition cursor-pointer ${
                      esquinaDescalificada === opt.id
                        ? "bg-red-500/15 border-red-500 text-red-200"
                        : "bg-zinc-950 border-zinc-800 text-zinc-400 hover:text-zinc-200"
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              <div className="space-y-1.5">
                <span className="block text-[11px] font-semibold text-zinc-300">
                  Motivos frecuentes
                </span>
                <div className="flex flex-wrap gap-1.5">
                  {MOTIVOS_DESCALIFICACION_RAPIDOS.map((motivoRapido) => (
                    <button
                      key={motivoRapido}
                      type="button"
                      onClick={() => {
                        setMotivoDescalificacion(motivoRapido);
                        setErrorDictamen(null);
                      }}
                      className={`px-2 py-1 rounded-md border text-[11px] font-medium transition cursor-pointer ${
                        motivoDescalificacion === motivoRapido
                          ? "border-red-500/70 bg-red-500/15 text-red-200"
                          : "border-zinc-700/80 bg-zinc-800 hover:bg-zinc-700 text-zinc-200"
                      }`}
                    >
                      {motivoRapido}
                    </button>
                  ))}
                </div>
              </div>

              <div>
                <label
                  htmlFor="motivo-descalificacion"
                  className="block text-xs font-semibold text-zinc-300 mb-1"
                >
                  Motivo / Observación obligatoria
                </label>
                <input
                  id="motivo-descalificacion"
                  type="text"
                  maxLength={500}
                  value={motivoDescalificacion}
                  onChange={(e) => setMotivoDescalificacion(e.target.value)}
                  placeholder="ej. Sustancia extraña en pluma / manipulación de arma"
                  className="w-full px-3 py-2 bg-zinc-950 border border-zinc-800 rounded-xl text-zinc-100 text-xs focus:outline-none focus:border-red-500"
                />
              </div>

              {errorDictamen && (
                <p
                  role="alert"
                  className="rounded-lg border border-red-800/80 bg-red-950/60 px-3 py-1.5 text-xs text-red-200"
                >
                  {errorDictamen}
                </p>
              )}
            </div>

            <div className="px-4 py-3 border-t border-zinc-800 flex justify-end gap-2 shrink-0">
              <button
                type="button"
                onClick={() => setModalDescalificar(false)}
                disabled={guardandoFallo}
                className="h-9 px-3.5 bg-zinc-800 hover:bg-zinc-700 text-zinc-300 text-xs font-semibold rounded-lg cursor-pointer"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={() => void confirmarDescalificacion()}
                disabled={guardandoFallo || soloLectura}
                className="h-9 px-4 bg-red-600 hover:bg-red-500 text-white font-bold text-xs rounded-lg transition cursor-pointer disabled:opacity-50"
              >
                {guardandoFallo
                  ? "Registrando..."
                  : "Confirmar descalificación"}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}