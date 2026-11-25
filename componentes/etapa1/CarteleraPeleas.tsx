"use client";

import React, { memo, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useEvento } from "@/contexto/EventoContexto";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import {
  EstadoEvento,
  EstadoPelea,
  GalloCombate,
  PeleaCombate,
  TipoPelea,
} from "@/types/gallera";
import type { EstadoConexionTorneo } from "@/servicios/useTorneoEnVivo";
import {
  ETIQUETAS_ESTADO_PELEA,
  ETIQUETAS_MOTIVO_FIN,
  ETIQUETAS_RESULTADO_PELEA,
  ETIQUETAS_TIPO_PELEA,
  esMismoDuenioOTraba,
  formatearDuracion,
  formatearHoraLima,
  formatearSoles,
  normalizarTextoBusqueda,
  obtenerGanadorVisual,
  obtenerMensajeError,
} from "@/servicios/utilidadesTorneo";
import { AvatarGalpon as AvatarTraba } from "@/componentes/comunes/AvatarGalpon";
import {
  IconoBajar,
  IconoBasura,
  IconoBuscar,
  IconoCheck,
  IconoCruz,
  IconoEspadas,
  IconoIntercambio,
  IconoMinPantalla,
  IconoPantalla,
  IconoPlay,
  IconoSubir,
  IconoTv,
} from "../comunes/Iconos";

interface PropiedadesCartelera {
  peleas: PeleaCombate[];
  gallosDisponibles?: GalloCombate[];
  gallosPactoLibre?: GalloCombate[];
  eventoId?: number;
  nombreEvento?: string;
  estadoEvento?: EstadoEvento;
  estadoConexion?: EstadoConexionTorneo;
  ultimaActualizacion?: Date | null;
  cargando?: boolean;
  alSeleccionarPeleaParaRuedo?: (pelea: PeleaCombate) => void;
  alPresentarPelea?: (pelea: PeleaCombate) => void;
  alAlternarPantallaCompleta?: () => void;
  puedeCargarEnRuedo?: boolean;
  alRegistrarPactoLibre?: (datos: {
    eventoId: number;
    galloRojoId: number;
    galloAzulId: number;
    motivoPactoLibre: string;
    montoApuestaPactadaSoles?: number;
  }) => Promise<void>;
  alIntercambiarEsquinas?: (pelea: PeleaCombate) => Promise<void>;
  alReordenarPeleas?: (ordenPeleaIds: number[]) => Promise<void>;
  alAnularPelea?: (pelea: PeleaCombate) => Promise<void>;
}

type FiltroEstado = "Todos" | "Programada" | "Activas" | "Finalizadas";
type VistaActiva = "cartelera" | "desafioLibre";

function indicadorEstado(estado: EstadoPelea): {
  punto: string;
  texto: string;
} {
  switch (estado) {
    case "EnRuedo":
      return {
        punto: "bg-red-500 animate-pulse",
        texto: "text-red-400",
      };
    case "Pausada":
      return {
        punto: "bg-amber-400",
        texto: "text-amber-400",
      };
    case "Finalizada":
      return {
        punto: "bg-emerald-400",
        texto: "text-emerald-400",
      };
    case "Descalificada":
      return {
        punto: "bg-red-500",
        texto: "text-red-400",
      };
    case "Programada":
    default:
      return {
        punto: "bg-zinc-500",
        texto: "opacity-70",
      };
  }
}

