"use client";

import React from "react";
import { IconoTrofeo, IconoBalanza, IconoFuego, IconoPantalla } from "./comunes/Iconos";
import { EventoGallera } from "@/types/gallera";

export type EtapaActiva = "etapa1" | "etapa2" | "etapa3";

interface PropiedadesNavegacion {
  etapaActiva: EtapaActiva;
  alCambiarEtapa: (etapa: EtapaActiva) => void;
  eventoActual: EventoGallera | null;
  modoPantallaCompleta: boolean;
  alAlternarPantallaCompleta: () => void;
}

export function NavegacionPrincipal({
  etapaActiva,
  alCambiarEtapa,
  eventoActual,
  modoPantallaCompleta,
  alAlternarPantallaCompleta,
}: PropiedadesNavegacion) {
  return (
    <header className="sticky top-0 z-40 w-full bg-zinc-950/90 backdrop-blur-md border-b border-zinc-800">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-20 flex items-center justify-between gap-4">
        {/* Identidad de Marca */}
        <div className="flex items-center gap-3">
          <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-amber-500 via-red-600 to-zinc-900 p-0.5 shadow-lg shadow-red-900/20 flex items-center justify-center">
            <div className="w-full h-full bg-zinc-950 rounded-[10px] flex items-center justify-center">
              <IconoFuego className="w-7 h-7 text-amber-500 animate-pulse" />
            </div>
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="text-xs uppercase font-extrabold tracking-widest text-amber-400">
                Coliseo Gallero
              </span>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider bg-zinc-800 text-zinc-300 border border-zinc-700">
                {eventoActual?.estado || "Setup Inicial"}
              </span>
            </div>
            <h1 className="text-lg font-black text-white tracking-tight line-clamp-1">
              {eventoActual?.nombre || "Gran Derbi Gallero 2026"}
            </h1>
          </div>
        </div>

        {/* Selector de Etapas del Torneo */}
        <nav className="hidden md:flex items-center gap-1.5 bg-zinc-900/80 p-1.5 rounded-2xl border border-zinc-800">
          <button
            onClick={() => alCambiarEtapa("etapa1")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
              etapaActiva === "etapa1"
                ? "bg-gradient-to-r from-amber-500 to-amber-600 text-zinc-950 shadow-md shadow-amber-500/20"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60"
            }`}
          >
            <IconoBalanza className="w-4 h-4" />
            <span>Etapa 1: Antes</span>
            <span className="text-[10px] font-normal opacity-80">(Registro & Cotejo)</span>
          </button>

          <button
            onClick={() => alCambiarEtapa("etapa2")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
              etapaActiva === "etapa2"
                ? "bg-gradient-to-r from-red-600 to-red-700 text-white shadow-md shadow-red-600/30"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60"
            }`}
          >
            <IconoFuego className="w-4 h-4" />
            <span>Etapa 2: Durante</span>
            <span className="text-[10px] font-normal opacity-80">(Ruedo & Show)</span>
          </button>

          <button
            onClick={() => alCambiarEtapa("etapa3")}
            className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-black uppercase tracking-wider transition ${
              etapaActiva === "etapa3"
                ? "bg-gradient-to-r from-amber-400 via-amber-500 to-yellow-500 text-zinc-950 shadow-md shadow-amber-500/20"
                : "text-zinc-400 hover:text-zinc-200 hover:bg-zinc-800/60"
            }`}
          >
            <IconoTrofeo className="w-4 h-4" />
            <span>Etapa 3: Después</span>
            <span className="text-[10px] font-normal opacity-80">(Podio & Actas)</span>
          </button>
        </nav>

        {/* Acciones */}
        <div className="flex items-center gap-2">
          <button
            onClick={alAlternarPantallaCompleta}
            title="Pantalla Gigante Coliseo"
            className={`p-2.5 rounded-xl border transition flex items-center gap-2 text-xs font-bold ${
              modoPantallaCompleta
                ? "bg-amber-500 border-amber-400 text-zinc-950 shadow-lg shadow-amber-500/20"
                : "bg-zinc-900 border-zinc-800 text-zinc-300 hover:border-zinc-700 hover:text-white"
            }`}
          >
            <IconoPantalla className="w-4 h-4" />
            <span className="hidden sm:inline">
              {modoPantallaCompleta ? "Salir Pantalla" : "Modo Pantalla"}
            </span>
          </button>
        </div>
      </div>

      {/* Navegacion Movil */}
      <div className="md:hidden flex border-t border-zinc-900 bg-zinc-950 px-2 py-1.5 gap-1 overflow-x-auto">
        <button
          onClick={() => alCambiarEtapa("etapa1")}
          className={`flex-1 py-2 px-2 text-center rounded-lg text-xs font-bold ${
            etapaActiva === "etapa1" ? "bg-amber-500 text-zinc-950" : "text-zinc-400"
          }`}
        >
          1. Antes
        </button>
        <button
          onClick={() => alCambiarEtapa("etapa2")}
          className={`flex-1 py-2 px-2 text-center rounded-lg text-xs font-bold ${
            etapaActiva === "etapa2" ? "bg-red-600 text-white" : "text-zinc-400"
          }`}
        >
          2. Durante
        </button>
        <button
          onClick={() => alCambiarEtapa("etapa3")}
          className={`flex-1 py-2 px-2 text-center rounded-lg text-xs font-bold ${
            etapaActiva === "etapa3" ? "bg-amber-400 text-zinc-950" : "text-zinc-400"
          }`}
        >
          3. Después
        </button>
      </div>
    </header>
  );
}
