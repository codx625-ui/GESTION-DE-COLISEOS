"use client";

import { IconoRecibo } from "@/componentes/comunes/Iconos";
import { formatearSolesTesoreria } from "@/servicios/utilidadesTesoreria";
import type { TotalesSistemaLectura } from "@/types/gallera";

interface PropiedadesTotalesSistema {
  totales: TotalesSistemaLectura | null;
  cargando: boolean;
}

export function PanelTotalesSistemaLectura({
  totales,
  cargando,
}: PropiedadesTotalesSistema) {
  if (cargando && !totales) {
    return (
      <div
        role="status"
        aria-label="Cargando totales del sistema"
        className="space-y-4"
      >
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

  return (
    <section className="tesoreria-panel-contenido space-y-5 rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-5">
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
    </section>
  );
}
