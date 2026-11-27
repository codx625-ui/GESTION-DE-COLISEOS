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
    subtitulo:
      "Estructura completa para jornadas locales y pactadas semanales.",
    precioMensualSoles: 190,
    precioAnualSoles: 1900,
    beneficios: [
      "Acceso completo a los 8 roles con el Dueño como autoridad máxima",
      "Hasta 4 eventos oficiales al mes en 1 coliseo",
      "Taquilla, Balanza, Cotejo, Ruedo, Apuestas P2P y Tesorería",
      "Pantalla TV con código QR y soporte en horario de Lima (UTC-5)",
    ],
  },
  {
    id: "evento-pro",
    nombre: "Evento Pro",
    subtitulo:
      "Escala sin límites con gobierno en vivo, auditoría y actas oficiales.",
    precioMensualSoles: 390,
    precioAnualSoles: 3900,
    etiquetaRecomendada: "Más popular",
    beneficios: [
      "Todo lo de Coliseo Estándar, con eventos y galpones ilimitados",
      "Modo Gobierno del Dueño: congela puestos y blinda tarifas en vivo",
      "Auditoría en tiempo real por puesto, actas oficiales y cortes de caja",
      "Conciliación avanzada de apuestas y tesorería inmutable",
    ],
  },
  {
    id: "circuito",
    nombre: "Circuito Multi-sede",
    subtitulo:
      "Para asociaciones, campeonatos regionales y múltiples coliseos.",
    precioMensualSoles: 690,
    precioAnualSoles: 6900,
    beneficios: [
      "Todo lo de Evento Pro en múltiples coliseos aislados",
      "Administración dedicada por sede con control centralizado del Dueño",
      "Invitaciones masivas de personal y revocación instantánea de TV",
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
              Todos los planes incluyen acceso a los 8 roles de la empresa con el
              Dueño como autoridad máxima, aislamiento de datos y actualizaciones
              en vivo. Elige el nivel de escala para tu coliseo.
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
