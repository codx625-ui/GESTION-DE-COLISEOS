"use client";

import React, { memo, useId } from "react";
import { IconoEspadas, IconoReloj } from "@/componentes/comunes/Iconos";
import {
  ETIQUETAS_MOTIVO_FIN,
  ETIQUETAS_RESULTADO_PELEA,
  formatearDuracion,
  formatearSoles,
  obtenerGanadorVisual,
} from "@/servicios/utilidadesTorneo";
import type { PeleaTvPublica } from "@/types/gallera";
import "./PanelProximosCombatesTv.css";

interface PropiedadesPanelProximosCombatesTv {
  peleaActual?: PeleaTvPublica | null;
  peleaSiguiente?: PeleaTvPublica | null;
  peleaEnPreparacion?: PeleaTvPublica | null;
  ultimaPelea?: PeleaTvPublica | null;
  cargandoInicial: boolean;
}

function EmblemaVsExplosivo() {
  const gradienteId = useId();

  return (
    <div className="tv-proximos-emblema-vs" aria-hidden="true">
      <svg
        viewBox="0 0 64 64"
        className="tv-proximos-estrella-vs"
        focusable="false"
      >
        <defs>
          <radialGradient id={gradienteId} cx="50%" cy="50%" r="55%">
            <stop offset="0%" stopColor="#ffffff" />
            <stop offset="72%" stopColor="#f1f5f9" />
            <stop offset="100%" stopColor="#cbd5e1" />
          </radialGradient>
        </defs>
        <path
          d="M32 3 L38 17 L53 10 L46 24 L61 30 L47 37 L55 51 L40 46 L34 61 L27 47 L12 53 L19 39 L4 32 L18 25 L10 11 L25 17 Z"
          fill={`url(#${gradienteId})`}
          stroke="rgba(15, 23, 42, 0.25)"
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      </svg>
      <span className="tv-proximos-texto-vs">VS</span>
    </div>
  );
}

function TarjetaCombateHorizontalVs({
  pelea,
  etiqueta,
  destacada = false,
}: {
  pelea: PeleaTvPublica;
  etiqueta: string;
  destacada?: boolean;
}) {
  const nombreRojo = pelea.galloRojo?.galpon?.nombreGalpon || "Galpón Rojo";
  const nombreAzul = pelea.galloAzul?.galpon?.nombreGalpon || "Galpón Azul";
  const pesoRojo = pelea.galloRojo?.pesoGramos || 0;
  const pesoAzul = pelea.galloAzul?.pesoGramos || 0;

  return (
    <article
      className={`tv-proximos-combate ${
        destacada ? "tv-proximos-combate-destacado" : ""
      }`}
    >
      <div className="tv-proximos-meta">
        <span
          className={`tv-proximos-etiqueta ${
            destacada ? "tv-proximos-etiqueta-destacada" : ""
          }`}
        >
          {destacada && (
            <span
              className="h-1.5 w-1.5 animate-pulse rounded-full bg-amber-400"
              aria-hidden="true"
            />
          )}
          {etiqueta}
        </span>

        <span className="tv-proximos-numero">
          <span>#{pelea.numeroPelea}</span>
        </span>
      </div>

      {/* Banner horizontal Rojo VS Azul */}
      <div className="tv-proximos-banner-vs">
        <div className="tv-proximos-ala tv-proximos-ala-roja">
          <p className="tv-proximos-galpon" title={nombreRojo}>
            {nombreRojo}
          </p>
          <span className="tv-proximos-peso tv-proximos-peso-rojo">
            {pesoRojo} g
          </span>
        </div>

        <EmblemaVsExplosivo />

        <div className="tv-proximos-ala tv-proximos-ala-azul">
          <p className="tv-proximos-galpon" title={nombreAzul}>
            {nombreAzul}
          </p>
          <span className="tv-proximos-peso tv-proximos-peso-azul">
            {pesoAzul} g
          </span>
        </div>
      </div>

      {pelea.tipoPelea === "PactadaLibre" && (
        <div className="tv-proximos-pacto">
          <span className="inline-flex items-center gap-1">
            <IconoEspadas className="h-3 w-3" aria-hidden="true" />
            Desafío libre
          </span>
          {pelea.montoApuestaPactadaSoles !== undefined &&
            pelea.montoApuestaPactadaSoles !== null &&
            pelea.montoApuestaPactadaSoles > 0 && (
              <span className="font-mono tabular-nums text-[var(--tv-acento)]">
                {formatearSoles(pelea.montoApuestaPactadaSoles)}
              </span>
            )}
        </div>
      )}
    </article>
  );
}

