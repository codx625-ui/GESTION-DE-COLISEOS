"use client";

import React from "react";
import { EscudoMarcaColiseo } from "@/componentes/comunes/EscudoMarcaColiseo";

export function PiePortadaPublica() {
  const anioActual = new Date().getFullYear();

  return (
    <>
      <section className="portada-cta-final" aria-label="Cierre institucional">
        <div className="portada-contenedor portada-cta-final-fila">
          <div>
            <span className="portada-eyebrow">Estándar oficial en el Perú</span>
            <h2
              className="portada-display"
              style={{
                margin: 0,
                fontSize: "clamp(32px, 4vw, 50px)",
                fontWeight: 800,
              }}
            >
              Lleva tu próximo evento al nivel profesional
            </h2>
          </div>
        </div>
      </section>

      <footer className="portada-footer" aria-label="Información institucional y legal">
        <div className="portada-contenedor">
          <div className="portada-footer-grid">
            <div className="portada-footer-col">
              <div className="portada-marca" style={{ marginBottom: 14 }}>
                <span className="portada-emblema" aria-hidden="true">
                  <EscudoMarcaColiseo className="w-11 h-11" />
                </span>
                <span className="portada-marca-texto">
                  <span className="portada-marca-nombre">COLISEO PRO</span>
                  <span className="portada-marca-sub">Gestión Gallera Perú</span>
                </span>
              </div>
              <p className="portada-footer-texto">
                Infraestructura tecnológica desarrollada para formalizar la
                operación, transparencia y respaldo documentario de eventos
                galleros en todo el territorio peruano.
              </p>
            </div>

            <div className="portada-footer-col">
              <h3>Trazabilidad y Cumplimiento</h3>
              <p className="portada-footer-texto">
                Cada operación queda registrada con sello cronológico en hora
                oficial de Lima (UTC-5), control sanitario previo al combate,
                bitácora por puesto y cierre con acta oficial inmutable.
              </p>
            </div>

            <div className="portada-footer-col">
              <h3>Privacidad y Resguardo</h3>
              <p className="portada-footer-texto">
                Aislamiento independiente de bases operativas por coliseo,
                protección de credenciales, resguardo estricto de información
                financiera y desactivación automática de pantallas públicas al
                finalizar cada jornada.
              </p>
            </div>

            <div className="portada-footer-col">
              <h3>Cobertura y Estándar</h3>
              <p className="portada-footer-texto">
                Cobertura operativa para Lima, Trujillo, Arequipa, Chiclayo,
                Piura y provincias. Contabilidad y liquidaciones en soles
                peruanos (S/ PEN) con validación de DNI y RUC vigentes.
              </p>
            </div>
          </div>

          <div className="portada-footer-base">
            <span>
              © {anioActual} COLISEO PRO · Plataforma de Gestión de Eventos
              Galleros. Todos los derechos reservados.
            </span>
            <span>
              Uso exclusivo para organizadores y coliseos autorizados · Perú
            </span>
          </div>
        </div>
      </footer>
    </>
  );
}
