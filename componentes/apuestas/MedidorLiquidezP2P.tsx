"use client";

import React from "react";
import { IconoIntercambio } from "@/componentes/comunes/Iconos";
import type { AporteApuesta, ResumenApuestasPelea } from "@/types/gallera";
import { formatearHoraCortaLima, formatearSoles } from "./utilidadesApuestas";

interface PropiedadesMedidorLiquidezP2P {
  pelea: ResumenApuestasPelea;
  alSeleccionarTapar?: (ladoNecesario: "Rojo" | "Azul", montoFaltante: number) => void;
}

function ColaEsperaLado({
  titulo,
  colorClase,
  aportes,
}: {
  titulo: string;
  colorClase: "rojo" | "azul";
  aportes: AporteApuesta[];
}) {
  const enEspera = aportes
    .filter(
      (a) =>
        (a.estado === "Pendiente" || a.estado === "EmparejadoParcial") &&
        a.montoPendienteSoles > 0
    )
    .sort((a, b) => {
      const diff =
        new Date(a.fechaRegistro).getTime() -
        new Date(b.fechaRegistro).getTime();
      return diff !== 0 ? diff : a.id - b.id;
    });

  if (enEspera.length === 0) return null;

  const esRojo = colorClase === "rojo";

  return (
    <div
      className={`rounded-2xl border p-3 ${
        esRojo
          ? "border-red-900/50 bg-red-950/20"
          : "border-sky-900/50 bg-sky-950/20"
      }`}
    >
      <div className="flex items-center justify-between gap-2 text-[11px] font-bold uppercase tracking-wider">
        <span className={esRojo ? "text-red-300" : "text-sky-300"}>
          {titulo} ({enEspera.length})
        </span>
        <span className="opacity-70">Orden FIFO</span>
      </div>
      <div className="mt-2 flex flex-wrap gap-1.5">
        {enEspera.slice(0, 4).map((a, idx) => (
          <span
            key={a.id}
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-700/80 bg-zinc-950/80 px-2 py-1 text-[11px]"
          >
            <span className="font-mono opacity-60">#{idx + 1}</span>
            <span className="max-w-[110px] truncate font-semibold">
              {a.nombreApostador}
            </span>
            <strong className="font-mono text-amber-300">
              {formatearSoles(a.montoPendienteSoles)}
            </strong>
            <span className="opacity-50">
              {formatearHoraCortaLima(a.fechaRegistro)}
            </span>
          </span>
        ))}
        {enEspera.length > 4 && (
          <span className="inline-flex items-center rounded-lg px-2 py-1 text-[11px] opacity-70">
            +{enEspera.length - 4} más en cola
          </span>
        )}
      </div>
    </div>
  );
}

