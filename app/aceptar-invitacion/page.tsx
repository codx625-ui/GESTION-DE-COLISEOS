"use client";

import React, { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  obtenerEtiquetaDispositivo,
  obtenerOGenerarDispositivoId,
} from "@/servicios/dispositivoServicio";
import { apiGallera } from "@/servicios/apiServicio";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import {
  CLAVE_CODIGO_COLISEO_RECORDADO,
  CLAVE_TOKEN_INVITACION_PENDIENTE,
  useAutenticacion,
  obtenerRutaPorRol,
} from "@/contexto/AutenticacionContexto";
import { useClerkGallera } from "@/contexto/ProveedorClerkOpcional";
import type { DetalleInvitacionPublica } from "@/types/gallera";

function ContenidoAceptarInvitacion() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const token = searchParams.get("token") || "";

  const { aplicarSesion } = useAutenticacion();
  const {
    clerkHabilitado,
    estaCargado: clerkCargado,
    estaAutenticadoClerk,
    usuarioClerk,
    iniciarConGoogle,
    obtenerTokenClerk,
    cerrarSesionClerk,
  } = useClerkGallera();

  const [cargandoDetalle, setCargandoDetalle] = useState(Boolean(token));
  const [detalle, setDetalle] = useState<DetalleInvitacionPublica | null>(null);
  const [errorDetalle, setErrorDetalle] = useState<string | null>(
    token ? null : "No se proporcionó un token de invitación válido."
  );

  const [clave, setClave] = useState("");
  const [confirmarClave, setConfirmarClave] = useState("");
  const [mostrarClave, setMostrarClave] = useState(false);

  const [enviando, setEnviando] = useState(false);
  const [procesandoGoogle, setProcesandoGoogle] = useState(false);
  const [errorEnvio, setErrorEnvio] = useState<string | null>(null);
  const [exito, setExito] = useState(false);

  useEffect(() => {
    if (!token) {
      return;
    }

    let cancelado = false;
    const cargarDetalle = async () => {
      try {
        const datos = await apiGallera.obtenerDetalleInvitacion(token);
        if (!cancelado) {
          setDetalle(datos);
          if (!datos.estaVigente) {
            setErrorDetalle(
              "Este enlace de invitación ha vencido. Solicita al dueño de tu coliseo que te reenvíe una nueva invitación."
            );
          }
        }
      } catch (err: unknown) {
        if (!cancelado) {
          setErrorDetalle(
            err instanceof Error
              ? err.message
              : "El enlace de invitación no es válido o ya fue utilizado."
          );
        }
      } finally {
        if (!cancelado) {
          setCargandoDetalle(false);
        }
      }
    };

    void cargarDetalle();
    return () => {
      cancelado = true;
    };
  }, [token]);

  const manejarActivarConGoogle = async () => {
    if (!detalle) return;
    setErrorEnvio(null);
    setProcesandoGoogle(true);

    try {
      try {
        localStorage.setItem(CLAVE_CODIGO_COLISEO_RECORDADO, detalle.codigoColiseo);
        sessionStorage.setItem(CLAVE_TOKEN_INVITACION_PENDIENTE, token);
      } catch {
        // Ignorar errores de almacenamiento
      }

      if (estaAutenticadoClerk) {
        const tokenClerk = await obtenerTokenClerk();
        if (!tokenClerk) {
          throw new Error(
            "No se pudo leer tu sesión de Clerk. Intenta nuevamente."
          );
        }

        const respuesta = await apiGallera.sincronizarConClerk({
          tokenClerk,
          tokenInvitacion: token,
          codigoColiseo: detalle.codigoColiseo,
          dispositivoId: obtenerOGenerarDispositivoId(),
          etiquetaDispositivo: obtenerEtiquetaDispositivo(),
          nombreCompletoDuenio: usuarioClerk?.nombreCompleto,
          correoRespaldo: usuarioClerk?.correo ?? undefined,
          fotoPerfilUrlRespaldo: usuarioClerk?.fotoUrl ?? undefined,
        });

        try {
          sessionStorage.removeItem(CLAVE_TOKEN_INVITACION_PENDIENTE);
        } catch {
          // Ignorar errores de almacenamiento
        }

        if (respuesta.sesion) {
          setExito(true);
          aplicarSesion(respuesta.sesion, true);
          setTimeout(() => {
            router.replace(obtenerRutaPorRol(respuesta.sesion!.rol));
          }, 900);
          return;
        }
      }

      await iniciarConGoogle("ingreso", "/sso-callback?completado=1");
    } catch (err: unknown) {
      setErrorEnvio(
        err instanceof Error
          ? err.message
          : "No se pudo completar la activación con Google / Clerk."
      );
      setProcesandoGoogle(false);
    }
  };

  const manejarUsarOtraCuentaGoogle = async () => {
    setErrorEnvio(null);
    setProcesandoGoogle(true);
    try {
      if (detalle) {
        localStorage.setItem(CLAVE_CODIGO_COLISEO_RECORDADO, detalle.codigoColiseo);
        sessionStorage.setItem(CLAVE_TOKEN_INVITACION_PENDIENTE, token);
      }
      await cerrarSesionClerk();
      window.location.reload();
    } catch {
      setProcesandoGoogle(false);
    }
  };

  const manejarEnvio = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorEnvio(null);

    if (clave.length < 6) {
      setErrorEnvio("La contraseña debe tener al menos 6 caracteres.");
      return;
    }

    if (clave !== confirmarClave) {
      setErrorEnvio("Las contraseñas no coinciden. Verifícalas antes de continuar.");
      return;
    }

    setEnviando(true);
    try {
      const sesion = await apiGallera.aceptarInvitacion({
        token,
        nuevaClave: clave,
        dispositivoId: obtenerOGenerarDispositivoId(),
        etiquetaDispositivo: obtenerEtiquetaDispositivo(),
      });

      setExito(true);
      aplicarSesion(sesion, true);

      setTimeout(() => {
        router.replace(obtenerRutaPorRol(sesion.rol));
      }, 900);
    } catch (err: unknown) {
      setErrorEnvio(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al activar tu cuenta. Intenta nuevamente."
      );
    } finally {
      setEnviando(false);
    }
  };

  return (
    <main className="min-h-dvh bg-[#0d0f12] text-neutral-100 flex flex-col justify-center items-center p-4">
      <div className="w-full max-w-md bg-[#161b26] border border-slate-400/20 rounded-2xl p-6 sm:p-8 shadow-2xl relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-amber-600 via-[#d4a843] to-amber-600" />

        <div className="text-center mb-6">
          <p className="text-[11px] font-semibold text-[#d4a843] uppercase tracking-widest mb-1">
            Sistema de Gestión Gallera
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-white tracking-tight">
            Activar cuenta de trabajador
          </h1>
          <p className="text-xs text-neutral-400 mt-1">
            Ingresa con tu cuenta de Google o define tu contraseña para acceder a tu puesto.
          </p>
        </div>

        {cargandoDetalle ? (
          <EsqueletoCarga
            variante="formulario"
            mensaje="Verificando enlace de invitación..."
          />
        ) : errorDetalle ? (
          <div className="py-6 flex flex-col items-center text-center gap-4">
            <div className="w-12 h-12 rounded-full bg-rose-950/80 border border-rose-800/60 flex items-center justify-center text-rose-400 text-xl font-bold">
              !
            </div>
            <div>
              <h2 className="text-sm font-semibold text-rose-300">Enlace no disponible</h2>
              <p className="text-xs text-neutral-400 mt-1.5 leading-relaxed">
                {errorDetalle}
              </p>
            </div>
            <Link
              href="/login"
              className="mt-2 text-xs text-[#d4a843] hover:underline font-medium"
            >
              Ir a la pantalla de inicio de sesión
            </Link>
          </div>
        ) : detalle && exito ? (
          <div className="py-8 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-full bg-emerald-950/80 border border-emerald-800/60 flex items-center justify-center text-emerald-400 text-xl font-bold">
              OK
            </div>
            <h2 className="text-base font-semibold text-emerald-300">
              Cuenta activada con éxito
            </h2>
            <p className="text-xs text-neutral-400">
              Ingresando directamente a tu estación de trabajo...
            </p>
          </div>
        ) : detalle ? (
          <div>
            <div className="bg-[#0f1216] border border-neutral-800 rounded-xl p-4 mb-5 space-y-2.5">
              <div className="flex justify-between items-center text-xs gap-2">
                <span className="text-neutral-400">Coliseo:</span>
                <span className="font-semibold text-white text-right">
                  {detalle.nombreColiseo}
                  <span className="text-neutral-400 ml-1">({detalle.codigoColiseo})</span>
                </span>
              </div>
              {detalle.nombreEvento && (
                <div className="flex justify-between items-center text-xs gap-2">
                  <span className="text-neutral-400">Evento asignado:</span>
                  <span className="font-semibold text-neutral-100 text-right">
                    {detalle.nombreEvento}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center text-xs gap-2">
                <span className="text-neutral-400">Puesto asignado:</span>
                <span className="font-semibold text-[#d4a843] text-right">
                  {detalle.rolEtiqueta}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs gap-2">
                <span className="text-neutral-400">Nombre completo:</span>
                <span className="text-neutral-200 text-right">{detalle.nombreCompleto}</span>
              </div>
              <div className="flex justify-between items-center text-xs gap-2">
                <span className="text-neutral-400">Usuario:</span>
                <span className="font-mono text-neutral-200">@{detalle.nombreUsuario}</span>
              </div>
            </div>

            {errorEnvio && (
              <div className="mb-4 p-3 bg-rose-950/70 border border-rose-800/60 rounded-lg text-xs text-rose-300">
                {errorEnvio}
              </div>
            )}

            {clerkHabilitado && clerkCargado && (
              <div className="mb-5 space-y-2">
                <button
                  type="button"
                  onClick={() => void manejarActivarConGoogle()}
                  disabled={procesandoGoogle || enviando}
                  className="w-full py-2.5 px-4 bg-white hover:bg-neutral-100 disabled:opacity-50 text-neutral-900 font-bold text-xs rounded-lg transition flex items-center justify-center gap-2.5 shadow cursor-pointer"
                >
                  {procesandoGoogle ? (
                    <div className="w-4 h-4 border-2 border-neutral-800 border-t-transparent rounded-full animate-spin" />
                  ) : (
                    <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                      <path
                        fill="#4285F4"
                        d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                      />
                      <path
                        fill="#34A853"
                        d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                      />
                      <path
                        fill="#FBBC05"
                        d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                      />
                      <path
                        fill="#EA4335"
                        d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                      />
                    </svg>
                  )}
                  <span>
                    {estaAutenticadoClerk && usuarioClerk?.correo
                      ? `Activar e ingresar con Google (${usuarioClerk.correo})`
                      : "Activar e ingresar con Google (Clerk)"}
                  </span>
                </button>

                {estaAutenticadoClerk && (
                  <button
                    type="button"
                    onClick={() => void manejarUsarOtraCuentaGoogle()}
                    disabled={procesandoGoogle || enviando}
                    className="w-full text-[11px] text-neutral-400 hover:text-neutral-200 underline cursor-pointer"
                  >
                    Cambiar cuenta de Google activa en este navegador
                  </button>
                )}

                <div className="flex items-center gap-3 pt-2">
                  <span className="h-px flex-1 bg-neutral-800" />
                  <span className="text-[10px] uppercase tracking-wider text-neutral-500">
                    O define una contraseña local
                  </span>
                  <span className="h-px flex-1 bg-neutral-800" />
                </div>
              </div>
            )}

            <form onSubmit={manejarEnvio} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Nueva contraseña <span className="text-[#d4a843]">*</span>
                </label>
                <div className="relative">
                  <input
                    type={mostrarClave ? "text" : "password"}
                    required
                    minLength={6}
                    value={clave}
                    onChange={(e) => setClave(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full bg-[#0f1216] border border-neutral-700/80 rounded-lg px-3 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#d4a843]"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarClave((v) => !v)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] text-neutral-400 hover:text-white"
                  >
                    {mostrarClave ? "Ocultar" : "Ver"}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-neutral-300 mb-1.5">
                  Confirmar contraseña <span className="text-[#d4a843]">*</span>
                </label>
                <input
                  type={mostrarClave ? "text" : "password"}
                  required
                  minLength={6}
                  value={confirmarClave}
                  onChange={(e) => setConfirmarClave(e.target.value)}
                  placeholder="Repite la contraseña"
                  className="w-full bg-[#0f1216] border border-neutral-700/80 rounded-lg px-3 py-2 text-xs text-white placeholder-neutral-500 focus:outline-none focus:border-[#d4a843]"
                />
              </div>

              <button
                type="submit"
                disabled={enviando || procesandoGoogle}
                className="w-full mt-2 bg-[#d4a843] hover:bg-[#c29636] disabled:opacity-50 text-neutral-950 font-bold text-xs py-2.5 px-4 rounded-lg transition-colors shadow-lg cursor-pointer"
              >
                {enviando ? "Activando cuenta..." : "Activar mi cuenta e ingresar"}
              </button>
            </form>

            <div className="mt-5 text-center">
              <Link
                href="/login"
                className="text-[11px] text-neutral-400 hover:text-neutral-200"
              >
                ¿Ya tienes acceso? Inicia sesión aquí
              </Link>
            </div>
          </div>
        ) : null}
      </div>
    </main>
  );
}

export default function PaginaAceptarInvitacion() {
  return (
    <Suspense
      fallback={
        <main className="min-h-dvh bg-[#0d0f12] text-neutral-100 flex flex-col justify-center items-center p-4">
          <EsqueletoCarga
            variante="formulario"
            mensaje="Cargando invitación..."
          />
        </main>
      }
    >
      <ContenidoAceptarInvitacion />
    </Suspense>
  );
}
