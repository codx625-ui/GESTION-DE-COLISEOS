"use client";

import React, { useState } from "react";
import Link from "next/link";

type CicloFacturacion = "mensual" | "anual";

interface PlanColiseo {
  id: string;
  nombre: string;
  subtitulo: string;
  precioMensualSoles: number;
  precioAnualSoles: number;
  etiquetaRecomendada?: string;
  beneficios: readonly string[];
}

const PLANES_COLISEO: readonly PlanColiseo[] = [
  {
    id: "estandar",
    nombre: "Coliseo Estándar",
    subtitulo: "Ideal para jornadas locales y pactadas libres semanales.",
    precioMensualSoles: 190,
    precioAnualSoles: 1900,
    beneficios: [
      "Hasta 4 eventos oficiales al mes",
      "Taquilla, Inscripción/Balanza, Cotejo y Juez de Ruedo",
      "Pantalla TV del evento con código QR",
      "Soporte operativo en horario de Lima (UTC-5)",
    ],
  },
  {
    id: "evento-pro",
    nombre: "Evento Pro",
    subtitulo: "Control total para coliseos con eventos, apuestas y tesorería.",
    precioMensualSoles: 390,
    precioAnualSoles: 3900,
    etiquetaRecomendada: "Más popular",
    beneficios: [
      "Eventos y galpones ilimitados todo el año",
      "Los 8 puestos sincronizados + Modo Gobierno del Dueño",
      "Módulo completo de Apuestas P2P y Tesorería inmutable",
      "Auditoría en tiempo real, actas oficiales y cortes de caja",
    ],
  },
  {
    id: "circuito",
    nombre: "Circuito Multi-sede",
    subtitulo: "Para asociaciones, campeonatos regionales y múltiples coliseos.",
    precioMensualSoles: 690,
    precioAnualSoles: 6900,
    beneficios: [
      "Múltiples coliseos aislados bajo administración dedicada",
      "Invitaciones masivas de personal por correo electrónico",
      "Blindaje de eventos y revocación instantánea de TV",
      "Acompañamiento prioritario en fechas de evento mayor",
    ],
  },
];

function formatearMontoSoles(monto: number): string {
  return `S/ ${monto.toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;
}

export function PlanesColiseoPortada() {
  const [planSeleccionadoId, setPlanSeleccionadoId] =
    useState<string>("evento-pro");
  const [ciclo, setCiclo] = useState<CicloFacturacion>("mensual");

  return (
    <section
      id="planes"
      className="portada-seccion portada-seccion-oscura"
      aria-labelledby="titulo-planes-portada"
    >
      <div className="portada-contenedor">
        <div className="portada-seccion-cab">
          <div>
            <span className="portada-eyebrow">Planes en soles peruanos</span>
            <h2
              id="titulo-planes-portada"
              className="portada-display portada-seccion-titulo"
            >
              Elige el plan para tu coliseo
            </h2>
            <p className="portada-seccion-desc">
              Haz clic en cualquier plan para seleccionarlo y comparar sus
              beneficios. Todos incluyen aislamiento de datos por empresa y
              actualizaciones en vivo.
            </p>
          </div>

          <div
            className="portada-tabs"
            role="group"
            aria-label="Frecuencia de facturación"
          >
            <button
              type="button"
              aria-pressed={ciclo === "mensual"}
              className={`portada-tab ${
                ciclo === "mensual" ? "portada-tab-activa" : ""
              }`}
              onClick={() => setCiclo("mensual")}
            >
              Pago mensual
            </button>
            <button
              type="button"
              aria-pressed={ciclo === "anual"}
              className={`portada-tab ${
                ciclo === "anual" ? "portada-tab-activa" : ""
              }`}
              onClick={() => setCiclo("anual")}
            >
              Pago anual (2 meses gratis)
            </button>
          </div>
        </div>

        <div
          className="portada-grid-planes"
          role="radiogroup"
          aria-label="Selección de plan para coliseo"
        >
          {PLANES_COLISEO.map((plan) => {
            const seleccionado = plan.id === planSeleccionadoId;
            const monto =
              ciclo === "anual"
                ? plan.precioAnualSoles
                : plan.precioMensualSoles;
            const periodo = ciclo === "anual" ? "/ año" : "/ mes";

            return (
              <article
                key={plan.id}
                role="radio"
                aria-checked={seleccionado}
                tabIndex={0}
                onClick={() => setPlanSeleccionadoId(plan.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    setPlanSeleccionadoId(plan.id);
                  }
                }}
                className={`portada-plan portada-plan-seleccionable ${
                  seleccionado ? "portada-plan-destacado" : ""
                }`}
              >
                {seleccionado ? (
                  <span className="portada-plan-etiqueta">Plan seleccionado</span>
                ) : plan.etiquetaRecomendada ? (
                  <span className="portada-plan-etiqueta portada-plan-etiqueta-suave">
                    {plan.etiquetaRecomendada}
                  </span>
                ) : null}

                <div className="portada-plan-cabecera">
                  <div>
                    <h3
                      style={{
                        margin: 0,
                        fontSize: 22,
                        fontWeight: 800,
                        color: "#ffffff",
                      }}
                    >
                      {plan.nombre}
                    </h3>
                    <p
                      style={{
                        margin: "6px 0 0",
                        fontSize: 13.5,
                        color: "var(--portada-texto-secundario)",
                        lineHeight: 1.45,
                      }}
                    >
                      {plan.subtitulo}
                    </p>
                  </div>

                  <span
                    className={`portada-plan-radio ${
                      seleccionado ? "portada-plan-radio-activo" : ""
                    }`}
                    aria-hidden="true"
                  />
                </div>

                <div className="portada-plan-precio">
                  <span className="portada-plan-monto">
                    {formatearMontoSoles(monto)}
                  </span>
                  <span className="portada-plan-periodo">{periodo}</span>
                </div>

                <ul className="portada-rol-lista">
                  {plan.beneficios.map((beneficio) => (
                    <li key={beneficio}>
                      <span className="portada-rol-marca" aria-hidden="true">
                        ✓
                      </span>
                      <span>{beneficio}</span>
                    </li>
                  ))}
                </ul>

                <div style={{ marginTop: "auto", paddingTop: 12 }}>
                  <Link
                    href={`/login?modo=crear&plan=${plan.id}&ciclo=${ciclo}`}
                    onClick={(e) => e.stopPropagation()}
                    className={
                      seleccionado ? "portada-btn-volt" : "portada-btn-contorno"
                    }
                    style={{ width: "100%" }}
                  >
                    {seleccionado
                      ? `Continuar con ${plan.nombre}`
                      : `Elegir ${plan.nombre}`}
                  </Link>
                </div>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