function PanelProximosCombatesTvBase({
  peleaActual,
  peleaSiguiente,
  peleaEnPreparacion,
  ultimaPelea,
  cargandoInicial,
}: PropiedadesPanelProximosCombatesTv) {
  const ganadorUltima = ultimaPelea ? obtenerGanadorVisual(ultimaPelea) : null;
  const colorAcentoUltimo =
    ganadorUltima === "roja"
      ? "#ef4444"
      : ganadorUltima === "azul"
        ? "#3b82f6"
        : "#fbbf24";

  return (
    <aside
      aria-label="Próximos a pelear y último resultado"
      className="tv-publico-derecha tv-proximos-panel"
    >
      <div className="tv-proximos-franja-superior" aria-hidden="true" />

      <div className="tv-proximos-cabecera">
        <div className="tv-proximos-marca-titulo">
          <span className="tv-proximos-barra-inclinada" aria-hidden="true" />
          <div className="min-w-0">
            <h2 className="tv-proximos-titulo">Próximos a pelear</h2>
            <p className="tv-proximos-subtitulo">Orden de ingreso al ruedo</p>
          </div>
        </div>
      </div>

      <div className="tv-proximos-cuerpo">
        {peleaSiguiente ? (
          <TarjetaCombateHorizontalVs
            pelea={peleaSiguiente}
            etiqueta="A continuación"
            destacada
          />
        ) : (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-[var(--tv-borde)] px-4 py-8 text-center">
            <IconoReloj className="mb-2 h-6 w-6 text-[var(--tv-texto-sec)]" />
            <p className="m-0 text-xs font-semibold text-[var(--tv-texto-sec)]">
              {cargandoInicial
                ? "Conectando al ruedo..."
                : "Sin más peleas programadas"}
            </p>
          </div>
        )}

        {peleaEnPreparacion && (
          <TarjetaCombateHorizontalVs
            pelea={peleaEnPreparacion}
            etiqueta="En preparación"
          />
        )}

        {(peleaActual || ultimaPelea) && (
          <div className="tv-proximos-pie-inferior">
            {peleaActual && (
              <div className="tv-proximos-actual" role="status" aria-live="polite">
                <span className="tv-proximos-actual-acento" aria-hidden="true" />
                <div className="min-w-0">
                  <span className="inline-flex items-center gap-1.5 text-[10px] font-black uppercase tracking-widest text-red-300">
                    <span
                      className="h-2 w-2 animate-pulse rounded-full bg-red-500"
                      aria-hidden="true"
                    />
                    Pelea en curso
                  </span>
                  {peleaActual.tipoPelea === "PactadaLibre" && (
                    <span className="mt-0.5 flex items-center gap-1 text-[10px] font-bold uppercase tracking-wider text-purple-300">
                      <IconoEspadas className="h-3 w-3" aria-hidden="true" />
                      Desafío libre
                    </span>
                  )}
                </div>

                <span className="tv-proximos-actual-placa">
                  <span>Pelea #{peleaActual.numeroPelea}</span>
                </span>
              </div>
            )}

            {ultimaPelea && (
              <div className="tv-proximos-ultimo">
                <span
                  className="tv-proximos-ultimo-acento"
                  style={{ backgroundColor: colorAcentoUltimo }}
                  aria-hidden="true"
                />
                <div className="mb-1 flex items-center justify-between gap-2">
                  <span className="text-[10px] font-black uppercase tracking-widest text-[var(--tv-texto-sec)]">
                    Último resultado
                  </span>
                  <span className="font-mono text-[10px] font-black tabular-nums text-[var(--tv-acento)]">
                    Pelea #{ultimaPelea.numeroPelea}
                  </span>
                </div>

                <p className="m-0 truncate text-xs font-extrabold text-[var(--tv-texto)]">
                  {ETIQUETAS_RESULTADO_PELEA[ultimaPelea.resultado]}
                  {ganadorUltima === "roja" && (
                    <span className="text-[var(--tv-roja-texto)]">
                      {" "}
                      · {ultimaPelea.galloRojo?.galpon?.nombreGalpon}
                    </span>
                  )}
                  {ganadorUltima === "azul" && (
                    <span className="text-[var(--tv-azul-texto)]">
                      {" "}
                      · {ultimaPelea.galloAzul?.galpon?.nombreGalpon}
                    </span>
                  )}
                </p>
                <p className="m-0 mt-0.5 font-mono text-[10px] tabular-nums text-[var(--tv-texto-sec)]">
                  {formatearDuracion(ultimaPelea.duracionSegundos)} ·{" "}
                  {ETIQUETAS_MOTIVO_FIN[ultimaPelea.motivoFin]}
                </p>
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
}

export const PanelProximosCombatesTv = memo(PanelProximosCombatesTvBase);
