import React from "react";

interface EscudoMarcaColiseoPropiedades {
  className?: string;
}

/**
 * Emblema institucional monocromático de COLISEO PRO:
 * escudo heráldico inspirado en las tres franjas verticales de la bandera peruana
 * en negro obsidiana, gris pizarra, plata y blanco con monograma CP.
 */
export function EscudoMarcaColiseo({
  className = "w-10 h-10",
}: EscudoMarcaColiseoPropiedades) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={className}
      aria-hidden="true"
    >
      <path d="M9 12L22 8V55.8C14.5 51 9 42.5 9 30V12Z" fill="#52525B" />
      <path
        d="M22 8L32 5L42 8V55.8C38.8 57.7 35.4 59 32 60C28.6 59 25.2 57.7 22 55.8V8Z"
        fill="#09090B"
      />
      <path d="M42 8L55 12V30C55 42.5 49.5 51 42 55.8V8Z" fill="#52525B" />
      <path
        d="M32 5L55 12V30C55 45.5 44.5 55.5 32 60C19.5 55.5 9 45.5 9 30V12L32 5Z"
        stroke="#18181B"
        strokeWidth="4.6"
        strokeLinejoin="round"
      />
      <path
        d="M32 5L55 12V30C55 45.5 44.5 55.5 32 60C19.5 55.5 9 45.5 9 30V12L32 5Z"
        stroke="#F4F4F5"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M30 21H20C17.5 21 16 22.5 16 25V37C16 39.5 17.5 41 20 41H30V35.5H22V26.5H30V21Z"
        fill="#FFFFFF"
      />
      <path
        d="M33 21H43.5C46.8 21 48.5 23 48.5 26.5V29.5C48.5 33 46.8 35 43.5 35H39V41H33V21ZM39 26V30H42.2C42.9 30 43.2 29.5 43.2 28.7V27.3C43.2 26.5 42.9 26 42.2 26H39Z"
        fill="#D4D4D8"
      />
    </svg>
  );
}
