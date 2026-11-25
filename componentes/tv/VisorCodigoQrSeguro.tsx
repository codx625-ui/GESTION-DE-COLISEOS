"use client";

import React, { useMemo, useSyncExternalStore } from "react";
import QRCode from "qrcode";

const suscribirVacio = () => () => {};
const obtenerEstadoCliente = () => true;
const obtenerEstadoServidor = () => false;

interface PropiedadesVisorCodigoQrSeguro {
  valor: string;
  tamanio?: number;
  colorOscuro?: string;
  colorClaro?: string;
  margenCeldas?: number;
  claseNombre?: string;
}

/**
 * Renderiza un código QR mediante elementos SVG nativos de React construidos a partir
 * de la matriz de módulos de QRCode.
 * 
 * Blindaje de seguridad y renderizado:
 * - Cero dangerouslySetInnerHTML, cero innerHTML, cero eval.
 * - Renderizado vectorial SVG puro (nítido en televisores 4K y 8K a cualquier distancia).
 * - Hidratación SSR sincronizada para evitar discrepancias entre servidor y cliente.
 */
export function VisorCodigoQrSeguro({
  valor,
  colorOscuro = "#09090b",
  colorClaro = "#ffffff",
  margenCeldas = 3,
  claseNombre = "w-full h-full",
}: PropiedadesVisorCodigoQrSeguro) {
  const montado = useSyncExternalStore(
    suscribirVacio,
    obtenerEstadoCliente,
    obtenerEstadoServidor
  );

  const rutaModulosSvg = useMemo(() => {
    if (!montado || !valor || typeof valor !== "string") {
      return { ruta: "", dimensiones: 0 };
    }

    try {
      const codigo = QRCode.create(valor, {
        errorCorrectionLevel: "M",
      });

      const cantidadModulos = codigo.modules.size;
      const dimensionTotal = cantidadModulos + margenCeldas * 2;
      const partesRuta: string[] = [];

      for (let fila = 0; fila < cantidadModulos; fila++) {
        for (let columna = 0; columna < cantidadModulos; columna++) {
          if (codigo.modules.get(fila, columna)) {
            const x = columna + margenCeldas;
            const y = fila + margenCeldas;
            // Módulo cuadrado exacto sin distorsión
            partesRuta.push(`M${x},${y}h1v1h-1z`);
          }
        }
      }

      return {
        ruta: partesRuta.join(" "),
        dimensiones: dimensionTotal,
      };
    } catch {
      return { ruta: "", dimensiones: 0 };
    }
  }, [montado, valor, margenCeldas]);

  if (!montado) {
    return (
      <div
        className={`${claseNombre} flex items-center justify-center rounded-xl bg-white`}
        aria-hidden="true"
      />
    );
  }

  if (!rutaModulosSvg.ruta || rutaModulosSvg.dimensiones === 0) {
    return (
      <div
        role="status"
        className="flex aspect-square w-full items-center justify-center rounded-2xl border border-zinc-800 bg-zinc-950 p-4 text-center text-xs text-zinc-500"
      >
        Código QR no disponible
      </div>
    );
  }

  const dim = rutaModulosSvg.dimensiones;

  return (
    <svg
      viewBox={`0 0 ${dim} ${dim}`}
      className={claseNombre}
      shapeRendering="crispEdges"
      role="img"
      aria-label="Código QR para abrir la pantalla en el celular"
    >
      <rect x="0" y="0" width={dim} height={dim} fill={colorClaro} rx="1.5" />
      <path d={rutaModulosSvg.ruta} fill={colorOscuro} />
    </svg>
  );
}