export function MedidorLiquidezP2P({
  pelea,
  alSeleccionarTapar,
}: PropiedadesMedidorLiquidezP2P) {
  const totalRojo = pelea.totalAportadoRojoSoles;
  const totalAzul = pelea.totalAportadoAzulSoles;
  const sumaTotal = totalRojo + totalAzul;
  const pozoCasadoTotal = pelea.totalEmparejadoSoles * 2;
  const porcentajeRojo =
    sumaTotal > 0 ? Math.round((totalRojo / sumaTotal) * 100) : 50;
  const porcentajeAzul = sumaTotal > 0 ? 100 - porcentajeRojo : 50;
  const estaAbierta = pelea.estadoPelea === "Programada";

  return (
    <section
      aria-label="Balance del pozo casado"
      className="apuestas-tarjeta rounded-3xl border border-zinc-800 bg-zinc-900/95 p-4 shadow-sm sm:p-5"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-zinc-800 pb-3">
        <div>
          <span className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
            Combate Activo · Pelea #{pelea.numeroPelea}
          </span>
          <h2 className="text-lg font-black sm:text-xl">
            {pelea.nombreGalponRoja} vs {pelea.nombreGalponAzul}
          </h2>
        </div>

        <div className="flex flex-wrap items-center gap-2 text-xs">
          <span className="apuestas-chip rounded-xl border border-zinc-700 bg-zinc-950/70 px-3 py-1 font-semibold">
            Estado: <strong>{pelea.estadoPeleaEtiqueta}</strong>
          </span>
          <span className="apuestas-chip rounded-xl border border-zinc-700 bg-zinc-950/70 px-3 py-1 font-semibold">
            Fallo: <strong>{pelea.resultadoOficialEtiqueta}</strong>
          </span>
          {pelea.estaLiquidada && (
            <span className="rounded-xl border border-emerald-700/70 bg-emerald-950/60 px-3 py-1 font-bold text-emerald-300">
              Liquidada
            </span>
          )}
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-3">
        {/* Esquina Roja */}
        <div className="rounded-2xl border border-red-900/70 bg-red-950/25 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-red-600 px-2.5 py-0.5 text-[10px] font-black uppercase text-white">
              Esquina Roja
            </span>
            <span className="font-mono text-xs opacity-75">
              {pelea.nombreGalloRojo}
            </span>
          </div>
          <p className="mt-2 truncate text-base font-black text-red-200">
            {pelea.nombreGalponRoja}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-red-900/40 pt-2.5 text-xs">
            <div>
              <p className="opacity-70">Aportado</p>
              <p className="font-mono font-bold">
                {formatearSoles(totalRojo)}
              </p>
            </div>
            <div>
              <p className="text-emerald-400">Casado</p>
              <p className="font-mono font-bold text-emerald-400">
                {formatearSoles(pelea.totalEmparejadoSoles)}
              </p>
            </div>
            <div>
              <p className="text-amber-300">En espera</p>
              <p className="font-mono font-bold text-amber-300">
                {formatearSoles(pelea.pendienteRojoSoles)}
              </p>
            </div>
          </div>
          {estaAbierta && pelea.pendienteAzulSoles > 0 && alSeleccionarTapar && (
            <button
              type="button"
              onClick={() => alSeleccionarTapar("Rojo", pelea.pendienteAzulSoles)}
              className="mt-3 w-full rounded-xl border border-red-500/50 bg-red-600/20 px-3 py-1.5 text-xs font-bold text-red-200 transition hover:bg-red-600/35"
            >
              Tapar pendiente del Azul ({formatearSoles(pelea.pendienteAzulSoles)})
            </button>
          )}
        </div>

        {/* Pozo Central Casado */}
        <div className="flex flex-col items-center justify-center rounded-2xl border border-emerald-800/70 bg-emerald-950/25 p-4 text-center">
          <div className="inline-flex items-center gap-1.5 text-[11px] font-black uppercase tracking-widest text-emerald-400">
            <IconoIntercambio className="h-3.5 w-3.5" />
            <span>Pozo Casado P2P</span>
          </div>
          <p className="mt-1.5 font-mono text-2xl font-black text-emerald-300 sm:text-3xl">
            {formatearSoles(pozoCasadoTotal)}
          </p>
          <div className="mt-2.5 space-y-0.5 text-xs opacity-85">
            <p>
              Comisión{" "}
              {pelea.estaLiquidada
                ? `retenida: ${formatearSoles(pelea.comisionRetenidaSoles)}`
                : `estimada (${pelea.porcentajeComisionApuesta}%): ${formatearSoles(
                    pelea.comisionEstimadaSoles
                  )}`}
            </p>
            <p className="font-bold text-emerald-200">
              Premio neto ganador:{" "}
              {formatearSoles(
                Math.max(
                  0,
                  pozoCasadoTotal -
                    (pelea.estaLiquidada
                      ? pelea.comisionRetenidaSoles
                      : pelea.comisionEstimadaSoles)
                )
              )}
            </p>
          </div>
        </div>

        {/* Esquina Azul */}
        <div className="rounded-2xl border border-sky-900/70 bg-sky-950/25 p-4">
          <div className="flex items-center justify-between gap-2">
            <span className="rounded-full bg-sky-600 px-2.5 py-0.5 text-[10px] font-black uppercase text-white">
              Esquina Azul
            </span>
            <span className="font-mono text-xs opacity-75">
              {pelea.nombreGalloAzul}
            </span>
          </div>
          <p className="mt-2 truncate text-base font-black text-sky-200">
            {pelea.nombreGalponAzul}
          </p>
          <div className="mt-3 grid grid-cols-3 gap-2 border-t border-sky-900/40 pt-2.5 text-xs">
            <div>
              <p className="opacity-70">Aportado</p>
              <p className="font-mono font-bold">
                {formatearSoles(totalAzul)}
              </p>
            </div>
            <div>
              <p className="text-emerald-400">Casado</p>
              <p className="font-mono font-bold text-emerald-400">
                {formatearSoles(pelea.totalEmparejadoSoles)}
              </p>
            </div>
            <div>
              <p className="text-amber-300">En espera</p>
              <p className="font-mono font-bold text-amber-300">
                {formatearSoles(pelea.pendienteAzulSoles)}
              </p>
            </div>
          </div>
          {estaAbierta && pelea.pendienteRojoSoles > 0 && alSeleccionarTapar && (
            <button
              type="button"
              onClick={() => alSeleccionarTapar("Azul", pelea.pendienteRojoSoles)}
              className="mt-3 w-full rounded-xl border border-sky-500/50 bg-sky-600/20 px-3 py-1.5 text-xs font-bold text-sky-200 transition hover:bg-sky-600/35"
            >
              Tapar pendiente del Rojo ({formatearSoles(pelea.pendienteRojoSoles)})
            </button>
          )}
        </div>
      </div>

      {/* Barra proporcional */}
      <div className="mt-4">
        <div className="flex justify-between text-xs font-bold">
          <span className="text-red-400">Rojo {porcentajeRojo}%</span>
          <span className="opacity-70">
            {pelea.cantidadAportesVigentes}{" "}
            {pelea.cantidadAportesVigentes === 1
              ? "aporte vigente"
              : "aportes vigentes"}
          </span>
          <span className="text-sky-400">Azul {porcentajeAzul}%</span>
        </div>
        <div className="mt-1.5 flex h-2.5 w-full overflow-hidden rounded-full bg-zinc-800">
          <div
            style={{ width: `${porcentajeRojo}%` }}
            className="bg-red-600 transition-all duration-300"
          />
          <div
            style={{ width: `${porcentajeAzul}%` }}
            className="bg-sky-600 transition-all duration-300"
          />
        </div>
      </div>

      {(pelea.pendienteRojoSoles > 0 || pelea.pendienteAzulSoles > 0) && (
        <div className="mt-3 grid gap-3 md:grid-cols-2">
          <ColaEsperaLado
            titulo="Cola en espera Rojo"
            colorClase="rojo"
            aportes={pelea.aportesRojos}
          />
          <ColaEsperaLado
            titulo="Cola en espera Azul"
            colorClase="azul"
            aportes={pelea.aportesAzules}
          />
        </div>
      )}
    </section>
  );
}
