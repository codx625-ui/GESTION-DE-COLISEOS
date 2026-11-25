"use client";

import { RespuestaLogin, RolUsuario } from "@/types/gallera";

const CLAVE_DISPOSITIVO_ID = "coliseo_dispositivo_id_unico";
const CLAVE_ACCESOS_RAPIDOS = "coliseo_accesos_rapidos_dispositivo";
const CLAVE_OFERTA_RECHAZADA = "coliseo_acceso_rapido_rechazado_sesion";

/**
 * Perfil guardado en el navegador para iniciar sesión en 1 clic.
 * Nunca almacena contraseñas; solo conserva el token criptográfico de dispositivo
 * emitido por el servidor y metadatos visuales no sensibles.
 */
export interface AccesoRapidoGuardado {
  claveCuenta: string;
  usuarioId: number;
  empresaId: number;
  codigoColiseo: string;
  nombreEmpresa: string;
  nombreUsuario: string;
  nombreCompleto: string;
  fotoPerfilUrl?: string | null;
  rol: RolUsuario;
  rolEtiqueta: string;
  tokenAccesoRapido: string;
  fechaExpiracionUtc: string;
  guardadoEnUtc: string;
}

export function construirClaveCuenta(
  empresaId: number | undefined,
  usuarioId: number
): string {
  return `${empresaId ?? 0}:${usuarioId}`;
}

export function obtenerOGenerarDispositivoId(): string {
  if (typeof window === "undefined") {
    return "servidor-ssr";
  }

  try {
    const existente = localStorage.getItem(CLAVE_DISPOSITIVO_ID);
    if (existente && existente.trim().length >= 8) {
      return existente.trim().slice(0, 64);
    }

    const generado =
      typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
        ? crypto.randomUUID()
        : `disp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;

    localStorage.setItem(CLAVE_DISPOSITIVO_ID, generado);
    return generado;
  } catch {
    return `disp-temp-${Date.now().toString(36)}`;
  }
}

export function obtenerEtiquetaDispositivo(): string {
  if (typeof navigator === "undefined") {
    return "Navegador web";
  }

  const agente = navigator.userAgent || "";

  let navegador = "Navegador";
  if (/Edg\//i.test(agente)) {
    navegador = "Edge";
  } else if (/OPR\//i.test(agente) || /Opera/i.test(agente)) {
    navegador = "Opera";
  } else if (/Chrome\//i.test(agente) && !/Edg\//i.test(agente)) {
    navegador = "Chrome";
  } else if (/Safari\//i.test(agente) && !/Chrome\//i.test(agente)) {
    navegador = "Safari";
  } else if (/Firefox\//i.test(agente)) {
    navegador = "Firefox";
  }

  let sistema = "Equipo";
  if (/Android/i.test(agente)) {
    sistema = "Android";
  } else if (/iPhone|iPad|iPod/i.test(agente)) {
    sistema = "iOS";
  } else if (/Windows/i.test(agente)) {
    sistema = "Windows";
  } else if (/Macintosh|Mac OS X/i.test(agente)) {
    sistema = "macOS";
  } else if (/Linux/i.test(agente)) {
    sistema = "Linux";
  }

  return `${navegador} · ${sistema}`;
}

export function obtenerAccesosRapidosGuardados(): AccesoRapidoGuardado[] {
  if (typeof window === "undefined") return [];

  try {
    const crudo = localStorage.getItem(CLAVE_ACCESOS_RAPIDOS);
    if (!crudo) return [];
    const lista = JSON.parse(crudo);
    if (!Array.isArray(lista)) return [];

    const ahora = Date.now();
    const vigentes = lista.filter((item): item is AccesoRapidoGuardado => {
      if (!item || typeof item !== "object") return false;
      const candidato = item as Partial<AccesoRapidoGuardado>;
      if (
        typeof candidato.claveCuenta !== "string" ||
        typeof candidato.tokenAccesoRapido !== "string" ||
        !candidato.tokenAccesoRapido.trim() ||
        typeof candidato.nombreUsuario !== "string" ||
        typeof candidato.rol !== "string"
      ) {
        return false;
      }
      if (candidato.fechaExpiracionUtc) {
        const expiraMs = Date.parse(candidato.fechaExpiracionUtc);
        if (!Number.isNaN(expiraMs) && expiraMs <= ahora) {
          return false;
        }
      }
      return true;
    });

    if (vigentes.length !== lista.length) {
      localStorage.setItem(CLAVE_ACCESOS_RAPIDOS, JSON.stringify(vigentes));
    }

    return vigentes;
  } catch {
    return [];
  }
}

export function tieneAccesoRapidoGuardadoParaSesion(
  sesion: RespuestaLogin | null
): boolean {
  if (!sesion) return false;
  const clave = construirClaveCuenta(sesion.empresaId, sesion.id);
  return obtenerAccesosRapidosGuardados().some(
    (item) => item.claveCuenta === clave
  );
}

export function guardarAccesoRapidoLocal(
  sesion: RespuestaLogin,
  tokenAccesoRapido: string,
  fechaExpiracionUtc: string
): AccesoRapidoGuardado {
  const claveCuenta = construirClaveCuenta(sesion.empresaId, sesion.id);
  const nuevo: AccesoRapidoGuardado = {
    claveCuenta,
    usuarioId: sesion.id,
    empresaId: sesion.empresaId ?? 0,
    codigoColiseo: sesion.codigoColiseo ?? "",
    nombreEmpresa: sesion.nombreEmpresa ?? "",
    nombreUsuario: sesion.nombreUsuario,
    nombreCompleto: sesion.nombreCompleto,
    fotoPerfilUrl: sesion.fotoPerfilUrl ?? null,
    rol: sesion.rol,
    rolEtiqueta: sesion.rolEtiqueta,
    tokenAccesoRapido,
    fechaExpiracionUtc,
    guardadoEnUtc: new Date().toISOString(),
  };

  if (typeof window !== "undefined") {
    try {
      const actuales = obtenerAccesosRapidosGuardados().filter(
        (item) => item.claveCuenta !== claveCuenta
      );
      localStorage.setItem(
        CLAVE_ACCESOS_RAPIDOS,
        JSON.stringify([nuevo, ...actuales].slice(0, 6))
      );
    } catch {
      // Ignorar restricciones de almacenamiento
    }
  }

  return nuevo;
}

export function eliminarAccesoRapidoLocal(claveCuenta: string): void {
  if (typeof window === "undefined") return;
  try {
    const restantes = obtenerAccesosRapidosGuardados().filter(
      (item) => item.claveCuenta !== claveCuenta
    );
    if (restantes.length === 0) {
      localStorage.removeItem(CLAVE_ACCESOS_RAPIDOS);
    } else {
      localStorage.setItem(CLAVE_ACCESOS_RAPIDOS, JSON.stringify(restantes));
    }
  } catch {
    // Ignorar restricciones de almacenamiento
  }
}

export function fueOfertaRechazadaEnEstaSesion(claveCuenta: string): boolean {
  if (typeof window === "undefined") return false;
  try {
    return sessionStorage.getItem(CLAVE_OFERTA_RECHAZADA) === claveCuenta;
  } catch {
    return false;
  }
}

export function marcarOfertaRechazadaEnEstaSesion(claveCuenta: string): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(CLAVE_OFERTA_RECHAZADA, claveCuenta);
  } catch {
    // Ignorar restricciones de almacenamiento
  }
}
