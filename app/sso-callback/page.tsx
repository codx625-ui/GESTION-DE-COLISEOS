"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { AuthenticateWithRedirectCallback } from "@clerk/nextjs";
import { useClerkGallera } from "@/contexto/ProveedorClerkOpcional";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import {
  CLAVE_CODIGO_COLISEO_RECORDADO,
  CLAVE_TOKEN_INVITACION_PENDIENTE,
  obtenerRutaPorRol,
  useAutenticacion,
} from "@/contexto/AutenticacionContexto";
import {
  obtenerEtiquetaDispositivo,
  obtenerOGenerarDispositivoId,
} from "@/servicios/dispositivoServicio";
import { apiGallera } from "@/servicios/apiServicio";

export default function PaginaRetornoSsoClerk() {
  const router = useRouter();
  const {
    clerkHabilitado,
    estaCargado,
    estaAutenticadoClerk,
    usuarioClerk,
    obtenerTokenClerk,
    cerrarSesionClerk,
  } = useClerkGallera();
  const { sesion, aplicarSesion } = useAutenticacion();

  const [errorSync, setErrorSync] = useState<string | null>(null);
  const [estadoMensaje, setEstadoMensaje] = useState(
    "Completando autenticación..."
  );
  const sincronizacionEnCursoRef = useRef(false);

  // Precargar rutas destino mientras termina OAuth para entrar al instante
  useEffect(() => {
    router.prefetch("/equipo");
    router.prefetch("/panel");
  }, [router]);

  const sincronizarEnDb = useCallback(async () => {
    if (sincronizacionEnCursoRef.current || sesion) return;
    sincronizacionEnCursoRef.current = true;
    setErrorSync(null);
    setEstadoMensaje("Guardando sesión y cargando tu coliseo...");

    let tokenInvitacion: string | undefined;
    try {
      const tokenClerk = await obtenerTokenClerk();
      if (!tokenClerk) {
        sincronizacionEnCursoRef.current = false;
        setErrorSync(
          "No se pudo obtener el token de Clerk. Intenta nuevamente."
        );
        return;
      }

      let codigoRecordado: string | undefined;
      try {
        codigoRecordado =
          localStorage.getItem(CLAVE_CODIGO_COLISEO_RECORDADO) || undefined;
        tokenInvitacion =
          sessionStorage.getItem(CLAVE_TOKEN_INVITACION_PENDIENTE) || undefined;
      } catch {
        codigoRecordado = undefined;
        tokenInvitacion = undefined;
      }

      const respuesta = await apiGallera.sincronizarConClerk({
        tokenClerk,
        tokenInvitacion,
        codigoColiseo: codigoRecordado,
        dispositivoId: obtenerOGenerarDispositivoId(),
        etiquetaDispositivo: obtenerEtiquetaDispositivo(),
        nombreCompletoDuenio: usuarioClerk?.nombreCompleto,
        correoRespaldo: usuarioClerk?.correo ?? undefined,
        fotoPerfilUrlRespaldo: usuarioClerk?.fotoUrl ?? undefined,
      });

      if (tokenInvitacion) {
        try {
          sessionStorage.removeItem(CLAVE_TOKEN_INVITACION_PENDIENTE);
        } catch {
          // Ignorar errores de almacenamiento
        }
      }

      if (respuesta.sesion) {
        aplicarSesion(respuesta.sesion, true);
        const rutaDestino =
          respuesta.esUsuarioNuevo && respuesta.sesion.rol === "Duenio"
            ? "/equipo"
            : obtenerRutaPorRol(respuesta.sesion.rol);
        router.replace(rutaDestino);
        return;
      }

      // Respaldo: si por algún motivo faltara información, volver a /login
      router.replace("/login");
    } catch (err: unknown) {
      if (tokenInvitacion) {
        try {
          sessionStorage.removeItem(CLAVE_TOKEN_INVITACION_PENDIENTE);
        } catch {
          // Ignorar errores de almacenamiento
        }
      }
      sincronizacionEnCursoRef.current = false;
      setErrorSync(
        err instanceof Error
          ? err.message
          : "No se pudo sincronizar tu cuenta de Clerk con el servidor."
      );
    }
  }, [aplicarSesion, obtenerTokenClerk, router, sesion, usuarioClerk]);

  useEffect(() => {
    if (sesion) {
      router.replace(obtenerRutaPorRol(sesion.rol));
      return;
    }
    if (!clerkHabilitado || !estaCargado || !estaAutenticadoClerk) {
      return;
    }
    void Promise.resolve().then(() => {
      void sincronizarEnDb();
    });
  }, [
    clerkHabilitado,
    estaCargado,
    estaAutenticadoClerk,
    sesion,
    sincronizarEnDb,
    router,
  ]);

  const manejarCambiarCuenta = async () => {
    try {
      sessionStorage.removeItem(CLAVE_TOKEN_INVITACION_PENDIENTE);
    } catch {
      // Ignorar errores de almacenamiento
    }
    await cerrarSesionClerk();
    router.replace("/login");
  };

  if (!clerkHabilitado) {
    return (
      <div className="min-h-[65vh] flex flex-col items-center justify-center gap-4 px-4 text-center">
        <p className="text-sm text-slate-600">
          La integración de Clerk aún no tiene configurada una llave pública activa.
        </p>
        <Link
          href="/login"
          className="px-4 py-2.5 rounded-xl bg-[#0c161c] hover:bg-[#172a36] text-white text-xs font-semibold transition"
        >
          Volver al inicio de sesión
        </Link>
      </div>
    );
  }

  return (
    <div className="min-h-[65vh] flex flex-col items-center justify-center gap-4 px-4 text-center">
      {!errorSync ? (
        <EsqueletoCarga
          variante="formulario"
          mensaje={estadoMensaje}
        />
      ) : (
        <div className="max-w-md space-y-3 p-5 rounded-2xl bg-white border border-rose-200 shadow-sm">
          <p className="text-sm text-rose-700 font-medium">{errorSync}</p>
          <div className="flex flex-wrap items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => void sincronizarEnDb()}
              className="px-4 py-2 rounded-xl bg-[#0c161c] hover:bg-[#172a36] text-white text-xs font-semibold cursor-pointer transition"
            >
              Reintentar
            </button>
            <button
              type="button"
              onClick={() => void manejarCambiarCuenta()}
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold cursor-pointer transition"
            >
              Cambiar cuenta
            </button>
            <Link
              href="/login"
              className="px-4 py-2 rounded-xl border border-slate-300 bg-white hover:bg-slate-50 text-slate-700 text-xs font-semibold transition"
            >
              Volver al inicio
            </Link>
          </div>
        </div>
      )}

      {!estaAutenticadoClerk && (
        <AuthenticateWithRedirectCallback
          signInForceRedirectUrl="/sso-callback?completado=1"
          signUpForceRedirectUrl="/sso-callback?completado=1"
          signInFallbackRedirectUrl="/sso-callback?completado=1"
          signUpFallbackRedirectUrl="/sso-callback?completado=1"
        />
      )}
    </div>
  );
}
