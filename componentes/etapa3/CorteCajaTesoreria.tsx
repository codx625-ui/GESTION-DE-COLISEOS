"use client";

import { FormEvent, useState } from "react";
import {
  CorteCajaTesoreria as CorteCaja,
  PeticionRegistrarCorteCaja,
} from "@/types/gallera";
import { IconoRecibo } from "@/componentes/comunes/Iconos";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";

interface PropiedadesCorteCajaTesoreria {
  cortes: CorteCaja[];
  puedeRegistrar: boolean;
  esTesorero: boolean;
  eventoFinalizado: boolean;
  saldoSistemaSoles: number;
  alRegistrar: (datos: PeticionRegistrarCorteCaja) => Promise<void>;
}

const formatearSoles = (monto: number) =>
  `S/ ${monto.toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatearFecha = (fecha: string) =>
  new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(fecha));

const clasesCampo =
  "mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 transition focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20";

const clasesEtiqueta = "block text-xs font-bold uppercase tracking-wide text-zinc-400";

export function CorteCajaTesoreria({
  cortes,
  puedeRegistrar,
  esTesorero,
  eventoFinalizado,
  saldoSistemaSoles,
  alRegistrar,
}: PropiedadesCorteCajaTesoreria) {
  const [efectivo, setEfectivo] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);

  useSincronizarMensajeCabecera(
    "corte-caja-tesoreria-estado",
    error
      ? {
          tipo: "error",
          texto: error,
          alCerrar: () => setError(null),
        }
      : mensaje
        ? {
            tipo: "exito",
            texto: mensaje,
            alCerrar: () => setMensaje(null),
          }
        : null
  );

  const contado = Number(efectivo);
  const diferenciaCalculada =
    efectivo.trim().length > 0 && !Number.isNaN(contado) ? contado - saldoSistemaSoles : null;
  const clasesEstado = (diferencia: number) => {
    if (esTesorero) {
      return diferencia === 0
        ? "tesoreria-insignia-estado tesoreria-estado-exito"
        : diferencia > 0
          ? "tesoreria-insignia-estado tesoreria-estado-pendiente"
          : "tesoreria-insignia-estado tesoreria-estado-egreso";
    }

    return diferencia === 0
      ? "rounded-full border border-emerald-700 bg-emerald-950/40 px-2.5 py-1 text-[10px] font-bold text-emerald-300"
      : diferencia > 0
        ? "rounded-full border border-amber-700 bg-amber-950/40 px-2.5 py-1 text-[10px] font-bold text-amber-300"
        : "rounded-full border border-rose-700 bg-rose-950/40 px-2.5 py-1 text-[10px] font-bold text-rose-300";
  };

  const diferenciaRequiereObservacion =
    diferenciaCalculada !== null && Math.abs(diferenciaCalculada) >= 0.01;

  const manejarEnvio = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const montoContado = Number(efectivo);
    if (efectivo.trim().length === 0 || !Number.isFinite(montoContado) || montoContado < 0) {
      setError("Ingrese un monto válido de efectivo contado (mayor o igual a S/ 0.00).");
      return;
    }

    const obsLimpia = observaciones.trim();
    if (Math.abs(montoContado - saldoSistemaSoles) >= 0.01 && obsLimpia.length < 5) {
      setError(
        "Cuando existe faltante o sobrante respecto al saldo del sistema, debe indicar una observación de al menos 5 caracteres."
      );
      return;
    }

    setGuardando(true);
    setError(null);
    setMensaje(null);

    try {
      await alRegistrar({
        efectivoContadoSoles: Math.round(montoContado * 100) / 100,
        observaciones: observaciones.trim() || undefined,
      });
      setEfectivo("");
      setObservaciones("");
      setMensaje("Corte de caja registrado correctamente.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "No se pudo registrar el corte de caja.");
    } finally {
      setGuardando(false);
    }
  };

  return (
    <section
      className={
        esTesorero
          ? "tesoreria-panel-contenido space-y-5 rounded-3xl border p-4 sm:p-5"
          : "space-y-5 rounded-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-xl sm:p-6"
      }
    >
      {!esTesorero && (
        <header className="border-b border-zinc-800 pb-5">
          <span className="text-xs font-extrabold uppercase tracking-widest text-amber-500">
            Tesorería del evento
          </span>
          <h2 className="mt-1 text-2xl font-black uppercase tracking-tight text-white md:text-3xl">
            Corte de caja
          </h2>
        </header>
      )}
      <div className="grid grid-cols-1 items-stretch gap-4 sm:grid-cols-2 lg:grid-cols-3">
        <article className={`${esTesorero ? "tesoreria-tarjeta" : "border-zinc-800 bg-zinc-950/80"} flex flex-col justify-center gap-2 rounded-2xl border p-4 sm:p-5`}>
          <p className={esTesorero ? "tesoreria-etiqueta" : "text-[10px] font-black uppercase tracking-wider text-zinc-400"}>
            Saldo del sistema
          </p>
          <p className={esTesorero ? "tesoreria-cifra tabular-nums" : "text-xl font-black tabular-nums text-zinc-100"}>
            {formatearSoles(saldoSistemaSoles)}
          </p>
        </article>
        <article className={`${esTesorero ? "tesoreria-tarjeta" : "border-zinc-800 bg-zinc-950/80"} flex flex-col justify-center gap-2 rounded-2xl border p-4 sm:p-5`}>
          <p className={esTesorero ? "tesoreria-etiqueta" : "text-[10px] font-black uppercase tracking-wider text-zinc-400"}>
            Último conteo
          </p>
          <p className={esTesorero ? "tesoreria-cifra tabular-nums" : "text-xl font-black tabular-nums text-zinc-100"}>
            {formatearSoles(cortes[0]?.efectivoContadoSoles ?? 0)}
          </p>
        </article>
        <article
          className={`${esTesorero ? `tesoreria-tarjeta ${
            diferenciaCalculada !== null && diferenciaCalculada < 0
              ? "op-tarjeta-rojo"
              : "op-tarjeta-azul"
          }` : "border-zinc-800 bg-zinc-950/80"} flex flex-col justify-center gap-2 rounded-2xl border p-4 sm:p-5`}
        >
          <p className={esTesorero ? "tesoreria-etiqueta" : "text-[10px] font-black uppercase tracking-wider text-zinc-400"}>
            Diferencia proyectada
          </p>
          <p className={esTesorero ? "tesoreria-cifra tabular-nums" : `text-xl font-black tabular-nums ${
            diferenciaCalculada !== null && diferenciaCalculada < 0 ? "text-rose-300" : "text-sky-300"
          }`}>
            {diferenciaCalculada === null ? "—" : formatearSoles(diferenciaCalculada)}
          </p>
        </article>
      </div>

      {puedeRegistrar && !eventoFinalizado && (
        <form
          onSubmit={manejarEnvio}
          aria-label="Registrar corte de caja"
          className={
            esTesorero
              ? "tesoreria-formulario-corte space-y-4 rounded-2xl border p-4 sm:p-5"
              : "space-y-4 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 sm:p-5"
          }
        >
          {!esTesorero && (
            <h3 className="text-sm font-black uppercase tracking-wider text-zinc-200">
              Registrar corte de caja
            </h3>
          )}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className={clasesEtiqueta}>
              Efectivo contado (S/)
              <input
                required
                type="number"
                min="0"
                step="0.01"
                inputMode="decimal"
                value={efectivo}
                onKeyDown={(ev) => {
                  if (["e", "E", "+", "-"].includes(ev.key)) ev.preventDefault();
                }}
                onChange={(evento) => setEfectivo(evento.target.value)}
                placeholder="0.00"
                className={`${clasesCampo} tabular-nums`}
              />
            </label>
            <label className={clasesEtiqueta}>
              Observaciones{" "}
              <span className="font-medium normal-case text-zinc-500">
                {diferenciaRequiereObservacion
                  ? "(obligatorio, mín. 5 caracteres)"
                  : "(opcional)"}
              </span>
              <input
                maxLength={300}
                required={diferenciaRequiereObservacion}
                minLength={diferenciaRequiereObservacion ? 5 : undefined}
                value={observaciones}
                onChange={(evento) => setObservaciones(evento.target.value)}
                placeholder="Faltante, sobrante, incidencia..."
                className={clasesCampo}
              />
            </label>
          </div>
          <button
            type="submit"
            disabled={guardando}
            className={`${
              esTesorero ? "op-boton-primario" : "op-boton-peligro"
            } rounded-xl bg-sky-500 px-4 py-2.5 text-xs font-black uppercase tracking-wider text-zinc-950 transition hover:bg-sky-400 disabled:cursor-not-allowed disabled:opacity-50`}
          >
            {guardando ? "Guardando..." : "Registrar corte"}
          </button>
        </form>
      )}

      {!puedeRegistrar && !eventoFinalizado && (
        <p className="rounded-xl border border-zinc-700 bg-zinc-950/50 p-4 text-sm text-zinc-400">
          Acceso de consulta: solo el Tesorero registra cortes de caja.
        </p>
      )}

      <div className="space-y-3">
        <h3
          className={
            esTesorero
              ? "tesoreria-titulo-seccion"
              : "text-sm font-black uppercase tracking-wider text-zinc-200"
          }
        >
          Historial de cortes
        </h3>

        {cortes.length === 0 ? (
          <div
            className={
              esTesorero
                ? "tesoreria-estado-vacio"
                : "flex flex-col items-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/40 px-6 py-12 text-center"
            }
          >
            <span
              className={
                esTesorero
                  ? "tesoreria-icono-vacio"
                  : "mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-800 text-zinc-400"
              }
            >
              <IconoRecibo className="h-7 w-7" />
            </span>
            <p className={esTesorero ? "tesoreria-texto-vacio" : "text-sm font-bold text-zinc-200"}>
              Aún no se registraron cortes de caja para este evento.
            </p>
          </div>
        ) : (
          <>
            <div
              className={`hidden overflow-x-auto rounded-2xl border md:block ${
                esTesorero
                  ? "tesoreria-tabla-contenedor"
                  : "border-zinc-800 bg-zinc-950/60"
              }`}
            >
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead
                  className={
                    esTesorero
                      ? ""
                      : "bg-zinc-950 text-[10px] uppercase tracking-wider text-zinc-400"
                  }
                >
                  <tr>
                    <th className="px-4 py-3">Fecha (Lima)</th>
                    <th className="px-4 py-3 text-right">Saldo inicial</th>
                    <th className="px-4 py-3 text-right">Saldo del sistema</th>
                    <th className="px-4 py-3 text-right">Efectivo contado</th>
                    <th className="px-4 py-3 text-right">Diferencia</th>
                    <th className="px-4 py-3">Estado</th>
                    <th className="px-4 py-3">Responsable / observaciones</th>
                  </tr>
                </thead>
                <tbody className={esTesorero ? "" : "divide-y divide-zinc-800"}>
                  {cortes.map((corte) => {
                    const diferencia = corte.diferenciaSoles;
                    return (
                      <tr key={corte.id}>
                        <td className="whitespace-nowrap px-4 py-3 text-zinc-300">
                          {formatearFecha(corte.fechaCorte)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-zinc-200">
                          {formatearSoles(corte.saldoInicialSoles)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-zinc-200">
                          {formatearSoles(corte.saldoSistemaSoles)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-zinc-200">
                          {formatearSoles(corte.efectivoContadoSoles)}
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums ${
                            diferencia < 0 ? "text-rose-300" : "text-sky-300"
                          }`}
                        >
                          {formatearSoles(diferencia)}
                        </td>
                        <td className="px-4 py-3">
                          <span className={clasesEstado(diferencia)}>
                            {diferencia === 0
                              ? "Cuadra"
                              : diferencia > 0
                              ? "Sobrante"
                              : "Faltante"}
                          </span>
                        </td>
                        <td className="px-4 py-3 text-zinc-400">
                          {corte.nombreUsuarioResponsable}
                          {corte.observaciones && (
                            <p className="mt-1 text-xs text-zinc-500">
                              {corte.observaciones}
                            </p>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            <ul className="space-y-3 md:hidden">
              {cortes.map((corte) => {
                const diferencia = corte.diferenciaSoles;
                return (
                  <li
                    key={corte.id}
                    className={`${
                      esTesorero
                        ? `tesoreria-tarjeta ${diferencia < 0 ? "op-tarjeta-rojo" : ""}`
                        : "border-zinc-800 bg-zinc-950/60"
                    } flex flex-col gap-3 rounded-2xl border p-4`}
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs text-zinc-400">
                        {formatearFecha(corte.fechaCorte)}
                      </span>
                      <span className={clasesEstado(diferencia)}>
                        {diferencia === 0
                          ? "Cuadra"
                          : diferencia > 0
                          ? "Sobrante"
                          : "Faltante"}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-3 text-xs">
                      <div>
                        <p className={esTesorero ? "tesoreria-texto-secundario" : "text-zinc-400"}>
                          Saldo inicial
                        </p>
                        <p className="font-bold tabular-nums text-zinc-200">
                          {formatearSoles(corte.saldoInicialSoles)}
                        </p>
                      </div>
                      <div>
                        <p className={esTesorero ? "tesoreria-texto-secundario" : "text-zinc-400"}>
                          Saldo del sistema
                        </p>
                        <p className="font-bold tabular-nums text-zinc-200">
                          {formatearSoles(corte.saldoSistemaSoles)}
                        </p>
                      </div>
                      <div>
                        <p className={esTesorero ? "tesoreria-texto-secundario" : "text-zinc-400"}>
                          Efectivo contado
                        </p>
                        <p className="font-bold tabular-nums text-zinc-200">
                          {formatearSoles(corte.efectivoContadoSoles)}
                        </p>
                      </div>
                      <div>
                        <p className={esTesorero ? "tesoreria-texto-secundario" : "text-zinc-400"}>
                          Diferencia
                        </p>
                        <p
                          className={`font-bold tabular-nums ${
                            diferencia < 0 ? "text-rose-300" : "text-sky-300"
                          }`}
                        >
                          {formatearSoles(diferencia)}
                        </p>
                      </div>
                    </div>
                    <p className="text-xs text-zinc-500">
                      Responsable: {corte.nombreUsuarioResponsable}
                      {corte.observaciones ? ` · ${corte.observaciones}` : ""}
                    </p>
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>
    </section>
  );
}
