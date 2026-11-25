"use client";

import React from "react";

interface DispositivoPortadaItem {
  id: string;
  numero: string;
  categoria: string;
  titulo: string;
  descripcion: string;
  ilustracion: React.ReactNode;
}

const DISPOSITIVOS: readonly DispositivoPortadaItem[] = [
  {
    id: "pc",
    numero: "01",
    categoria: "Mesa y Caja",
    titulo: "Laptop y PC",
    descripcion:
      "Operación ágil para taquilla, inscripción, balanza, emparejamientos, apuestas y tesorería.",
    ilustracion: (
      <svg
        viewBox="0 0 180 104"
        fill="none"
        className="portada-dispositivo-svg"
        aria-hidden="true"
      >
        {/* Pantalla de laptop */}
        <rect
          x="26"
          y="10"
          width="128"
          height="74"
          rx="6"
          fill="#0b151c"
          stroke="rgba(255,255,255,0.28)"
          strokeWidth="1.4"
        />
        <rect
          x="31"
          y="15"
          width="118"
          height="64"
          rx="3"
          fill="#101e27"
        />
        {/* Barra superior de aplicación */}
        <rect x="31" y="15" width="118" height="10" rx="2" fill="#162733" />
        <circle cx="37" cy="20" r="1.5" fill="rgba(255,255,255,0.35)" />
        <circle cx="42" cy="20" r="1.5" fill="rgba(255,255,255,0.22)" />
        <rect x="122" y="18" width="21" height="4" rx="1.5" fill="#f7ff1a" />
        {/* Panel lateral + tarjetas de operación */}
        <rect x="36" y="30" width="24" height="44" rx="2" fill="rgba(255,255,255,0.05)" />
        <rect x="39" y="34" width="16" height="3" rx="1" fill="#f7ff1a" fillOpacity="0.85" />
        <rect x="39" y="41" width="18" height="2.5" rx="1" fill="rgba(255,255,255,0.2)" />
        <rect x="39" y="47" width="14" height="2.5" rx="1" fill="rgba(255,255,255,0.2)" />
        <rect x="39" y="53" width="17" height="2.5" rx="1" fill="rgba(255,255,255,0.2)" />
        {/* Tarjetas KPI */}
        <rect x="65" y="30" width="38" height="19" rx="2.5" fill="rgba(255,255,255,0.06)" />
        <rect x="69" y="34" width="16" height="2.5" rx="1" fill="rgba(255,255,255,0.28)" />
        <rect x="69" y="40" width="24" height="5" rx="1.5" fill="#f7ff1a" />
        <rect x="107" y="30" width="37" height="19" rx="2.5" fill="rgba(255,255,255,0.06)" />
        <rect x="111" y="34" width="18" height="2.5" rx="1" fill="rgba(255,255,255,0.28)" />
        <rect x="111" y="40" width="22" height="5" rx="1.5" fill="rgba(255,255,255,0.75)" />
        {/* Tabla inferior */}
        <rect x="65" y="53" width="79" height="21" rx="2.5" fill="rgba(255,255,255,0.04)" />
        <line x1="69" y1="60" x2="140" y2="60" stroke="rgba(255,255,255,0.12)" strokeWidth="1" />
        <line x1="69" y1="67" x2="140" y2="67" stroke="rgba(255,255,255,0.08)" strokeWidth="1" />
        {/* Base de laptop */}
        <path
          d="M14 84H166L160 92C159.2 93.1 157.9 93.7 156.5 93.7H23.5C22.1 93.7 20.8 93.1 20 92L14 84Z"
          fill="#182934"
          stroke="rgba(255,255,255,0.24)"
          strokeWidth="1.2"
        />
        <rect x="76" y="84" width="28" height="2.5" rx="1" fill="rgba(255,255,255,0.3)" />
      </svg>
    ),
  },
  {
    id: "tablet",
    numero: "02",
    categoria: "Control en Ruedo",
    titulo: "Tablet táctil",
    descripcion:
      "Consola directa para el Juez de Pelea con cronómetro oficial y dictamen inmediato.",
    ilustracion: (
      <svg
        viewBox="0 0 180 104"
        fill="none"
        className="portada-dispositivo-svg"
        aria-hidden="true"
      >
        {/* Marco de tablet horizontal */}
        <rect
          x="24"
          y="12"
          width="132"
          height="80"
          rx="9"
          fill="#0b151c"
          stroke="rgba(255,255,255,0.3)"
          strokeWidth="1.5"
        />
        <rect x="32" y="18" width="116" height="68" rx="4" fill="#101e27" />
        {/* Cámara lateral */}
        <circle cx="28" cy="52" r="1.5" fill="rgba(255,255,255,0.3)" />
        {/* Reloj central de consola del juez */}
        <rect
          x="62"
          y="24"
          width="56"
          height="22"
          rx="3"
          fill="rgba(247,255,26,0.1)"
          stroke="rgba(247,255,26,0.45)"
          strokeWidth="1"
        />
        <rect x="74" y="31" width="12" height="8" rx="1.5" fill="#f7ff1a" />
        <circle cx="90" cy="33" r="1.2" fill="#f7ff1a" />
        <circle cx="90" cy="37" r="1.2" fill="#f7ff1a" />
        <rect x="94" y="31" width="12" height="8" rx="1.5" fill="#f7ff1a" />
        {/* Botones táctiles Roja / Azul */}
        <rect
          x="39"
          y="53"
          width="48"
          height="25"
          rx="4"
          fill="rgba(225,29,72,0.18)"
          stroke="#e11d48"
          strokeWidth="1.2"
        />
        <rect x="51" y="63" width="24" height="4.5" rx="1.5" fill="#fda4af" />
        <rect
          x="93"
          y="53"
          width="48"
          height="25"
          rx="4"
          fill="rgba(37,99,235,0.2)"
          stroke="#3b82f6"
          strokeWidth="1.2"
        />
        <rect x="105" y="63" width="24" height="4.5" rx="1.5" fill="#93c5fd" />
      </svg>
    ),
  },
  {
    id: "tv",
    numero: "03",
    categoria: "Recinto del Coliseo",
    titulo: "Smart TV y Proyector",
    descripcion:
      "Proyección limpia del reloj, duelo actual, próximos combates y tabla de posiciones.",
    ilustracion: (
      <svg
        viewBox="0 0 180 104"
        fill="none"
        className="portada-dispositivo-svg"
        aria-hidden="true"
      >
        {/* Pantalla panorámica 16:9 */}
        <rect
          x="16"
          y="10"
          width="148"
          height="74"
          rx="4"
          fill="#0b151c"
          stroke="rgba(255,255,255,0.3)"
          strokeWidth="1.5"
        />
        <rect x="20" y="14" width="140" height="66" rx="2" fill="#0f1d26" />
        {/* Cabecera EN VIVO */}
        <rect x="26" y="19" width="28" height="7" rx="1.5" fill="#f7ff1a" />
        <rect x="122" y="20.5" width="32" height="4" rx="1.5" fill="rgba(255,255,255,0.28)" />
        {/* Duelo en pantalla TV: esquina roja vs esquina azul */}
        <rect
          x="26"
          y="32"
          width="48"
          height="32"
          rx="3"
          fill="rgba(225,29,72,0.16)"
          stroke="rgba(225,29,72,0.65)"
          strokeWidth="1"
        />
        <rect x="32" y="40" width="30" height="4" rx="1" fill="#ffffff" />
        <rect x="32" y="48" width="20" height="3" rx="1" fill="rgba(255,255,255,0.4)" />

        <circle cx="90" cy="48" r="9" fill="#162733" stroke="rgba(247,255,26,0.6)" strokeWidth="1.2" />
        <path d="M86 45L94 51M94 45L86 51" stroke="#f7ff1a" strokeWidth="1.5" strokeLinecap="round" />

        <rect
          x="106"
          y="32"
          width="48"
          height="32"
          rx="3"
          fill="rgba(37,99,235,0.18)"
          stroke="rgba(59,130,246,0.7)"
          strokeWidth="1"
        />
        <rect x="112" y="40" width="30" height="4" rx="1" fill="#ffffff" />
        <rect x="112" y="48" width="20" height="3" rx="1" fill="rgba(255,255,255,0.4)" />
        {/* Ticker inferior */}
        <rect x="26" y="69" width="128" height="6" rx="1.5" fill="rgba(255,255,255,0.07)" />
        <rect x="30" y="71" width="44" height="2" rx="1" fill="#f7ff1a" fillOpacity="0.8" />
        {/* Peana de TV */}
        <path d="M82 84H98L102 92H78L82 84Z" fill="#1b2d39" />
        <rect x="64" y="92" width="52" height="3" rx="1.5" fill="rgba(255,255,255,0.28)" />
      </svg>
    ),
  },
  {
    id: "movil",
    numero: "04",
    categoria: "Supervisión Remota",
    titulo: "Teléfono móvil",
    descripcion:
      "Seguimiento en vivo para el Dueño del coliseo y consulta rápida del evento mediante QR.",
    ilustracion: (
      <svg
        viewBox="0 0 180 104"
        fill="none"
        className="portada-dispositivo-svg"
        aria-hidden="true"
      >
        {/* Silueta de smartphone centrado */}
        <rect
          x="65"
          y="7"
          width="50"
          height="90"
          rx="9"
          fill="#0b151c"
          stroke="rgba(255,255,255,0.32)"
          strokeWidth="1.5"
        />
        <rect x="69.5" y="12" width="41" height="80" rx="5.5" fill="#101e27" />
        {/* Isla superior */}
        <rect x="83" y="15" width="14" height="3" rx="1.5" fill="#071016" />
        {/* Estado en vivo + métricas */}
        <rect x="74" y="23" width="32" height="14" rx="2.5" fill="rgba(247,255,26,0.1)" stroke="rgba(247,255,26,0.35)" strokeWidth="0.9" />
        <circle cx="79" cy="28" r="1.8" fill="#f7ff1a" />
        <rect x="83" y="26.5" width="18" height="3" rx="1" fill="#ffffff" />
        <rect x="78" y="32" width="22" height="2" rx="1" fill="rgba(255,255,255,0.4)" />
        {/* Barras de actividad */}
        <rect x="74" y="42" width="32" height="20" rx="2.5" fill="rgba(255,255,255,0.05)" />
        <rect x="78" y="52" width="4" height="6" rx="1" fill="rgba(255,255,255,0.3)" />
        <rect x="85" y="48" width="4" height="10" rx="1" fill="rgba(255,255,255,0.5)" />
        <rect x="92" y="45" width="4" height="13" rx="1" fill="#f7ff1a" />
        <rect x="99" y="50" width="4" height="8" rx="1" fill="rgba(255,255,255,0.4)" />
        {/* Mini código QR */}
        <rect x="74" y="66" width="32" height="19" rx="2.5" fill="rgba(255,255,255,0.05)" />
        <rect x="78" y="70" width="5" height="5" stroke="#f7ff1a" strokeWidth="1" />
        <rect x="78" y="77" width="5" height="4" fill="rgba(255,255,255,0.5)" />
        <rect x="86" y="70" width="16" height="3" rx="1" fill="rgba(255,255,255,0.75)" />
        <rect x="86" y="76" width="12" height="2.5" rx="1" fill="rgba(255,255,255,0.3)" />
        {/* Indicador inferior */}
        <rect x="83" y="88.5" width="14" height="1.8" rx="0.9" fill="rgba(255,255,255,0.35)" />
      </svg>
    ),
  },
];

