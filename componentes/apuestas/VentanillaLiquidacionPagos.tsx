"use client";

import React, { useEffect, useMemo, useState } from "react";
import {
  IconoBuscar,
  IconoCandado,
  IconoCheck,
} from "@/componentes/comunes/Iconos";
import { apiGallera } from "@/servicios/apiServicio";
import type {
  AporteApuesta,
  CobroApostadorAporte,
  ResumenApuestasPelea,
  ResumenPeleaApuestasLigero,
  VentanaApuestasEstado,
} from "@/types/gallera";
import {
  formatearFechaHoraLima,
  formatearSoles,
  obtenerMensajeErrorApi,
} from "./utilidadesApuestas";

function formatearMmSs(segundos: number): string {
  const s = Math.max(0, Math.floor(segundos));
  const min = Math.floor(s / 60);
  const seg = s % 60;
  return `${String(min).padStart(2, "0")}:${String(seg).padStart(2, "0")}`;
}

interface PropiedadesVentanillaLiquidacionPagos {
  eventoId: number;
  pelea: ResumenApuestasPelea;
  peleas?: ResumenPeleaApuestasLigero[];
  ventanaActivaEvento?: VentanaApuestasEstado | null;
  pagosBloqueados?: boolean;
  motivoBloqueoPagos?: string | null;
  alAbrirTicket: (aporte: AporteApuesta) => void;
  alSolicitarLiquidar: (pelea: ResumenApuestasPelea) => void;
  alSolicitarEntregar: (aporte: AporteApuesta) => void;
  alSolicitarEntregarLote: (
    aporteIds: number[],
    descripcion: string,
    montoTotal: number
  ) => void;
  alSolicitarDevolverSinCalce: (aporte: AporteApuesta) => void;
  alSolicitarConciliarPelea: (pelea: ResumenApuestasPelea) => void;
}

type FiltroLista = "ganadores" | "entregados";

