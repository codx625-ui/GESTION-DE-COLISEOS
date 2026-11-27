"use client";

import {
  IconoDolar,
  IconoImprimir,
  IconoIntercambio,
  IconoRecibo,
  IconoReloj,
} from "@/componentes/comunes/Iconos";
import { ETIQUETAS_ESTADO_EVENTO } from "@/servicios/utilidadesTorneo";
import {
  ETIQUETAS_ESTADO_CAJA,
  exportarCsvCortesTesoreria,
  exportarCsvFuentesIngresoTesoreria,
  exportarCsvHistorialTesoreria,
  exportarCsvMovimientosTesoreria,
  formatearFechaLimaTesoreria,
  formatearHoraLimaTesoreria,
  formatearSolesTesoreria,
} from "@/servicios/utilidadesTesoreria";
import type {
  BitacoraTesoreriaRegistro,
  ReporteConsolidadoTesoreria,
} from "@/types/gallera";

interface PropiedadesPanelReportes {
  reporte: ReporteConsolidadoTesoreria | null;
  historialCompleto: BitacoraTesoreriaRegistro[];
  cargando: boolean;
  alImprimir: () => void;
  alDescargarHistorialCsv: () => Promise<void>;
}

export function PanelReportesTesoreria({
  reporte,
  historialCompleto,
  cargando,
  alImprimir,
  alDescargarHistorialCsv,
}: PropiedadesPanelReportes) {
  if (cargando && !reporte) {
    return (
      <div
        role="status"
        aria-label="Cargando reporte consolidado"
        className="space-y-4"
      >
        <div className="h-24 animate-pulse rounded-2xl bg-zinc-800/60" />
        <div className="h-52 animate-pulse rounded-2xl bg-zinc-800/60" />
      </div>
    );
  }

  if (!reporte) {
    return (
      <div className="tesoreria-estado-vacio flex flex-col items-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/40 px-6 py-10 text-center">
        <span className="tesoreria-icono-vacio mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-800 text-zinc-400">
          <IconoRecibo className="h-6 w-6" />
        </span>
        <p className="text-sm font-bold text-zinc-200">
          Reporte de tesorería no disponible
        </p>
        <p className="mt-1 text-xs text-zinc-400">
          Presione Actualizar para generar el reporte consolidado del evento.
        </p>
      </div>
    );
  }

  const { estadoCaja, resumenCaja, cortes } = reporte;

  return (
    <section className="tesoreria-panel-contenido tesoreria-reporte-imprimible space-y-5 rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-5">
      {/* Barra de exportación (oculta al imprimir) */}
      <div className="tesoreria-tarjeta flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4 print:hidden">
        <div>
          <h3 className="text-sm font-black uppercase tracking-wider text-zinc-100">
            Reportes y exportación de tesorería
          </h3>
          <p className="text-xs text-zinc-400">
            Imprima el reporte consolidado completo o exporte los libros en CSV
            compatible con Excel.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={() => exportarCsvFuentesIngresoTesoreria(reporte)}
            className="op-boton-secundario inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-200 transition hover:bg-zinc-700"
          >
            <IconoDolar className="h-4 w-4" />
            <span>CSV Ingresos por origen</span>
          </button>
          <button
            type="button"
            onClick={alImprimir}
            className="op-boton-primario inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-black uppercase tracking-wide text-zinc-950 transition hover:bg-amber-400"
          >
            <IconoImprimir className="h-4 w-4" />
            <span>Imprimir / PDF completo</span>
          </button>
          <button
            type="button"
            disabled={resumenCaja.movimientos.length === 0}
            onClick={() =>
              exportarCsvMovimientosTesoreria(
                reporte.eventoId,
                resumenCaja.movimientos
              )
            }
            className="op-boton-secundario inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-200 transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <IconoIntercambio className="h-4 w-4" />
            <span>CSV Movimientos</span>
          </button>
          <button
            type="button"
            disabled={cortes.length === 0}
            onClick={() => exportarCsvCortesTesoreria(reporte.eventoId, cortes)}
            className="op-boton-secundario inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-200 transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <IconoRecibo className="h-4 w-4" />
            <span>CSV Cortes</span>
          </button>
          <button
            type="button"
            disabled={reporte.totalAccionesHistorial === 0}
            onClick={() => {
              if (historialCompleto.length >= reporte.totalAccionesHistorial) {
                exportarCsvHistorialTesoreria(
                  reporte.eventoId,
                  historialCompleto
                );
              } else {
                void alDescargarHistorialCsv();
              }
            }}
            className="op-boton-secundario inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-200 transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            <IconoReloj className="h-4 w-4" />
            <span>CSV Bitácora ({reporte.totalAccionesHistorial})</span>
          </button>
        </div>
      </div>

      {/* Documento oficial del reporte */}
      <article className="tesoreria-tarjeta tesoreria-documento-imprimible space-y-5 rounded-2xl border border-zinc-800 bg-zinc-950/85 p-5">
        <header className="flex flex-col gap-3 border-b border-zinc-800 pb-4 sm:flex-row sm:items-start sm:justify-between">
          <div>
            <p className="text-[11px] font-black uppercase tracking-widest text-amber-400">
              {reporte.nombreEmpresa} · Reporte oficial de tesorería
            </p>
            <h2 className="mt-1 text-xl font-black text-white">
              Evento N.° {reporte.numeroEvento}: {reporte.nombreEvento}
            </h2>
            <p className="mt-1 text-xs text-zinc-400">
              Fecha del evento: {formatearFechaLimaTesoreria(reporte.fechaEvento)}{" "}
              · Estado evento: {ETIQUETAS_ESTADO_EVENTO[reporte.estadoEvento]} ·
              Estado caja: {ETIQUETAS_ESTADO_CAJA[estadoCaja.estadoCaja]}
            </p>
          </div>
          <div className="text-xs text-zinc-400 sm:text-right">
            <p>
              Emitido el{" "}
              <strong className="text-zinc-200">
                {formatearFechaLimaTesoreria(reporte.fechaGeneracion)}
              </strong>{" "}
              a las{" "}
              <strong className="text-zinc-200">
                {formatearHoraLimaTesoreria(reporte.fechaGeneracion)}
              </strong>{" "}
              (Lima)
            </p>
            <p className="mt-0.5">
              Generado por:{" "}
              <strong className="text-zinc-200">{reporte.generadoPor}</strong>
            </p>
          </div>
        </header>

        {/* 1. Resumen ejecutivo de caja */}
        <section className="space-y-2.5">
          <h3 className="tesoreria-titulo-seccion text-xs font-black uppercase tracking-wider text-zinc-300">
            1. Resumen de caja de tesorería
          </h3>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
              <span className="text-[10px] font-bold uppercase text-zinc-400">
                Ingresos totales (incluye comisión)
              </span>
              <p className="mt-1 text-lg font-black tabular-nums text-emerald-400">
                {formatearSolesTesoreria(resumenCaja.totalIngresosSoles)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
              <span className="text-[10px] font-bold uppercase text-zinc-400">
                Egresos vigentes
              </span>
              <p className="mt-1 text-lg font-black tabular-nums text-rose-400">
                {formatearSolesTesoreria(resumenCaja.totalEgresosSoles)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
              <span className="text-[10px] font-bold uppercase text-zinc-400">
                Saldo del libro (referencial)
              </span>
              <p className="mt-1 text-lg font-black tabular-nums text-white">
                {formatearSolesTesoreria(estadoCaja.saldoTotalCajaSoles)}
              </p>
              <span className="block text-[11px] text-zinc-400">
                Efec.:{" "}
                {formatearSolesTesoreria(estadoCaja.efectivoEsperadoCajaSoles)} ·
                Dig.: {formatearSolesTesoreria(estadoCaja.saldoDigitalSoles)}
              </span>
            </div>
          </div>
        </section>
      </article>
    </section>
  );
}
