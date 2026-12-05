import React from "react";
import {
  IconoBalanza,
  IconoBilletera,
  IconoDados,
  IconoEscudo,
  IconoEspadas,
  IconoMazo,
  IconoPantalla,
  IconoTicket,
  IconoUsuarios,
} from "@/componentes/comunes/Iconos";

export type ModoAdministrador = "supervision" | "editor" | "gobierno";

export type CategoriaEnlaceBarra =
  | "global"
  | "equipo"
  | "rolGobiernoAdministrador"
  | "rolOperativo";

export interface EnlaceRolBarra {
  ruta: string;
  coincidencias: readonly string[];
  etiqueta: string;
  categoria: CategoriaEnlaceBarra;
  Icono: React.ComponentType<{ className?: string }>;
}

export const RUTA_GENERAL_SUPERVISION = "/panel";
export const RUTA_ROL_DEFECTO_EDITOR = "/taquilla";
export const RUTA_ROL_DEFECTO_GOBIERNO = "/gobierno/administrador";

const CLAVE_ULTIMA_RUTA_ROL_OPERATIVO = "ultima_ruta_rol_operativo_coliseo";
const CLAVE_ULTIMA_RUTA_ROL_GOBIERNO = "ultima_ruta_rol_gobierno_coliseo";

const RUTAS_EXCLUIDAS_MODO: readonly string[] = [
  "/",
  "/propietario",
  "/login",
  "/registro",
  "/aceptar-invitacion",
  "/sso-callback",
  "/pantalla-tv",
  "/limpiar-bd",
];

// Sub-rutas de solo lectura que no montan PanelGobiernoRol en ProtectorRuta
const RUTAS_SOLO_LECTURA_EMPAREJAMIENTOS: readonly string[] = [
  "/presentacion",
  "/ranking",
  "/campeones",
];

// Rutas de configuracion/cierre directivo que pertenecen al ambito de Supervision
const RUTAS_DIRECTIVAS_RESTAURAN_SUPERVISION: readonly string[] = [
  "/configuracion",
  "/acta",
];

export const ENLACE_GENERAL: EnlaceRolBarra = {
  ruta: "/panel",
  coincidencias: ["/panel"],
  etiqueta: "General",
  categoria: "global",
  Icono: IconoPantalla,
};

export const ENLACE_EQUIPO_DUENIO: EnlaceRolBarra = {
  ruta: "/equipo",
  coincidencias: ["/equipo"],
  etiqueta: "Equipo y roles",
  categoria: "equipo",
  Icono: IconoUsuarios,
};

export const ENLACE_ROL_ADMINISTRADOR_GOBIERNO: EnlaceRolBarra = {
  ruta: "/gobierno/administrador",
  coincidencias: ["/gobierno/administrador"],
  etiqueta: "Administrador",
  categoria: "rolGobiernoAdministrador",
  Icono: IconoEscudo,
};

export const ENLACES_ROLES_OPERATIVOS: readonly EnlaceRolBarra[] = [
  {
    ruta: "/taquilla",
    coincidencias: ["/taquilla"],
    etiqueta: "Taquilla",
    categoria: "rolOperativo",
    Icono: IconoTicket,
  },
  {
    ruta: "/inscripcion-y-balanza",
    coincidencias: ["/inscripcion-y-balanza", "/balanza"],
    etiqueta: "Inscripción y balanza",
    categoria: "rolOperativo",
    Icono: IconoBalanza,
  },
  {
    ruta: "/emparejamientos",
    coincidencias: [
      "/emparejamientos",
      "/presentacion",
      "/ranking",
      "/campeones",
    ],
    etiqueta: "Emparejamientos",
    categoria: "rolOperativo",
    Icono: IconoEspadas,
  },
  {
    ruta: "/juez-de-ruedo",
    coincidencias: ["/juez-de-ruedo"],
    etiqueta: "Juez de ruedo",
    categoria: "rolOperativo",
    Icono: IconoMazo,
  },
  {
    ruta: "/apuestas",
    coincidencias: ["/apuestas"],
    etiqueta: "Apuestas",
    categoria: "rolOperativo",
    Icono: IconoDados,
  },
  {
    ruta: "/tesoreria",
    coincidencias: ["/tesoreria"],
    etiqueta: "Tesorería",
    categoria: "rolOperativo",
    Icono: IconoBilletera,
  },
];

export function coincideConRutas(
  rutaActual: string,
  coincidencias: readonly string[]
): boolean {
  return coincidencias.some((ruta) =>
    ruta === "/"
      ? rutaActual === "/"
      : rutaActual === ruta || rutaActual.startsWith(`${ruta}/`)
  );
}

export function esRutaExcluidaDeModo(rutaActual: string): boolean {
  return coincideConRutas(rutaActual, RUTAS_EXCLUIDAS_MODO);
}

export function esRutaRolOperativo(rutaActual: string): boolean {
  return ENLACES_ROLES_OPERATIVOS.some((enlace) =>
    coincideConRutas(rutaActual, enlace.coincidencias)
  );
}

export function esRutaRolGobierno(
  rutaActual: string,
  esDuenio: boolean
): boolean {
  if (!esDuenio) return false;
  if (coincideConRutas(rutaActual, RUTAS_SOLO_LECTURA_EMPAREJAMIENTOS)) {
    return false;
  }
  return (
    coincideConRutas(
      rutaActual,
      ENLACE_ROL_ADMINISTRADOR_GOBIERNO.coincidencias
    ) || esRutaRolOperativo(rutaActual)
  );
}

