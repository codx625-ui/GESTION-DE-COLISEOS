"use client";

import { IconoImprimir, IconoRecibo } from "@/componentes/comunes/Iconos";
import { ETIQUETAS_ESTADO_EVENTO } from "@/servicios/utilidadesTorneo";
import {
  ETIQUETAS_ESTADO_CAJA,
  ETIQUETAS_TIPO_CORTE,
  agruparIngresosPropiosPorRolTesoreria,
  exportarCsvCortesTesoreria,
  exportarCsvFuentesIngresoTesoreria,
  exportarCsvHistorialTesoreria,
  exportarCsvMovimientosTesoreria,
  formatearFechaHoraLimaTesoreria,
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

  const { estadoCaja, resumenCaja, cortes, totalesSistema } = reporte;
  const desgloseMetodo = resumenCaja.desglosePorMetodo ?? [];
  const desgloseCategoria = resumenCaja.desglosePorCategoria ?? [];
  const ingresosPorRol = agruparIngresosPropiosPorRolTesoreria(
    resumenCaja.movimientos
  );
  const saldoDisponibleEgresos =
    (resumenCaja.totalIngresosPropiosCajaSoles ?? 0) -
    resumenCaja.totalEgresosSoles;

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
            className="op-boton-secundario cursor-pointer rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-200 transition hover:bg-zinc-700"
          >
            CSV Ingresos por origen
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
            className="op-boton-secundario cursor-pointer rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-200 transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            CSV Movimientos
          </button>
          <button
            type="button"
            disabled={cortes.length === 0}
            onClick={() => exportarCsvCortesTesoreria(reporte.eventoId, cortes)}
            className="op-boton-secundario cursor-pointer rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-200 transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            CSV Cortes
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
            className="op-boton-secundario cursor-pointer rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-200 transition hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-40"
          >
            CSV Bitácora ({reporte.totalAccionesHistorial})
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
          <div className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
              <span className="text-[10px] font-bold uppercase text-zinc-400">
                Fondo inicial efectivo
              </span>
              <p className="mt-1 text-lg font-black tabular-nums text-zinc-100">
                {formatearSolesTesoreria(estadoCaja.fondoInicialEfectivoSoles)}
              </p>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/70 p-3">
              <span className="text-[10px] font-bold uppercase text-zinc-400">
                Ingresos totales (incluye comisión)
              </span>
              <p className="mt-1 text-lg font-black tabular-nums text-emerald-400">
                {formatearSolesTesoreria(resumenCaja.totalIngresosSoles)}
              </p>
              <span className="block text-[11px] text-zinc-400">
                Propios:{" "}
                {formatearSolesTesoreria(
                  resumenCaja.totalIngresosPropiosCajaSoles ?? 0
                )}
              </span>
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
              <span className="block text-[11px] text-amber-300">
                No equivale al saldo habilitado para egresos
              </span>
            </div>
            <div className="rounded-xl border border-emerald-900/70 bg-emerald-950/20 p-3">
              <span className="text-[10px] font-bold uppercase text-zinc-400">
                Disponible para egresos propios
              </span>
              <p className="mt-1 text-lg font-black tabular-nums text-emerald-300">
                {formatearSolesTesoreria(saldoDisponibleEgresos)}
              </p>
              <span className="block text-[11px] text-zinc-400">
                Excluye apuestas, premios y devoluciones
              </span>
            </div>
          </div>

          <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 px-3.5 py-2.5">
              Movimientos vigentes:{" "}
              <strong className="text-zinc-100">
                {resumenCaja.cantidadVigentes ?? 0}
              </strong>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 px-3.5 py-2.5">
              Movimientos corregidos (reemplazados):{" "}
              <strong className="text-zinc-100">
                {resumenCaja.cantidadCorregidos ?? 0}
              </strong>
            </div>
            <div className="rounded-xl border border-zinc-800 bg-zinc-900/50 px-3.5 py-2.5">
              Anulados ({resumenCaja.cantidadAnulados ?? 0}):{" "}
              <strong className="text-rose-300">
                {formatearSolesTesoreria(resumenCaja.totalAnuladoSoles)}
              </strong>
            </div>
          </div>
        </section>

        {/* 2. Desgloses por medio de pago y categoría */}
        <section className="grid grid-cols-1 gap-4 lg:grid-cols-2">
          <div className="space-y-2">
            <h3 className="tesoreria-titulo-seccion text-xs font-black uppercase tracking-wider text-zinc-300">
              2. Desglose por medio de pago (vigentes)
            </h3>
            {desgloseMetodo.length === 0 ? (
              <p className="rounded-xl border border-dashed border-zinc-800 p-4 text-xs text-zinc-500">
                Sin movimientos vigentes registrados.
              </p>
            ) : (
              <div className="tesoreria-tabla-contenedor overflow-x-auto rounded-xl border border-zinc-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-900 text-[10px] uppercase text-zinc-400">
                    <tr>
                      <th className="px-3 py-2">Medio</th>
                      <th className="px-3 py-2 text-right">Ingresos</th>
                      <th className="px-3 py-2 text-right">Egresos</th>
                      <th className="px-3 py-2 text-right">Neto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800">
                    {desgloseMetodo.map((item) => (
                      <tr key={item.metodoPago}>
                        <td className="px-3 py-2 font-semibold text-zinc-200">
                          {item.metodoPago} ({item.cantidadMovimientos})
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-emerald-300">
                          {formatearSolesTesoreria(item.ingresosSoles)}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-rose-300">
                          {formatearSolesTesoreria(item.egresosSoles)}
                        </td>
                        <td className="px-3 py-2 text-right font-bold tabular-nums text-zinc-100">
                          {formatearSolesTesoreria(item.netoSoles)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          <div className="space-y-2">
            <h3 className="tesoreria-titulo-seccion text-xs font-black uppercase tracking-wider text-zinc-300">
              3. Desglose por categoría (vigentes)
            </h3>
            {desgloseCategoria.length === 0 ? (
              <p className="rounded-xl border border-dashed border-zinc-800 p-4 text-xs text-zinc-500">
                Sin categorías registradas.
              </p>
            ) : (
              <div className="tesoreria-tabla-contenedor overflow-x-auto rounded-xl border border-zinc-800">
                <table className="w-full text-left text-xs">
                  <thead className="bg-zinc-900 text-[10px] uppercase text-zinc-400">
                    <tr>
                      <th className="px-3 py-2">Tipo</th>
                      <th className="px-3 py-2">Categoría</th>
                      <th className="px-3 py-2 text-right">Cant.</th>
                      <th className="px-3 py-2 text-right">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-800">
                    {desgloseCategoria.map((item) => (
                      <tr key={`${item.tipo}-${item.categoria}`}>
                        <td className="px-3 py-2 font-bold text-zinc-300">
                          {item.tipo}
                        </td>
                        <td className="px-3 py-2 text-zinc-200">
                          {item.categoria}
                        </td>
                        <td className="px-3 py-2 text-right tabular-nums text-zinc-400">
                          {item.cantidadMovimientos}
                        </td>
                        <td className="px-3 py-2 text-right font-bold tabular-nums text-zinc-100">
                          {formatearSolesTesoreria(item.totalSoles)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </section>

        {/* 4. Ingresos por origen y rol; fondos restringidos separados */}
        <section className="space-y-2.5">
          <h3 className="tesoreria-titulo-seccion text-xs font-black uppercase tracking-wider text-zinc-300">
            4. Ingresos por origen y rol
          </h3>
          <p className="rounded-xl border border-amber-900/60 bg-amber-950/25 px-3.5 py-2.5 text-xs text-amber-200">
            Los aportes de apuestas, premios, devoluciones y comisiones se
            muestran solo como referencia y no forman parte del saldo propio
            habilitado para egresos.
          </p>
          <div className="tesoreria-tabla-contenedor overflow-x-auto rounded-xl border border-zinc-800">
            <table className="w-full min-w-[560px] text-left text-xs">
              <thead className="bg-zinc-900 text-[10px] uppercase text-zinc-400">
                <tr>
                  <th className="px-3 py-2">Origen / rol</th>
                  <th className="px-3 py-2">Detalle</th>
                  <th className="px-3 py-2 text-right">Monto</th>
                  <th className="px-3 py-2">Disponibilidad</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                <tr>
                  <td className="px-3 py-2 font-semibold text-zinc-200">
                    Taquilla
                  </td>
                  <td className="px-3 py-2 text-zinc-300">
                    Ventas registradas
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-emerald-300">
                    {formatearSolesTesoreria(
                      totalesSistema.taquilla.totalRecaudadoSoles
                    )}
                  </td>
                  <td className="px-3 py-2 text-zinc-400">
                    Solo lectura; no disponible hasta conciliar en caja propia
                  </td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-semibold text-zinc-200">
                    Inscripciones
                  </td>
                  <td className="px-3 py-2 text-zinc-300">
                    Estimado por registros y tarifa
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-amber-300">
                    {formatearSolesTesoreria(
                      totalesSistema.inscripciones.totalRecaudadoInscripcionesSoles
                    )}
                  </td>
                  <td className="px-3 py-2 text-zinc-400">
                    Referencial; no confirma pago recibido
                  </td>
                </tr>
                {ingresosPorRol.map((ingreso) => (
                  <tr key={ingreso.rol}>
                    <td className="px-3 py-2 font-semibold text-zinc-200">
                      {ingreso.rol}
                    </td>
                    <td className="px-3 py-2 text-zinc-300">
                      Ingresos propios vigentes ({ingreso.cantidad})
                    </td>
                    <td className="px-3 py-2 text-right tabular-nums text-emerald-300">
                      {formatearSolesTesoreria(ingreso.totalSoles)}
                    </td>
                    <td className="px-3 py-2 text-emerald-300">
                      Incluido en saldo propio
                    </td>
                  </tr>
                ))}
                <tr>
                  <td className="px-3 py-2 font-semibold text-sky-300">
                    Apuestas
                  </td>
                  <td className="px-3 py-2 text-zinc-300">
                    Aportes vigentes; fondo restringido
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-sky-300">
                    {formatearSolesTesoreria(
                      totalesSistema.apuestas.totalAportadoSoles
                    )}
                  </td>
                  <td className="px-3 py-2 text-sky-300">Solo lectura</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-semibold text-sky-300">
                    Premios y devoluciones
                  </td>
                  <td className="px-3 py-2 text-zinc-300">
                    Pendiente de entrega
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-sky-300">
                    {formatearSolesTesoreria(
                      totalesSistema.apuestas.totalPendienteEntregaSoles
                    )}
                  </td>
                  <td className="px-3 py-2 text-sky-300">Restringido</td>
                </tr>
                <tr>
                  <td className="px-3 py-2 font-semibold text-sky-300">
                    Apuestas
                  </td>
                  <td className="px-3 py-2 text-zinc-300">
                    Comisiones retenidas (no disponibles)
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums text-sky-300">
                    {formatearSolesTesoreria(
                      totalesSistema.apuestas.totalComisionRetenidaSoles
                    )}
                  </td>
                  <td className="px-3 py-2 text-sky-300">Solo lectura</td>
                </tr>
              </tbody>
            </table>
          </div>
        </section>

        {/* 5. Resumen de cortes de caja */}
        <section className="space-y-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="tesoreria-titulo-seccion text-xs font-black uppercase tracking-wider text-zinc-300">
              5. Cortes de caja y arqueos ({cortes.length})
            </h3>
            <span className="text-xs text-zinc-400">
              Diferencia acumulada:{" "}
              <strong
                className={`tabular-nums ${
                  reporte.diferenciaAcumuladaCortesSoles === 0
                    ? "text-emerald-400"
                    : reporte.diferenciaAcumuladaCortesSoles > 0
                      ? "text-amber-300"
                      : "text-rose-400"
                }`}
              >
                {formatearSolesTesoreria(reporte.diferenciaAcumuladaCortesSoles)}
              </strong>
            </span>
          </div>
          {cortes.length === 0 ? (
            <p className="rounded-xl border border-dashed border-zinc-800 p-4 text-xs text-zinc-500">
              Sin cortes registrados en este evento.
            </p>
          ) : (
            <div className="tesoreria-tabla-contenedor overflow-x-auto rounded-xl border border-zinc-800">
              <table className="w-full min-w-[680px] text-left text-xs">
                <thead className="bg-zinc-900 text-[10px] uppercase text-zinc-400">
                  <tr>
                    <th className="px-3 py-2">Corte / Fecha (Lima)</th>
                    <th className="px-3 py-2 text-right">Esperado efec.</th>
                    <th className="px-3 py-2 text-right">Contado</th>
                    <th className="px-3 py-2 text-right">Diferencia</th>
                    <th className="px-3 py-2 text-right">Digital</th>
                    <th className="px-3 py-2">Responsable / nota</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {cortes.map((c) => {
                    const tipo = c.tipoCorte ?? "Parcial";
                    return (
                      <tr key={c.id}>
                        <td className="whitespace-nowrap px-3 py-2 text-zinc-200">
                          #{c.id} · {ETIQUETAS_TIPO_CORTE[tipo]} ·{" "}
                          {formatearFechaHoraLimaTesoreria(c.fechaCorte)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-zinc-300">
                          {formatearSolesTesoreria(c.saldoSistemaSoles)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right font-bold tabular-nums text-zinc-100">
                          {formatearSolesTesoreria(c.efectivoContadoSoles)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right font-bold tabular-nums text-zinc-200">
                          {formatearSolesTesoreria(c.diferenciaSoles)}
                        </td>
                        <td className="whitespace-nowrap px-3 py-2 text-right tabular-nums text-sky-300">
                          {formatearSolesTesoreria(
                            c.totalDigitalPeriodoSoles ?? 0
                          )}
                        </td>
                        <td className="px-3 py-2 text-zinc-300">
                          {c.nombreUsuarioResponsable}
                          {c.observaciones ? ` — ${c.observaciones}` : ""}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

      </article>
    </section>
  );
}
