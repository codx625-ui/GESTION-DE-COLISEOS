"use client";

import React, { memo, useMemo } from "react";
import { AvatarGalpon } from "@/componentes/comunes/AvatarGalpon";
import {
  IconoCorona,
  IconoFuego,
  IconoReloj,
  IconoTrofeo,
} from "@/componentes/comunes/Iconos";
import { VisorCodigoQrSeguro } from "@/componentes/tv/VisorCodigoQrSeguro";
import type {
  ElementoRankingTvPublico,
  PeleaMasRapidaTvPublica,
} from "@/types/gallera";
import "./EscenarioCampeonTv.css";

interface PropiedadesEscenarioCampeonTv {
  ranking: ElementoRankingTvPublico[];
  peleaMasRapida?: PeleaMasRapidaTvPublica | null;
  urlParaQr: string;
}

function esMismoMeritoCampeon(
  lider: ElementoRankingTvPublico,
  candidato: ElementoRankingTvPublico
): boolean {
  if (candidato.puntosTotales !== lider.puntosTotales) return false;
  const ganadasLider = lider.peleasGanadas ?? 0;
  const ganadasCandidato = candidato.peleasGanadas ?? 0;
  if (ganadasCandidato !== ganadasLider) return false;
  const perdidasLider = lider.peleasPerdidas ?? 0;
  const perdidasCandidato = candidato.peleasPerdidas ?? 0;
  if (perdidasCandidato !== perdidasLider) return false;

  if (
    typeof lider.tiempoTotalVictoriaSegundos === "number" &&
    typeof candidato.tiempoTotalVictoriaSegundos === "number"
  ) {
    return candidato.tiempoTotalVictoriaSegundos === lider.tiempoTotalVictoriaSegundos;
  }

  return (
    candidato.tiempoTotalVictoriaFormateado ===
    lider.tiempoTotalVictoriaFormateado
  );
}

function formatearRecord(item: ElementoRankingTvPublico): string {
  const ganadas = item.peleasGanadas;
  const empatadas = item.peleasEmpatadas;
  const disputadas = item.peleasDisputadas;
  if (typeof ganadas === "number" && typeof empatadas === "number") {
    return `${ganadas}G - ${empatadas}E`;
  }
  if (typeof disputadas === "number") {
    return `${disputadas} peleas`;
  }
  return `${item.puntosTotales} pts`;
}

