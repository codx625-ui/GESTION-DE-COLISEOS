"use server";

import { RespuestaLogin } from "@/types/gallera";

// URL de la API del backend (reutiliza la misma variable que el cliente)
const URL_API = process.env.NEXT_PUBLIC_API_URL ?? "http://localhost:5269/api";

/*
 * ============================================================================
 * AVISO DE DESARROLLO:
 * Los accesos rápidos se deben eliminar al pasar a producción.
 * Antes del despliegue final, borrar este archivo completo
 * (frontend/app/login/acciones.ts) y sus referencias en TarjetaInicioSesion.tsx.
 * ============================================================================
 */

// Mapa temporal de credenciales de acceso rápido por rol (solo desarrollo).
// Los accesos rápidos se deben eliminar al pasar a producción.
const CREDENCIALES_RAPIDAS: Record<string, { usuario: string; clave: string; codigoColiseo?: string }> =
  {
    PropietarioPlataforma:         { usuario: "propietario", clave: "propietario123", codigoColiseo: "PLATAFORMA" },
    Duenio:                        { usuario: "duenio",    clave: "duenio123"    },
    Administrador:                 { usuario: "admin",     clave: "admin123"     },
    Tesorero:                      { usuario: "tesoreria", clave: "tesoreria123" },
    JuezPelea:                     { usuario: "juez",      clave: "juez123"      },
    OperadorEmparejamientosPactos: { usuario: "operador",  clave: "operador123"  },
    MesaInscripcionBalanza:        { usuario: "mesa",      clave: "mesa123"      },
    OperadorApuestas:              { usuario: "apuestas",  clave: "apuestas123"  },
    Taquilla:                      { usuario: "taquilla",  clave: "taquilla123"  },
  };

/**
 * Acción de servidor para acceso rápido por rol mientras el sistema sigue en desarrollo.
 * Los accesos rápidos se deben eliminar al pasar a producción.
 */
export async function accionLoginRapido(
  rol: string
): Promise<RespuestaLogin | null> {
  if (process.env.NODE_ENV !== "development") {
    return null;
  }

  const cred = CREDENCIALES_RAPIDAS[rol];
  if (!cred) return null;

  try {
    const respuesta = await fetch(`${URL_API}/autenticacion/login`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        codigoColiseo: cred.codigoColiseo ?? "COL-PRINCIPAL",
        nombreUsuario: cred.usuario,
        clave: cred.clave,
      }),
      cache: "no-store",
    });
    if (!respuesta.ok) return null;
    return (await respuesta.json()) as RespuestaLogin;
  } catch {
    return null;
  }
}
