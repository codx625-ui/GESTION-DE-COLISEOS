"use client";

import { useEffect } from "react";
import { IconoCruz } from "@/componentes/comunes/Iconos";
import {
  ETIQUETAS_ESTADO_VIGENCIA,
  formatearFechaLimaTesoreria,
  formatearHoraLimaTesoreria,
  formatearSolesTesoreria,
} from "@/servicios/utilidadesTesoreria";
import type { MovimientoTesoreria } from "@/types/gallera";

interface PropiedadesModalHistorialMovimiento {
  movimientoSeleccionado: MovimientoTesoreria | null;
  todosMovimientos: MovimientoTesoreria[];
  alCerrar: () => void;
}

export function ModalHistorialMovimiento({
  movimientoSeleccionado,
  todosMovimientos,
  alCerrar,
}: PropiedadesModalHistorialMovimiento) {
  useEffect(() => {
    if (!movimientoSeleccionado) return;
    const manejarTecla = (ev: KeyboardEvent) => {
      if (ev.key === "Escape") alCerrar();
    };
    window.addEventListener("keydown", manejarTecla);
    return () => window.removeEventListener("keydown", manejarTecla);
  }, [movimientoSeleccionado, alCerrar]);

  if (!movimientoSeleccionado) return null;

  const raizId =
    movimientoSeleccionado.raizCadenaId ?? movimientoSeleccionado.id;
  const cadena = todosMovimientos
    .filter((m) => (m.raizCadenaId ?? m.id) === raizId)
    .sort(
      (a, b) =>
        new Date(a.fechaRegistro).getTime() -
          new Date(b.fechaRegistro).getTime() || a.id - b.id
    );

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(ev) => {
        if (ev.target === ev.currentTarget) alCerrar();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-cadena-movimiento"
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-zinc-700 bg-zinc-950 shadow-2xl"
      >
        {/* Cabecera fija */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-800 px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Trazabilidad permanente · Origen #{raizId}
            </p>
            <h3
              id="titulo-modal-cadena-movimiento"
              className="text-base font-black text-white"
            >
              Cadena histórica del movimiento ({cadena.length} asiento
              {cadena.length === 1 ? "" : "s"})
            </h3>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar cadena histórica"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-700 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
          >
            <IconoCruz className="h-4 w-4" />
          </button>
        </header>

        {/* Cuerpo con scroll */}
        <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-5 py-4">
          <ol className="space-y-3">
            {cadena.map((item, indice) => {
              const estado = item.estadoVigencia ?? (item.anulado ? "Anulado" : "Vigente");
              const esAnulacion = item.naturaleza === "Anulacion";
              const esCorreccion = item.naturaleza === "Correccion";
              return (
                <li
                  key={item.id}
                  className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-zinc-800 px-2 py-0.5 font-mono text-[11px] font-bold text-zinc-300">
                        Paso {indice + 1} · #{item.id}
                      </span>
                      <span
                        className={`rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wide ${
                          esAnulacion
                            ? "bg-rose-500/15 text-rose-300"
                            : esCorreccion
                              ? "bg-amber-500/15 text-amber-300"
                              : "bg-sky-500/15 text-sky-300"
                        }`}
                      >
                        {esAnulacion
                          ? "Anulación"
                          : esCorreccion
                            ? `Corrección de #${item.movimientoOrigenId}`
                            : "Registro original"}
                      </span>
                      <span className="rounded-md border border-zinc-700 px-2 py-0.5 text-[10px] font-bold text-zinc-300">
                        {ETIQUETAS_ESTADO_VIGENCIA[estado]}
                      </span>
                    </div>
                    <strong className="text-sm font-black tabular-nums text-white">
                      {item.tipo === "Egreso" ? "− " : "+ "}
                      {formatearSolesTesoreria(item.montoSoles)}
                    </strong>
                  </div>

                  <p className="mt-2 text-sm text-zinc-200">
                    <span className="font-semibold">{item.categoria}:</span>{" "}
                    {item.concepto}
                  </p>

                  {(item.motivoAjuste || item.motivoAnulacion) && (
                    <p className="mt-1.5 rounded-lg border border-zinc-800 bg-zinc-950/70 px-3 py-2 text-xs text-amber-200">
                      <strong>Motivo:</strong>{" "}
                      {item.motivoAjuste ?? item.motivoAnulacion}
                    </p>
                  )}

                  <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-400">
                    <span>
                      {formatearFechaLimaTesoreria(item.fechaRegistro)}{" "}
                      {formatearHoraLimaTesoreria(item.fechaRegistro)} (Lima)
                    </span>
                    <span>Medio: {item.metodoPago}</span>
                    {item.numeroComprobante && (
                      <span>Comprobante: {item.numeroComprobante}</span>
                    )}
                    <span>
                      Responsable: {item.nombreUsuarioResponsable}
                      {item.rolResponsable ? ` (${item.rolResponsable})` : ""}
                    </span>
                  </div>
                </li>
              );
            })}
          </ol>
        </div>

        {/* Pie fijo */}
        <footer className="flex shrink-0 items-center justify-end border-t border-zinc-800 px-5 py-3.5">
          <button
            type="button"
            onClick={alCerrar}
            className="cursor-pointer rounded-xl border border-zinc-700 bg-zinc-800 px-4 py-2 text-xs font-bold text-zinc-100 transition hover:bg-zinc-700"
          >
            Cerrar
          </button>
        </footer>
      </section>
    </div>
  );
}
