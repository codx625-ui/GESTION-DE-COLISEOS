"use client";

import { IconoCandado, IconoRecibo } from "@/componentes/comunes/Iconos";
import {
  formatearFechaHoraLimaTesoreria,
  formatearSolesTesoreria,
} from "@/servicios/utilidadesTesoreria";
import type {
  ResumenTesoreria,
  TotalesSistemaLectura,
} from "@/types/gallera";

interface PropiedadesTotalesSistema {
  totales: TotalesSistemaLectura | null;
  resumenCaja: ResumenTesoreria | null;
  cargando: boolean;
}

export function PanelTotalesSistemaLectura({
  totales,
  resumenCaja,
  cargando,
}: PropiedadesTotalesSistema) {
  if (cargando && !totales) {
    return (
      <div
        role="status"
        aria-label="Cargando totales del sistema"
        className="space-y-4"
      >
        <div className="h-16 animate-pulse rounded-2xl bg-zinc-800/60" />
        <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
          {[0, 1, 2].map((i) => (
            <div
              key={i}
              className="h-44 animate-pulse rounded-2xl bg-zinc-800/60"
            />
          ))}
        </div>
      </div>
    );
  }

  if (!totales) {
    return (
      <div className="tesoreria-estado-vacio flex flex-col items-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/40 px-6 py-10 text-center">
        <span className="tesoreria-icono-vacio mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-800 text-zinc-400">
          <IconoRecibo className="h-6 w-6" />
        </span>
        <p className="text-sm font-bold text-zinc-200">
          Totales del sistema no disponibles
        </p>
        <p className="mt-1 text-xs text-zinc-400">
          Presione Actualizar para volver a consultar los totales de Taquilla,
          Inscripciones y Apuestas.
        </p>
      </div>
    );
  }

  const ingresosPropiosCaja =
    resumenCaja?.totalIngresosPropiosCajaSoles ??
    resumenCaja?.totalIngresosSoles ??
    0;
  const egresosCaja = resumenCaja?.totalEgresosSoles ?? 0;

  return (
    <section className="tesoreria-panel-contenido space-y-5 rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-5">
      {/* Aviso explícito de solo lectura */}
      <div className="tesoreria-aviso flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sky-800/60 bg-sky-950/30 px-4 py-3 text-xs text-sky-100">
        <div className="flex items-start gap-2.5">
          <IconoCandado className="mt-0.5 h-4 w-4 shrink-0 text-sky-400" />
          <div>
            <strong className="uppercase tracking-wide text-sky-200">
              Consulta en modo solo lectura
            </strong>
            <p className="mt-0.5 text-sky-100/80">
              Estos totales provienen directamente de Taquilla, Inscripciones y
              Apuestas. Desde Tesorería únicamente se consultan como referencia
              y no se pueden modificar ni operar esos módulos. El dinero de
              apuestas, pozos, premios y devoluciones no está disponible para
              egresos de Tesorería.
            </p>
          </div>
        </div>
        <span className="whitespace-nowrap rounded-full border border-sky-700/60 bg-sky-900/40 px-2.5 py-1 text-[11px] font-bold">
          Consultado: {formatearFechaHoraLimaTesoreria(totales.fechaConsulta)}
        </span>
      </div>

      {/* Tarjetas de resumen consolidado de solo lectura */}
      <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
        {/* Taquilla */}
        <article className="tesoreria-tarjeta op-tarjeta flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="tesoreria-etiqueta text-[10px] font-black uppercase tracking-wider text-zinc-400">
              Taquilla (solo lectura)
            </span>
            <span className="rounded-full border border-zinc-700 px-2 py-0.5 text-[10px] font-bold text-zinc-400">
              {totales.taquilla.cantidadVentas} venta(s)
            </span>
          </div>
          <p className="tesoreria-cifra text-2xl font-black tabular-nums text-emerald-400">
            {formatearSolesTesoreria(totales.taquilla.totalRecaudadoSoles)}
          </p>
          <dl className="space-y-1.5 border-t border-zinc-800 pt-2.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-zinc-400">Adultos ({totales.taquilla.totalBoletosAdulto})</dt>
              <dd className="font-bold tabular-nums text-zinc-200">
                {formatearSolesTesoreria(totales.taquilla.totalRecaudadoAdultosSoles)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-zinc-400">Niños ({totales.taquilla.totalNinos})</dt>
              <dd className="font-bold tabular-nums text-zinc-200">
                {formatearSolesTesoreria(totales.taquilla.totalRecaudadoNinosSoles)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-zinc-400">Total boletos</dt>
              <dd className="font-bold tabular-nums text-zinc-100">
                {totales.taquilla.totalBoletosVendidos}
              </dd>
            </div>
          </dl>

          {totales.taquilla.porMetodo.length > 0 && (
            <div className="border-t border-zinc-800 pt-2.5">
              <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-zinc-500">
                Por medio de pago
              </p>
              <ul className="space-y-1 text-xs">
                {totales.taquilla.porMetodo.map((m) => (
                  <li key={m.metodoPago} className="flex justify-between gap-2">
                    <span className="text-zinc-400">
                      {m.metodoPago} ({m.cantidadVentas})
                    </span>
                    <strong className="tabular-nums text-zinc-200">
                      {formatearSolesTesoreria(m.totalSoles)}
                    </strong>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {totales.taquilla.porZona.length > 0 && (
            <div className="border-t border-zinc-800 pt-2.5">
              <p className="mb-1.5 text-[10px] font-black uppercase tracking-wider text-zinc-500">
                Por zona
              </p>
              <ul className="space-y-1 text-xs">
                {totales.taquilla.porZona.map((z) => (
                  <li key={z.tipoEntrada} className="flex justify-between gap-2">
                    <span className="text-zinc-400">
                      {z.tipoEntrada} ({z.cantidadBoletos})
                    </span>
                    <strong className="tabular-nums text-zinc-200">
                      {formatearSolesTesoreria(z.totalSoles)}
                    </strong>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </article>

        {/* Inscripciones */}
        <article className="tesoreria-tarjeta op-tarjeta flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="tesoreria-etiqueta text-[10px] font-black uppercase tracking-wider text-zinc-400">
              Inscripciones (estimado, solo lectura)
            </span>
            <span className="rounded-full border border-zinc-700 px-2 py-0.5 text-[10px] font-bold text-zinc-400">
              {totales.inscripciones.totalGallosRegistrados} gallo(s)
            </span>
          </div>
          <p className="tesoreria-cifra text-2xl font-black tabular-nums text-amber-400">
            {formatearSolesTesoreria(
              totales.inscripciones.totalRecaudadoInscripcionesSoles
            )}
          </p>
          <p className="text-[11px] text-zinc-500">
            Cálculo referencial según gallos registrados y tarifa; no confirma
            por sí solo el pago recibido.
          </p>
          <dl className="space-y-1.5 border-t border-zinc-800 pt-2.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-zinc-400">Tarifa por gallo</dt>
              <dd className="font-bold tabular-nums text-zinc-200">
                {formatearSolesTesoreria(totales.inscripciones.tarifaInscripcionSoles)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-zinc-400">Galpones activas / suspendidas</dt>
              <dd className="font-bold tabular-nums text-zinc-200">
                {totales.inscripciones.totalGalponesActivas} /{" "}
                {totales.inscripciones.totalGalponesSuspendidas}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-zinc-400">Gallos aprobados</dt>
              <dd className="font-bold tabular-nums text-zinc-200">
                {totales.inscripciones.totalGallosAprobados} de{" "}
                {totales.inscripciones.totalGallosRegistrados}
              </dd>
            </div>
            <div className="flex justify-between gap-2 border-t border-zinc-800 pt-2">
              <dt className="text-zinc-400">
                Pozo premios ({totales.inscripciones.porcentajePozoPremios}%)
              </dt>
              <dd className="font-bold tabular-nums text-amber-300">
                {formatearSolesTesoreria(
                  totales.inscripciones.pozoPremiosEstimadoSoles
                )}
              </dd>
            </div>
          </dl>
        </article>

        {/* Apuestas */}
        <article className="tesoreria-tarjeta op-tarjeta flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="tesoreria-etiqueta text-[10px] font-black uppercase tracking-wider text-zinc-400">
              Apuestas (solo lectura)
            </span>
            <span className="rounded-full border border-zinc-700 px-2 py-0.5 text-[10px] font-bold text-zinc-400">
              {totales.apuestas.totalAportesVigentes} aporte(s)
            </span>
          </div>
          <p className="tesoreria-cifra tesoreria-cifra-azul text-2xl font-black tabular-nums text-sky-300">
            {formatearSolesTesoreria(totales.apuestas.totalComisionRetenidaSoles)}
          </p>
          <p className="-mt-2 text-[11px] text-zinc-400">
            Comisión total retenida por el coliseo
          </p>
          <dl className="space-y-1.5 border-t border-zinc-800 pt-2.5 text-xs">
            <div className="flex justify-between gap-2">
              <dt className="text-zinc-400">Total apostado</dt>
              <dd className="font-bold tabular-nums text-zinc-200">
                {formatearSolesTesoreria(totales.apuestas.totalAportadoSoles)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-zinc-400">Pozo casado</dt>
              <dd className="font-bold tabular-nums text-zinc-200">
                {formatearSolesTesoreria(totales.apuestas.pozoCasadoTotalSoles)}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-zinc-400">Comisión conciliada en caja</dt>
              <dd className="font-bold tabular-nums text-emerald-300">
                {formatearSolesTesoreria(
                  totales.apuestas.totalComisionConciliadaSoles
                )}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-zinc-400">Comisión pendiente de entrega</dt>
              <dd className="font-bold tabular-nums text-amber-300">
                {formatearSolesTesoreria(
                  totales.apuestas.totalComisionPendienteSoles
                )}
              </dd>
            </div>
            <div className="flex justify-between gap-2">
              <dt className="text-zinc-400">Premios pendientes apostadores</dt>
              <dd className="font-bold tabular-nums text-zinc-300">
                {formatearSolesTesoreria(
                  totales.apuestas.totalPendienteEntregaSoles
                )}
              </dd>
            </div>
          </dl>
        </article>
      </div>

      {/* Comparativo referencial entre sistema y caja propia */}
      <div className="tesoreria-tarjeta op-tarjeta op-tarjeta-azul rounded-2xl border border-zinc-800 bg-zinc-950/85 p-4">
        <h3 className="tesoreria-etiqueta text-xs font-black uppercase tracking-wider text-zinc-300">
          Comparativo referencial (sistema vs caja propia de tesorería)
        </h3>
        <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <div className="rounded-xl border border-white/15 bg-black/20 p-3">
            <span className="block text-[11px] text-zinc-300">
              Bruto sistema (Taq. + Insc.)
            </span>
            <strong className="mt-1 block text-lg font-black tabular-nums text-white">
              {formatearSolesTesoreria(totales.totalBrutoSistemaSoles)}
            </strong>
          </div>
          <div className="rounded-xl border border-white/15 bg-black/20 p-3">
            <span className="block text-[11px] text-zinc-300">
              Ingresos propios en caja
            </span>
            <strong className="mt-1 block text-lg font-black tabular-nums text-emerald-300">
              {formatearSolesTesoreria(ingresosPropiosCaja)}
            </strong>
          </div>
          <div className="rounded-xl border border-white/15 bg-black/20 p-3">
            <span className="block text-[11px] text-zinc-300">
              Egresos registrados en caja
            </span>
            <strong className="mt-1 block text-lg font-black tabular-nums text-rose-300">
              {formatearSolesTesoreria(egresosCaja)}
            </strong>
          </div>
          <div className="rounded-xl border border-white/15 bg-black/20 p-3">
            <span className="block text-[11px] text-zinc-300">
              Balance referencial neto
            </span>
            <strong className="mt-1 block text-lg font-black tabular-nums text-white">
              {formatearSolesTesoreria(
                totales.balanceNetoReferencialSoles - egresosCaja
              )}
            </strong>
          </div>
        </div>
      </div>

      {/* Detalle de comisiones por pelea (solo lectura) */}
      <div className="space-y-3">
        <h3 className="tesoreria-titulo-seccion text-sm font-black uppercase tracking-wider text-zinc-200">
          Detalle de comisiones de apuestas por pelea ({totales.apuestas.detallePeleas.length})
        </h3>
        {totales.apuestas.detallePeleas.length === 0 ? (
          <div className="tesoreria-estado-vacio rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/40 px-6 py-8 text-center text-xs text-zinc-400">
            Aún no existen apuestas con comisiones registradas en este evento.
          </div>
        ) : (
          <div className="tesoreria-tabla-contenedor overflow-x-auto rounded-2xl border border-zinc-800">
            <table className="w-full min-w-[600px] text-left text-sm">
              <thead className="bg-zinc-950 text-[10px] uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-4 py-2.5">Pelea</th>
                  <th className="px-4 py-2.5">Enfrentamiento</th>
                  <th className="px-4 py-2.5 text-right">Total apostado</th>
                  <th className="px-4 py-2.5 text-right">Comisión coliseo</th>
                  <th className="px-4 py-2.5 text-right">Estado en caja</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {totales.apuestas.detallePeleas.map((pelea) => (
                  <tr key={pelea.peleaId}>
                    <td className="whitespace-nowrap px-4 py-2.5 font-bold text-zinc-200">
                      Pelea #{pelea.numeroPelea}
                    </td>
                    <td className="px-4 py-2.5 text-xs text-zinc-300">
                      {pelea.nombreGalponRoja} vs {pelea.nombreGalponAzul}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right tabular-nums text-zinc-300">
                      {formatearSolesTesoreria(pelea.totalAportadoSoles)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right font-bold tabular-nums text-emerald-300">
                      {formatearSolesTesoreria(pelea.comisionRetenidaSoles)}
                    </td>
                    <td className="whitespace-nowrap px-4 py-2.5 text-right">
                      <span
                        className={`tesoreria-insignia-estado rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          pelea.conciliadaConTesoreria
                            ? "tesoreria-estado-exito border border-emerald-700/70 bg-emerald-950/40 text-emerald-300"
                            : "tesoreria-estado-pendiente border border-amber-700/70 bg-amber-950/40 text-amber-300"
                        }`}
                      >
                        {pelea.conciliadaConTesoreria ? "En caja" : "Pendiente"}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </section>
  );
}