function EscenarioCampeonTvBase({
  ranking,
  peleaMasRapida,
  urlParaQr,
}: PropiedadesEscenarioCampeonTv) {
  const coCampeones = useMemo(() => {
    const conMerito = ranking.filter(
      (r) =>
        r.puntosTotales > 0 ||
        (typeof r.peleasDisputadas === "number" && r.peleasDisputadas > 0)
    );
    const listaBase = conMerito.length > 0 ? conMerito : ranking;
    if (listaBase.length === 0) {
      return [] as ElementoRankingTvPublico[];
    }

    const lider = listaBase[0];
    return listaBase.filter((item) => esMismoMeritoCampeon(lider, item));
  }, [ranking]);

  const esEmpateCampeon = coCampeones.length > 1;
  const campeonUnico = coCampeones[0] ?? null;

  const etiquetaPeleasRapidas = useMemo(() => {
    if (!peleaMasRapida) return "";
    const extras = peleaMasRapida.empatesAdicionales ?? [];
    if (extras.length === 0) {
      return `Pelea #${peleaMasRapida.numeroPelea}`;
    }
    const todas = [peleaMasRapida.numeroPelea, ...extras].map((n) => `#${n}`);
    return `Peleas ${todas.join(" y ")}`;
  }, [peleaMasRapida]);

  if (!campeonUnico) {
    return null;
  }

  return (
    <div className="tv-ceremonia-raiz">
      {/* Barrido inicial dorado y foco cenital limpio */}
      <div className="tv-ceremonia-stinger" aria-hidden="true" />
      <div className="tv-ceremonia-foco-cenital" aria-hidden="true" />

      {/* 1. BLOQUE PRINCIPAL: CAMPEÓN ÚNICO O CO-CAMPEONES */}
      {!esEmpateCampeon ? (
        <article className="tv-ceremonia-hero flex flex-1 flex-col items-center justify-center gap-6 px-2 py-2 text-center sm:gap-7">
          <div className="flex items-center justify-center">
            <span className="tv-ceremonia-badge-oro">
              <IconoCorona className="h-4 w-4 shrink-0" aria-hidden="true" />
              Campeón del Torneo
            </span>
          </div>

          <div className="flex max-w-full flex-col items-center gap-4 sm:flex-row sm:gap-6">
            <div className="relative shrink-0">
              <div
                className="rounded-full"
                style={{ boxShadow: "0 0 42px rgba(251, 191, 36, 0.28)" }}
              >
                <AvatarGalpon
                  fotoUrl={campeonUnico.fotoUrl}
                  nombreGalpon={campeonUnico.nombreGalpon}
                  claseContenedor="h-24 w-24 sm:h-28 sm:w-28 lg:h-32 lg:w-32 rounded-full border-4 border-amber-400 bg-zinc-950 text-amber-300"
                  claseTextoFallback="text-4xl sm:text-5xl font-black"
                />
              </div>
              <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full border-2 border-zinc-950 bg-amber-400 font-mono text-xs font-black text-zinc-950 shadow-lg sm:h-9 sm:w-9 sm:text-sm">
                1°
              </span>
            </div>

            <div className="min-w-0 text-center sm:text-left">
              <h2 className="tv-ceremonia-nombre-campeon m-0 truncate">
                {campeonUnico.nombreGalpon}
              </h2>
              <p className="m-0 mt-1.5 truncate text-sm font-bold text-amber-100/90 sm:text-base lg:text-lg">
                {campeonUnico.nombreDuenio || "Propietario Oficial"}
                {campeonUnico.ciudad ? ` · ${campeonUnico.ciudad}` : ""}
                {campeonUnico.pais ? `, ${campeonUnico.pais}` : ""}
              </p>
            </div>
          </div>

          {/* 3 métricas clave de lectura a distancia en TV */}
          <div className="grid w-full max-w-3xl grid-cols-3 gap-3 sm:gap-4">
            <div className="rounded-2xl border border-amber-400/35 bg-amber-500/10 px-4 py-3.5 text-center sm:py-4">
              <span className="block text-[11px] font-extrabold uppercase tracking-widest text-amber-200/85 sm:text-xs">
                Puntos
              </span>
              <strong className="tv-ceremonia-metrica-valor mt-1 block font-mono tabular-nums text-amber-300">
                {campeonUnico.puntosTotales}{" "}
                <span className="text-sm font-black sm:text-base">PTS</span>
              </strong>
            </div>

            <div className="rounded-2xl border border-white/15 bg-white/[0.04] px-4 py-3.5 text-center sm:py-4">
              <span className="block text-[11px] font-extrabold uppercase tracking-widest text-zinc-300 sm:text-xs">
                Tiempo Total
              </span>
              <strong className="tv-ceremonia-metrica-valor mt-1 block font-mono tabular-nums text-zinc-50">
                {campeonUnico.tiempoTotalVictoriaFormateado}
              </strong>
            </div>

            <div className="rounded-2xl border border-emerald-400/25 bg-emerald-500/[0.07] px-4 py-3.5 text-center sm:py-4">
              <span className="block text-[11px] font-extrabold uppercase tracking-widest text-emerald-200/85 sm:text-xs">
                Récord
              </span>
              <strong className="tv-ceremonia-metrica-valor mt-1 block font-mono tabular-nums text-emerald-300">
                {formatearRecord(campeonUnico)}
              </strong>
            </div>
          </div>
        </article>
      ) : (
        <section
          aria-label="Co-campeones por empate oficial"
          className="tv-ceremonia-hero flex flex-1 flex-col justify-center gap-4 px-1 py-2"
        >
          <div className="flex items-center justify-center">
            <span className="tv-ceremonia-badge-oro">
              <IconoCorona className="h-4 w-4 shrink-0" aria-hidden="true" />
              Campeones del Torneo · Empate Oficial
            </span>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            {coCampeones.slice(0, 4).map((campeon) => (
              <article
                key={campeon.galponId}
                className="flex flex-col justify-between gap-3 rounded-2xl border border-amber-400/40 bg-amber-500/10 p-4"
              >
                <div className="flex items-center gap-3.5">
                  <AvatarGalpon
                    fotoUrl={campeon.fotoUrl}
                    nombreGalpon={campeon.nombreGalpon}
                    claseContenedor="h-14 w-14 shrink-0 rounded-full border-2 border-amber-400 bg-zinc-950 text-amber-300"
                    claseTextoFallback="text-xl font-black"
                  />
                  <div className="min-w-0 flex-1">
                    <span className="inline-block rounded-md bg-amber-400 px-2 py-0.5 font-mono text-[10px] font-black uppercase text-zinc-950">
                      1° Co-Campeón
                    </span>
                    <h3 className="tv-ceremonia-nombre-cocampeon m-0 mt-1 truncate">
                      {campeon.nombreGalpon}
                    </h3>
                    <p className="m-0 truncate text-xs font-semibold text-amber-100/90 sm:text-sm">
                      {campeon.nombreDuenio || "Titular"}
                      {campeon.ciudad ? ` · ${campeon.ciudad}` : ""}
                    </p>
                  </div>
                </div>

                <div className="grid grid-cols-3 gap-2 border-t border-amber-400/20 pt-2.5 text-center">
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-amber-200/80">
                      Puntos
                    </span>
                    <strong className="font-mono text-base font-black tabular-nums text-amber-300 sm:text-lg">
                      {campeon.puntosTotales} PTS
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-zinc-300">
                      Tiempo
                    </span>
                    <strong className="font-mono text-base font-black tabular-nums text-zinc-100 sm:text-lg">
                      {campeon.tiempoTotalVictoriaFormateado}
                    </strong>
                  </div>
                  <div>
                    <span className="block text-[10px] font-bold uppercase text-emerald-200/80">
                      Récord
                    </span>
                    <strong className="font-mono text-sm font-black tabular-nums text-emerald-300 sm:text-base">
                      {formatearRecord(campeon)}
                    </strong>
                  </div>
                </div>
              </article>
            ))}
          </div>
        </section>
      )}

      {/* 2. CINTILLO INFERIOR ÚNICO: PREMIO ESPECIAL PELEA MÁS RÁPIDA */}
      <div className="tv-ceremonia-cintillo flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-amber-400/30 bg-zinc-950/90 px-4 py-3.5 sm:px-5 sm:py-4">
        {peleaMasRapida ? (
          <div className="flex min-w-0 flex-1 items-center gap-3.5 sm:gap-4">
            <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-amber-400/45 bg-amber-500/15 text-amber-300">
              <IconoFuego className="h-6 w-6" aria-hidden="true" />
            </div>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <span className="rounded-md bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wider text-amber-300">
                  Premio Especial · Pelea Más Rápida
                </span>
                <span className="font-mono text-xs font-extrabold text-zinc-200 sm:text-sm">
                  {etiquetaPeleasRapidas}
                  {peleaMasRapida.motivoFinEtiqueta
                    ? ` · ${peleaMasRapida.motivoFinEtiqueta}`
                    : ""}
                </span>
              </div>
              <p className="m-0 mt-1 truncate text-base font-black text-zinc-50 sm:text-lg">
                {peleaMasRapida.nombreGalpon}
                {peleaMasRapida.nombreDuenio ? (
                  <span className="font-semibold text-zinc-300">
                    {" "}
                    · {peleaMasRapida.nombreDuenio}
                  </span>
                ) : null}
              </p>
            </div>
            <div className="shrink-0 rounded-xl border border-amber-400/45 bg-amber-500/15 px-4 py-2 text-right">
              <span className="flex items-center justify-end gap-1 text-[10px] font-black uppercase tracking-widest text-amber-200">
                <IconoReloj className="h-3.5 w-3.5" aria-hidden="true" />
                Récord
              </span>
              <strong className="mt-0.5 block font-mono text-xl font-black leading-none tabular-nums text-amber-300 sm:text-3xl">
                {peleaMasRapida.duracionFormateada}
              </strong>
            </div>
          </div>
        ) : (
          <div className="flex min-w-0 flex-1 items-center gap-3">
            <IconoTrofeo className="h-6 w-6 shrink-0 text-amber-400" aria-hidden="true" />
            <span className="truncate text-sm font-extrabold uppercase tracking-wider text-zinc-200">
              Clasificación General Oficial Concluida
            </span>
          </div>
        )}

        {/* En pantallas pequeñas (< lg) donde el panel lateral baja, mantener el QR accesible aquí */}
        <div className="flex items-center gap-2.5 border-l border-zinc-800 pl-3 lg:hidden">
          <div className="h-14 w-14 shrink-0 rounded-lg bg-white p-1.5">
            <VisorCodigoQrSeguro
              valor={urlParaQr}
              colorOscuro="#0a0a0c"
              colorClaro="#ffffff"
            />
          </div>
          <span className="text-xs font-black uppercase tracking-wider text-amber-300">
            Escanea
            <br />
            el QR
          </span>
        </div>
      </div>
    </div>
  );
}

export const EscenarioCampeonTv = memo(EscenarioCampeonTvBase);
