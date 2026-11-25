"use client";

import React, { memo, useMemo } from "react";
import { AvatarGalpon } from "@/componentes/comunes/AvatarGalpon";
import { IconoCorona, IconoTrofeo } from "@/componentes/comunes/Iconos";
import type { ElementoRankingTvPublico } from "@/types/gallera";
import "./PanelRankingMotoGpTv.css";

interface PropiedadesPanelRankingMotoGpTv {
  ranking: ElementoRankingTvPublico[];
  esModoCeremoniaCampeon: boolean;
}

interface EstiloPodioRanking {
  claseFila: string;
  clasePosicion: string;
  claseAroAvatar: string;
  clasePlaca: string;
  colorAcento: string;
  etiquetaPuesto: string | null;
  claseEtiqueta: string;
  esOro: boolean;
}

function obtenerEstiloPorPosicion(
  item: ElementoRankingTvPublico,
  puntajeMaximo: number,
  esModoCeremoniaCampeon: boolean
): EstiloPodioRanking {
  const tienePuntos = item.puntosTotales > 0;

  if (!tienePuntos) {
    return {
      claseFila: "tv-motogp-fila-sin-puntos",
      clasePosicion: "",
      claseAroAvatar: "",
      clasePlaca: "tv-motogp-placa-cero",
      colorAcento: "#475569",
      etiquetaPuesto: null,
      claseEtiqueta: "",
      esOro: false,
    };
  }

  if (item.posicion === 1) {
    return {
      claseFila: "tv-motogp-fila-oro",
      clasePosicion: "tv-motogp-pos-1",
      claseAroAvatar: "tv-motogp-avatar-aro-1",
      clasePlaca: "tv-motogp-placa-oro",
      colorAcento: "#fbbf24",
      etiquetaPuesto: esModoCeremoniaCampeon ? "Campeón" : "Líder",
      claseEtiqueta: "tv-motogp-etiqueta-oro",
      esOro: true,
    };
  }

  if (item.posicion === 2) {
    return {
      claseFila: "tv-motogp-fila-plata",
      clasePosicion: "tv-motogp-pos-2",
      claseAroAvatar: "tv-motogp-avatar-aro-2",
      clasePlaca: "tv-motogp-placa-plata",
      colorAcento: "#cbd5e1",
      etiquetaPuesto: "2° Lugar",
      claseEtiqueta: "tv-motogp-etiqueta-plata",
      esOro: false,
    };
  }

  if (item.posicion === 3) {
    return {
      claseFila: "tv-motogp-fila-bronce",
      clasePosicion: "tv-motogp-pos-3",
      claseAroAvatar: "tv-motogp-avatar-aro-3",
      clasePlaca: "tv-motogp-placa-bronce",
      colorAcento: "#f97316",
      etiquetaPuesto: "3° Lugar",
      claseEtiqueta: "tv-motogp-etiqueta-bronce",
      esOro: false,
    };
  }

  const proporcion = puntajeMaximo > 0 ? item.puntosTotales / puntajeMaximo : 0;
  const esAlto = proporcion >= 0.5;

  return {
    claseFila: "tv-motogp-fila-clasificado",
    clasePosicion: "tv-motogp-pos-clasificado",
    claseAroAvatar: "tv-motogp-avatar-aro-clasificado",
    clasePlaca: esAlto ? "tv-motogp-placa-verde" : "tv-motogp-placa-azul",
    colorAcento: esAlto ? "#22c55e" : "#38bdf8",
    etiquetaPuesto: null,
    claseEtiqueta: "",
    esOro: false,
  };
}

function obtenerRecordCompacto(item: ElementoRankingTvPublico): string | null {
  const ganadas = item.peleasGanadas;
  const empatadas = item.peleasEmpatadas;
  const perdidas = item.peleasPerdidas;

  if (typeof ganadas === "number" && typeof perdidas === "number") {
    if (typeof empatadas === "number" && empatadas > 0) {
      return `${ganadas}G·${empatadas}E·${perdidas}P`;
    }
    return `${ganadas}G·${perdidas}P`;
  }

  if (typeof item.peleasDisputadas === "number" && item.peleasDisputadas > 0) {
    return `${item.peleasDisputadas}P`;
  }

  return null;
}

