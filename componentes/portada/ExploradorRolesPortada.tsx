"use client";

import React, { useState } from "react";
import {
  IconoBalanza,
  IconoBilletera,
  IconoDados,
  IconoEscudo,
  IconoEspadas,
  IconoMazo,
  IconoTicket,
} from "@/componentes/comunes/Iconos";
import type { RolUsuario } from "@/types/gallera";

type CategoriaRol = "direccion" | "puerta" | "ruedo" | "finanzas";

interface FichaRolPortada {
  rol: RolUsuario;
  titulo: string;
  subtitulo: string;
  resumen: string;
  capacidades: readonly string[];
  Icono: React.ComponentType<{ className?: string }>;
}

const CATEGORIAS_ROLES: readonly {
  id: CategoriaRol;
  etiqueta: string;
  roles: readonly FichaRolPortada[];
}[] = [
  {
    id: "direccion",
    etiqueta: "Dirección y Gobierno",
    roles: [
      {
        rol: "Duenio",
        titulo: "Dueño del Coliseo",
        subtitulo: "Gobierno general de la empresa",
        resumen:
          "Autoridad máxima de la empresa con control en tiempo real de personal, blindaje de eventos y auditoría completa.",
        capacidades: [
          "Invita y gestiona el equipo por puesto con enlaces seguros por correo",
          "Alterna entre Supervisión, Modo Editor y Modo Gobierno en vivo",
          "Congela puestos operativos o blinda tarifas y reglas del evento",
        ],
        Icono: IconoEscudo,
      },
      {
        rol: "Administrador",
        titulo: "Administrador de Eventos",
        subtitulo: "Configuración y supervisión operativa",
        resumen:
          "Configura eventos, tarifas de taquilla, tolerancia de peso, supervisión por puesto y emisión del acta oficial.",
        capacidades: [
          "Crea y configura eventos con parámetros de puntaje y pozo en soles",
          "Supervisa en vivo cada puesto operativo y sus registros de auditoría",
          "Ejecuta el cierre legal del evento y genera el acta oficial imprimible",
        ],
        Icono: IconoEscudo,
      },
    ],
  },
  {
    id: "puerta",
    etiqueta: "Puerta e Inscripción",
    roles: [
      {
        rol: "Taquilla",
        titulo: "Control de Puerta y Taquilla",
        subtitulo: "Venta de entradas y aforo",
        resumen:
          "Venta ágil de entradas para adultos, niños, zonas estándar y balcón con control de aforo en soles.",
        capacidades: [
          "Emisión rápida de boletos con cálculo automático y comprobante",
          "Desglose en vivo por tipo de entrada y método de pago",
          "Conciliación directa con la recaudación general del evento",
        ],
        Icono: IconoTicket,
      },
      {
        rol: "MesaInscripcionBalanza",
        titulo: "Inscripción y Balanza",
        subtitulo: "Registro de galpones y pesaje",
        resumen:
          "Registro express de galpones y gallos, pesaje en gramos y dictamen de filtro sanitario veterinario.",
        capacidades: [
          "Alta de galpones con DNI/RUC, ciudad y galería fotográfica",
          "Registro de anillos, peso exacto en gramos, arma y casilla de jaula",
          "Aprobación u observación sanitaria antes de pasar al cotejo oficial",
        ],
        Icono: IconoBalanza,
      },
    ],
  },
  {
    id: "ruedo",
    etiqueta: "Combates y Ruedo",
    roles: [
      {
        rol: "OperadorEmparejamientosPactos",
        titulo: "Emparejamientos y Pactos",
        subtitulo: "Cotejo, presentación y pantalla TV",
        resumen:
          "Cotejo automático por tolerancia de peso, pactos manuales o libres, presentación cara a cara, TV y podio.",
        capacidades: [
          "Generación inteligente de combates evitando cruces del mismo galpón",
          "Presentación cara a cara y control de Pantalla TV pública con QR",
          "Tabla de posiciones en vivo, campeones y pelea más rápida",
        ],
        Icono: IconoEspadas,
      },
      {
        rol: "JuezPelea",
        titulo: "Juez de Ruedo",
        subtitulo: "Cronómetro oficial y dictamen",
        resumen:
          "Consola táctil optimizada para tablet con cronómetro oficial sincronizado y registro de dictámenes.",
        capacidades: [
          "Inicio, pausa y cierre del reloj oficial reflejado en la pantalla TV",
          "Registro inmediato de victoria roja, victoria azul, tablas o descalificación",
          "Sincronización automática con la liquidación de apuestas y el ranking",
        ],
        Icono: IconoMazo,
      },
    ],
  },
  {
    id: "finanzas",
    etiqueta: "Apuestas y Finanzas",
    roles: [
      {
        rol: "OperadorApuestas",
        titulo: "Operador de Apuestas",
        subtitulo: "Emparejamiento P2P y liquidación",
        resumen:
          "Intermediación ordenada de apuestas P2P, pactos directos y grupales con ventanas cronometradas.",
        capacidades: [
          "Emparejamiento transparente entre esquina roja y esquina azul",
          "Control de ventana de apuestas con cuenta regresiva en vivo",
          "Liquidación automática de premios, devoluciones y comisión del coliseo",
        ],
        Icono: IconoDados,
      },
      {
        rol: "Tesorero",
        titulo: "Tesorería y Caja",
        subtitulo: "Libro contable y cortes de caja",
        resumen:
          "Libro inmutable de ingresos y egresos en soles, apertura de caja, conciliación de comisiones y cortes.",
        capacidades: [
          "Control de fondo inicial en efectivo, saldo digital y movimientos auditables",
          "Conciliación por lotes de comisiones provenientes de apuestas",
          "Cortes de caja parciales y de cierre con trazabilidad completa",
        ],
        Icono: IconoBilletera,
      },
    ],
  },
];

