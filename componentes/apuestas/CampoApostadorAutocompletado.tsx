"use client";

import React, { useId, useMemo, useState } from "react";
import { IconoCruz, IconoUsuario } from "@/componentes/comunes/Iconos";
import type { ApostadorFrecuente } from "@/types/gallera";
import {
  esMismaPersonaCliente,
  normalizarTextoBusqueda,
} from "./utilidadesApuestas";

interface PersonaBloqueada {
  nombreApostador: string;
  documentoIdentidad?: string | null;
}

interface PropiedadesCampoApostadorAutocompletado {
  id?: string;
  valor: string;
  alCambiarTexto: (nuevoTexto: string) => void;
  alSeleccionarSugerencia: (apostador: ApostadorFrecuente) => void;
  padronApostadores: ApostadorFrecuente[];
  personasBloqueadas?: PersonaBloqueada[];
  placeholder?: string;
  ariaLabel?: string;
  etiquetaLista?: string;
  requerido?: boolean;
  mostrarIcono?: boolean;
  inputRef?: React.RefObject<HTMLInputElement | null>;
  className?: string;
}

function obtenerEtiquetaBadgeOrigen(item: ApostadorFrecuente): {
  texto: string;
  clases: string;
} {
  const origenNorm = normalizarTextoBusqueda(item.origen ?? "");
  if (origenNorm.includes("galpon")) {
    return {
      texto: "Galpón",
      clases: "bg-amber-500/20 text-amber-300",
    };
  }
  if (origenNorm.includes("taquilla")) {
    return {
      texto: "Taquilla",
      clases: "bg-emerald-500/20 text-emerald-300",
    };
  }
  return {
    texto: "Apostador",
    clases: "bg-slate-400/15 text-slate-300",
  };
}

function construirSubtituloPersona(item: ApostadorFrecuente): string {
  const partes: string[] = [];
  if (item.detalleOrigen) {
    partes.push(item.detalleOrigen);
  }
  if (item.documentoIdentidad) {
    partes.push(`DNI ${item.documentoIdentidad}`);
  }
  if (item.telefono) {
    partes.push(item.telefono);
  }
  return partes.join(" · ");
}

