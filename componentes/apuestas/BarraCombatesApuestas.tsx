"use client";

import React, { useMemo, useState } from "react";
import { IconoAlerta, IconoCheck, IconoFuego, IconoReloj } from "@/componentes/comunes/Iconos";
import type { ResumenPeleaApuestasLigero } from "@/types/gallera";
import { formatearSoles } from "./utilidadesApuestas";

type FiltroCombates =
  | "todas"
  | "abiertas"
  | "enRuedo"
  | "porLiquidar"
  | "conCobros"
  | "liquidadas";

interface PropiedadesBarraCombatesApuestas {
  peleas: ResumenPeleaApuestasLigero[];
  peleaIdSeleccionada: number | null;
  alSeleccionarPelea: (peleaId: number) => void;
  alIrALiquidacion: (peleaId: number) => void;
}

export function BarraCombatesApuestas({
  peleas,
  peleaIdSeleccionada,
  alSeleccionarPelea,
  alIrALiquidacion,
}: PropiedadesBarraCombatesApuestas) {
  const [filtro, setFiltro] = useState<FiltroCombates>("todas");

  const conteos = useMemo(() => {
    return {
      todas: peleas.length,
      abiertas: peleas.filter((p) => p.estadoPelea === "Programada").length,
      enRuedo: peleas.filter(
        (p) => p.estadoPelea === "EnRuedo" || p.estadoPelea === "Pausada"
      ).length,
      porLiquidar: peleas.filter((p) => p.estaFinalizada && !p.estaLiquidada)
        .length,
      conCobros: peleas.filter((p) => p.cantidadPendientesEntrega > 0).length,
      liquidadas: peleas.filter((p) => p.estaLiquidada).length,
    };
  }, [peleas]);

  const peleasFiltradas = useMemo(() => {
    switch (filtro) {
      case "abiertas":
        return peleas.filter((p) => p.estadoPelea === "Programada");
      case "enRuedo":
        return peleas.filter(
          (p) => p.estadoPelea === "EnRuedo" || p.estadoPelea === "Pausada"
        );
      case "porLiquidar":
        return peleas.filter((p) => p.estaFinalizada && !p.estaLiquidada);
      case "conCobros":
        return peleas.filter((p) => p.cantidadPendientesEntrega > 0);
      case "liquidadas":
        return peleas.filter((p) => p.estaLiquidada);
      default:
        return peleas;
    }
  }, [peleas, filtro]);

  const primeraPorLiquidar = useMemo(
    () => peleas.find((p) => p.estaFinalizada && !p.estaLiquidada) ?? null,
    [peleas]
  );

  const botonesFiltro: { id: FiltroCombates; etiqueta: string; cantidad: number }[] = [
    { id: "todas", etiqueta: "Todas", cantidad: conteos.todas },
    { id: "abiertas", etiqueta: "Abiertas", cantidad: conteos.abiertas },
    { id: "enRuedo", etiqueta: "En ruedo", cantidad: conteos.enRuedo },
    { id: "porLiquidar", etiqueta: "Por liquidar", cantidad: conteos.porLiquidar },
    { id: "conCobros", etiqueta: "Con cobros", cantidad: conteos.conCobros },
    { id: "liquidadas", etiqueta: "Liquidadas", cantidad: conteos.liquidadas },
  ];

  return (
    <section
      aria-label="Selector interactivo de combates"
      className="apuestas-tarjeta space-y-3 rounded-3xl border border-zinc-800 bg-zinc-900/95 p-4 shadow-sm sm:p-5"
    >
      {primeraPorLiquidar && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/40 bg-amber-500/10 px-4 py-2.5 text-xs"
        >
          <div className="flex items-center gap-2.5 text-amber-200">
            <IconoAlerta className="h-4 w-4 shrink-0 text-amber-400" />
            <span>
              <strong>Atención:</strong> la Pelea #{primeraPorLiquidar.numeroPelea} ya
              tiene fallo oficial (<strong>{primeraPorLiquidar.resultadoOficialEtiqueta}</strong>)
              y está lista para liquidar.
            </span>
          </div>
          <button
            type="button"
            onClick={() => alIrALiquidacion(primeraPorLiquidar.peleaId)}
            className="rounded-xl bg-amber-500 px-3.5 py-1.5 text-xs font-black text-zinc-950 transition hover:bg-amber-400"
          >
            Liquidar Pelea #{primeraPorLiquidar.numeroPelea}
          </button>
        </div>
      )}

      <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex flex-wrap items-center gap-1.5">
          {botonesFiltro.map((item) => {
            const activo = filtro === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setFiltro(item.id)}
                className={`inline-flex items-center gap-1.5 rounded-xl border px-3 py-1.5 text-xs font-bold transition ${
                  activo
                    ? "border-amber-500 bg-amber-500 text-zinc-950"
                    : "apuestas-chip border-zinc-700 bg-zinc-950/70 text-zinc-300 hover:border-zinc-500"
                }`}
              >
                <span>{item.etiqueta}</span>
                <span
                  className={`rounded-full px-1.5 py-0.5 text-[10px] font-black tabular-nums ${
                    activo
                      ? "bg-zinc-950/20 text-zinc-950"
                      : "bg-zinc-800 text-zinc-300"
                  }`}
                >
                  {item.cantidad}
                </span>
              </button>
            );
          })}
        </div>

        <p className="text-xs opacity-70">
          {peleasFiltradas.length}{" "}
          {peleasFiltradas.length === 1 ? "combate visible" : "combates visibles"}
        </p>
      </div>

      {peleasFiltradas.length === 0 ? (
        <div className="apuestas-panel-interno rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 text-center text-xs opacity-70">
          No hay combates que coincidan con el filtro seleccionado.
        </div>
      ) : (
        <div className="apuestas-carril-combates flex gap-2.5 overflow-x-auto pb-1.5">
          {peleasFiltradas.map((pelea) => {
            const seleccionada = pelea.peleaId === peleaIdSeleccionada;
            const enRuedo =
              pelea.estadoPelea === "EnRuedo" || pelea.estadoPelea === "Pausada";
            const porLiquidar = pelea.estaFinalizada && !pelea.estaLiquidada;
            const desbalanceRojo = pelea.pendienteRojoSoles;
            const desbalanceAzul = pelea.pendienteAzulSoles;

            let etiquetaEstado = pelea.estadoPeleaEtiqueta;
            let claseBadge =
              "border-zinc-700 bg-zinc-800 text-zinc-300";

            if (enRuedo) {
              claseBadge =
                "border-red-500/50 bg-red-500/15 text-red-300";
            } else if (porLiquidar) {
              etiquetaEstado = "Por liquidar";
              claseBadge =
                "border-amber-500/60 bg-amber-500/20 text-amber-300";
            } else if (pelea.estaLiquidada && pelea.cantidadPendientesEntrega > 0) {
              etiquetaEstado = `${pelea.cantidadPendientesEntrega} por pagar`;
              claseBadge =
                "border-sky-500/50 bg-sky-500/15 text-sky-300";
            } else if (pelea.estaLiquidada) {
              etiquetaEstado = "Liquidada";
              claseBadge =
                "border-emerald-500/50 bg-emerald-500/15 text-emerald-300";
            } else if (pelea.estadoPelea === "Programada") {
              etiquetaEstado = "Abierta";
              claseBadge =
                "border-emerald-600/40 bg-emerald-950/50 text-emerald-300";
            }

            return (
              <button
                key={pelea.peleaId}
                type="button"
                onClick={() => alSeleccionarPelea(pelea.peleaId)}
                className={`apuestas-tarjeta-combate group flex min-w-[230px] max-w-[260px] shrink-0 flex-col justify-between rounded-2xl border p-3 text-left transition ${
                  seleccionada
                    ? "border-amber-500 bg-amber-500/10 ring-2 ring-amber-500/25"
                    : "apuestas-panel-interno border-zinc-800 bg-zinc-950/75 hover:border-zinc-600"
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="font-mono text-xs font-black tracking-wide text-amber-400">
                    PELEA #{pelea.numeroPelea}
                  </span>
                  <span
                    className={`inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-bold ${claseBadge}`}
                  >
                    {enRuedo && (
                      <IconoFuego className="h-3 w-3 animate-pulse" />
                    )}
                    {porLiquidar && <IconoReloj className="h-3 w-3" />}
                    {pelea.estaLiquidada &&
                      pelea.cantidadPendientesEntrega === 0 && (
                        <IconoCheck className="h-3 w-3" />
                      )}
                    <span>{etiquetaEstado}</span>
                  </span>
                </div>

                <div className="mt-2 space-y-0.5 text-xs">
                  <p className="truncate font-bold">
                    <span className="text-red-400">R:</span>{" "}
                    {pelea.nombreGalponRoja}
                  </p>
                  <p className="truncate font-bold">
                    <span className="text-sky-400">A:</span>{" "}
                    {pelea.nombreGalponAzul}
                  </p>
                </div>

                <div className="mt-2.5 flex items-center justify-between border-t border-zinc-800/80 pt-2 text-[11px]">
                  <span className="font-mono font-bold text-emerald-400">
                    Pozo {formatearSoles(pelea.totalEmparejadoSoles * 2)}
                  </span>
                  {desbalanceRojo > 0 ? (
                    <span className="font-semibold text-sky-300">
                      Falta {formatearSoles(desbalanceRojo)} Azul
                    </span>
                  ) : desbalanceAzul > 0 ? (
                    <span className="font-semibold text-red-300">
                      Falta {formatearSoles(desbalanceAzul)} Rojo
                    </span>
                  ) : pelea.totalEmparejadoSoles > 0 ? (
                    <span className="font-semibold text-emerald-400">
                      Calce 100%
                    </span>
                  ) : (
                    <span className="opacity-50">Sin aportes</span>
                  )}
                </div>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