export function ExploradorRolesPortada() {
  const [categoriaActiva, setCategoriaActiva] =
    useState<CategoriaRol>("direccion");

  const bloqueActual =
    CATEGORIAS_ROLES.find((cat) => cat.id === categoriaActiva) ??
    CATEGORIAS_ROLES[0];

  return (
    <section
      id="roles"
      className="portada-seccion"
      aria-labelledby="titulo-roles-portada"
    >
      <div className="portada-contenedor">
        <div className="portada-seccion-cab">
          <div>
            <span className="portada-eyebrow">Ecosistema operativo</span>
            <h2
              id="titulo-roles-portada"
              className="portada-display portada-seccion-titulo"
            >
              Cada puesto tiene su propio panel
            </h2>
            <p className="portada-seccion-desc">
              Cada integrante de tu equipo cuenta con un espacio diseñado para su
              función dentro del evento, con permisos aislados y trazabilidad en
              tiempo real.
            </p>
          </div>

          <div
            className="portada-tabs"
            role="tablist"
            aria-label="Áreas operativas del coliseo"
          >
            {CATEGORIAS_ROLES.map((cat) => (
              <button
                key={cat.id}
                type="button"
                role="tab"
                aria-selected={categoriaActiva === cat.id}
                className={`portada-tab ${
                  categoriaActiva === cat.id ? "portada-tab-activa" : ""
                }`}
                onClick={() => setCategoriaActiva(cat.id)}
              >
                {cat.etiqueta}
              </button>
            ))}
          </div>
        </div>

        <div className="portada-grid-roles" role="tabpanel">
          {bloqueActual.roles.map((ficha) => {
            const Icono = ficha.Icono;

            return (
              <article key={ficha.rol} className="portada-tarjeta-rol">
                <div className="portada-rol-cab">
                  <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <span className="portada-rol-icono" aria-hidden="true">
                      <Icono className="w-5 h-5" />
                    </span>
                    <div>
                      <h3
                        style={{
                          margin: 0,
                          fontSize: 19,
                          fontWeight: 800,
                          color: "#ffffff",
                        }}
                      >
                        {ficha.titulo}
                      </h3>
                      <span
                        style={{
                          fontSize: 12,
                          color: "var(--portada-texto-suave)",
                        }}
                      >
                        {ficha.subtitulo}
                      </span>
                    </div>
                  </div>
                </div>

                <p
                  style={{
                    margin: 0,
                    fontSize: 14,
                    lineHeight: 1.55,
                    color: "var(--portada-texto-secundario)",
                  }}
                >
                  {ficha.resumen}
                </p>

                <ul className="portada-rol-lista">
                  {ficha.capacidades.map((item) => (
                    <li key={item}>
                      <span className="portada-rol-marca" aria-hidden="true">
                        /
                      </span>
                      <span>{item}</span>
                    </li>
                  ))}
                </ul>
              </article>
            );
          })}
        </div>
      </div>
    </section>
  );
}
