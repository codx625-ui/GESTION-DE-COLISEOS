import React from "react";

export interface PropiedadesIcono {
  className?: string;
}

const estiloBaseIcono: React.CSSProperties = {
  display: "inline-block",
  verticalAlign: "middle",
  flexShrink: 0,
  maxWidth: "100%",
};

/* Trazo único para toda la familia: más fino y uniforme, sin perder legibilidad. */
const GROSOR = 1.75;

export function IconoTrofeo({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M8 21h8m-4-4v4M5 4h14a2 2 0 012 2v2a6 6 0 01-6 6H9a6 6 0 01-6-6V6a2 2 0 012-2zm-2 4h2m14 0h2" />
    </svg>
  );
}

export function IconoBalanza({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M12 3v3m0 0l-4 4m4-4l4 4M5 10h14l2 8H3l2-8zm-2 8a3 3 0 006 0m4 0a3 3 0 006 0m-9 0v3m-4 0h8" />
    </svg>
  );
}

export function IconoFuego({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M17.657 18.657A8 8 0 016.343 7.343S7 9 9 10c0-2 .5-5 2.986-7C14 5 16.09 5.777 17.656 7.343a7.975 7.975 0 010 11.314z" />
    </svg>
  );
}

export function IconoEscudo({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M9 12l2 2 4-4m5.618-4.016A11.955 11.955 0 0112 2.944a11.955 11.955 0 01-8.618 3.04A12.02 12.02 0 003 9c0 5.591 3.824 10.29 9 11.622 5.176-1.332 9-6.03 9-11.622 0-1.042-.133-2.052-.382-3.016z" />
    </svg>
  );
}

export function IconoCamara({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M3 9a2 2 0 012-2h.93a2 2 0 001.664-.89l.812-1.22A2 2 0 0110.07 4h3.86a2 2 0 011.664.89l.812 1.22A2 2 0 0018.07 7H19a2 2 0 012 2v9a2 2 0 01-2 2H5a2 2 0 01-2-2V9z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M15 13a3 3 0 11-6 0 3 3 0 016 0z" />
    </svg>
  );
}

