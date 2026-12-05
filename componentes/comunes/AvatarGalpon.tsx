"use client";

import { obtenerInicialGalpon } from "@/servicios/utilidadesTorneo";

interface PropiedadesAvatarGalpon {
  nombreGalpon?: string | null;
  nombreTraba?: string | null;
  inicialAlternativa?: string;
  claseContenedor?: string;
  claseTextoFallback?: string;
}

/**
 * Muestra el avatar automático del galpón usando una inicial.
 */
export function AvatarGalpon({
  nombreGalpon,
  nombreTraba,
  inicialAlternativa,
  claseContenedor = "h-11 w-11",
  claseTextoFallback = "text-sm font-black",
}: PropiedadesAvatarGalpon) {
  const nombreEfectivo = nombreGalpon ?? nombreTraba;

  const tieneBordePersonalizado = /\bborder(?:-|\b)/.test(claseContenedor);
  const tieneRadioPersonalizado = /\brounded(?:-|\b)/.test(claseContenedor);
  const clasesBase = `${tieneRadioPersonalizado ? "" : "rounded-xl"} ${
    tieneBordePersonalizado ? "" : "border border-current/25"
  }`.trim();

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