export function CampoApostadorAutocompletado({
  id,
  valor,
  alCambiarTexto,
  alSeleccionarSugerencia,
  padronApostadores,
  personasBloqueadas = [],
  placeholder = "Escribir o elegir persona",
  ariaLabel,
  etiquetaLista = "Personas registradas en el evento",
  requerido = true,
  mostrarIcono = true,
  inputRef,
  className = "",
}: PropiedadesCampoApostadorAutocompletado) {
  const [abierto, setAbierto] = useState(false);
  const listaId = useId();

  const padronDisponible = useMemo(() => {
    const bloqueadasActivas = personasBloqueadas.filter(
      (p) => p.nombreApostador.trim().length > 0
    );
    if (bloqueadasActivas.length === 0) return padronApostadores;
    return padronApostadores.filter(
      (item) =>
        !bloqueadasActivas.some((bloq) =>
          esMismaPersonaCliente(
            item.nombreApostador,
            item.documentoIdentidad,
            bloq.nombreApostador,
            bloq.documentoIdentidad
          )
        )
    );
  }, [padronApostadores, personasBloqueadas]);

  const sugerencias = useMemo(() => {
    const consulta = normalizarTextoBusqueda(valor);
    const palabras = consulta ? consulta.split(" ").filter(Boolean) : [];

    return padronDisponible
      .filter((item) => {
        if (palabras.length === 0) return true;
        const texto = normalizarTextoBusqueda(
          `${item.nombreApostador} ${item.detalleOrigen ?? ""} ${
            item.documentoIdentidad ?? ""
          } ${item.telefono ?? ""} ${item.origen ?? ""} ${(
            item.origenes ?? []
          ).join(" ")}`
        );
        return palabras.every((palabra) => texto.includes(palabra));
      })
      .slice(0, 25);
  }, [padronDisponible, valor]);

  const textoLimpio = valor.trim();
  const textoEstaBloqueado = useMemo(() => {
    if (!textoLimpio) return false;
    return personasBloqueadas.some(
      (bloq) =>
        bloq.nombreApostador.trim().length > 0 &&
        esMismaPersonaCliente(textoLimpio, "", bloq.nombreApostador, "")
    );
  }, [personasBloqueadas, textoLimpio]);

  const existeCoincidenciaExacta = useMemo(() => {
    const consulta = normalizarTextoBusqueda(textoLimpio);
    if (!consulta) return true;
    return padronDisponible.some(
      (item) => normalizarTextoBusqueda(item.nombreApostador) === consulta
    );
  }, [padronDisponible, textoLimpio]);

  const mostrarPopover =
    abierto && (padronDisponible.length > 0 || textoLimpio.length > 0);

  return (
    <div className={`relative ${className}`}>
      <div className="relative">
        {mostrarIcono && (
          <IconoUsuario className="ap-texto-tenue pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
        )}
        <input
          ref={inputRef}
          id={id}
          type="text"
          role="combobox"
          aria-controls={listaId}
          aria-expanded={mostrarPopover}
          aria-autocomplete="list"
          aria-label={ariaLabel}
          required={requerido}
          maxLength={120}
          autoComplete="off"
          placeholder={placeholder}
          value={valor}
          onFocus={() => setAbierto(true)}
          onBlur={() => {
            window.setTimeout(() => setAbierto(false), 160);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              setAbierto(false);
            }
          }}
          onChange={(e) => {
            alCambiarTexto(e.target.value);
            setAbierto(true);
          }}
          className={`ap-campo h-10 w-full rounded-xl ${
            mostrarIcono ? "pl-9" : "pl-3"
          } pr-8 text-xs font-semibold sm:text-sm`}
        />
        {valor && (
          <button
            type="button"
            aria-label="Limpiar nombre del apostador"
            onMouseDown={(e) => e.preventDefault()}
            onClick={() => {
              alCambiarTexto("");
              inputRef?.current?.focus();
            }}
            className="ap-texto-sec absolute right-2 top-1/2 flex h-6 w-6 -translate-y-1/2 cursor-pointer items-center justify-center rounded-md hover:opacity-100"
          >
            <IconoCruz className="h-3.5 w-3.5" />
          </button>
        )}
      </div>

      {mostrarPopover && (
        <div
          id={listaId}
          role="listbox"
          aria-label={etiquetaLista}
          className="ap-popover absolute left-0 right-0 z-40 mt-1.5 overflow-hidden rounded-xl"
        >
          <div className="ap-scroll-puestos max-h-52 overflow-y-auto p-1.5">
            {sugerencias.map((item, idx) => {
              const badge = obtenerEtiquetaBadgeOrigen(item);
              const subtitulo = construirSubtituloPersona(item);
              return (
                <button
                  key={`${item.nombreApostador}-${item.documentoIdentidad ?? idx}`}
                  type="button"
                  role="option"
                  aria-selected={
                    normalizarTextoBusqueda(item.nombreApostador) ===
                    normalizarTextoBusqueda(valor)
                  }
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    alSeleccionarSugerencia(item);
                    setAbierto(false);
                  }}
                  className="ap-popover-opcion flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg px-2.5 py-2 text-left text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <span className="truncate font-bold">
                        {item.nombreApostador}
                      </span>
                      <span
                        className={`shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold leading-none ${badge.clases}`}
                      >
                        {badge.texto}
                      </span>
                    </div>
                    {subtitulo && (
                      <p className="ap-texto-sec mt-0.5 truncate text-[11px]">
                        {subtitulo}
                      </p>
                    )}
                  </div>
                  {item.cantidadAportes > 0 && (
                    <span className="shrink-0 font-mono text-[11px] font-bold text-amber-400">
                      {item.cantidadAportes} ap.
                    </span>
                  )}
                </button>
              );
            })}

            {sugerencias.length === 0 && textoLimpio.length === 0 && (
              <p className="ap-texto-sec px-2.5 py-2 text-xs">
                Escriba cualquier nombre para registrar la apuesta.
              </p>
            )}

            {textoLimpio.length > 0 && textoEstaBloqueado && (
              <p className="px-2.5 py-2 text-[11px] font-semibold text-amber-400">
                Esta persona ya fue seleccionada en este pacto.
              </p>
            )}

            {textoLimpio.length > 0 &&
              !textoEstaBloqueado &&
              !existeCoincidenciaExacta && (
                <button
                  type="button"
                  onMouseDown={(ev) => {
                    ev.preventDefault();
                    alCambiarTexto(textoLimpio);
                    setAbierto(false);
                  }}
                  className="ap-divisor ap-popover-opcion mt-1 flex w-full cursor-pointer items-center justify-between gap-2 rounded-lg border border-dashed px-2.5 py-2 text-left text-xs"
                >
                  <span className="truncate">
                    Usar <strong className="text-amber-400">{textoLimpio}</strong>
                  </span>
                  <span className="ap-texto-sec shrink-0 text-[11px]">
                    Visitante libre
                  </span>
                </button>
              )}
          </div>
        </div>
      )}
    </div>
  );
}