export function IconoReloj({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

export function IconoPlay({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M8 5v14l11-7z" />
    </svg>
  );
}

export function IconoPausa({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="currentColor" viewBox="0 0 24 24">
      <path d="M6 19h4V5H6v14zm8-14v14h4V5h-4z" />
    </svg>
  );
}

export function IconoCheck({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M5 13l4 4L19 7" />
    </svg>
  );
}

export function IconoAlerta({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
    </svg>
  );
}

export function IconoImprimir({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M17 17h2a2 2 0 002-2v-4a2 2 0 00-2-2H5a2 2 0 00-2 2v4a2 2 0 002 2h2m2 4h6a2 2 0 002-2v-4H7v4a2 2 0 002 2zm8-12V5a2 2 0 00-2-2H9a2 2 0 00-2 2v4h10z" />
    </svg>
  );
}

export function IconoMedalla({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

export function IconoPantalla({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
    </svg>
  );
}

export function IconoSol({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <circle cx="12" cy="12" r="4" strokeWidth={GROSOR} />
      <path strokeLinecap="round" strokeWidth={GROSOR} d="M12 2v2m0 16v2M4.93 4.93l1.42 1.42m11.3 11.3 1.42 1.42M2 12h2m16 0h2M4.93 19.07l1.42-1.42m11.3-11.3 1.42-1.42" />
    </svg>
  );
}

export function IconoLuna({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M20.9 13A9 9 0 1111 3.1 7 7 0 0020.9 13z" />
    </svg>
  );
}

export function IconoTicket({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M15 5v2m0 4v2m0 4v2M5 5a2 2 0 00-2 2v3a2 2 0 010 4v3a2 2 0 002 2h14a2 2 0 002-2v-3a2 2 0 010-4V7a2 2 0 00-2-2H5z" />
    </svg>
  );
}

export function IconoTv({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M7 4l5 5 5-5M3 9h18a2 2 0 012 2v9a2 2 0 01-2 2H3a2 2 0 01-2-2v-9a2 2 0 012-2z" />
    </svg>
  );
}

export function IconoEspadas({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <g strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR}>
        <polyline points="14.5 17.5 3 6 3 3 6 3 17.5 14.5" />
        <line x1="13" x2="19" y1="19" y2="13" />
        <line x1="16" x2="20" y1="16" y2="20" />
        <line x1="19" x2="21" y1="21" y2="19" />
        <polyline points="14.5 6.5 18 3 21 3 21 6 17.5 9.5" />
        <line x1="5" x2="9" y1="14" y2="18" />
        <line x1="7" x2="4" y1="17" y2="20" />
        <line x1="3" x2="5" y1="19" y2="21" />
      </g>
    </svg>
  );
}

export function IconoMazo({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="m14 13-7.5 7.5a2.12 2.12 0 01-3-3L11 10m5 6l6-6M8 8l6-6 6 6-6 6M9 7l8 8" />
    </svg>
  );
}

export function IconoDados({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <rect x="3" y="3" width="12" height="12" rx="2" strokeWidth={GROSOR} />
      <rect x="9" y="9" width="12" height="12" rx="2" strokeWidth={GROSOR} />
      <path strokeLinecap="round" strokeWidth={GROSOR} d="M7 7h.01M11 11h.01M17 13h.01M13 17h.01M17 17h.01" />
    </svg>
  );
}

export function IconoBilletera({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M20 8V5a2 2 0 00-2-2H6a3 3 0 000 6h14v10a2 2 0 01-2 2H6a3 3 0 01-3-3V6m17 6h-4a2 2 0 000 4h4m-4-2h.01" />
    </svg>
  );
}

export function IconoMaxPantalla({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" />
    </svg>
  );
}

export function IconoMinPantalla({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M4 14h6m0 0v6m0-6L3 21m17-7h-6m0 0v6m0-6l7 7M10 10H4m6 0V4m0 6L3 3m10 7h6m-6 0V4m0 6l7-7" />
    </svg>
  );
}

export function IconoFlechaIzquierda({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M10 19l-7-7m0 0l7-7m-7 7h18" />
    </svg>
  );
}

export function IconoDolar({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M12 8c-1.657 0-3 .895-3 2s1.343 2 3 2 3 .895 3 2-1.343 2-3 2m0-8c1.11 0 2.08.402 2.599 1M12 8V7m0 1v8m0 0v1m0-1c-1.11 0-2.08-.402-2.599-1M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
  );
}

export function IconoUsuarios({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
    </svg>
  );
}

export function IconoUsuario({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M16 7a4 4 0 11-8 0 4 4 0 018 0zM12 14a7 7 0 00-7 7h14a7 7 0 00-7-7z" />
    </svg>
  );
}

export function IconoTelefono({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M12 18h.01M8 21h8a2 2 0 002-2V5a2 2 0 00-2-2H8a2 2 0 00-2 2v14a2 2 0 002 2z" />
    </svg>
  );
}

export function IconoTarjeta({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M3 10h18M7 15h1m4 0h1m-7 4h12a3 3 0 003-3V8a3 3 0 00-3-3H6a3 3 0 00-3 3v8a3 3 0 003 3z" />
    </svg>
  );
}

export function IconoBillete({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M17 9V7a2 2 0 00-2-2H5a2 2 0 00-2 2v6a2 2 0 002 2h2m2 4h10a2 2 0 002-2v-6a2 2 0 00-2-2H9a2 2 0 00-2 2v6a2 2 0 002 2zm7-5a2 2 0 11-4 0 2 2 0 014 0z" />
    </svg>
  );
}

export function IconoMas({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M12 4v16m8-8H4" />
    </svg>
  );
}

export function IconoMenos({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M20 12H4" />
    </svg>
  );
}

export function IconoRecibo({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M9 14l6-6m-5.5.5h.01m4.99 5h.01M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16l3.5-2 3.5 2 3.5-2 3.5 2z" />
    </svg>
  );
}

export function IconoRotar({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
    </svg>
  );
}

export function IconoDestellos({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M5 3v4M3 5h4M6 17v4m-2-2h4m5-16l2.286 6.857L21 12l-5.714 2.143L13 21l-2.286-6.857L5 12l5.714-2.143L13 3z" />
    </svg>
  );
}

export function IconoCruz({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}

export function IconoSalir({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
    </svg>
  );
}

export function IconoClave({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
    </svg>
  );
}

export function IconoCandado({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <rect x="5" y="11" width="14" height="10" rx="2" strokeWidth={GROSOR} strokeLinecap="round" strokeLinejoin="round" />
      <path d="M8 11V7a4 4 0 018 0v4" strokeWidth={GROSOR} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconoOjo({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M15 12a3 3 0 11-6 0 3 3 0 016 0z" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M2.458 12C3.732 7.943 7.523 5 12 5c4.478 0 8.268 2.943 9.542 7-1.274 4.057-5.064 7-9.542 7-4.477 0-8.268-2.943-9.542-7z" />
    </svg>
  );
}

export function IconoOjoCerrado({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M13.875 18.825A10.05 10.05 0 0112 19c-4.478 0-8.268-2.943-9.543-7a9.97 9.97 0 011.563-3.029m5.858.908a3 3 0 114.243 4.243M9.878 9.878l4.242 4.242M9.88 9.88l-3.29-3.29m7.532 7.532l3.29 3.29M3 3l18 18" />
    </svg>
  );
}

export function IconoBuscar({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <circle cx="11" cy="11" r="7" strokeWidth={GROSOR} strokeLinecap="round" strokeLinejoin="round" />
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M20 20l-3.5-3.5" />
    </svg>
  );
}

export function IconoIntercambio({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M7 16V4m0 0L3 8m4-4l4 4m6 0v12m0 0l4-4m-4 4l-4-4" />
    </svg>
  );
}

export function IconoRayo({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M13 2L4 14h7l-1 8 9-12h-7l1-8z" />
    </svg>
  );
}

export function IconoFlechaDerecha({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M14 5l7 7m0 0l-7 7m7-7H3" />
    </svg>
  );
}

export function IconoUbicacion({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M17.657 16.657L13.414 20.9a2 2 0 01-2.828 0l-4.243-4.243a8 8 0 1111.314 0z" />
      <circle cx="12" cy="11" r="3" strokeWidth={GROSOR} strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IconoCorona({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M3 18h18M4 15l2-9 6 5 6-5 2 9H4z" />
    </svg>
  );
}

export function IconoSubir({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M5 15l7-7 7 7" />
    </svg>
  );
}

export function IconoBajar({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M19 9l-7 7-7-7" />
    </svg>
  );
}

export function IconoBasura({ className = "w-5 h-5" }: PropiedadesIcono) {
  return (
    <svg width="1em" height="1em" style={estiloBaseIcono} className={className} fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={GROSOR} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
    </svg>
  );
}