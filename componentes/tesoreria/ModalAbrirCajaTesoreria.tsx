"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { IconoCruz } from "@/componentes/comunes/Iconos";
import { generarClaveIdempotenciaTesoreria } from "@/servicios/utilidadesTesoreria";
import type { PeticionAbrirCajaTesoreria } from "@/types/gallera";

interface PropiedadesModalAbrirCaja {
  abierto: boolean;
  nombreResponsable: string;
  alCerrar: () => void;
  alConfirmar: (datos: PeticionAbrirCajaTesoreria) => Promise<void>;
}

const clasesCampo =
  "mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 transition focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20";

export function ModalAbrirCajaTesoreria({
  abierto,
  nombreResponsable,
  alCerrar,
  alConfirmar,
}: PropiedadesModalAbrirCaja) {
  const [fondoInicial, setFondoInicial] = useState("0.00");
  const [observaciones, setObservaciones] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const claveRef = useRef<string | null>(null);

  useEffect(() => {
    if (!abierto) return;
    claveRef.current = generarClaveIdempotenciaTesoreria();

    const manejarTecla = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && !guardando) {
        alCerrar();
      }
    };
    window.addEventListener("keydown", manejarTecla);
    return () => window.removeEventListener("keydown", manejarTecla);
  }, [abierto, guardando, alCerrar]);

  if (!abierto) return null;

  const manejarEnvio = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const monto = Number(fondoInicial);
    if (
      fondoInicial.trim().length === 0 ||
      !Number.isFinite(monto) ||
      monto < 0
    ) {
      setError(
        "Ingrese un fondo inicial válido mayor o igual a S/ 0.00."
      );
      return;
    }

    setGuardando(true);
    setError(null);
    try {
      await alConfirmar({
        fondoInicialEfectivoSoles: Math.round(monto * 100) / 100,
        observaciones: observaciones.trim() || undefined,
        claveIdempotencia:
          claveRef.current ?? generarClaveIdempotenciaTesoreria(),
      });
      claveRef.current = null;
      alCerrar();
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "No se pudo abrir la caja."
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[130] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
      onMouseDown={(ev) => {
        if (ev.target === ev.currentTarget && !guardando) {
          alCerrar();
        }
      }}
    >
      <form
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-abrir-caja"
        onSubmit={manejarEnvio}
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-zinc-700 bg-zinc-950 shadow-2xl"
      >
        {/* Cabecera fija */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-800 px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Inicio de turno
            </p>
            <h3
              id="titulo-modal-abrir-caja"
              className="text-base font-black text-white"
            >
              Abrir caja de tesorería
            </h3>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            disabled={guardando}
            aria-label="Cerrar ventana de apertura de caja"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-700 text-zinc-400 transition hover:bg-zinc-800 hover:text-white disabled:opacity-50"
          >
            <IconoCruz className="h-4 w-4" />
          </button>
        </header>

        {/* Cuerpo con scroll */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          <p className="text-xs leading-relaxed text-zinc-400">
            Indique con cuánto efectivo físico inicia su caja (puede ser{" "}
            <strong className="text-zinc-200">S/ 0.00</strong>). Esta apertura
            quedará guardada de forma permanente en el historial con su nombre,
            fecha y hora.
          </p>

          <label className="block text-xs font-bold uppercase tracking-wide text-zinc-400">
            Fondo inicial en efectivo (S/)
            <div className="relative">
              <span className="pointer-events-none absolute left-3.5 top-1/2 mt-0.5 -translate-y-1/2 text-sm font-bold text-zinc-500">
                S/
              </span>
              <input
                required
                autoFocus
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={fondoInicial}
                onChange={(ev) => setFondoInicial(ev.target.value)}
                placeholder="0.00"
                className={`${clasesCampo} pl-10 tabular-nums`}
              />
            </div>
          </label>

          <div className="flex flex-wrap gap-2">
            {[0, 200, 500, 1000].map((montoSugerido) => (
              <button
                key={montoSugerido}
                type="button"
                onClick={() => setFondoInicial(montoSugerido.toFixed(2))}
                className="cursor-pointer rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1 text-xs font-bold text-zinc-300 transition hover:border-amber-500/60 hover:text-white"
              >
                S/ {montoSugerido.toLocaleString("es-PE")}
              </button>
            ))}
          </div>

          <label className="block text-xs font-bold uppercase tracking-wide text-zinc-400">
            Observaciones{" "}
            <span className="font-medium normal-case text-zinc-500">
              (opcional)
            </span>
            <textarea
              rows={2}
              maxLength={300}
              value={observaciones}
              onChange={(ev) => setObservaciones(ev.target.value)}
              placeholder="Ej. Fondo entregado para vueltos de turno mañana"
              className={clasesCampo}
            />
          </label>

          {error && (
            <p
              role="alert"
              className="rounded-xl border border-rose-900/70 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-300"
            >
              {error}
            </p>
          )}
        </div>

        {/* Pie fijo */}
        <footer className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-zinc-800 px-5 py-4">
          <span className="text-xs text-zinc-400">
            Responsable:{" "}
            <strong className="text-zinc-200">{nombreResponsable}</strong>
          </span>
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={alCerrar}
              disabled={guardando}
              className="cursor-pointer rounded-xl border border-zinc-700 px-4 py-2 text-xs font-bold text-zinc-300 transition hover:bg-zinc-800 disabled:opacity-50"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="op-boton-primario cursor-pointer rounded-xl bg-emerald-500 px-5 py-2 text-xs font-black uppercase tracking-wider text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-50"
            >
              {guardando ? "Abriendo..." : "Abrir caja"}
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}