function SkeletonCartelera() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando cartelera de peleas"
      className="divide-y divide-[var(--rol-borde-sutil)]"
    >
      {Array.from({ length: 6 }).map((_, idx) => (
        <div
          key={idx}
          className="grid grid-cols-1 items-center gap-3 px-4 py-3.5 lg:grid-cols-[120px_1fr_auto]"
        >
          <div className="flex items-center gap-2.5">
            <div className="h-6 w-9 animate-pulse rounded bg-[var(--rol-borde)]" />
            <div className="space-y-1.5">
              <div className="h-3 w-16 animate-pulse rounded bg-[var(--rol-borde)]" />
              <div className="h-2.5 w-12 animate-pulse rounded bg-[var(--rol-borde-sutil)]" />
            </div>
          </div>

          <div className="grid grid-cols-1 items-center gap-3 sm:grid-cols-[1fr_24px_1fr]">
            <div className="flex items-center gap-2.5 border-l-2 border-[var(--rol-borde)] pl-3">
              <div className="h-8 w-8 shrink-0 animate-pulse rounded bg-[var(--rol-borde)]" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="h-3.5 w-36 animate-pulse rounded bg-[var(--rol-borde)]" />
                <div className="h-2.5 w-24 animate-pulse rounded bg-[var(--rol-borde-sutil)]" />
              </div>
              <div className="h-4 w-14 animate-pulse rounded bg-[var(--rol-borde)]" />
            </div>

            <div className="mx-auto hidden h-3 w-5 animate-pulse rounded bg-[var(--rol-borde-sutil)] sm:block" />

            <div className="flex items-center gap-2.5 border-l-2 border-[var(--rol-borde)] pl-3">
              <div className="h-8 w-8 shrink-0 animate-pulse rounded bg-[var(--rol-borde)]" />
              <div className="min-w-0 flex-1 space-y-1.5">
                <div className="h-3.5 w-36 animate-pulse rounded bg-[var(--rol-borde)]" />
                <div className="h-2.5 w-24 animate-pulse rounded bg-[var(--rol-borde-sutil)]" />
              </div>
              <div className="h-4 w-14 animate-pulse rounded bg-[var(--rol-borde)]" />
            </div>
          </div>

          <div className="flex items-center justify-end gap-1.5">
            <div className="h-7 w-20 animate-pulse rounded bg-[var(--rol-borde)]" />
            <div className="h-7 w-7 animate-pulse rounded bg-[var(--rol-borde-sutil)]" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface PropiedadesFilaCombate {
  pelea: PeleaCombate;
  modoProyeccion: boolean;
  torneoFinalizado: boolean;
  puedeCargarEnRuedo: boolean;
  puedeMover: boolean;
  esPrimeraProgramada: boolean;
  esUltimaProgramada: boolean;
  ocupada: boolean;
  confirmandoAnular: boolean;
  anulando: boolean;
  alPresentarPelea?: (pelea: PeleaCombate) => void;
  alSeleccionarPeleaParaRuedo?: (pelea: PeleaCombate) => void;
  alIntercambiarEsquinas?: (pelea: PeleaCombate) => void;
  alMover?: (pelea: PeleaCombate, direccion: -1 | 1) => void;
  alSolicitarAnular?: (peleaId: number | null) => void;
  alConfirmarAnular?: (pelea: PeleaCombate) => void;
}

const FilaCombate = memo(function FilaCombate({
  pelea,
  modoProyeccion,
  torneoFinalizado,
  puedeCargarEnRuedo,
  puedeMover,
  esPrimeraProgramada,
  esUltimaProgramada,
  ocupada,
  confirmandoAnular,
  anulando,
  alPresentarPelea,
  alSeleccionarPeleaParaRuedo,
  alIntercambiarEsquinas,
  alMover,
  alSolicitarAnular,
  alConfirmarAnular,
}: PropiedadesFilaCombate) {
  const esLibre = pelea.tipoPelea === "PactadaLibre";
  const rojo = pelea.galloRojo;
  const azul = pelea.galloAzul;
  const ganador = obtenerGanadorVisual(pelea);
  const estadoVisual = indicadorEstado(pelea.estado);
  const enRuedo = pelea.estado === "EnRuedo";

  return (
    <article
      className={`group grid grid-cols-1 items-center gap-3 px-4 py-3 transition-colors hover:bg-white/[0.025] lg:grid-cols-[136px_1fr_auto] ${
        enRuedo ? "bg-red-500/[0.04]" : ""
      } ${ocupada ? "pointer-events-none opacity-55" : ""}`}
    >
      {/* 1. Número, estado y tipo */}
      <div className="flex items-center justify-between gap-2 lg:flex-col lg:items-start lg:justify-center lg:gap-1">
        <div className="flex items-center gap-2">
          <span
            className={`font-mono text-sm font-black tabular-nums ${
              enRuedo ? "text-red-400" : ""
            }`}
          >
            #{String(pelea.numeroPelea).padStart(2, "0")}
          </span>
          <span
            className={`inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider ${estadoVisual.texto}`}
          >
            <span
              aria-hidden="true"
              className={`h-1.5 w-1.5 rounded-full ${estadoVisual.punto}`}
            />
            {ETIQUETAS_ESTADO_PELEA[pelea.estado]}
          </span>
        </div>

        <div className="flex items-center gap-2 text-[11px] opacity-65">
          <span className={esLibre ? "font-bold text-amber-400 opacity-100" : ""}>
            {esLibre
              ? ETIQUETAS_TIPO_PELEA.PactadaLibre
              : pelea.esPactoManual
                ? "Manual"
                : "Oficial"}
          </span>
          <span>·</span>
          <span className="font-mono tabular-nums">
            Δ±{pelea.diferenciaPesoGramos}g
          </span>
        </div>
      </div>

      {/* 2. Enfrentamiento plano: Roja vs Azul (sin cajas anidadas) */}
      <div className="grid min-w-0 grid-cols-1 items-center gap-2.5 sm:grid-cols-[1fr_28px_1fr]">
        {/* Esquina Roja */}
        <div
          className={`flex min-w-0 items-center gap-2.5 border-l-[3px] border-[var(--rol-roja-acento)] pl-3 ${
            ganador === "roja" ? "opacity-100" : ganador && ganador !== "tablas" ? "opacity-55" : ""
          }`}
        >
          <AvatarTraba
            fotoUrl={rojo?.galpon?.fotoUrl}
            nombreGalpon={rojo?.galpon?.nombreGalpon}
            inicialAlternativa="R"
            claseContenedor="h-8 w-8 shrink-0 rounded bg-[var(--rol-superficie)] text-[var(--rol-roja-texto)]"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="m-0 truncate text-sm font-bold leading-tight">
                {rojo?.galpon?.nombreGalpon || `Gallo #${pelea.galloRojoId}`}
              </p>
              {ganador === "roja" && (
                <span className="shrink-0 text-[10px] font-black uppercase tracking-wider text-amber-400">
                  Ganador
                </span>
              )}
            </div>
            <p className="m-0 mt-0.5 truncate text-[11px] opacity-65">
              {rojo?.galpon?.nombreDuenio ? `${rojo.galpon.nombreDuenio} · ` : ""}
              <span className="font-mono">
                A:{rojo?.numeroAnillo || "-"} J:{rojo?.casillaJaula || "-"}
              </span>
            </p>
          </div>
          <strong className="shrink-0 font-mono text-xs font-extrabold tabular-nums text-[var(--rol-roja-texto)]">
            {rojo?.pesoGramos ?? "-"}g
          </strong>
        </div>

        {/* Separador VS */}
        <span className="hidden text-center font-mono text-[10px] font-black tracking-widest opacity-35 sm:block">
          VS
        </span>

        {/* Esquina Azul */}
        <div
          className={`flex min-w-0 items-center gap-2.5 border-l-[3px] border-[var(--rol-azul-borde)] pl-3 ${
            ganador === "azul" ? "opacity-100" : ganador && ganador !== "tablas" ? "opacity-55" : ""
          }`}
        >
          <AvatarTraba
            fotoUrl={azul?.galpon?.fotoUrl}
            nombreGalpon={azul?.galpon?.nombreGalpon}
            inicialAlternativa="A"
            claseContenedor="h-8 w-8 shrink-0 rounded bg-[var(--rol-superficie)] text-[var(--rol-azul-texto)]"
          />
          <div className="min-w-0 flex-1">
            <div className="flex items-center gap-1.5">
              <p className="m-0 truncate text-sm font-bold leading-tight">
                {azul?.galpon?.nombreGalpon || `Gallo #${pelea.galloAzulId}`}
              </p>
              {ganador === "azul" && (
                <span className="shrink-0 text-[10px] font-black uppercase tracking-wider text-amber-400">
                  Ganador
                </span>
              )}
            </div>
            <p className="m-0 mt-0.5 truncate text-[11px] opacity-65">
              {azul?.galpon?.nombreDuenio ? `${azul.galpon.nombreDuenio} · ` : ""}
              <span className="font-mono">
                A:{azul?.numeroAnillo || "-"} J:{azul?.casillaJaula || "-"}
              </span>
            </p>
          </div>
          <strong className="shrink-0 font-mono text-xs font-extrabold tabular-nums text-[var(--rol-azul-texto)]">
            {azul?.pesoGramos ?? "-"}g
          </strong>
        </div>
      </div>

      {/* 3. Resultado o acciones rápidas */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[var(--rol-borde-sutil)] pt-2 lg:min-w-[235px] lg:justify-end lg:border-t-0 lg:pt-0">
        {confirmandoAnular ? (
          <div className="flex items-center gap-1.5">
            <span className="text-xs font-bold text-red-400">
              ¿Anular #{pelea.numeroPelea}?
            </span>
            <button
              type="button"
              disabled={anulando}
              onClick={() => alSolicitarAnular?.(null)}
              className="rol-btn rol-btn-sm rol-btn-secundario"
            >
              No
            </button>
            <button
              type="button"
              disabled={anulando}
              onClick={() => alConfirmarAnular?.(pelea)}
              className="rol-btn rol-btn-sm rol-btn-peligro"
            >
              {anulando ? "..." : "Anular"}
            </button>
          </div>
        ) : (
          <>
            {/* Meta compacta si ya terminó o tiene apuesta */}
            <div className="flex flex-wrap items-center gap-2 text-xs">
              {typeof pelea.montoApuestaPactadaSoles === "number" &&
                pelea.montoApuestaPactadaSoles > 0 && (
                  <span className="font-mono font-bold tabular-nums text-amber-400">
                    {formatearSoles(pelea.montoApuestaPactadaSoles)}
                  </span>
                )}
              {pelea.resultado !== "Pendiente" && (
                <span className="font-bold">
                  {ETIQUETAS_RESULTADO_PELEA[pelea.resultado]}
                </span>
              )}
              {pelea.motivoFin !== "Pendiente" && (
                <span className="opacity-65">
                  {ETIQUETAS_MOTIVO_FIN[pelea.motivoFin]}
                </span>
              )}
              {pelea.duracionSegundos > 0 && (
                <span className="font-mono font-bold tabular-nums opacity-80">
                  {formatearDuracion(pelea.duracionSegundos)}
                </span>
              )}
            </div>

            {!modoProyeccion && (
              <div className="flex items-center gap-1">
                {alPresentarPelea ? (
                  <button
                    type="button"
                    onClick={() => alPresentarPelea(pelea)}
                    title="Presentar combate"
                    aria-label={`Presentar pelea ${pelea.numeroPelea}`}
                    className="rol-btn rol-btn-sm rol-btn-secundario"
                  >
                    <IconoPantalla className="h-3.5 w-3.5" />
                  </button>
                ) : (
                  <Link
                    href={`/presentacion?peleaId=${pelea.id}`}
                    title="Presentar combate"
                    aria-label={`Presentar pelea ${pelea.numeroPelea}`}
                    className="rol-btn rol-btn-sm rol-btn-secundario"
                  >
                    <IconoPantalla className="h-3.5 w-3.5" />
                  </Link>
                )}

                {puedeCargarEnRuedo && alSeleccionarPeleaParaRuedo && (
                  <button
                    type="button"
                    onClick={() => alSeleccionarPeleaParaRuedo(pelea)}
                    className="rol-btn rol-btn-sm rol-btn-primario"
                  >
                    <IconoPlay className="h-3.5 w-3.5" />
                    <span>Ruedo</span>
                  </button>
                )}

                {pelea.estado === "Programada" && !torneoFinalizado && (
                  <>
                    {alIntercambiarEsquinas && (
                      <button
                        type="button"
                        onClick={() => alIntercambiarEsquinas(pelea)}
                        disabled={ocupada}
                        title="Invertir esquinas"
                        aria-label={`Invertir esquinas de la pelea ${pelea.numeroPelea}`}
                        className="rol-btn rol-btn-sm rol-btn-secundario"
                      >
                        <IconoIntercambio className="h-3.5 w-3.5" />
                      </button>
                    )}

                    {puedeMover && (
                      <>
                        <button
                          type="button"
                          onClick={() => alMover?.(pelea, -1)}
                          disabled={ocupada || esPrimeraProgramada}
                          title="Subir turno"
                          aria-label={`Subir turno de la pelea ${pelea.numeroPelea}`}
                          className="rol-btn rol-btn-sm rol-btn-secundario"
                        >
                          <IconoSubir className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => alMover?.(pelea, 1)}
                          disabled={ocupada || esUltimaProgramada}
                          title="Bajar turno"
                          aria-label={`Bajar turno de la pelea ${pelea.numeroPelea}`}
                          className="rol-btn rol-btn-sm rol-btn-secundario"
                        >
                          <IconoBajar className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}

                    {alSolicitarAnular && (
                      <button
                        type="button"
                        onClick={() => alSolicitarAnular(pelea.id)}
                        disabled={ocupada}
                        title="Anular pelea"
                        aria-label={`Anular pelea ${pelea.numeroPelea}`}
                        className="rol-btn rol-btn-sm rol-btn-peligro"
                      >
                        <IconoBasura className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </>
                )}
              </div>
            )}
          </>
        )}
      </div>

      {/* Motivo de desafío libre como subtítulo discreto solo si existe */}
      {pelea.motivoPactoLibre && (
        <p className="m-0 truncate text-[11px] opacity-60 lg:col-span-3 lg:pl-[148px]">
          Pacto: {pelea.motivoPactoLibre}
        </p>
      )}
    </article>
  );
});

export function CarteleraPeleas({
  peleas,
  gallosDisponibles = [],
  gallosPactoLibre = gallosDisponibles,
  eventoId,
  nombreEvento,
  estadoEvento,
  estadoConexion = "enVivo",
  ultimaActualizacion = null,
  cargando = false,
  alSeleccionarPeleaParaRuedo,
  alPresentarPelea,
  alAlternarPantallaCompleta,
  puedeCargarEnRuedo = true,
  alRegistrarPactoLibre,
  alIntercambiarEsquinas,
  alReordenarPeleas,
  alAnularPelea,
}: PropiedadesCartelera) {
  const { eventoActual } = useEvento();
  const rutaPantallaTv = eventoActual?.codigoPublico
    ? `/tv/${eventoActual.codigoPublico}`
    : "/tv";

  const [vista, setVista] = useState<VistaActiva>("cartelera");
  const [filtroTipo, setFiltroTipo] = useState<"Todos" | TipoPelea>("Todos");
  const [filtroEstado, setFiltroEstado] = useState<FiltroEstado>("Todos");
  const [busqueda, setBusqueda] = useState("");
  const [modoProyeccion, setModoProyeccion] = useState(false);

  const [busquedaDesafio, setBusquedaDesafio] = useState("");
  const [galloRojoId, setGalloRojoId] = useState<number | "">("");
  const [galloAzulId, setGalloAzulId] = useState<number | "">("");
  const [motivoPacto, setMotivoPacto] = useState("");
  const [montoApuesta, setMontoApuesta] = useState("");
  const [guardandoPacto, setGuardandoPacto] = useState(false);
  const [errorDesafio, setErrorDesafio] = useState<string | null>(null);

  const [confirmarAnularId, setConfirmarAnularId] = useState<number | null>(
    null
  );
  const [procesandoId, setProcesandoId] = useState<number | null>(null);
  const [anulando, setAnulando] = useState(false);
  const [toastExito, setToastExito] = useState<string | null>(null);
  const [errorAccion, setErrorAccion] = useState<string | null>(null);

  const toastTimerRef = useRef<number | null>(null);
  const torneoFinalizado = estadoEvento === "Finalizado";
  const puedeCrearDesafio = Boolean(
    alRegistrarPactoLibre && eventoId && !torneoFinalizado
  );

  const mostrarToast = useCallback((texto: string) => {
    if (toastTimerRef.current !== null) {
      window.clearTimeout(toastTimerRef.current);
    }
    setToastExito(texto);
    toastTimerRef.current = window.setTimeout(() => {
      setToastExito(null);
      toastTimerRef.current = null;
    }, 3500);
  }, []);

  useEffect(() => {
    return () => {
      if (toastTimerRef.current !== null) {
        window.clearTimeout(toastTimerRef.current);
      }
    };
  }, []);

  useSincronizarMensajeCabecera(
    "cartelera-peleas-accion",
    errorAccion
      ? {
          tipo: "error",
          texto: errorAccion,
          alCerrar: () => setErrorAccion(null),
        }
      : toastExito
        ? {
            tipo: "exito",
            texto: toastExito,
            duracionMs: 3500,
            alCerrar: () => setToastExito(null),
          }
        : null
  );

  useEffect(() => {
    const alCambiarFullscreen = () => {
      if (!document.fullscreenElement) {
        setModoProyeccion(false);
      }
    };
    document.addEventListener("fullscreenchange", alCambiarFullscreen);
    return () => {
      document.removeEventListener("fullscreenchange", alCambiarFullscreen);
    };
  }, []);

  useEffect(() => {
    const manejarTecla = (evento: KeyboardEvent) => {
      if (evento.key !== "Escape") return;
      if (confirmarAnularId !== null && !anulando) {
        setConfirmarAnularId(null);
        return;
      }
      if (vista === "desafioLibre" && !guardandoPacto) {
        setVista("cartelera");
        return;
      }
      if (modoProyeccion) {
        setModoProyeccion(false);
      }
    };
    document.addEventListener("keydown", manejarTecla);
    return () => document.removeEventListener("keydown", manejarTecla);
  }, [confirmarAnularId, anulando, vista, guardandoPacto, modoProyeccion]);

  const peleasOrdenadas = useMemo(
    () =>
      peleas
        .slice()
        .sort((a, b) => a.numeroPelea - b.numeroPelea || a.id - b.id),
    [peleas]
  );

  const programadasOrdenadas = useMemo(
    () => peleasOrdenadas.filter((p) => p.estado === "Programada"),
    [peleasOrdenadas]
  );

  const conteos = useMemo(() => {
    let programadas = 0;
    let activas = 0;
    let finalizadas = 0;
    let libres = 0;
    for (const p of peleasOrdenadas) {
      if (p.tipoPelea === "PactadaLibre") libres += 1;
      if (p.estado === "Programada") programadas += 1;
      else if (p.estado === "EnRuedo" || p.estado === "Pausada") activas += 1;
      else finalizadas += 1;
    }
    return {
      total: peleasOrdenadas.length,
      oficiales: peleasOrdenadas.length - libres,
      programadas,
      activas,
      finalizadas,
      libres,
    };
  }, [peleasOrdenadas]);

  const peleasFiltradas = useMemo(() => {
    const termino = normalizarTextoBusqueda(busqueda);
    return peleasOrdenadas.filter((p) => {
      const esLibre = p.tipoPelea === "PactadaLibre";
      if (filtroTipo === "TorneoOficial" && esLibre) return false;
      if (filtroTipo === "PactadaLibre" && !esLibre) return false;

      if (filtroEstado === "Programada" && p.estado !== "Programada") {
        return false;
      }
      if (
        filtroEstado === "Activas" &&
        p.estado !== "EnRuedo" &&
        p.estado !== "Pausada"
      ) {
        return false;
      }
      if (
        filtroEstado === "Finalizadas" &&
        p.estado !== "Finalizada" &&
        p.estado !== "Descalificada"
      ) {
        return false;
      }

      if (!termino) return true;
      const texto = normalizarTextoBusqueda(
        `#${p.numeroPelea} ${p.galloRojo?.numeroAnillo ?? ""} ${
          p.galloRojo?.casillaJaula ?? ""
        } ${p.galloRojo?.galpon?.nombreGalpon ?? ""} ${
          p.galloRojo?.galpon?.nombreDuenio ?? ""
        } ${p.galloAzul?.numeroAnillo ?? ""} ${
          p.galloAzul?.casillaJaula ?? ""
        } ${p.galloAzul?.galpon?.nombreGalpon ?? ""} ${
          p.galloAzul?.galpon?.nombreDuenio ?? ""
        } ${p.motivoPactoLibre ?? ""}`
      );
      return texto.includes(termino);
    });
  }, [peleasOrdenadas, filtroTipo, filtroEstado, busqueda]);

  const gallosDesafioFiltrados = useMemo(() => {
    const lista = gallosPactoLibre
      .slice()
      .sort((a, b) => a.pesoGramos - b.pesoGramos || a.id - b.id);
    const termino = normalizarTextoBusqueda(busquedaDesafio);
    if (!termino) return lista;
    return lista.filter((g) => {
      const texto = normalizarTextoBusqueda(
        `${g.numeroAnillo} ${g.casillaJaula} ${g.colorPluma} ${g.tipoArma} ${
          g.galpon?.nombreGalpon ?? ""
        } ${g.galpon?.nombreDuenio ?? ""}`
      );
      return texto.includes(termino);
    });
  }, [gallosPactoLibre, busquedaDesafio]);

  const galloRojoSel = useMemo(
    () =>
      gallosPactoLibre.find((g) => g.id === Number(galloRojoId)) ?? null,
    [gallosPactoLibre, galloRojoId]
  );

  const galloAzulSel = useMemo(
    () =>
      gallosPactoLibre.find((g) => g.id === Number(galloAzulId)) ?? null,
    [gallosPactoLibre, galloAzulId]
  );

  const conflictoDesafio = esMismoDuenioOTraba(galloRojoSel, galloAzulSel);
  const diferenciaPesoSel =
    galloRojoSel && galloAzulSel
      ? Math.abs(galloRojoSel.pesoGramos - galloAzulSel.pesoGramos)
      : null;

  const sinFiltrosActivos =
    filtroTipo === "Todos" &&
    filtroEstado === "Todos" &&
    busqueda.trim().length === 0;

  const limpiarFiltros = () => {
    setFiltroTipo("Todos");
    setFiltroEstado("Todos");
    setBusqueda("");
  };

  const abrirVistaDesafio = () => {
    setConfirmarAnularId(null);
    setErrorDesafio(null);
    setBusquedaDesafio("");
    if (
      galloRojoId !== "" &&
      !gallosPactoLibre.some((g) => g.id === Number(galloRojoId))
    ) {
      setGalloRojoId("");
    }
    if (
      galloAzulId !== "" &&
      !gallosPactoLibre.some((g) => g.id === Number(galloAzulId))
    ) {
      setGalloAzulId("");
    }
    setVista("desafioLibre");
  };

  const moverPelea = useCallback(
    async (pelea: PeleaCombate, direccion: -1 | 1) => {
      if (!alReordenarPeleas || procesandoId !== null) return;
      const indice = programadasOrdenadas.findIndex((p) => p.id === pelea.id);
      const destino = indice + direccion;
      if (
        indice < 0 ||
        destino < 0 ||
        destino >= programadasOrdenadas.length
      ) {
        return;
      }

      const nuevoOrden = programadasOrdenadas.map((p) => p.id);
      [nuevoOrden[indice], nuevoOrden[destino]] = [
        nuevoOrden[destino],
        nuevoOrden[indice],
      ];

      setProcesandoId(pelea.id);
      setErrorAccion(null);
      try {
        await alReordenarPeleas(nuevoOrden);
        mostrarToast("Orden de cartelera actualizado.");
      } catch (err: unknown) {
        setErrorAccion(
          obtenerMensajeError(
            err,
            "No se pudo reordenar la cartelera programada."
          )
        );
      } finally {
        setProcesandoId(null);
      }
    },
    [alReordenarPeleas, procesandoId, programadasOrdenadas, mostrarToast]
  );

  const manejarIntercambiar = useCallback(
    async (pelea: PeleaCombate) => {
      if (!alIntercambiarEsquinas || procesandoId !== null) return;
      setProcesandoId(pelea.id);
      setErrorAccion(null);
      try {
        await alIntercambiarEsquinas(pelea);
        mostrarToast(`Esquinas invertidas en #${pelea.numeroPelea}.`);
      } catch (err: unknown) {
        setErrorAccion(
          obtenerMensajeError(err, "No se pudieron intercambiar las esquinas.")
        );
      } finally {
        setProcesandoId(null);
      }
    },
    [alIntercambiarEsquinas, procesandoId, mostrarToast]
  );

  const confirmarAnulacion = useCallback(
    async (pelea: PeleaCombate) => {
      if (!alAnularPelea) return;
      setAnulando(true);
      setProcesandoId(pelea.id);
      setErrorAccion(null);
      try {
        await alAnularPelea(pelea);
        setConfirmarAnularId(null);
        mostrarToast(
          `Pelea #${pelea.numeroPelea} anulada. Ejemplares liberados.`
        );
      } catch (err: unknown) {
        setErrorAccion(
          obtenerMensajeError(err, "No se pudo anular la pelea seleccionada.")
        );
        setConfirmarAnularId(null);
      } finally {
        setAnulando(false);
        setProcesandoId(null);
      }
    },
    [alAnularPelea, mostrarToast]
  );

  const manejarEnviarPactoLibre = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventoId || !alRegistrarPactoLibre) return;

    if (!galloRojoSel || !galloAzulSel) {
      setErrorDesafio("Selecciona ambos ejemplares para pactar el desafío.");
      return;
    }
    if (galloRojoSel.id === galloAzulSel.id) {
      setErrorDesafio("No puedes enfrentar al mismo ejemplar consigo mismo.");
      return;
    }
    if (conflictoDesafio) {
      setErrorDesafio(
        "No se permite pactar ejemplares de la misma traba o mismo titular."
      );
      return;
    }
    if (!motivoPacto.trim()) {
      setErrorDesafio("Ingresa el motivo o detalle del desafío libre.");
      return;
    }

    let montoParsed: number | undefined;
    if (montoApuesta.trim() !== "") {
      const numero = Number(montoApuesta);
      if (!Number.isFinite(numero) || numero < 0) {
        setErrorDesafio(
          "El monto de apuesta debe ser mayor o igual a S/ 0.00."
        );
        return;
      }
      montoParsed = numero;
    }

    setGuardandoPacto(true);
    setErrorDesafio(null);
    try {
      await alRegistrarPactoLibre({
        eventoId,
        galloRojoId: galloRojoSel.id,
        galloAzulId: galloAzulSel.id,
        motivoPactoLibre: motivoPacto.trim(),
        montoApuestaPactadaSoles: montoParsed,
      });
      setGalloRojoId("");
      setGalloAzulId("");
      setMotivoPacto("");
      setMontoApuesta("");
      setVista("cartelera");
      mostrarToast("Desafío libre registrado en la cartelera.");
    } catch (err: unknown) {
      setErrorDesafio(
        obtenerMensajeError(err, "Error al registrar el desafío libre.")
      );
    } finally {
      setGuardandoPacto(false);
    }
  };

  const alternarProyeccion = () => {
    if (modoProyeccion) {
      setModoProyeccion(false);
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
      return;
    }
    setVista("cartelera");
    setConfirmarAnularId(null);
    setModoProyeccion(true);
    if (alAlternarPantallaCompleta) {
      alAlternarPantallaCompleta();
    } else if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => {});
    }
  };

  const clasesContenedorRaiz = modoProyeccion
    ? "rol-emparejamientos rol-proyeccion fixed inset-0 z-50 flex h-dvh w-screen flex-col overflow-hidden bg-[var(--rol-superficie)]"
    : "rol-emparejamientos flex h-[calc(100dvh-112px)] min-h-[460px] w-full flex-col overflow-hidden border border-[var(--rol-borde)] bg-[var(--rol-superficie)]";

  return (
    <div className={clasesContenedorRaiz}>
      {/* 1. CABECERA UNIFICADA + MÉTRICAS EN LÍNEA */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-[var(--rol-borde)] px-4 py-3">
        <div className="flex min-w-0 items-center gap-3">
          <div className="min-w-0">
            <div className="flex items-center gap-2">
              <h1 className="m-0 truncate text-base font-black tracking-tight sm:text-lg">
                Cartelera
              </h1>
              <span className="inline-flex items-center gap-1.5 text-[11px] font-bold opacity-80">
                <span
                  aria-hidden="true"
                  className={`h-2 w-2 rounded-full ${
                    estadoConexion === "enVivo"
                      ? "bg-emerald-400"
                      : "bg-amber-400"
                  }`}
                />
                {estadoConexion === "enVivo"
                  ? "En vivo"
                  : estadoConexion === "reconectando"
                    ? "Conectando"
                    : "Respaldo"}
              </span>
              {ultimaActualizacion && (
                <span className="hidden font-mono text-[11px] tabular-nums opacity-50 sm:inline">
                  {formatearHoraLima(ultimaActualizacion)}
                </span>
              )}
            </div>
            {nombreEvento && (
              <p className="m-0 truncate text-xs opacity-60">{nombreEvento}</p>
            )}
          </div>
        </div>

        {/* Métricas planas en línea (clicables para filtrar) */}
        <div
          aria-label="Resumen de cartelera"
          className="hidden items-center divide-x divide-[var(--rol-borde)] md:flex"
        >
          {(
            [
              {
                etiqueta: "Programadas",
                valor: conteos.programadas,
                accion: () => {
                  setVista("cartelera");
                  setFiltroTipo("Todos");
                  setFiltroEstado((prev) =>
                    prev === "Programada" ? "Todos" : "Programada"
                  );
                },
                activo:
                  vista === "cartelera" && filtroEstado === "Programada",
                color: "",
              },
              {
                etiqueta: "En ruedo",
                valor: conteos.activas,
                accion: () => {
                  setVista("cartelera");
                  setFiltroTipo("Todos");
                  setFiltroEstado((prev) =>
                    prev === "Activas" ? "Todos" : "Activas"
                  );
                },
                activo: vista === "cartelera" && filtroEstado === "Activas",
                color: conteos.activas > 0 ? "text-red-400" : "",
              },
              {
                etiqueta: "Resueltas",
                valor: conteos.finalizadas,
                accion: () => {
                  setVista("cartelera");
                  setFiltroTipo("Todos");
                  setFiltroEstado((prev) =>
                    prev === "Finalizadas" ? "Todos" : "Finalizadas"
                  );
                },
                activo:
                  vista === "cartelera" && filtroEstado === "Finalizadas",
                color: "text-emerald-400",
              },
              {
                etiqueta: "Libres",
                valor: conteos.libres,
                accion: () => {
                  setVista("cartelera");
                  setFiltroEstado("Todos");
                  setFiltroTipo((prev) =>
                    prev === "PactadaLibre" ? "Todos" : "PactadaLibre"
                  );
                },
                activo:
                  vista === "cartelera" && filtroTipo === "PactadaLibre",
                color: "text-amber-400",
              },
            ] as const
          ).map((kpi) => (
            <button
              key={kpi.etiqueta}
              type="button"
              onClick={kpi.accion}
              className={`flex items-baseline gap-2 px-3.5 py-1 text-left transition-opacity hover:opacity-100 ${
                kpi.activo ? "opacity-100" : "opacity-75"
              }`}
            >
              <span className="text-[10px] font-bold uppercase tracking-wider opacity-70">
                {kpi.etiqueta}
              </span>
              {cargando ? (
                <span className="inline-block h-4 w-6 animate-pulse rounded bg-[var(--rol-borde)]" />
              ) : (
                <strong
                  className={`font-mono text-base font-black leading-none tabular-nums ${kpi.color}`}
                >
                  {kpi.valor}
                </strong>
              )}
            </button>
          ))}
        </div>

        {/* Acciones de vista */}
        <div className="flex items-center gap-1.5">
          {!modoProyeccion && puedeCrearDesafio && (
            <button
              type="button"
              onClick={() =>
                vista === "desafioLibre"
                  ? setVista("cartelera")
                  : abrirVistaDesafio()
              }
              className={`rol-btn rol-btn-sm ${
                vista === "desafioLibre"
                  ? "rol-btn-secundario"
                  : "rol-btn-primario"
              }`}
            >
              {vista === "desafioLibre" ? (
                <>
                  <IconoCruz className="h-3.5 w-3.5" />
                  <span>Volver</span>
                </>
              ) : (
                <>
                  <IconoEspadas className="h-3.5 w-3.5" />
                  <span>Desafío libre</span>
                </>
              )}
            </button>
          )}

          {!modoProyeccion && (
            <Link
              href={rutaPantallaTv}
              target="_blank"
              rel="noopener noreferrer"
              className="rol-btn rol-btn-sm rol-btn-secundario"
            >
              <IconoTv className="h-3.5 w-3.5" />
              <span className="hidden sm:inline">TV</span>
            </Link>
          )}

          <button
            type="button"
            onClick={alternarProyeccion}
            className="rol-btn rol-btn-sm rol-btn-secundario"
          >
            {modoProyeccion ? (
              <IconoMinPantalla className="h-3.5 w-3.5" />
            ) : (
              <IconoPantalla className="h-3.5 w-3.5" />
            )}
            <span className="hidden sm:inline">
              {modoProyeccion ? "Salir" : "Proyectar"}
            </span>
          </button>
        </div>
      </header>

      {/* 2. BARRA DE FILTROS (solo en vista cartelera y fuera de proyección) */}
      {vista === "cartelera" && !modoProyeccion && (
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-b border-[var(--rol-borde)] px-4 py-2">
          <div className="flex items-center gap-1">
            {(
              [
                { valor: "Todos", etiqueta: `Todas (${conteos.total})` },
                {
                  valor: "TorneoOficial",
                  etiqueta: `Oficiales (${conteos.oficiales})`,
                },
                {
                  valor: "PactadaLibre",
                  etiqueta: `Libres (${conteos.libres})`,
                },
              ] as const
            ).map((tab) => {
              const activo = filtroTipo === tab.valor;
              return (
                <button
                  key={tab.valor}
                  type="button"
                  onClick={() => setFiltroTipo(tab.valor)}
                  className={`rounded-md px-2.5 py-1 text-xs font-bold transition-colors ${
                    activo
                      ? "bg-[var(--rol-acento)] text-zinc-950"
                      : "opacity-70 hover:bg-white/[0.05] hover:opacity-100"
                  }`}
                >
                  {tab.etiqueta}
                </button>
              );
            })}
          </div>

          <div className="flex w-full items-center gap-2 sm:w-auto">
            <select
              aria-label="Filtrar por estado de pelea"
              value={filtroEstado}
              onChange={(e) => setFiltroEstado(e.target.value as FiltroEstado)}
              className="rol-select rol-select-compacto h-8 text-xs"
            >
              <option value="Todos">Todos los estados</option>
              <option value="Programada">Programadas</option>
              <option value="Activas">En ruedo / Pausadas</option>
              <option value="Finalizadas">Resueltas</option>
            </select>

            <div className="relative flex-1 sm:w-56 sm:flex-initial">
              <IconoBuscar className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar #, traba, anillo..."
                aria-label="Buscar en cartelera"
                className="rol-input rol-input-con-icono h-8 text-xs"
              />
            </div>

            {!sinFiltrosActivos && (
              <button
                type="button"
                onClick={limpiarFiltros}
                className="rol-btn rol-btn-sm rol-btn-secundario"
              >
                Limpiar
              </button>
            )}
          </div>
        </div>
      )}

      {/* 3. ÁREA PRINCIPAL (scroll interno únicamente si es necesario) */}
      <main className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
        {vista === "desafioLibre" ? (
          /* PESTAÑA DEDICADA: DESAFÍO LIBRE (sin modal sobre modal) */
          <form
            onSubmit={manejarEnviarPactoLibre}
            className="mx-auto grid h-full max-w-4xl grid-cols-1 divide-y divide-[var(--rol-borde)] lg:grid-cols-[1.2fr_1fr] lg:divide-x lg:divide-y-0"
          >
            {/* Columna izquierda: selección de ejemplares */}
            <div className="flex flex-col gap-4 p-5">
              <div>
                <span className="text-[10px] font-black uppercase tracking-[0.16em] text-amber-400">
                  Combate extra-torneo
                </span>
                <h2 className="m-0 mt-0.5 text-base font-black">
                  Pactar Desafío Libre
                </h2>
                <p className="m-0 mt-1 text-xs opacity-65">
                  No suma puntaje oficial ni participa en pelea más rápida.
                </p>
              </div>

              <div>
                <label
                  htmlFor="busqueda-gallo-libre"
                  className="mb-1 block text-[11px] font-bold uppercase tracking-wider opacity-70"
                >
                  Filtrar ejemplares ({gallosDesafioFiltrados.length})
                </label>
                <div className="relative">
                  <IconoBuscar className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 opacity-50" />
                  <input
                    id="busqueda-gallo-libre"
                    type="search"
                    value={busquedaDesafio}
                    onChange={(e) => setBusquedaDesafio(e.target.value)}
                    placeholder="Buscar por anillo, traba o dueño..."
                    className="rol-input rol-input-con-icono text-xs"
                  />
                </div>
              </div>

              <div className="space-y-3">
                <div className="border-l-[3px] border-[var(--rol-roja-acento)] pl-3">
                  <label
                    htmlFor="select-libre-rojo"
                    className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-[var(--rol-roja-texto)]"
                  >
                    Esquina Roja *
                  </label>
                  <select
                    id="select-libre-rojo"
                    value={galloRojoId}
                    onChange={(e) =>
                      setGalloRojoId(
                        e.target.value ? Number(e.target.value) : ""
                      )
                    }
                    className="rol-select text-xs"
                  >
                    <option value="">-- Seleccionar ejemplar --</option>
                    {gallosDesafioFiltrados.map((g) => (
                      <option
                        key={g.id}
                        value={g.id}
                        disabled={g.id === Number(galloAzulId)}
                      >
                        Anillo {g.numeroAnillo} ({g.pesoGramos}g) ·{" "}
                        {g.galpon?.nombreGalpon || `Galpón ${g.galponId}`}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="border-l-[3px] border-[var(--rol-azul-borde)] pl-3">
                  <label
                    htmlFor="select-libre-azul"
                    className="mb-1 block text-[11px] font-extrabold uppercase tracking-wider text-[var(--rol-azul-texto)]"
                  >
                    Esquina Azul *
                  </label>
                  <select
                    id="select-libre-azul"
                    value={galloAzulId}
                    onChange={(e) =>
                      setGalloAzulId(
                        e.target.value ? Number(e.target.value) : ""
                      )
                    }
                    className="rol-select text-xs"
                  >
                    <option value="">-- Seleccionar ejemplar --</option>
                    {gallosDesafioFiltrados.map((g) => (
                      <option
                        key={g.id}
                        value={g.id}
                        disabled={g.id === Number(galloRojoId)}
                      >
                        Anillo {g.numeroAnillo} ({g.pesoGramos}g) ·{" "}
                        {g.galpon?.nombreGalpon || `Galpón ${g.galponId}`}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {diferenciaPesoSel !== null && !conflictoDesafio && (
                <div className="flex items-center justify-between border-t border-[var(--rol-borde-sutil)] pt-3 text-xs">
                  <span className="opacity-70">Diferencia de peso</span>
                  <strong className="font-mono font-black tabular-nums">
                    Δ ±{diferenciaPesoSel} g
                  </strong>
                </div>
              )}

              {conflictoDesafio && (
                <div role="alert" className="rol-alerta rol-alerta-error text-xs">
                  <span>
                    Bloqueado: ambos ejemplares pertenecen a la misma traba o
                    mismo titular.
                  </span>
                </div>
              )}
            </div>

            {/* Columna derecha: condiciones y registro */}
            <div className="flex flex-col justify-between gap-4 p-5">
              <div className="space-y-4">
                {errorDesafio && (
                  <div
                    role="alert"
                    className="rol-alerta rol-alerta-error text-xs"
                  >
                    <span>{errorDesafio}</span>
                  </div>
                )}

                <div>
                  <label
                    htmlFor="motivo-pacto-libre"
                    className="mb-1 block text-[11px] font-bold uppercase tracking-wider opacity-70"
                  >
                    Motivo o detalle *
                  </label>
                  <input
                    id="motivo-pacto-libre"
                    type="text"
                    maxLength={180}
                    value={motivoPacto}
                    onChange={(e) => setMotivoPacto(e.target.value)}
                    placeholder="Ej. Desafío acordado fuera de torneo"
                    className="rol-input text-xs"
                  />
                </div>

                <div>
                  <label
                    htmlFor="monto-apuesta-libre"
                    className="mb-1 block text-[11px] font-bold uppercase tracking-wider opacity-70"
                  >
                    Apuesta referencial (S/) — opcional
                  </label>
                  <input
                    id="monto-apuesta-libre"
                    type="number"
                    step="0.01"
                    min="0"
                    value={montoApuesta}
                    onChange={(e) => setMontoApuesta(e.target.value)}
                    placeholder="Ej. 500.00"
                    className="rol-input font-mono text-xs"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2 border-t border-[var(--rol-borde-sutil)] pt-4">
                <button
                  type="button"
                  disabled={guardandoPacto}
                  onClick={() => setVista("cartelera")}
                  className="rol-btn rol-btn-secundario"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  disabled={guardandoPacto || conflictoDesafio}
                  className="rol-btn rol-btn-primario"
                >
                  <IconoCheck className="h-4 w-4" />
                  <span>
                    {guardandoPacto ? "Registrando..." : "Registrar desafío"}
                  </span>
                </button>
              </div>
            </div>
          </form>
        ) : cargando ? (
          <SkeletonCartelera />
        ) : peleasFiltradas.length === 0 ? (
          <div className="flex h-full flex-col items-center justify-center gap-2.5 p-6 text-center">
            <IconoEspadas className="h-8 w-8 opacity-35" />
            <p className="m-0 text-sm font-bold">
              {peleasOrdenadas.length === 0
                ? "Sin combates programados en la cartelera."
                : "Sin resultados para los filtros actuales."}
            </p>
            {peleasOrdenadas.length === 0 ? (
              <Link
                href="/cotejo"
                className="rol-btn rol-btn-primario rol-btn-sm"
              >
                Ir a Emparejamientos
              </Link>
            ) : (
              <button
                type="button"
                onClick={limpiarFiltros}
                className="rol-btn rol-btn-secundario rol-btn-sm"
              >
                Limpiar filtros
              </button>
            )}
          </div>
        ) : (
          <div className="divide-y divide-[var(--rol-borde-sutil)]">
            {peleasFiltradas.map((pelea) => {
              const indiceProgramada =
                pelea.estado === "Programada"
                  ? programadasOrdenadas.findIndex((p) => p.id === pelea.id)
                  : -1;
              const puedeMover =
                sinFiltrosActivos &&
                pelea.estado === "Programada" &&
                !torneoFinalizado &&
                Boolean(alReordenarPeleas);

              return (
                <FilaCombate
                  key={pelea.id}
                  pelea={pelea}
                  modoProyeccion={modoProyeccion}
                  torneoFinalizado={torneoFinalizado}
                  puedeCargarEnRuedo={puedeCargarEnRuedo}
                  puedeMover={puedeMover}
                  esPrimeraProgramada={indiceProgramada <= 0}
                  esUltimaProgramada={
                    indiceProgramada < 0 ||
                    indiceProgramada >= programadasOrdenadas.length - 1
                  }
                  ocupada={procesandoId === pelea.id}
                  confirmandoAnular={confirmarAnularId === pelea.id}
                  anulando={anulando && confirmarAnularId === pelea.id}
                  alPresentarPelea={alPresentarPelea}
                  alSeleccionarPeleaParaRuedo={alSeleccionarPeleaParaRuedo}
                  alIntercambiarEsquinas={
                    alIntercambiarEsquinas ? manejarIntercambiar : undefined
                  }
                  alMover={puedeMover ? moverPelea : undefined}
                  alSolicitarAnular={
                    alAnularPelea ? setConfirmarAnularId : undefined
                  }
                  alConfirmarAnular={
                    alAnularPelea ? confirmarAnulacion : undefined
                  }
                />
              );
            })}
          </div>
        )}
      </main>
    </div>
  );
}