export function obtenerEnlacesBarraPorModo(
  modo: ModoAdministrador,
  esDuenio: boolean
): readonly EnlaceRolBarra[] {
  if (modo === "editor") {
    return ENLACES_ROLES_OPERATIVOS;
  }

  if (modo === "gobierno") {
    return esDuenio
      ? [ENLACE_ROL_ADMINISTRADOR_GOBIERNO, ...ENLACES_ROLES_OPERATIVOS]
      : ENLACES_ROLES_OPERATIVOS;
  }

  return esDuenio
    ? [ENLACE_GENERAL, ENLACE_EQUIPO_DUENIO, ...ENLACES_ROLES_OPERATIVOS]
    : [ENLACE_GENERAL, ...ENLACES_ROLES_OPERATIVOS];
}

export function esRutaPermitidaEnModo(
  rutaActual: string,
  modo: ModoAdministrador,
  esDuenio: boolean
): boolean {
  if (esRutaExcluidaDeModo(rutaActual)) {
    return true;
  }

  if (
    coincideConRutas(
      rutaActual,
      RUTAS_DIRECTIVAS_RESTAURAN_SUPERVISION
    )
  ) {
    return true;
  }

  if (modo === "supervision") {
    return !coincideConRutas(
      rutaActual,
      ENLACE_ROL_ADMINISTRADOR_GOBIERNO.coincidencias
    );
  }

  if (modo === "editor") {
    return esRutaRolOperativo(rutaActual);
  }

  return esRutaRolGobierno(rutaActual, esDuenio);
}

export function resolverRutaDestinoPorModo(
  rutaActual: string,
  nuevoModo: ModoAdministrador,
  esDuenio: boolean,
  ultimaRutaGuardada?: string | null
): string | null {
  if (esRutaExcluidaDeModo(rutaActual)) {
    return null;
  }

  if (nuevoModo === "supervision") {
    return esRutaPermitidaEnModo(rutaActual, "supervision", esDuenio)
      ? null
      : RUTA_GENERAL_SUPERVISION;
  }

  if (nuevoModo === "editor") {
    if (esRutaPermitidaEnModo(rutaActual, "editor", esDuenio)) {
      return null;
    }
    if (
      ultimaRutaGuardada &&
      esRutaPermitidaEnModo(ultimaRutaGuardada, "editor", esDuenio)
    ) {
      return ultimaRutaGuardada;
    }
    return RUTA_ROL_DEFECTO_EDITOR;
  }

  if (!esDuenio) {
    return RUTA_GENERAL_SUPERVISION;
  }

  if (coincideConRutas(rutaActual, RUTAS_SOLO_LECTURA_EMPAREJAMIENTOS)) {
    return "/emparejamientos";
  }

  if (esRutaPermitidaEnModo(rutaActual, "gobierno", esDuenio)) {
    return null;
  }

  if (
    ultimaRutaGuardada &&
    esRutaPermitidaEnModo(ultimaRutaGuardada, "gobierno", esDuenio)
  ) {
    return ultimaRutaGuardada;
  }

  return RUTA_ROL_DEFECTO_GOBIERNO;
}

export function guardarUltimaRutaDeRol(
  rutaActual: string,
  modo: ModoAdministrador,
  esDuenio: boolean
): void {
  if (typeof window === "undefined") return;

  try {
    if (
      esRutaRolOperativo(rutaActual) &&
      !coincideConRutas(rutaActual, RUTAS_SOLO_LECTURA_EMPAREJAMIENTOS)
    ) {
      localStorage.setItem(CLAVE_ULTIMA_RUTA_ROL_OPERATIVO, rutaActual);
      if (modo === "gobierno" && esDuenio) {
        localStorage.setItem(CLAVE_ULTIMA_RUTA_ROL_GOBIERNO, rutaActual);
      }
      return;
    }

    if (
      esDuenio &&
      coincideConRutas(
        rutaActual,
        ENLACE_ROL_ADMINISTRADOR_GOBIERNO.coincidencias
      )
    ) {
      localStorage.setItem(
        CLAVE_ULTIMA_RUTA_ROL_GOBIERNO,
        ENLACE_ROL_ADMINISTRADOR_GOBIERNO.ruta
      );
    }
  } catch {
    // Ignorar restricciones de almacenamiento del navegador
  }
}

export function leerUltimaRutaDeRol(modo: ModoAdministrador): string | null {
  if (typeof window === "undefined") return null;

  try {
    if (modo === "editor") {
      return localStorage.getItem(CLAVE_ULTIMA_RUTA_ROL_OPERATIVO);
    }
    if (modo === "gobierno") {
      return localStorage.getItem(CLAVE_ULTIMA_RUTA_ROL_GOBIERNO);
    }
    return null;
  } catch {
    return null;
  }
}

export function limpiarUltimasRutasDeRol(): void {
  if (typeof window === "undefined") return;

  try {
    localStorage.removeItem(CLAVE_ULTIMA_RUTA_ROL_OPERATIVO);
    localStorage.removeItem(CLAVE_ULTIMA_RUTA_ROL_GOBIERNO);
  } catch {
    // Ignorar restricciones de almacenamiento del navegador
  }
}
