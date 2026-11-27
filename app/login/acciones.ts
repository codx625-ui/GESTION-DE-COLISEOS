"use server";

import { RespuestaLogin } from "@/types/gallera";

// URL de la API del backend (reutiliza la misma variable que el cliente)
const URL_API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5269/api";

// Acceso rápido únicamente para entorno local de desarrollo mediante variables de entorno.
const ROLES_DESARROLLO: Record<string, { envPrefix: string; codigoDefecto?: string }> = {
  PropietarioPlataforma: { envPrefix: "PROPIETARIO", codigoDefecto: "PLATAFORMA" },
  Duenio: { envPrefix: "DUENIO" },
  Administrador: { envPrefix: "ADMIN" },
  Tesorero: { envPrefix: "TESORERIA" },
  JuezPelea: { envPrefix: "JUEZ" },
  OperadorEmparejamientosPactos: { envPrefix: "OPERADOR" },
  MesaInscripcionBalanza: { envPrefix: "MESA" },
  OperadorApuestas: { envPrefix: "APUESTAS" },
  Taquilla: { envPrefix: "TAQUILLA" },
};

/**
 * Acción de servidor para acceso rápido únicamente en entorno de desarrollo local.
 */
export async function accionLoginRapido(
  rol: string
): Promise<RespuestaLogin | null> {
  if (process.env.NODE_ENV !== "development") {
    return null;
  }

  const configRol = ROLES_DESARROLLO[rol];
  if (!configRol) return null;

  const usuario = process.env[`DEV_RAPIDO_${configRol.envPrefix}_USUARIO`]?.trim();
  const clave = process.env[`DEV_RAPIDO_${configRol.envPrefix}_CLAVE`]?.trim();
  if (!usuario || !clave) {
    return null;
  }

  try {
    const respuesta = await fetch(`${URL_API}/autenticacion/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        codigoColiseo:
          process.env[`DEV_RAPIDO_${configRol.envPrefix}_CODIGO`]?.trim() ??
          configRol.codigoDefecto ??
          "COL-PRINCIPAL",
        nombreUsuario: usuario,
        clave,
      }),
      cache: "no-store",
    });
    if (!respuesta.ok) return null;
    return (await respuesta.json()) as RespuestaLogin;
  } catch {
    return null;
  }
}
