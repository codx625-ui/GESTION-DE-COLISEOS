"use client";

import { ReactNode } from "react";
import { ResumenLiquidacionFinanciera } from "@/types/gallera";

interface PropiedadesLiquidacion {
  liquidacion: ResumenLiquidacionFinanciera | null;
  esTesorero: boolean;
  cargando?: boolean;
}

const formatearSoles = (monto: number) =>
  `S/ ${monto.toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

function IconoBase({ children }: { children: ReactNode }) {
  return (
    <svg
      className="h-4 w-4"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const IconoInscripcion = () => (
  <IconoBase>
    <path d="M9 11l2 2 4-4" />
    <rect x="4" y="4" width="16" height="16" rx="3" />
  </IconoBase>
);

const IconoBoleto = () => (
  <IconoBase>
    <path d="M3 9a2 2 0 0 0 0 6v3a1 1 0 0 0 1 1h16a1 1 0 0 0 1-1v-3a2 2 0 0 1 0-6V6a1 1 0 0 0-1-1H4a1 1 0 0 0-1 1z" />
    <path d="M14 5v14" strokeDasharray="2 3" />
  </IconoBase>
);

const IconoTotal = () => (
  <IconoBase>
    <path d="M12 3v18" />
    <path d="M17 7.5C17 6 15 5 12 5s-5 1-5 2.8c0 3.7 10 1.5 10 5.4 0 1.8-2 2.8-5 2.8s-5-1.2-5-2.8" />
  </IconoBase>
);

const IconoPremio = () => (
  <IconoBase>
    <path d="M8 21h8M12 17v4" />
    <path d="M7 4h10v5a5 5 0 0 1-10 0z" />
    <path d="M17 5h3v2a3 3 0 0 1-3 3M7 5H4v2a3 3 0 0 0 3 3" />
  </IconoBase>
);

/* ---------- Componente ---------- */

export function LiquidacionTaquilla({
  liquidacion,
  esTesorero,
  cargando = false,
}: PropiedadesLiquidacion) {
  // Contexto: este componente no debe tener scroll interno para evitar deformación
  if (!liquidacion) {
    if (!cargando) {
      return (
        <div className="tesoreria-panel-contenido tesoreria-estado-vacio rounded-3xl border border-zinc-800 bg-zinc-900 p-6 text-center md:p-8">
          <p className="text-sm font-bold text-zinc-200">
            Resumen financiero no disponible
          </p>
          <p className="mt-1 text-sm text-zinc-500">
            No se pudo obtener la liquidación del evento. Presiona Actualizar para reintentar.
          </p>
        </div>
      );
    }
    return (
      <div
        role="status"
        aria-label="Cargando resumen financiero"
        className="tesoreria-panel-contenido space-y-4 rounded-3xl border border-zinc-800 bg-zinc-900 p-6 md:p-8"
      >
        <div className="h-6 w-64 animate-pulse rounded-lg bg-zinc-800" />
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-36 animate-pulse rounded-2xl bg-zinc-800/60" />
          ))}
        </div>
        <p className="text-center text-sm text-zinc-500">Cargando resumen financiero...</p>
      </div>
    );
  }

  const totalBoletosAdulto =
    liquidacion.totalBoletosAdultoTaquilla ?? liquidacion.totalEntradasTaquillaVendidas;
  const totalNinos = liquidacion.totalNinosTaquilla ?? 0;
  const totalRecaudadoNinos =
    liquidacion.totalRecaudadoNinosSoles ??
    totalNinos * (liquidacion.precioEntradaNinoSoles ?? 0);
  const totalRecaudadoAdultos =
    liquidacion.totalRecaudadoAdultosSoles ??
    Math.max(0, liquidacion.totalRecaudadoTaquillaSoles - totalRecaudadoNinos);

  const tarjetas = [
    {
      titulo: "Recaudación de inscripciones",
      monto: liquidacion.totalRecaudadoInscripcionesSoles,
      detalle: `${liquidacion.totalGallosRegistrados} gallos × ${formatearSoles(liquidacion.tarifaInscripcionSoles)}`,
      colorTexto: "text-amber-400",
      colorBorde: "border-t-amber-500",
      colorIcono: "bg-amber-500/10 text-amber-400",
      icono: <IconoInscripcion />,
    },
    {
      titulo: "Recaudación de Taquilla",
      monto: liquidacion.totalRecaudadoTaquillaSoles,
      detalle: `${totalBoletosAdulto} adultos · ${formatearSoles(totalRecaudadoAdultos)} + ${totalNinos} niños · ${formatearSoles(totalRecaudadoNinos)}`,
      colorTexto: "text-emerald-400",
      colorBorde: "border-t-emerald-500",
      colorIcono: "bg-emerald-500/10 text-emerald-400",
      icono: <IconoBoleto />,
    },
    {
      titulo: "Recaudación bruta calculada",
      monto: liquidacion.totalGeneralRecaudadoSoles,
      detalle: "Inscripciones + Taquilla",
      colorTexto: "text-white",
      colorBorde: "border-t-zinc-400",
      colorIcono: "bg-zinc-700/50 text-zinc-200",
      icono: <IconoTotal />,
    },
    {
      titulo: "Pozo estimado de premios",
      monto: liquidacion.pozoPremiosSoles,
      detalle: `Balance neto estimado: ${formatearSoles(liquidacion.balanceNetoOrganizacionSoles)}`,
      colorTexto: "text-amber-400",
      colorBorde: "border-t-amber-500",
      colorIcono: "bg-amber-500/10 text-amber-400",
      icono: <IconoPremio />,
    },
  ];
  return esTesorero ? (
    <section className="tesoreria-panel-contenido space-y-5 rounded-3xl border border-zinc-800 bg-zinc-900 p-4 sm:p-5">
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-12">
        <article className="tesoreria-tarjeta op-tarjeta op-tarjeta-azul tesoreria-tarjeta-azul tesoreria-recaudacion-bruta flex flex-col gap-3 rounded-2xl border p-4 sm:col-span-2 sm:p-5 lg:col-span-6">
          <p className="tesoreria-etiqueta">Recaudación bruta calculada</p>
          <p className="tesoreria-cifra tesoreria-cifra-principal tabular-nums">
            {formatearSoles(liquidacion.totalGeneralRecaudadoSoles)}
          </p>
          <div className="tesoreria-divisor" />
          <div className="tesoreria-desglose-financiero">
            <div className="tesoreria-linea-desglose">
              <span>
                Inscripciones · {liquidacion.totalGallosRegistrados} gallos ×{" "}
                {formatearSoles(liquidacion.tarifaInscripcionSoles)}
              </span>
              <strong>{formatearSoles(liquidacion.totalRecaudadoInscripcionesSoles)}</strong>
            </div>
            <div className="tesoreria-linea-desglose">
              <span>
                Taquilla · {totalBoletosAdulto} adultos:{" "}
                {formatearSoles(totalRecaudadoAdultos)} + {totalNinos} niños:{" "}
                {formatearSoles(totalRecaudadoNinos)}
              </span>
              <strong>{formatearSoles(liquidacion.totalRecaudadoTaquillaSoles)}</strong>
            </div>
          </div>
        </article>

        <article className="tesoreria-tarjeta op-tarjeta flex flex-col gap-3 rounded-2xl border p-4 sm:p-5 lg:col-span-3">
          <p className="tesoreria-etiqueta">Pozo estimado de premios</p>
          <p className="tesoreria-cifra tabular-nums">
            {formatearSoles(liquidacion.pozoPremiosSoles)}
          </p>
          <div className="tesoreria-divisor" />
          <p className="tesoreria-texto-secundario">
            {liquidacion.porcentajePozoPremios.toFixed(2)}% de inscripciones
          </p>
        </article>

        <article className="tesoreria-tarjeta op-tarjeta flex flex-col gap-3 rounded-2xl border p-4 sm:p-5 lg:col-span-3">
          <p className="tesoreria-etiqueta">Comisión de apuestas conciliada</p>
          <p className="tesoreria-cifra tesoreria-cifra-azul tabular-nums">
            {formatearSoles(liquidacion.totalComisionApuestasSoles)}
          </p>
          <div className="tesoreria-divisor" />
        </article>
      </div>

      <h3 className="tesoreria-titulo-seccion">Resultado de tesorería</h3>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-12">
        <article className="tesoreria-tarjeta op-tarjeta op-tarjeta-rojo flex flex-col justify-center gap-3 rounded-2xl border p-4 sm:p-5 md:col-span-4">
          <p className="tesoreria-etiqueta">Egresos registrados en caja</p>
          <p className="tesoreria-cifra tesoreria-cifra-egreso tabular-nums">
            {formatearSoles(liquidacion.totalEgresosTesoreriaSoles)}
          </p>
        </article>

        <article className="tesoreria-tarjeta op-tarjeta op-tarjeta-azul tesoreria-tarjeta-resultado flex flex-col gap-4 rounded-2xl border p-4 sm:p-5 md:col-span-8 lg:flex-row lg:items-center lg:justify-between">
          <div className="tesoreria-resultado-principal">
            <p className="tesoreria-etiqueta">Resultado neto de tesorería</p>
            <p className="tesoreria-cifra tesoreria-cifra-principal tabular-nums">
              {formatearSoles(liquidacion.resultadoNetoTesoreriaSoles)}
            </p>
          </div>
          <div className="tesoreria-desglose-resultado">
            <div className="tesoreria-chip-resultado">
              <span>Balance neto</span>
              <strong>{formatearSoles(liquidacion.balanceNetoOrganizacionSoles)}</strong>
            </div>
            <div className="tesoreria-chip-resultado">
              <span>+ Comisiones</span>
              <strong>{formatearSoles(liquidacion.totalComisionApuestasSoles)}</strong>
            </div>
            <div className="tesoreria-chip-resultado">
              <span>− Egresos</span>
              <strong>{formatearSoles(liquidacion.totalEgresosTesoreriaSoles)}</strong>
            </div>
          </div>
        </article>
      </div>
    </section>
  ) : (
    <section className="space-y-6 rounded-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-xl sm:p-6 md:p-8 overflow-hidden">
      <header className="border-b border-zinc-800 pb-5">
        <div className="flex flex-wrap items-center gap-3">
          <span className="text-xs font-extrabold uppercase tracking-widest text-amber-500">
            Informe de referencia
          </span>
          <span className="rounded-full border border-zinc-700 bg-zinc-800 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-zinc-400">
            Solo lectura
          </span>
        </div>
        <h2 className="mt-1 text-2xl font-black uppercase tracking-tight text-white md:text-3xl">
          Recaudación calculada del evento
        </h2>
        <p className="mt-2 max-w-3xl text-sm text-zinc-400">
          Consulta de inscripciones y ventas registradas por sus puestos. Este informe es de
          solo lectura y no modifica Taquilla ni el aforo.
        </p>
      </header>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {tarjetas.map((tarjeta) => (
          <article
            key={tarjeta.titulo}
            className={`flex flex-col rounded-2xl border border-t-4 border-zinc-800 ${tarjeta.colorBorde} bg-zinc-950/80 p-5`}
          >
            <div className="mb-3 flex items-start justify-between gap-3">
              <span className="text-[10px] font-black uppercase leading-snug tracking-wider text-zinc-400">
                {tarjeta.titulo}
              </span>
              <span
                className={`flex h-8 w-8 flex-shrink-0 items-center justify-center rounded-lg ${tarjeta.colorIcono}`}
              >
                {tarjeta.icono}
              </span>
            </div>
            <div className={`text-2xl font-black tabular-nums ${tarjeta.colorTexto}`}>
              {formatearSoles(tarjeta.monto)}
            </div>
            <p className="mt-auto border-t border-zinc-800/80 pt-3 text-xs text-zinc-400 [margin-top:0.75rem]">
              {tarjeta.detalle}
            </p>
          </article>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <article className="op-tarjeta rounded-2xl border border-zinc-800 bg-zinc-950/60 p-5">
          <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Comisión de apuestas conciliada
          </p>
          <p className="mt-2 text-xl font-black tabular-nums text-emerald-300">
            {formatearSoles(liquidacion.totalComisionApuestasSoles)}
          </p>
        </article>
        <article className="op-tarjeta op-tarjeta-rojo rounded-2xl border border-zinc-800 bg-zinc-950/60 p-5">
          <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Egresos registrados en caja
          </p>
          <p className="mt-2 text-xl font-black tabular-nums text-rose-300">
            {formatearSoles(liquidacion.totalEgresosTesoreriaSoles)}
          </p>
        </article>
        <article className="op-tarjeta op-tarjeta-azul rounded-2xl border border-emerald-900/60 bg-emerald-950/20 p-5">
          <p className="text-[10px] font-black uppercase tracking-wider text-emerald-300/80">
            Resultado neto de tesorería
          </p>
          <p className="mt-2 text-xl font-black tabular-nums text-emerald-200">
            {formatearSoles(liquidacion.resultadoNetoTesoreriaSoles)}
          </p>
          <p className="mt-2 text-[11px] text-zinc-500">
            Balance neto + comisiones de apuestas − egresos de caja.
          </p>
        </article>
      </div>
    </section>
  );
}