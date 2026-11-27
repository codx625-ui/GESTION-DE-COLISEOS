"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { IconoCruz } from "@/componentes/comunes/Iconos";
import {
  CATEGORIAS_EGRESO_TESORERIA,
  CATEGORIAS_INGRESO_TESORERIA,
  METODOS_PAGO_TESORERIA,
  generarClaveIdempotenciaTesoreria,
} from "@/servicios/utilidadesTesoreria";
import type { TipoMovimientoTesoreria } from "@/types/gallera";

interface PropiedadesModalMovimiento {
  abierto: boolean;
  tipoInicial: TipoMovimientoTesoreria;
  tipoFijo?: TipoMovimientoTesoreria;
  nombreResponsable: string;
  alCerrar: () => void;
  alRegistrar: (datos: {
    tipo: TipoMovimientoTesoreria;
    categoria: string;
    concepto: string;
    montoSoles: number;
    metodoPago: string;
    numeroComprobante?: string;
    claveIdempotencia?: string;
  }) => Promise<void>;
}

const clasesCampo =
  "mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 transition focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20";

const clasesEtiqueta =
  "block text-xs font-bold uppercase tracking-wide text-zinc-400";

export function ModalMovimientoTesoreria({
  abierto,
  tipoInicial,
  tipoFijo,
  nombreResponsable,
  alCerrar,
  alRegistrar,
}: PropiedadesModalMovimiento) {
  const [tipo, setTipo] = useState<TipoMovimientoTesoreria>(
    tipoFijo ?? tipoInicial
  );
  const [categoria, setCategoria] = useState<string>(
    tipoInicial === "Ingreso"
      ? CATEGORIAS_INGRESO_TESORERIA[0]
      : CATEGORIAS_EGRESO_TESORERIA[0]
  );
  const [concepto, setConcepto] = useState("");
  const [monto, setMonto] = useState("");
  const [metodoPago, setMetodoPago] = useState<string>("Efectivo");
  const [numeroComprobante, setNumeroComprobante] = useState("");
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

  const esIngreso = tipo === "Ingreso";
  const categoriasDisponibles = esIngreso
    ? CATEGORIAS_INGRESO_TESORERIA
    : CATEGORIAS_EGRESO_TESORERIA;

  const cambiarTipo = (nuevoTipo: TipoMovimientoTesoreria) => {
    setTipo(nuevoTipo);
    setCategoria(
      nuevoTipo === "Ingreso"
        ? CATEGORIAS_INGRESO_TESORERIA[0]
        : CATEGORIAS_EGRESO_TESORERIA[0]
    );
  };

  const manejarEnvio = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const conceptoLimpio = concepto.trim();
    const montoNumerico = Number(monto);

    if (!conceptoLimpio) {
      setError("Ingrese el concepto o detalle del movimiento.");
      return;
    }

    if (!Number.isFinite(montoNumerico) || montoNumerico <= 0) {
      setError("Ingrese un monto válido mayor que S/ 0.00.");
      return;
    }

    setGuardando(true);
    setError(null);

    try {
      await alRegistrar({
        tipo,
        categoria: categoria.trim(),
        concepto: conceptoLimpio,
        montoSoles: Math.round(montoNumerico * 100) / 100,
        metodoPago,
        numeroComprobante: numeroComprobante.trim() || undefined,
        claveIdempotencia:
          claveRef.current ?? generarClaveIdempotenciaTesoreria(),
      });
      claveRef.current = null;
      alCerrar();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo registrar el movimiento."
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
        aria-labelledby="titulo-modal-nuevo-movimiento"
        onSubmit={manejarEnvio}
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-zinc-700 bg-zinc-950 shadow-2xl"
      >
        {/* Cabecera fija */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-800 px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Caja de tesorería
            </p>
            <h3
              id="titulo-modal-nuevo-movimiento"
              className="text-base font-black text-white"
            >
              {esIngreso ? "Registrar ingreso a caja" : "Registrar egreso o pago"}
            </h3>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            disabled={guardando}
            aria-label="Cerrar formulario de movimiento"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-700 text-zinc-400 transition hover:bg-zinc-800 hover:text-white disabled:opacity-50"
          >
            <IconoCruz className="h-4 w-4" />
          </button>
        </header>

        {/* Cuerpo con scroll */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {!tipoFijo && (
            <div
              role="radiogroup"
              aria-label="Tipo de movimiento"
              className="grid grid-cols-2 gap-1.5 rounded-xl border border-zinc-800 bg-zinc-900 p-1"
            >
              <button
                type="button"
                role="radio"
                aria-checked={esIngreso}
                onClick={() => cambiarTipo("Ingreso")}
                className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-black uppercase tracking-wide transition ${
                  esIngreso
                    ? "bg-emerald-500 text-zinc-950 shadow"
                    : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                }`}
              >
                Ingreso recibido
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={!esIngreso}
                onClick={() => cambiarTipo("Egreso")}
                className={`cursor-pointer rounded-lg px-3 py-2 text-xs font-black uppercase tracking-wide transition ${
                  !esIngreso
                    ? "bg-rose-500 text-white shadow"
                    : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                }`}
              >
                Egreso o pago
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className={clasesEtiqueta}>
              Monto (S/)
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 mt-0.5 -translate-y-1/2 text-sm font-bold text-zinc-500">
                  S/
                </span>
                <input
                  required
                  autoFocus
                  type="number"
                  min="0.01"
                  max="1000000"
                  step="0.01"
                  inputMode="decimal"
                  value={monto}
                  onKeyDown={(ev) => {
                    if (["e", "E", "+", "-"].includes(ev.key)) {
                      ev.preventDefault();
                    }
                  }}
                  onChange={(ev) => setMonto(ev.target.value)}
                  placeholder="0.00"
                  className={`${clasesCampo} pl-10 tabular-nums`}
                />
              </div>
            </label>

            <label className={clasesEtiqueta}>
              Medio de pago
              <select
                value={metodoPago}
                onChange={(ev) => setMetodoPago(ev.target.value)}
                className={clasesCampo}
              >
                {METODOS_PAGO_TESORERIA.map((opcion) => (
                  <option key={opcion} value={opcion}>
                    {opcion}
                  </option>
                ))}
              </select>
            </label>

            <label className={clasesEtiqueta}>
              Categoría
              <select
                required
                value={categoria}
                onChange={(ev) => setCategoria(ev.target.value)}
                className={clasesCampo}
              >
                {categoriasDisponibles.map((opcion) => (
                  <option key={opcion} value={opcion}>
                    {opcion}
                  </option>
                ))}
              </select>
            </label>

            <label className={clasesEtiqueta}>
              Comprobante{" "}
              <span className="font-medium normal-case text-zinc-500">
                (opcional)
              </span>
              <input
                maxLength={80}
                value={numeroComprobante}
                onChange={(ev) => setNumeroComprobante(ev.target.value)}
                placeholder="Ej. B001-000123 / Operación Yape"
                className={clasesCampo}
              />
            </label>

            <label className={`${clasesEtiqueta} sm:col-span-2`}>
              {esIngreso ? "Concepto o detalle" : "Motivo del egreso"}
              <input
                required
                maxLength={200}
                value={concepto}
                onChange={(ev) => setConcepto(ev.target.value)}
                placeholder={
                  esIngreso
                    ? "Ej. Entrega de recaudación de puerta turno tarde"
                    : "Ej. Pago de servicio eléctrico o proveedor de hielo"
                }
                className={clasesCampo}
              />
            </label>
          </div>

          <p className="rounded-xl border border-zinc-800 bg-zinc-900/60 px-3.5 py-2.5 text-xs text-zinc-400">
            La fecha y hora se asignan automáticamente al guardar, en hora de
            Lima.{" "}
            Registro permanente: una vez guardado no podrá eliminarse ni
            sobrescribirse. Cualquier ajuste quedará registrado como corrección
            o anulación en el historial.
          </p>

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
              className={`op-boton-primario cursor-pointer rounded-xl px-5 py-2 text-xs font-black uppercase tracking-wider transition disabled:cursor-not-allowed disabled:opacity-50 ${
                esIngreso
                  ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                  : "bg-rose-500 text-white hover:bg-rose-400"
              }`}
            >
              {guardando
                ? "Guardando..."
                : esIngreso
                  ? "Registrar ingreso"
                  : "Registrar egreso"}
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}
