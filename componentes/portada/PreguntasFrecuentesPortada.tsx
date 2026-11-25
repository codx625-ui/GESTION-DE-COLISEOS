"use client";

import React, { useState } from "react";

const PREGUNTAS_FRECUENTES = [
  {
    id: "activacion",
    pregunta: "¿Cómo activo mi coliseo?",
    respuesta:
      "Registra tu cuenta de Dueño, completa los datos de tu coliseo y podrás crear tu primer evento de inmediato.",
  },
  {
    id: "personal",
    pregunta: "¿Cómo asigno accesos a mi equipo?",
    respuesta:
      "Desde el panel de equipo creas cada puesto con permisos aislados y envías su invitación directa por correo.",
  },
  {
    id: "auditoria",
    pregunta: "¿Puedo supervisar caja y operaciones en tiempo real?",
    respuesta:
      "Sí. El panel directivo muestra recaudación, movimientos de tesorería y auditoría por puesto al instante.",
  },
  {
    id: "privacidad",
    pregunta: "¿La información de mi coliseo es confidencial?",
    respuesta:
      "Totalmente. Cada coliseo opera en un entorno aislado; tus datos financieros nunca son visibles para terceros.",
  },
  {
    id: "equipos",
    pregunta: "¿Necesito instalar programas en mis equipos?",
    respuesta:
      "No. Funciona directamente en el navegador desde PC, tablet, celular y las pantallas del coliseo.",
  },
] as const;

export function PreguntasFrecuentesPortada() {
  const [abiertaId, setAbiertaId] = useState<string>("");

  return (
    <section
      id="preguntas"
      className="portada-seccion portada-seccion-oscura"
      aria-labelledby="titulo-faq-portada"
    >
      <div className="portada-contenedor">
        <div className="portada-seccion-cab">
          <div>
            <span className="portada-eyebrow">Consultas frecuentes</span>
            <h2
              id="titulo-faq-portada"
              className="portada-display portada-seccion-titulo"
            >
              Preguntas frecuentes
            </h2>
          </div>
        </div>

        <div className="portada-faq-lista">
          {PREGUNTAS_FRECUENTES.map((item) => {
            const abierta = abiertaId === item.id;
            const panelId = `faq-panel-${item.id}`;

            return (
              <div
                key={item.id}
                className={`portada-faq-item ${
                  abierta ? "portada-faq-item-abierto" : ""
                }`}
              >
                <button
                  type="button"
                  className="portada-faq-boton"
                  aria-expanded={abierta}
                  aria-controls={panelId}
                  onClick={() =>
                    setAbiertaId((actual) => (actual === item.id ? "" : item.id))
                  }
                >
                  <span>{item.pregunta}</span>
                  <span className="portada-faq-signo" aria-hidden="true">
                    {abierta ? "−" : "+"}
                  </span>
                </button>

                {abierta && (
                  <div id={panelId} className="portada-faq-respuesta">
                    {item.respuesta}
                  </div>
                )}
              </div>
            );
          })}
        </div>
      </div>
    </section>
  );
}
