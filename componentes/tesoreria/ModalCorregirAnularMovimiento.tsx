"use client";

import { FormEvent, useEffect, useRef, useState } from "react";
import { IconoCruz } from "@/componentes/comunes/Iconos";
import {
  CATEGORIAS_EGRESO_TESORERIA,
  CATEGORIAS_INGRESO_TESORERIA,
  METODOS_PAGO_TESORERIA,
  formatearFechaHoraLimaTesoreria,
  formatearSolesTesoreria,
  generarClaveIdempotenciaTesoreria,
} from "@/servicios/utilidadesTesoreria";
import type {
  MovimientoTesoreria,
  PeticionCorregirMovimientoTesoreria,
  TipoMovimientoTesoreria,
} from "@/types/gallera";

interface PropiedadesModalCorregirAnular {
  modo: "corregir" | "anular" | null;
  movimiento: MovimientoTesoreria | null;
  nombreResponsable: string;
  alCerrar: () => void;
  alAnular: (
    movimientoId: number,
    motivo: string,
    claveIdempotencia?: string
  ) => Promise<void>;
  alCorregir: (
    movimientoId: number,
    datos: PeticionCorregirMovimientoTesoreria
  ) => Promise<void>;
}

const clasesCampo =
  "mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 transition focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20";

const clasesEtiqueta =
  "block text-xs font-bold uppercase tracking-wide text-zinc-400";

