"use client";

import React, { memo, useMemo } from "react";
import type { ElementoRankingTvPublico } from "@/types/gallera";
import "./EscenarioCampeonTv.css";

interface PropiedadesEscenarioCampeonTv {
  ranking: ElementoRankingTvPublico[];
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
    return (
      candidato.tiempoTotalVictoriaSegundos === lider.tiempoTotalVictoriaSegundos
    );
  }

  return (
    candidato.tiempoTotalVictoriaFormateado ===
    lider.tiempoTotalVictoriaFormateado
  );
}

function formatearRecordCompleto(item: ElementoRankingTvPublico): string {
  const ganadas = item.peleasGanadas;
  const empatadas = item.peleasEmpatadas;
  const perdidas = item.peleasPerdidas;
  const disputadas = item.peleasDisputadas;

  if (typeof ganadas === "number") {
    const partes = [
      `${ganadas} ${ganadas === 1 ? "ganada" : "ganadas"}`,
    ];
    if (typeof empatadas === "number") {
      partes.push(`${empatadas} ${empatadas === 1 ? "empate" : "empates"}`);
    }
    if (typeof perdidas === "number") {
      partes.push(`${perdidas} ${perdidas === 1 ? "perdida" : "perdidas"}`);
    }
    return partes.join(" · ");
  }

  if (typeof disputadas === "number") {
    return `${disputadas} ${
      disputadas === 1 ? "pelea disputada" : "peleas disputadas"
    }`;
  }

  return `${item.puntosTotales} ${item.puntosTotales === 1 ? "punto" : "puntos"}`;
}

function formatearUbicacion(item: ElementoRankingTvPublico): string {
  const partes = [item.ciudad?.trim(), item.pais?.trim()].filter(
    (parte): parte is string => Boolean(parte)
  );
  return partes.length > 0 ? partes.join(", ") : "Perú";
}

function FichaGanadorTv({
  ganador,
  compacta = false,
}: {
  ganador: ElementoRankingTvPublico;
  compacta?: boolean;
}) {
  return (
    <dl
      className={`tv-ganador-tabla ${
        compacta ? "tv-ganador-tabla-compacta" : ""
      }`}
    >
      <div className="tv-ganador-fila">
        <dt className="tv-ganador-etiqueta">Galpón</dt>
        <dd className="tv-ganador-valor-grupo">
          <div className="tv-ganador-galpon-linea">
            <span className="tv-ganador-valor-principal">
              {ganador.nombreGalpon}
            </span>
            <span className="tv-ganador-separador" aria-hidden="true">
              ·
            </span>
            <span className="tv-ganador-rol-duenio">Dueño</span>
          </div>
          <span className="tv-ganador-duenio">
            {ganador.nombreDuenio || "Propietario Oficial"}
          </span>
        </dd>
      </div>

      <div className="tv-ganador-fila">
        <dt className="tv-ganador-etiqueta">Tiempo</dt>
        <dd className="tv-ganador-valor-mono text-zinc-50">
          {ganador.tiempoTotalVictoriaFormateado}
        </dd>
      </div>

      <div className="tv-ganador-fila tv-ganador-fila-puntos">
        <dt className="tv-ganador-etiqueta">Puntos</dt>
        <dd className="tv-ganador-valor-puntos">
          <strong className="tv-ganador-valor-mono text-amber-400">
            {ganador.puntosTotales}
          </strong>
          <span className="tv-ganador-unidad-pts">PTS</span>
        </dd>
      </div>

      <div className="tv-ganador-fila tv-ganador-fila-record">
        <dt className="tv-ganador-etiqueta tv-ganador-etiqueta-doble">
          Récord de tiempo
        </dt>
        <dd className="tv-ganador-valor-record text-emerald-400">
          {formatearRecordCompleto(ganador)}
        </dd>
      </div>

      <div className="tv-ganador-fila">
        <dt className="tv-ganador-etiqueta">Ubicación</dt>
        <dd className="tv-ganador-valor-principal">
          {formatearUbicacion(ganador)}
        </dd>
      </div>
    </dl>
  );
}

function EscenarioCampeonTvBase({ ranking }: PropiedadesEscenarioCampeonTv) {
  const coGanadores = useMemo(() => {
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

  const esEmpate = coGanadores.length > 1;
  const ganadorUnico = coGanadores[0] ?? null;

  if (!ganadorUnico) {
    return null;
  }

  return (
    <div className="tv-ceremonia-raiz">
      <div className="tv-ceremonia-stinger" aria-hidden="true" />
      <div className="tv-ceremonia-foco-cenital" aria-hidden="true" />

      {!esEmpate ? (
        <article className="tv-ceremonia-hero tv-ganador-contenedor">
          <header className="tv-ganador-cabecera">
            <h2 className="tv-ganador-titulo">
              <span className="text-zinc-50">Ganador </span>
              <span className="text-amber-400">de la pelea</span>
            </h2>
            <div className="tv-ganador-linea-oro" aria-hidden="true" />
          </header>

          <FichaGanadorTv ganador={ganadorUnico} />
        </article>
      ) : (
        <section
          aria-label="Empate oficial en primer lugar"
          className="tv-ceremonia-hero tv-ganador-contenedor tv-ganador-contenedor-empate"
        >
          <header className="tv-ganador-cabecera">
            <h2 className="tv-ganador-titulo">
              <span className="text-zinc-50">Ganadores </span>
              <span className="text-amber-400">de la pelea · Empate</span>
            </h2>
            <div className="tv-ganador-linea-oro" aria-hidden="true" />
          </header>

          <div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
            {coGanadores.slice(0, 4).map((ganador) => (
              <FichaGanadorTv key={ganador.galponId} ganador={ganador} compacta />
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

export const EscenarioCampeonTv = memo(EscenarioCampeonTvBase);
