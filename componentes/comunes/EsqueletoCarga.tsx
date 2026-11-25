"use client";

import React from "react";

export type VarianteEsqueleto =
  | "tablero"
  | "operativo"
  | "tabla"
  | "tarjetas"
  | "formulario"
  | "tv";

interface EsqueletoCargaPropiedades {
  variante?: VarianteEsqueleto;
  mensaje?: string;
  className?: string;
}

/**
 * Esqueleto de carga unificado con soporte para tema oscuro y claro.
 * Mantiene la estructura visual de cada tipo de pantalla mientras cargan los datos.
 */
export function EsqueletoCarga({
  variante = "tablero",
  mensaje = "Cargando información...",
  className = "",
}: EsqueletoCargaPropiedades) {
  return (
    <div
      className={`esq-contenedor esq-${variante} ${className}`.trim()}
      role="status"
      aria-live="polite"
      aria-label={mensaje}
    >
      {variante === "tablero" && (
        <>
          <div className="esq-cabecera">
            <div className="esq-grupo-titulo">
              <div className="esq-barra esq-etiqueta" />
              <div className="esq-barra esq-titulo" />
              <div className="esq-barra esq-subtitulo" />
            </div>
            <div className="esq-acciones">
              <div className="esq-barra esq-boton" />
              <div className="esq-barra esq-boton-sec" />
            </div>
          </div>

          <div className="esq-grid-kpi">
            {[0, 1, 2, 3].map((indice) => (
              <div key={indice} className="esq-tarjeta-kpi">
                <div className="esq-barra esq-kpi-etiqueta" />
                <div className="esq-barra esq-kpi-valor" />
                <div className="esq-barra esq-kpi-pie" />
              </div>
            ))}
          </div>

          <div className="esq-panel">
            <div className="esq-barra-filtros">
              <div className="esq-barra esq-buscador" />
              <div className="esq-barra esq-filtro" />
              <div className="esq-barra esq-filtro" />
            </div>
            <div className="esq-filas">
              {[0, 1, 2, 3, 4].map((indice) => (
                <div key={indice} className="esq-fila">
                  <div className="esq-barra esq-celda-corta" />
                  <div className="esq-barra esq-celda-larga" />
                  <div className="esq-barra esq-celda-media" />
                  <div className="esq-barra esq-celda-corta" />
                </div>
              ))}
            </div>
          </div>
        </>
      )}

      {variante === "operativo" && (
        <>
          <div className="esq-cabecera">
            <div className="esq-grupo-titulo">
              <div className="esq-barra esq-etiqueta" />
              <div className="esq-barra esq-titulo" />
            </div>
            <div className="esq-acciones">
              <div className="esq-barra esq-boton" />
              <div className="esq-barra esq-boton-sec" />
            </div>
          </div>

          <div className="esq-grid-operativo">
            <div className="esq-panel">
              <div className="esq-barra esq-subtitulo" />
              <div className="esq-campos">
                <div className="esq-barra esq-campo" />
                <div className="esq-barra esq-campo" />
                <div className="esq-barra esq-campo-doble" />
              </div>
              <div className="esq-barra esq-boton-ancho" />
            </div>

            <div className="esq-panel">
              <div className="esq-barra-filtros">
                <div className="esq-barra esq-buscador" />
                <div className="esq-barra esq-filtro" />
              </div>
              <div className="esq-filas">
                {[0, 1, 2, 3, 4, 5].map((indice) => (
                  <div key={indice} className="esq-fila">
                    <div className="esq-barra esq-celda-larga" />
                    <div className="esq-barra esq-celda-media" />
                    <div className="esq-barra esq-celda-corta" />
                  </div>
                ))}
              </div>
            </div>
          </div>
        </>
      )}

      {variante === "tabla" && (
        <div className="esq-panel">
          <div className="esq-barra-filtros">
            <div className="esq-barra esq-buscador" />
            <div className="esq-barra esq-filtro" />
            <div className="esq-barra esq-filtro" />
          </div>
          <div className="esq-filas">
            {[0, 1, 2, 3, 4, 5].map((indice) => (
              <div key={indice} className="esq-fila">
                <div className="esq-barra esq-celda-corta" />
                <div className="esq-barra esq-celda-larga" />
                <div className="esq-barra esq-celda-media" />
                <div className="esq-barra esq-celda-corta" />
              </div>
            ))}
          </div>
        </div>
      )}

      {variante === "tarjetas" && (
        <>
          <div className="esq-cabecera">
            <div className="esq-grupo-titulo">
              <div className="esq-barra esq-etiqueta" />
              <div className="esq-barra esq-titulo" />
            </div>
            <div className="esq-barra esq-boton" />
          </div>
          <div className="esq-grid-tarjetas">
            {[0, 1, 2, 3, 4, 5].map((indice) => (
              <div key={indice} className="esq-tarjeta-media">
                <div className="esq-barra esq-kpi-etiqueta" />
                <div className="esq-barra esq-titulo-tarjeta" />
                <div className="esq-barra esq-subtitulo" />
                <div className="esq-barra esq-kpi-pie" />
              </div>
            ))}
          </div>
        </>
      )}

      {variante === "formulario" && (
        <div className="esq-formulario-envoltura">
          <div className="esq-formulario-tarjeta">
            <div className="esq-barra esq-etiqueta" />
            <div className="esq-barra esq-titulo" />
            <div className="esq-barra esq-subtitulo" />
            <div className="esq-campos">
              <div className="esq-barra esq-campo" />
              <div className="esq-barra esq-campo" />
            </div>
            <div className="esq-barra esq-boton-ancho" />
          </div>
        </div>
      )}

      {variante === "tv" && (
        <div className="esq-tv-envoltura">
          <div className="esq-tv-cabecera">
            <div className="esq-barra esq-titulo" />
            <div className="esq-barra esq-boton" />
          </div>
          <div className="esq-tv-cuerpo">
            <div className="esq-tv-panel" />
            <div className="esq-tv-panel" />
          </div>
        </div>
      )}

      <span className="sr-only">{mensaje}</span>

      <style>{`
        .esq-contenedor {
          --esq-superficie: rgba(24, 24, 27, 0.72);
          --esq-borde: rgba(63, 63, 70, 0.55);
          --esq-base: rgba(39, 39, 42, 0.9);
          --esq-brillo: rgba(82, 82, 91, 0.65);
          display: flex;
          flex-direction: column;
          gap: 16px;
          width: 100%;
          padding: 4px 0;
        }

        body[data-tema="claro"] .esq-contenedor {
          --esq-superficie: #f8fafc;
          --esq-borde: #e2e8f0;
          --esq-base: #e2e8f0;
          --esq-brillo: #f1f5f9;
        }

        .esq-barra {
          position: relative;
          overflow: hidden;
          border-radius: 10px;
          background: linear-gradient(
            90deg,
            var(--esq-base) 25%,
            var(--esq-brillo) 50%,
            var(--esq-base) 75%
          );
          background-size: 200% 100%;
          animation: esq-destello 1.45s ease-in-out infinite;
        }

        @keyframes esq-destello {
          0% {
            background-position: 200% 0;
          }
          100% {
            background-position: -200% 0;
          }
        }

        @media (prefers-reduced-motion: reduce) {
          .esq-barra {
            animation: none;
          }
        }

        .esq-cabecera {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
        }

        .esq-grupo-titulo {
          display: flex;
          flex-direction: column;
          gap: 8px;
          min-width: 220px;
          flex: 1 1 280px;
        }

        .esq-etiqueta {
          height: 12px;
          width: 110px;
        }

        .esq-titulo {
          height: 24px;
          width: min(320px, 80%);
        }

        .esq-subtitulo {
          height: 14px;
          width: min(440px, 95%);
        }

        .esq-acciones {
          display: flex;
          gap: 8px;
          flex-wrap: wrap;
        }

        .esq-boton {
          height: 38px;
          width: 132px;
          border-radius: 12px;
        }

        .esq-boton-sec {
          height: 38px;
          width: 96px;
          border-radius: 12px;
        }

        .esq-grid-kpi {
          display: grid;
          grid-template-columns: repeat(1, minmax(0, 1fr));
          gap: 12px;
        }

        @media (min-width: 640px) {
          .esq-grid-kpi {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (min-width: 1024px) {
          .esq-grid-kpi {
            grid-template-columns: repeat(4, minmax(0, 1fr));
          }
        }

        .esq-tarjeta-kpi {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 16px;
          border-radius: 16px;
          border: 1px solid var(--esq-borde);
          background: var(--esq-superficie);
        }

        .esq-kpi-etiqueta {
          height: 12px;
          width: 55%;
        }

        .esq-kpi-valor {
          height: 26px;
          width: 70%;
        }

        .esq-kpi-pie {
          height: 11px;
          width: 45%;
        }

        .esq-panel {
          display: flex;
          flex-direction: column;
          gap: 14px;
          padding: 16px;
          border-radius: 18px;
          border: 1px solid var(--esq-borde);
          background: var(--esq-superficie);
        }

        .esq-barra-filtros {
          display: flex;
          flex-wrap: wrap;
          gap: 10px;
        }

        .esq-buscador {
          height: 38px;
          flex: 1 1 220px;
          border-radius: 12px;
        }

        .esq-filtro {
          height: 38px;
          width: 120px;
          border-radius: 12px;
        }

        .esq-filas {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }

        .esq-fila {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px;
          border-radius: 12px;
          border: 1px solid var(--esq-borde);
        }

        .esq-celda-corta {
          height: 14px;
          width: 72px;
          flex-shrink: 0;
        }

        .esq-celda-media {
          height: 14px;
          width: 120px;
          flex-shrink: 0;
        }

        .esq-celda-larga {
          height: 14px;
          flex: 1 1 auto;
        }

        .esq-grid-operativo {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 16px;
        }

        @media (min-width: 1024px) {
          .esq-grid-operativo {
            grid-template-columns: minmax(0, 5fr) minmax(0, 7fr);
          }
        }

        .esq-campos {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }

        .esq-campo {
          height: 44px;
          width: 100%;
          border-radius: 12px;
        }

        .esq-campo-doble {
          height: 88px;
          width: 100%;
          border-radius: 12px;
        }

        .esq-boton-ancho {
          height: 44px;
          width: 100%;
          border-radius: 12px;
        }

        .esq-grid-tarjetas {
          display: grid;
          grid-template-columns: repeat(1, minmax(0, 1fr));
          gap: 14px;
        }

        @media (min-width: 640px) {
          .esq-grid-tarjetas {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        @media (min-width: 1024px) {
          .esq-grid-tarjetas {
            grid-template-columns: repeat(3, minmax(0, 1fr));
          }
        }

        .esq-tarjeta-media {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 18px;
          border-radius: 16px;
          border: 1px solid var(--esq-borde);
          background: var(--esq-superficie);
        }

        .esq-titulo-tarjeta {
          height: 20px;
          width: 78%;
        }

        .esq-formulario-envoltura {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 55vh;
          width: 100%;
        }

        .esq-formulario-tarjeta {
          display: flex;
          flex-direction: column;
          gap: 14px;
          width: 100%;
          max-width: 420px;
          padding: 24px;
          border-radius: 20px;
          border: 1px solid var(--esq-borde);
          background: var(--esq-superficie);
        }

        .esq-tv-envoltura {
          display: flex;
          flex-direction: column;
          gap: 20px;
          min-height: 75vh;
          padding: 24px;
        }

        .esq-tv-cabecera {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
        }

        .esq-tv-cuerpo {
          display: grid;
          grid-template-columns: repeat(1, minmax(0, 1fr));
          gap: 20px;
          flex: 1 1 auto;
        }

        @media (min-width: 900px) {
          .esq-tv-cuerpo {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }

        .esq-tv-panel {
          min-height: 320px;
          border-radius: 24px;
          border: 1px solid var(--esq-borde);
          background: linear-gradient(
            90deg,
            var(--esq-base) 25%,
            var(--esq-brillo) 50%,
            var(--esq-base) 75%
          );
          background-size: 200% 100%;
          animation: esq-destello 1.45s ease-in-out infinite;
        }
      `}</style>
    </div>
  );
}