export function ModalCorregirAnularMovimiento({
  modo,
  movimiento,
  nombreResponsable,
  alCerrar,
  alAnular,
  alCorregir,
}: PropiedadesModalCorregirAnular) {
  const [tipo, setTipo] = useState<TipoMovimientoTesoreria>(
    movimiento?.tipo ?? "Ingreso"
  );
  const [categoria, setCategoria] = useState<string>(
    movimiento?.categoria ?? CATEGORIAS_INGRESO_TESORERIA[0]
  );
  const [concepto, setConcepto] = useState(movimiento?.concepto ?? "");
  const [monto, setMonto] = useState(
    movimiento ? movimiento.montoSoles.toFixed(2) : ""
  );
  const [metodoPago, setMetodoPago] = useState<string>(
    movimiento?.metodoPago ?? "Efectivo"
  );
  const [numeroComprobante, setNumeroComprobante] = useState(
    movimiento?.numeroComprobante ?? ""
  );
  const [motivo, setMotivo] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const claveRef = useRef<string | null>(null);

  useEffect(() => {
    if (!modo || !movimiento) return;
    claveRef.current = generarClaveIdempotenciaTesoreria();

    const manejarTecla = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && !guardando) {
        alCerrar();
      }
    };
    window.addEventListener("keydown", manejarTecla);
    return () => window.removeEventListener("keydown", manejarTecla);
  }, [modo, movimiento, guardando, alCerrar]);

  if (!modo || !movimiento) return null;

  const esCorreccion = modo === "corregir";
  const esIngreso = tipo === "Ingreso";
  const categoriasDisponibles = esIngreso
    ? CATEGORIAS_INGRESO_TESORERIA
    : CATEGORIAS_EGRESO_TESORERIA;

  const cambiarTipo = (nuevoTipo: TipoMovimientoTesoreria) => {
    setTipo(nuevoTipo);
    const catalogo =
      nuevoTipo === "Ingreso"
        ? CATEGORIAS_INGRESO_TESORERIA
        : CATEGORIAS_EGRESO_TESORERIA;
    if (!(catalogo as readonly string[]).includes(categoria)) {
      setCategoria(catalogo[0]);
    }
  };

  const manejarEnvio = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const motivoLimpio = motivo.trim();
    if (motivoLimpio.length < 10) {
      setError("El motivo debe tener al menos 10 caracteres.");
      return;
    }

    setGuardando(true);
    setError(null);
    const clave = claveRef.current ?? generarClaveIdempotenciaTesoreria();

    try {
      if (!esCorreccion) {
        await alAnular(movimiento.id, motivoLimpio, clave);
      } else {
        const montoNum = Number(monto);
        const conceptoLimpio = concepto.trim();
        if (!conceptoLimpio) {
          setError("Ingrese el concepto corregido.");
          setGuardando(false);
          return;
        }
        if (!Number.isFinite(montoNum) || montoNum <= 0) {
          setError("Ingrese un monto válido mayor que S/ 0.00.");
          setGuardando(false);
          return;
        }
        await alCorregir(movimiento.id, {
          tipo,
          categoria: categoria.trim(),
          concepto: conceptoLimpio,
          montoSoles: Math.round(montoNum * 100) / 100,
          metodoPago,
          numeroComprobante: numeroComprobante.trim() || undefined,
          motivo: motivoLimpio,
          claveIdempotencia: clave,
        });
      }
      claveRef.current = null;
      alCerrar();
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : esCorreccion
            ? "No se pudo registrar la corrección."
            : "No se pudo registrar la anulación."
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
        aria-labelledby="titulo-modal-ajuste-movimiento"
        onSubmit={manejarEnvio}
        className="flex max-h-[calc(100dvh-2rem)] w-full max-w-2xl flex-col overflow-hidden rounded-3xl border border-zinc-700 bg-zinc-950 shadow-2xl"
      >
        {/* Cabecera fija */}
        <header className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-800 px-5 py-4">
          <div>
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Historial inmutable · Movimiento #{movimiento.id}
            </p>
            <h3
              id="titulo-modal-ajuste-movimiento"
              className="text-base font-black text-white"
            >
              {esCorreccion
                ? "Registrar corrección en el historial"
                : "Registrar anulación en el historial"}
            </h3>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            disabled={guardando}
            aria-label="Cerrar ventana de ajuste"
            className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-700 text-zinc-400 transition hover:bg-zinc-800 hover:text-white disabled:opacity-50"
          >
            <IconoCruz className="h-4 w-4" />
          </button>
        </header>

        {/* Cuerpo con scroll */}
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
          {/* Bloque de solo lectura del registro original */}
          <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-3.5 text-xs">
            <p className="font-black uppercase tracking-wider text-zinc-400">
              Registro original (se conservará intacto)
            </p>
            <div className="mt-2 grid grid-cols-2 gap-2 sm:grid-cols-4">
              <div>
                <span className="text-zinc-500">Tipo</span>
                <p className="font-bold text-zinc-200">{movimiento.tipo}</p>
              </div>
              <div>
                <span className="text-zinc-500">Monto</span>
                <p className="font-bold tabular-nums text-zinc-100">
                  {formatearSolesTesoreria(movimiento.montoSoles)}
                </p>
              </div>
              <div>
                <span className="text-zinc-500">Medio</span>
                <p className="font-bold text-zinc-200">
                  {movimiento.metodoPago}
                </p>
              </div>
              <div>
                <span className="text-zinc-500">Fecha (Lima)</span>
                <p className="font-bold text-zinc-200">
                  {formatearFechaHoraLimaTesoreria(movimiento.fechaRegistro)}
                </p>
              </div>
            </div>
            <p className="mt-2 text-zinc-300">
              <strong>{movimiento.categoria}:</strong> {movimiento.concepto}
              {movimiento.numeroComprobante
                ? ` · Comprobante: ${movimiento.numeroComprobante}`
                : ""}
            </p>
          </div>

          {esCorreccion && (
            <div className="space-y-4">
              <div
                role="radiogroup"
                aria-label="Tipo corregido"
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
                  Ingreso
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
                  Egreso
                </button>
              </div>

              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <label className={clasesEtiqueta}>
                  Monto corregido (S/)
                  <div className="relative">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 mt-0.5 -translate-y-1/2 text-sm font-bold text-zinc-500">
                      S/
                    </span>
                    <input
                      required
                      type="number"
                      min="0.01"
                      step="0.01"
                      inputMode="decimal"
                      value={monto}
                      onChange={(ev) => setMonto(ev.target.value)}
                      className={`${clasesCampo} pl-10 tabular-nums`}
                    />
                  </div>
                </label>

                <label className={clasesEtiqueta}>
                  Medio de pago corregido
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
                  Categoría corregida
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
                    className={clasesCampo}
                  />
                </label>

                <label className={`${clasesEtiqueta} sm:col-span-2`}>
                  Concepto corregido
                  <input
                    required
                    maxLength={200}
                    value={concepto}
                    onChange={(ev) => setConcepto(ev.target.value)}
                    className={clasesCampo}
                  />
                </label>
              </div>
            </div>
          )}

          <label className={clasesEtiqueta}>
            {esCorreccion
              ? "Motivo de la corrección (obligatorio, mín. 10 caracteres)"
              : "Motivo de la anulación (obligatorio, mín. 10 caracteres)"}
            <textarea
              required
              autoFocus={!esCorreccion}
              rows={3}
              maxLength={300}
              value={motivo}
              onChange={(ev) => setMotivo(ev.target.value)}
              placeholder={
                esCorreccion
                  ? "Explique qué dato se corrige y por qué (ej. comprobante físico indicaba otro monto)"
                  : "Explique por qué se anula el movimiento (ej. registro duplicado por error de digitación)"
              }
              className={clasesCampo}
            />
            <span className="mt-1 block text-right text-[11px] font-medium normal-case text-zinc-500">
              {motivo.trim().length}/300 caracteres
            </span>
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
              disabled={guardando || motivo.trim().length < 10}
              className={`cursor-pointer rounded-xl px-5 py-2 text-xs font-black uppercase tracking-wider transition disabled:cursor-not-allowed disabled:opacity-50 ${
                esCorreccion
                  ? "op-boton-primario bg-amber-500 text-zinc-950 hover:bg-amber-400"
                  : "op-boton-peligro bg-rose-600 text-white hover:bg-rose-500"
              }`}
            >
              {guardando
                ? "Guardando..."
                : esCorreccion
                  ? "Guardar corrección"
                  : "Confirmar anulación"}
            </button>
          </div>
        </footer>
      </form>
    </div>
  );
}
