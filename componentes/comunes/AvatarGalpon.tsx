"use client";

/* eslint-disable @next/next/no-img-element */
import React, { useState } from "react";
import {
  obtenerInicialGalpon,
  resolverUrlFoto,
} from "@/servicios/utilidadesTorneo";

interface PropiedadesAvatarGalpon {
  fotoUrl?: string | null;
  nombreGalpon?: string | null;
  nombreTraba?: string | null;
  inicialAlternativa?: string;
  claseContenedor?: string;
  claseTextoFallback?: string;
}

/**
 * Muestra la imagen del galpón resuelta desde URL ligera y cae de forma segura
 * a una inicial cuando no existe imagen o falla su carga.
 */
export function AvatarGalpon({
  fotoUrl,
  nombreGalpon,
  nombreTraba,
  inicialAlternativa,
  claseContenedor = "h-11 w-11",
  claseTextoFallback = "text-sm font-black",
}: PropiedadesAvatarGalpon) {
  const nombreEfectivo = nombreGalpon ?? nombreTraba;
  const urlResuelta = resolverUrlFoto(fotoUrl);
  const [urlConError, setUrlConError] = useState<string | null>(null);
  const mostrarImagen = Boolean(urlResuelta && urlConError !== urlResuelta);

  const tieneBordePersonalizado = /\bborder(?:-|\b)/.test(claseContenedor);
  const tieneRadioPersonalizado = /\brounded(?:-|\b)/.test(claseContenedor);
  const clasesBase = `${tieneRadioPersonalizado ? "" : "rounded-xl"} ${
    tieneBordePersonalizado ? "" : "border border-current/25"
  }`.trim();

  if (mostrarImagen && urlResuelta) {
    return (
      <div
        className={`flex-shrink-0 overflow-hidden ${clasesBase} ${claseContenedor}`}
      >
        <img
          src={urlResuelta}
          alt={nombreEfectivo?.trim() || "Escudo de galpon"}
          loading="lazy"
          onError={() => setUrlConError(urlResuelta)}
          className="h-full w-full object-cover"
        />
      </div>
    );
  }

  const textoFallback =
    inicialAlternativa || obtenerInicialGalpon(nombreEfectivo);

  return (
    <div
      aria-hidden="true"
      className={`flex flex-shrink-0 items-center justify-center font-extrabold ${clasesBase} ${claseContenedor} ${claseTextoFallback}`}
    >
      {textoFallback}
    </div>
  );
}
