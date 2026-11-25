"use client";

import React, { memo, useId } from "react";
import { AvatarGalpon } from "@/componentes/comunes/AvatarGalpon";
import type { GalloTvPublico, PeleaTvPublica } from "@/types/gallera";
import "./EscenarioDueloTv.css";

interface PropiedadesEscenarioDueloTv {
  pelea: PeleaTvPublica;
}

type LadoDuelo = "roja" | "azul";

function EmblemaVsDorado() {
  const gradienteOroId = useId();
  const bordeOroId = useId();

  return (
    <div className="tv-duelo-vs-centro" aria-hidden="true">
      <svg
        viewBox="0 0 150 92"
        className="tv-duelo-vs-svg"
        focusable="false"
      >
        <defs>
          <linearGradient id={gradienteOroId} x1="0%" y1="0%" x2="0%" y2="100%">
            <stop offset="0%" stopColor="#fffbeb" />
            <stop offset="28%" stopColor="#fde047" />
            <stop offset="56%" stopColor="#eab308" />
            <stop offset="85%" stopColor="#b45309" />
            <stop offset="100%" stopColor="#fef08a" />
          </linearGradient>
          <linearGradient id={bordeOroId} x1="0%" y1="0%" x2="100%" y2="100%">
            <stop offset="0%" stopColor="#78350f" />
            <stop offset="50%" stopColor="#451a03" />
            <stop offset="100%" stopColor="#78350f" />
          </linearGradient>
        </defs>

        {/* Capa de extrusión 3D oscura */}
        <text
          x="76"
          y="71"
          textAnchor="middle"
          fill="#271303"
          fontSize="74"
          fontWeight="900"
          fontStyle="italic"
          letterSpacing="-4"
          fontFamily="Inter, system-ui, sans-serif"
          transform="translate(3, 5)"
        >
          VS
        </text>

        {/* Texto principal en oro metálico con contorno fino */}
        <text
          x="75"
          y="70"
          textAnchor="middle"
          fill={`url(#${gradienteOroId})`}
          stroke={`url(#${bordeOroId})`}
          strokeWidth="2.4"
          paintOrder="stroke fill"
          fontSize="74"
          fontWeight="900"
          fontStyle="italic"
          letterSpacing="-4"
          fontFamily="Inter, system-ui, sans-serif"
        >
          VS
        </text>
      </svg>
    </div>
  );
}

function BloqueAvatarEsquina({
  esAzul,
  gallo,
}: {
  esAzul: boolean;
  gallo?: GalloTvPublico | null;
}) {
  const galpon = gallo?.galpon;

  return (
    <div
      className={
        esAzul ? "tv-duelo-avatar-aro-azul" : "tv-duelo-avatar-aro-rojo"
      }
    >
      <AvatarGalpon
        fotoUrl={galpon?.fotoUrl}
        nombreGalpon={galpon?.nombreGalpon}
        inicialAlternativa={esAzul ? "A" : "R"}
        claseContenedor="tv-duelo-avatar-tamano shrink-0 overflow-hidden rounded-full border-0 bg-zinc-950 text-white shadow-xl"
        claseTextoFallback="text-3xl sm:text-4xl font-black"
      />
    </div>
  );
}

function BloqueIdentidadEsquina({
  esAzul,
  gallo,
}: {
  esAzul: boolean;
  gallo?: GalloTvPublico | null;
}) {
  const galpon = gallo?.galpon;
  const nombreGalpon =
    galpon?.nombreGalpon || (esAzul ? "Galpón Azul" : "Galpón Rojo");

  return (
    <div className="tv-duelo-identidad">
      <h2 className="tv-duelo-nombre" title={nombreGalpon}>
        {nombreGalpon}
      </h2>
      <div className="tv-duelo-linea-oro" aria-hidden="true" />
      <p className="tv-duelo-duenio">{galpon?.nombreDuenio || "Titular"}</p>
      <span className="tv-duelo-ciudad truncate">
        {galpon?.ciudad || "Perú"} · {galpon?.pais || "Perú"}
      </span>
    </div>
  );
}

function BloquePilaDatos({ gallo }: { gallo?: GalloTvPublico | null }) {
  const pluma = gallo?.colorPluma || "-";
  const arma = gallo?.tipoArma || "-";

  return (
    <div className="tv-duelo-pila-datos">
      <div className="tv-duelo-linea-dato">
        <span className="tv-duelo-dato-etiqueta">Peso:</span>
        <span className="tv-duelo-dato-valor tv-duelo-dato-valor-peso">
          {gallo?.pesoGramos || 0} g
        </span>
      </div>

      <div className="tv-duelo-linea-dato">
        <span className="tv-duelo-dato-etiqueta">Pluma:</span>
        <span className="tv-duelo-dato-valor" title={pluma}>
          {pluma}
        </span>
      </div>

      <div className="tv-duelo-linea-dato">
        <span className="tv-duelo-dato-etiqueta">Arma:</span>
        <span className="tv-duelo-dato-valor" title={arma}>
          {arma}
        </span>
      </div>
    </div>
  );
}

function LadoEsquinaDuelo({
  lado,
  gallo,
}: {
  lado: LadoDuelo;
  gallo?: GalloTvPublico | null;
}) {
  const esAzul = lado === "azul";

  return (
    <article
      className={`tv-duelo-lado ${
        esAzul ? "tv-duelo-lado-azul" : "tv-duelo-lado-rojo"
      }`}
    >
      {/* En esquina roja: Avatar arriba -> Identidad -> Datos abajo.
          En esquina azul (>= sm): Datos arriba -> Identidad -> Avatar abajo (espejo diagonal). */}
      {!esAzul ? (
        <>
          <BloqueAvatarEsquina esAzul={false} gallo={gallo} />
          <BloqueIdentidadEsquina esAzul={false} gallo={gallo} />
          <BloquePilaDatos gallo={gallo} />
        </>
      ) : (
        <>
          <div className="tv-duelo-orden-datos">
            <BloquePilaDatos gallo={gallo} />
          </div>
          <div className="tv-duelo-orden-identidad">
            <BloqueIdentidadEsquina esAzul gallo={gallo} />
          </div>
          <div className="tv-duelo-orden-avatar">
            <BloqueAvatarEsquina esAzul gallo={gallo} />
          </div>
        </>
      )}
    </article>
  );
}

function EscenarioDueloTvBase({ pelea }: PropiedadesEscenarioDueloTv) {
  return (
    <div className="tv-duelo-split">
      <div className="tv-duelo-fondo-azul" aria-hidden="true" />
      <div className="tv-duelo-fondo-rojo" aria-hidden="true" />
      <div className="tv-duelo-trama" aria-hidden="true" />
      <div className="tv-duelo-barra-oro-sombra" aria-hidden="true" />
      <div className="tv-duelo-barra-oro" aria-hidden="true" />

      <EmblemaVsDorado />

      <LadoEsquinaDuelo lado="roja" gallo={pelea.galloRojo} />
      <LadoEsquinaDuelo lado="azul" gallo={pelea.galloAzul} />
    </div>
  );
}

export const EscenarioDueloTv = memo(EscenarioDueloTvBase);
