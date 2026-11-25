"use client";

import React, { useEffect, useState } from "react";
import Image from "next/image";

interface DiapositivaHero {
  id: string;
  src: string;
  alt: string;
}

const DIAPOSITIVAS_HERO: readonly DiapositivaHero[] = [
  {
    id: "coliseo-nocturno",
    src: "/imagenes/portada/hero-carrusel-1.jpg",
    alt: "Vista nocturna de un coliseo gallero peruano con ruedo iluminado",
  },
  {
    id: "gallo-giro",
    src: "/imagenes/portada/cartelera-gallo-1.jpg",
    alt: "Gallo fino peruano giro plateado en arena de coliseo",
  },
  {
    id: "balanza-control",
    src: "/imagenes/portada/hero-carrusel-2.jpg",
    alt: "Revisión de gallo en mesa de inscripción y pesaje oficial",
  },
  {
    id: "gallo-ajiseco",
    src: "/imagenes/portada/cartelera-gallo-2.jpg",
    alt: "Gallo peruano ajiseco colorado bajo iluminación de coliseo",
  },
  {
    id: "ruedo-oficial",
    src: "/imagenes/portada/hero-carrusel-3.jpg",
    alt: "Ruedo circular preparado para jornada oficial de eventos",
  },
  {
    id: "gallo-cenizo",
    src: "/imagenes/portada/cartelera-gallo-3.jpg",
    alt: "Gallo fino peruano cenizo oscuro sobre piso de arena",
  },
];

export function HeroPortada() {
  const [indiceActivo, setIndiceActivo] = useState(0);

  useEffect(() => {
    const intervalo = window.setInterval(() => {
      setIndiceActivo((actual) => (actual + 1) % DIAPOSITIVAS_HERO.length);
    }, 4500);
    return () => window.clearInterval(intervalo);
  }, []);

  return (
    <section
      className="portada-hero"
      aria-label="Presentación principal de COLISEO PRO"
    >
      <div className="portada-hero-fondo" aria-hidden="true">
        {DIAPOSITIVAS_HERO.map((slide, idx) => (
          <div
            key={slide.id}
            className={`portada-hero-slide ${
              idx === indiceActivo ? "portada-hero-slide-activo" : ""
            }`}
          >
            <Image
              src={slide.src}
              alt={slide.alt}
              fill
              priority={idx === 0}
              sizes="100vw"
              className="portada-hero-imagen"
            />
          </div>
        ))}
        <div className="portada-hero-veladura" />
      </div>

      <div className="portada-contenedor">
        <div className="portada-hero-contenido">
          <div className="portada-hero-principal">
            <span className="portada-etiqueta-temporada">
              Plataforma para Dueños de Coliseos · Perú
            </span>

            <h1 className="portada-display portada-hero-titulo">
              Gestiona cada{" "}
              <span className="portada-hero-titulo-acento">evento</span> de tu
              coliseo con control oficial.
            </h1>

            <p className="portada-hero-subtitulo">
              Centraliza la operación completa de tu coliseo: taquilla en soles,
              inscripción con balanza y filtro sanitario, emparejamiento
              inteligente, consola táctil de ruedo, apuestas P2P, tesorería
              auditable y pantalla TV interna.
            </p>
          </div>
        </div>

        <div
          className="portada-hero-carrusel-controles"
          aria-hidden="true"
        >
          <div className="portada-carrusel-indicadores">
            {DIAPOSITIVAS_HERO.map((slide, idx) => (
              <span
                key={slide.id}
                className={`portada-carrusel-dot ${
                  idx === indiceActivo ? "portada-carrusel-dot-activo" : ""
                }`}
              />
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}