export function VentanillaLiquidacionPagos({
  eventoId,
  pelea,
  peleas = [],
  ventanaActivaEvento = null,
  pagosBloqueados,
  motivoBloqueoPagos,
  alAbrirTicket,
  alSolicitarLiquidar,
  alSolicitarEntregar,
  alSolicitarEntregarLote,
  alSolicitarDevolverSinCalce,
  alSolicitarConciliarPelea,
}: PropiedadesVentanillaLiquidacionPagos) {
  const [filtroLista, setFiltroLista] = useState<FiltroLista>("ganadores");
  const [relojBloqueo, setRelojBloqueo] = useState<{
    firma: string;
    segundosTranscurridos: number;
  }>({ firma: "", segundosTranscurridos: 0 });

  const firmaBloqueo = `${ventanaActivaEvento?.id ?? 0}:${
    ventanaActivaEvento?.peleaId ?? 0
  }:${ventanaActivaEvento?.segundosRestantes ?? 0}:${
    ventanaActivaEvento?.fechaFinProgramadaUtc ?? ""
  }:${ventanaActivaEvento?.estaAbiertaVigente ? "1" : "0"}`;

  const segundosBaseBloqueo = ventanaActivaEvento?.segundosRestantes ?? 0;
  const segundosTranscurridosBloqueo =
    relojBloqueo.firma === firmaBloqueo
      ? relojBloqueo.segundosTranscurridos
      : 0;
  const segundosRestantesBloqueo = Math.max(
    0,
    segundosBaseBloqueo - segundosTranscurridosBloqueo
  );

  useEffect(() => {
    if (
      !ventanaActivaEvento?.estaAbiertaVigente ||
      segundosBaseBloqueo <= 0
    ) {
      return;
    }
    const id = window.setInterval(() => {
      setRelojBloqueo((prev) =>
        prev.firma === firmaBloqueo
          ? {
              firma: firmaBloqueo,
              segundosTranscurridos: prev.segundosTranscurridos + 1,
            }
          : { firma: firmaBloqueo, segundosTranscurridos: 1 }
      );
    }, 1000);
    return () => window.clearInterval(id);
  }, [
    ventanaActivaEvento?.estaAbiertaVigente,
    segundosBaseBloqueo,
    firmaBloqueo,
  ]);

  const bloqueoPagosVigente =
    Boolean(pagosBloqueados ?? pelea.pagosBloqueados) &&
    (!ventanaActivaEvento ||
      !ventanaActivaEvento.estaAbiertaVigente ||
      segundosRestantesBloqueo > 0);

  const textoMotivoBloqueo =
    motivoBloqueoPagos ??
    pelea.motivoBloqueoPagos ??
    (ventanaActivaEvento
      ? `Los pagos de premios están bloqueados automáticamente mientras están abiertas las apuestas de la Pelea #${ventanaActivaEvento.numeroPelea}.`
      : "Los pagos están bloqueados temporalmente mientras una ventana de apuestas está abierta.");

  const [terminoBusqueda, setTerminoBusqueda] = useState("");
  const [buscandoGlobal, setBuscandoGlobal] = useState(false);
  const [errorBusquedaGlobal, setErrorBusquedaGlobal] = useState<string | null>(
    null
  );
  const [resultadosGlobales, setResultadosGlobales] = useState<
    CobroApostadorAporte[] | null
  >(null);

  const peleaEnCurso =
    pelea.estadoPelea === "EnRuedo" || pelea.estadoPelea === "Pausada";
  const listaParaLiquidar = pelea.estaFinalizada && !pelea.estaLiquidada;
  const listaParaConciliar =
    pelea.estaLiquidada &&
    !pelea.conciliadaConTesoreria &&
    pelea.comisionRetenidaSoles > 0;

  const esquinaGanadora = useMemo<"Rojo" | "Azul" | null>(() => {
    const etiqueta = (pelea.resultadoOficialEtiqueta || "").toLowerCase();
    if (etiqueta.includes("rojo")) return "Rojo";
    if (etiqueta.includes("azul")) return "Azul";
    return null;
  }, [pelea.resultadoOficialEtiqueta]);

  const todosAportes = useMemo(() => {
    return [...pelea.aportesRojos, ...pelea.aportesAzules]
      .filter((a) => a.estado !== "Cancelado")
      .sort((a, b) => {
        if (b.montoPendienteEntregaSoles !== a.montoPendienteEntregaSoles) {
          return b.montoPendienteEntregaSoles - a.montoPendienteEntregaSoles;
        }
        return b.montoPremioPagadoSoles - a.montoPremioPagadoSoles;
      });
  }, [pelea.aportesRojos, pelea.aportesAzules]);

  const ganadoresPelea = useMemo(() => {
    return todosAportes.filter((a) => {
      if (a.montoPremioPagadoSoles > 0) return true;
      if (!pelea.estaLiquidada && esquinaGanadora) {
        return a.lado === esquinaGanadora;
      }
      if (pelea.estaLiquidada && !esquinaGanadora) {
        return a.montoPendienteEntregaSoles > 0 || a.montoReembolsadoSoles > 0;
      }
      return false;
    });
  }, [todosAportes, pelea.estaLiquidada, esquinaGanadora]);

  const pendientesEntregaPelea = useMemo(
    () =>
      todosAportes.filter(
        (a) => pelea.estaLiquidada && a.montoPendienteEntregaSoles > 0
      ),
    [todosAportes, pelea.estaLiquidada]
  );

  const [pagadosEvento, setPagadosEvento] = useState<AporteApuesta[]>([]);
  const [duenioPorGalpon, setDuenioPorGalpon] = useState<Record<string, string>>(
    {}
  );

  useEffect(() => {
    let cancelado = false;
    apiGallera
      .obtenerGalpones(eventoId)
      .then((lista) => {
        if (cancelado) return;
        const mapa: Record<string, string> = {};
        for (const g of lista) {
          mapa[g.nombreGalpon.trim().toLowerCase()] = g.nombreDuenio;
        }
        setDuenioPorGalpon(mapa);
      })
      .catch(() => {});
    return () => {
      cancelado = true;
    };
  }, [eventoId]);

  const galponGanador =
    esquinaGanadora === "Rojo"
      ? pelea.nombreGalponRoja
      : esquinaGanadora === "Azul"
      ? pelea.nombreGalponAzul
      : null;
  const duenioGanador = galponGanador
    ? duenioPorGalpon[galponGanador.trim().toLowerCase()] ?? null
    : null;

  const firmaPeleasFinalizadas = useMemo(
    () =>
      peleas
        .filter((p) => p.estadoPelea === "Finalizada")
        .map((p) => `${p.peleaId}:${p.cantidadPendientesEntrega}:${p.estaLiquidada ? 1 : 0}`)
        .join("|"),
    [peleas]
  );

  useEffect(() => {
    if (filtroLista !== "entregados") return;
    let cancelado = false;
    const idsPeleas = Array.from(
      new Set([
        ...peleas
          .filter((p) => p.estadoPelea === "Finalizada")
          .map((p) => p.peleaId),
        pelea.peleaId,
      ])
    );

    const cargarPagadosEvento = async () => {
      try {
        const resumenes = await Promise.all(
          idsPeleas.map((id) =>
            id === pelea.peleaId
              ? Promise.resolve(pelea)
              : apiGallera
                  .obtenerApuestasPelea(eventoId, id)
                  .catch(() => null)
          )
        );
        if (cancelado) return;
        const mapaUnico = new Map<number, AporteApuesta>();
        for (const r of resumenes) {
          if (!r) continue;
          for (const a of [...r.aportesRojos, ...r.aportesAzules]) {
            if (a.entregado && a.estado !== "Cancelado") {
              mapaUnico.set(a.id, a);
            }
          }
        }
        const lista = Array.from(mapaUnico.values()).sort((a, b) => {
          const fa = a.fechaEntrega ? new Date(a.fechaEntrega).getTime() : 0;
          const fb = b.fechaEntrega ? new Date(b.fechaEntrega).getTime() : 0;
          return fb - fa;
        });
        setPagadosEvento(lista);
      } catch {
        // Mantener lista previa si falla la consulta
      }
    };

    void cargarPagadosEvento();
    return () => {
      cancelado = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [eventoId, filtroLista, pelea.peleaId, firmaPeleasFinalizadas]);

  const totalPendientePelea = useMemo(
    () =>
      pendientesEntregaPelea.reduce(
        (acc, a) => acc + a.montoPendienteEntregaSoles,
        0
      ),
    [pendientesEntregaPelea]
  );

  const aportesFiltrados = useMemo(() => {
    const base: AporteApuesta[] =
      filtroLista === "entregados" ? pagadosEvento : ganadoresPelea;

    const q = terminoBusqueda.trim().toLowerCase();
    if (!q) return base;

    return base.filter((a) => {
      const nombre = a.nombreApostador.toLowerCase();
      const dni = (a.documentoIdentidad || "").toLowerCase();
      const idStr = `#${a.id}`;
      return (
        nombre.includes(q) ||
        dni.includes(q) ||
        idStr.includes(q) ||
        String(a.id).includes(q)
      );
    });
  }, [filtroLista, ganadoresPelea, pagadosEvento, terminoBusqueda]);

  const ejecutarBusquedaGlobal = async (e: React.FormEvent) => {
    e.preventDefault();
    const limpio = terminoBusqueda.trim();
    if (!limpio) {
      setResultadosGlobales(null);
      setErrorBusquedaGlobal(null);
      return;
    }
    setBuscandoGlobal(true);
    setErrorBusquedaGlobal(null);
    try {
      const res = await apiGallera.buscarApostadoresApuestas(eventoId, limpio);
      setResultadosGlobales(res.aportesCoincidentes);
    } catch (err: unknown) {
      setErrorBusquedaGlobal(obtenerMensajeErrorApi(err));
    } finally {
      setBuscandoGlobal(false);
    }
  };

  const pendientesGlobales = useMemo(() => {
    if (!resultadosGlobales) return [];
    return resultadosGlobales.filter((a) => a.montoPendienteEntregaSoles > 0);
  }, [resultadosGlobales]);

  const totalPendienteGlobal = useMemo(
    () =>
      pendientesGlobales.reduce(
        (acc, a) => acc + a.montoPendienteEntregaSoles,
        0
      ),
    [pendientesGlobales]
  );

  const claseBordeGanador =
    esquinaGanadora === "Rojo"
      ? "ap-esquina-roja"
      : esquinaGanadora === "Azul"
      ? "ap-esquina-azul"
      : "";

  return (
    <div className="space-y-3.5">
      {bloqueoPagosVigente && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-950/35 px-3.5 py-2.5 text-xs text-amber-100"
        >
          <div className="flex items-center gap-2">
            <IconoCandado className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              <strong>Pagos bloqueados automáticamente:</strong>{" "}
              {textoMotivoBloqueo}
            </span>
          </div>
          {ventanaActivaEvento && segundosRestantesBloqueo > 0 && (
            <span className="rounded-lg bg-amber-500/20 px-2.5 py-0.5 font-mono text-xs font-black text-amber-300">
              Se habilitan en {formatearMmSs(segundosRestantesBloqueo)}
            </span>
          )}
        </div>
      )}

      {/* Resumen superior compacto en 3 cards ajustadas */}
      <section className="grid grid-cols-1 gap-3 md:grid-cols-2 lg:grid-cols-12">
        {/* Bloque 1: Resultado / liquidación */}
        <div
          className={`ap-superficie flex flex-col justify-between gap-2 rounded-2xl p-3.5 sm:p-4 lg:col-span-4 ${claseBordeGanador}`}
        >
          <div className="flex items-center justify-between gap-2">
            <span className="ap-texto-sec truncate text-[10.5px] font-bold uppercase tracking-wider">
              Resultado · Pelea #{pelea.numeroPelea}
            </span>
            <span className="ap-suave shrink-0 rounded-full px-2 py-0.5 text-[10.5px] font-bold">
              {pelea.estadoPeleaEtiqueta}
            </span>
          </div>

          <div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-0.5">
            <h2 className="truncate text-lg font-black tracking-tight sm:text-xl">
              {pelea.resultadoOficialEtiqueta}
            </h2>
            {galponGanador && (
              <p className="ap-texto-sec truncate text-xs">
                <strong className="font-bold text-current">{galponGanador}</strong>
                {duenioGanador ? ` · ${duenioGanador}` : ""}
              </p>
            )}
          </div>

          {(listaParaLiquidar || listaParaConciliar) && (
            <div className="pt-0.5">
              {listaParaLiquidar ? (
                <button
                  type="button"
                  onClick={() => alSolicitarLiquidar(pelea)}
                  className="ap-btn-primario h-8 w-full cursor-pointer rounded-xl px-3 text-xs font-black"
                >
                  Liquidar apuestas de Pelea #{pelea.numeroPelea}
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => alSolicitarConciliarPelea(pelea)}
                  className="ap-btn-secundario h-8 w-full cursor-pointer rounded-xl px-3 text-xs font-bold"
                >
                  Conciliar comisión ({formatearSoles(pelea.comisionRetenidaSoles)})
                </button>
              )}
            </div>
          )}
        </div>

        {/* Bloque 2: Buscador rápido */}
        <div className="ap-superficie flex flex-col justify-between gap-2 rounded-2xl p-3.5 sm:p-4 lg:col-span-5">
          <span className="ap-texto-sec text-[10.5px] font-bold uppercase tracking-wider">
            Buscar apostador o ticket
          </span>

          <form
            onSubmit={ejecutarBusquedaGlobal}
            className="flex flex-col gap-2 sm:flex-row sm:items-center"
          >
            <div className="relative flex-1">
              <IconoBuscar className="ap-texto-tenue pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2" />
              <input
                type="search"
                aria-label="Buscar apostador por DNI, nombre o número de ticket"
                value={terminoBusqueda}
                onChange={(e) => {
                  const valor = e.target.value;
                  setTerminoBusqueda(valor);
                  if (!valor.trim()) {
                    setResultadosGlobales(null);
                    setErrorBusquedaGlobal(null);
                  }
                }}
                placeholder="DNI, nombre o #ID de ticket..."
                className="ap-campo h-9 w-full rounded-xl pl-8 pr-3 text-xs sm:text-sm"
              />
            </div>

            <button
              type="submit"
              disabled={buscandoGlobal || !terminoBusqueda.trim()}
              className="ap-btn-primario h-9 shrink-0 cursor-pointer rounded-xl px-3.5 text-xs font-black disabled:cursor-not-allowed disabled:opacity-45"
              title="Buscar en todas las peleas del evento"
            >
              {buscandoGlobal ? "Buscando..." : "En evento"}
            </button>
          </form>

          {errorBusquedaGlobal && (
            <p className="text-xs text-red-400">{errorBusquedaGlobal}</p>
          )}
        </div>

        {/* Bloque 3: Total pendiente de entrega */}
        <div className="ap-superficie flex flex-col justify-between gap-2 rounded-2xl p-3.5 sm:p-4 md:col-span-2 lg:col-span-3">
          <div className="flex items-center justify-between gap-2">
            <span className="ap-texto-sec text-[10.5px] font-bold uppercase tracking-wider">
              Total a pagar
            </span>
            <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 font-mono text-[10.5px] font-bold text-emerald-400">
              {pelea.estaLiquidada
                ? `${pendientesEntregaPelea.length} por pagar`
                : `${ganadoresPelea.length} ganadores`}
            </span>
          </div>

          <p className="font-mono text-2xl font-black tracking-tight tabular-nums text-emerald-400">
            {formatearSoles(totalPendientePelea)}
          </p>

          {pendientesEntregaPelea.length > 1 && (
            <button
              type="button"
              disabled={bloqueoPagosVigente}
              onClick={() =>
                alSolicitarEntregarLote(
                  pendientesEntregaPelea.map((a) => a.id),
                  `Se marcarán como entregados ${pendientesEntregaPelea.length} cobros pendientes de la Pelea #${pelea.numeroPelea}.`,
                  totalPendientePelea
                )
              }
              className="h-8 w-full cursor-pointer rounded-xl bg-emerald-600 px-3 text-xs font-black text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-45"
            >
              {bloqueoPagosVigente
                ? "Pagos bloqueados"
                : `Pagar todos (${pendientesEntregaPelea.length})`}
            </button>
          )}
        </div>
      </section>

      {/* Resultados de búsqueda global en el evento */}
      {resultadosGlobales !== null && (
        <section className="ap-superficie space-y-2.5 rounded-2xl p-3.5 sm:p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="h-2 w-2 rounded-full bg-amber-400" />
              <span className="text-xs font-bold">
                Resultados en todo el evento ({resultadosGlobales.length})
              </span>
            </div>

            <div className="flex items-center gap-2">
              {pendientesGlobales.length > 0 && (
                <button
                  type="button"
                  disabled={bloqueoPagosVigente}
                  onClick={() =>
                    alSolicitarEntregarLote(
                      pendientesGlobales.map((x) => x.aporteId),
                      `Entrega consolidada de ${pendientesGlobales.length} ticket(s) encontrados para "${terminoBusqueda.trim()}".`,
                      totalPendienteGlobal
                    )
                  }
                  className="cursor-pointer rounded-xl bg-emerald-600 px-3 py-1 text-xs font-black text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  {bloqueoPagosVigente
                    ? "Pagos bloqueados"
                    : `Pagar bloque (${formatearSoles(totalPendienteGlobal)})`}
                </button>
              )}
              <button
                type="button"
                onClick={() => setResultadosGlobales(null)}
                className="ap-btn-secundario cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold"
              >
                Cerrar
              </button>
            </div>
          </div>

          {resultadosGlobales.length === 0 ? (
            <p className="ap-texto-sec text-xs">
              No se encontraron tickets en el evento para «
              {terminoBusqueda.trim()}».
            </p>
          ) : (
            <div
              className={`ap-divisor divide-y ${
                resultadosGlobales.length > 6
                  ? "ap-scroll-puestos max-h-[372px] overflow-y-auto pr-1.5"
                  : ""
              }`}
            >
              {resultadosGlobales.map((item) => (
                <div
                  key={item.aporteId}
                  className="flex flex-wrap items-center justify-between gap-2.5 py-2.5 text-xs first:pt-1 last:pb-0"
                >
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono font-bold text-amber-400">
                        #{item.aporteId}
                      </span>
                      <span className="font-bold">{item.nombreApostador}</span>
                      <span className="ap-suave rounded-md px-2 py-0.5 text-[11px]">
                        Pelea #{item.numeroPelea} · {item.lado}
                      </span>
                    </div>
                    <p className="ap-texto-sec mt-0.5 text-[11px]">
                      {item.estadoEtiqueta} · Aporte{" "}
                      {formatearSoles(item.montoAportadoSoles)}
                    </p>
                  </div>

                  <div className="shrink-0">
                    {item.montoPendienteEntregaSoles > 0 ? (
                      <button
                        type="button"
                        disabled={bloqueoPagosVigente}
                        onClick={() =>
                          alSolicitarEntregarLote(
                            [item.aporteId],
                            `Entrega del Ticket #${item.aporteId} (Pelea #${item.numeroPelea}) para ${item.nombreApostador}.`,
                            item.montoPendienteEntregaSoles
                          )
                        }
                        className="cursor-pointer rounded-xl bg-emerald-600 px-3 py-1 font-mono text-xs font-black text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {bloqueoPagosVigente
                          ? "Bloqueado"
                          : `Pagar ${formatearSoles(
                              item.montoPendienteEntregaSoles
                            )}`}
                      </button>
                    ) : item.entregado ? (
                      <span className="inline-flex items-center gap-1 font-bold text-emerald-400">
                        <IconoCheck className="h-3.5 w-3.5" />
                        Entregado
                      </span>
                    ) : (
                      <span className="ap-texto-tenue">Sin cobro</span>
                    )}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      )}

      {/* Lista principal con caja de scroll propia (máximo 6 filas visibles) */}
      <section className="ap-superficie space-y-3 rounded-2xl p-3.5 sm:p-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="ap-segmentos inline-flex items-center gap-1">
            {(
              [
                {
                  id: "ganadores",
                  etiqueta: "Ganadores",
                  cuenta: ganadoresPelea.length,
                },
                {
                  id: "entregados",
                  etiqueta: "Pagados",
                  cuenta: pagadosEvento.length,
                },
              ] as const
            ).map((op) => {
              const activo = filtroLista === op.id;
              return (
                <button
                  key={op.id}
                  type="button"
                  onClick={() => setFiltroLista(op.id)}
                  className={`ap-segmento-btn inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-xs font-bold ${
                    activo ? "ap-segmento-activo shadow-xs" : ""
                  }`}
                >
                  <span>{op.etiqueta}</span>
                  <span
                    className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] ${
                      activo
                        ? "bg-black/15 text-current"
                        : "bg-zinc-500/15 text-current opacity-80"
                    }`}
                  >
                    {op.cuenta}
                  </span>
                </button>
              );
            })}
          </div>

          <span className="ap-texto-tenue text-xs">
            Mostrando {aportesFiltrados.length} de{" "}
            {filtroLista === "entregados"
              ? pagadosEvento.length
              : ganadoresPelea.length}
          </span>
        </div>

        {aportesFiltrados.length === 0 ? (
          <div className="py-8 text-center">
            <p className="text-sm font-semibold">
              No hay registros en esta vista
            </p>
            <p className="ap-texto-tenue mt-1 text-xs">
              {terminoBusqueda.trim()
                ? `Sin coincidencias locales para «${terminoBusqueda.trim()}». Prueba con el botón "En evento".`
                : !pelea.estaFinalizada && filtroLista === "ganadores"
                ? "Los ganadores aparecerán aquí en cuanto el Juez registre el fallo oficial."
                : `No hay apuestas en la categoría seleccionada para la Pelea #${pelea.numeroPelea}.`}
            </p>
          </div>
        ) : (
          <div
            className={`ap-divisor divide-y ${
              aportesFiltrados.length > 6
                ? "ap-scroll-puestos max-h-[372px] overflow-y-auto pr-1.5"
                : ""
            }`}
          >
            {aportesFiltrados.map((a) => {
              const pendienteEntrega =
                pelea.estaLiquidada && a.montoPendienteEntregaSoles > 0;
              const puedeDevolverAnticipado =
                peleaEnCurso && a.montoPendienteSoles > 0;
              const esRojo = a.lado === "Rojo";

              return (
                <article
                  key={a.id}
                  className="flex flex-col gap-2 py-2.5 first:pt-1 last:pb-0 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-black text-amber-400">
                        #{a.id}
                      </span>
                      <h3 className="truncate text-sm font-bold">
                        {a.nombreApostador}
                      </h3>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide ${
                          esRojo
                            ? "bg-red-500/15 text-red-400"
                            : "bg-sky-500/15 text-sky-400"
                        }`}
                      >
                        {a.lado}
                      </span>
                    </div>

                    <div className="ap-texto-sec mt-0.5 flex flex-wrap items-center gap-x-3 gap-y-0.5 text-xs">
                      {a.documentoIdentidad && (
                        <span className="font-mono">
                          DNI {a.documentoIdentidad}
                        </span>
                      )}
                      <span>
                        Aporte:{" "}
                        <strong className="font-mono">
                          {formatearSoles(a.montoAportadoSoles)}
                        </strong>
                      </span>
                      {a.montoReembolsadoSoles > 0 && (
                        <span className="text-amber-400">
                          Devolución:{" "}
                          <strong className="font-mono">
                            {formatearSoles(a.montoReembolsadoSoles)}
                          </strong>
                        </span>
                      )}
                      {a.montoReembolsoAnticipadoEntregadoSoles > 0 && (
                        <span className="ap-texto-tenue">
                          Anticipado:{" "}
                          <span className="font-mono">
                            {formatearSoles(
                              a.montoReembolsoAnticipadoEntregadoSoles
                            )}
                          </span>
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2.5 sm:justify-end">
                    <div className="text-left sm:text-right">
                      <div className="flex items-baseline gap-1.5 sm:justify-end">
                        <span className="ap-texto-tenue text-[10px] font-bold uppercase tracking-wider">
                          {pendienteEntrega
                            ? "Por entregar"
                            : a.montoPremioPagadoSoles > 0
                            ? "Premio"
                            : "Estado"}
                        </span>
                        <span
                          className={`font-mono text-sm font-black tabular-nums sm:text-base ${
                            pendienteEntrega ? "text-emerald-400" : ""
                          }`}
                        >
                          {pendienteEntrega
                            ? formatearSoles(a.montoPendienteEntregaSoles)
                            : a.montoPremioPagadoSoles > 0
                            ? formatearSoles(a.montoPremioPagadoSoles)
                            : formatearSoles(a.montoAportadoSoles)}
                        </span>
                      </div>

                      <div>
                        {a.entregado ? (
                          <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-400">
                            <IconoCheck className="h-3 w-3" />
                            Entregado ({formatearFechaHoraLima(a.fechaEntrega)})
                          </span>
                        ) : pendienteEntrega ? (
                          <span className="text-[11px] font-semibold text-amber-400">
                            Pendiente de pago
                          </span>
                        ) : puedeDevolverAnticipado ? (
                          <span className="text-[11px] font-semibold text-sky-400">
                            Sin calce: {formatearSoles(a.montoPendienteSoles)}
                          </span>
                        ) : (
                          <span className="ap-texto-tenue text-[11px]">
                            {a.estadoEtiqueta}
                          </span>
                        )}
                      </div>
                    </div>

                    <div className="flex items-center gap-1.5">
                      {pendienteEntrega && (
                        <button
                          type="button"
                          disabled={bloqueoPagosVigente}
                          onClick={() => alSolicitarEntregar(a)}
                          className="h-8 cursor-pointer rounded-xl bg-emerald-600 px-3.5 text-xs font-black text-white transition hover:bg-emerald-500 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {bloqueoPagosVigente ? "Bloqueado" : "Pagar"}
                        </button>
                      )}

                      {puedeDevolverAnticipado && (
                        <button
                          type="button"
                          disabled={bloqueoPagosVigente}
                          onClick={() => alSolicitarDevolverSinCalce(a)}
                          className="h-8 cursor-pointer rounded-xl bg-amber-500/15 px-3 text-xs font-bold text-amber-400 transition hover:bg-amber-500/25 disabled:cursor-not-allowed disabled:opacity-45"
                        >
                          {bloqueoPagosVigente ? "Bloqueado" : "Devolver"}
                        </button>
                      )}

                      <button
                        type="button"
                        onClick={() => alAbrirTicket(a)}
                        className="ap-btn-secundario h-8 cursor-pointer rounded-xl px-3 text-xs font-semibold"
                      >
                        Recibo
                      </button>
                    </div>
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>
    </div>
  );
}