function FilaRankingMotoGp({
  item,
  indice,
  puntajeMaximo,
  esModoCeremoniaCampeon,
}: {
  item: ElementoRankingTvPublico;
  indice: number;
  puntajeMaximo: number;
  esModoCeremoniaCampeon: boolean;
}) {
  const tienePuntos = item.puntosTotales > 0;
  const estilo = obtenerEstiloPorPosicion(
    item,
    puntajeMaximo,
    esModoCeremoniaCampeon
  );
  const recordCompacto = obtenerRecordCompacto(item);

  const porcentajeRelativo =
    tienePuntos && puntajeMaximo > 0
      ? Math.max(8, Math.min(100, Math.round((item.puntosTotales / puntajeMaximo) * 100)))
      : 0;

  return (
    <div
      className={`tv-motogp-fila ${estilo.claseFila}`}
      style={{ animationDelay: `${Math.min(indice, 15) * 30}ms` }}
    >
      {/* Barra vertical de color según posición oficial */}
      <span
        className="tv-motogp-acento-lateral"
        style={{ backgroundColor: estilo.colorAcento }}
        aria-hidden="true"
      />

      {/* Número de posición oblicuo */}
      <span className={`tv-motogp-pos ${estilo.clasePosicion}`}>
        {item.posicion}
      </span>

      {/* Avatar circular del galpón */}
      <div className={`tv-motogp-avatar-aro ${estilo.claseAroAvatar}`}>
        <AvatarGalpon
          fotoUrl={item.fotoUrl}
          nombreGalpon={item.nombreGalpon}
          claseContenedor="h-9 w-9 2xl:h-10 2xl:w-10 rounded-full border-0 bg-zinc-950 text-zinc-100"
          claseTextoFallback="text-xs font-black"
        />
      </div>

      {/* Nombre y telemetría */}
      <div className="tv-motogp-identidad">
        <div className="flex min-w-0 items-center gap-1.5">
          <p className="tv-motogp-nombre" title={item.nombreGalpon}>
            {item.nombreGalpon}
          </p>
          {estilo.etiquetaPuesto && (
            <span
              className={`tv-motogp-etiqueta-puesto ${estilo.claseEtiqueta} shrink-0`}
            >
              {estilo.esOro && (
                <IconoCorona className="h-2.5 w-2.5" aria-hidden="true" />
              )}
              {estilo.etiquetaPuesto}
            </span>
          )}
        </div>

        <div className="tv-motogp-telemetria">
          <span>{item.tiempoTotalVictoriaFormateado}</span>
          {recordCompacto && (
            <>
              <span aria-hidden="true" className="opacity-45">
                ·
              </span>
              <span>{recordCompacto}</span>
            </>
          )}
          {item.esEmpateTecnico && (
            <>
              <span aria-hidden="true" className="opacity-45">
                ·
              </span>
              <span className="text-amber-300">EMP</span>
            </>
          )}
        </div>
      </div>

      {/* Placa de puntuación con color diferenciado por puesto */}
      <div className={`tv-motogp-placa-puntos ${estilo.clasePlaca}`}>
        <span className="tv-motogp-placa-valor">{item.puntosTotales}</span>
        <span className="tv-motogp-placa-unidad">PTS</span>
      </div>

      {/* Micro-barra de brecha relativa al líder */}
      {porcentajeRelativo > 0 && (
        <div className="tv-motogp-barra-fondo" aria-hidden="true">
          <div
            className="tv-motogp-barra-relleno"
            style={{
              width: `${porcentajeRelativo}%`,
              backgroundColor: estilo.colorAcento,
            }}
          />
        </div>
      )}
    </div>
  );
}

function PanelRankingMotoGpTvBase({
  ranking,
  esModoCeremoniaCampeon,
}: PropiedadesPanelRankingMotoGpTv) {
  const puntajeMaximo = useMemo(
    () =>
      ranking.reduce(
        (maximo, item) => (item.puntosTotales > maximo ? item.puntosTotales : maximo),
        0
      ),
    [ranking]
  );

  return (
    <aside
      aria-label="Ranking oficial"
      className="tv-publico-izquierda tv-motogp-torre"
    >
      <div className="tv-motogp-franja-superior" aria-hidden="true" />

      <div className="tv-motogp-cabecera">
        <div className="tv-motogp-marca-titulo">
          <span className="tv-motogp-barra-inclinada" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="tv-motogp-titulo">Ranking</h2>
            <p className="tv-motogp-subtitulo">Tabla general oficial</p>
          </div>
        </div>

        {ranking.length > 0 && (
          <div className="tv-motogp-badge-top">
            <span>
              {esModoCeremoniaCampeon
                ? `TOTAL ${ranking.length}`
                : `${ranking.length} EN TABLA`}
            </span>
          </div>
        )}
      </div>

      {ranking.length > 0 && (
        <div className="tv-motogp-columnas" aria-hidden="true">
          <span>POS</span>
          <span>GALPÓN</span>
          <span className="pr-2 text-right">PTS</span>
        </div>
      )}

      <div className="tv-motogp-lista">
        {ranking.length > 0 ? (
          ranking.map((item, indice) => (
            <FilaRankingMotoGp
              key={item.galponId}
              item={item}
              indice={indice}
              puntajeMaximo={puntajeMaximo}
              esModoCeremoniaCampeon={esModoCeremoniaCampeon}
            />
          ))
        ) : (
          <div className="flex h-full min-h-[160px] flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--tv-borde)] p-5 text-center">
            <IconoTrofeo className="mb-2 h-6 w-6 text-[var(--tv-texto-sec)]" />
            <p className="m-0 text-xs font-semibold text-[var(--tv-texto-sec)]">
              Clasificación en cómputo oficial...
            </p>
          </div>
        )}
      </div>
    </aside>
  );
}

export const PanelRankingMotoGpTv = memo(PanelRankingMotoGpTvBase);