export function DispositivosPortada() {
  return (
    <section
      id="dispositivos"
      className="portada-seccion"
      aria-labelledby="titulo-dispositivos-portada"
    >
      <div className="portada-contenedor">
        <div className="portada-seccion-cab">
          <div>
            <span className="portada-eyebrow">Compatibilidad sin instalaciones</span>
            <h2
              id="titulo-dispositivos-portada"
              className="portada-display portada-seccion-titulo"
            >
              Un solo sistema en cada equipo del coliseo
            </h2>
            <p className="portada-seccion-desc">
              Funciona directamente desde el navegador en los equipos que ya
              tienes, manteniendo sincronizados el ruedo, las cajas y las
              pantallas del recinto.
            </p>
          </div>
        </div>

        <div className="portada-dispositivos-fila">
          {DISPOSITIVOS.map((item) => (
            <article key={item.id} className="portada-dispositivo-columna">
              <div className="portada-dispositivo-escena">
                <span className="portada-dispositivo-numero" aria-hidden="true">
                  {item.numero}
                </span>
                {item.ilustracion}
              </div>
              <span className="portada-dispositivo-cat">{item.categoria}</span>
              <h3 className="portada-dispositivo-titulo">{item.titulo}</h3>
              <p className="portada-dispositivo-desc">{item.descripcion}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
