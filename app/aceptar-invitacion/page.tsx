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
    <main className="pagina-acceso pagina-acceso-centrada min-h-dvh bg-[#eef2f9] text-slate-900 flex flex-col justify-center items-center p-4">
      <div className="tarjeta-acceso w-full max-w-md bg-white border border-slate-200 rounded-2xl p-6 sm:p-8 shadow-sm relative overflow-hidden">
        <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#172042] via-[#1b5a87] to-[#172042]" />

        <div className="text-center mb-6">
          <p className="text-[11px] font-bold text-[#1b5a87] uppercase tracking-widest mb-1">
            Sistema de Gestión Gallera
          </p>
          <h1 className="text-xl sm:text-2xl font-bold text-[#0c161c] tracking-tight">
            Activar cuenta de trabajador
          </h1>
          <p className="text-xs text-slate-500 mt-1">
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
            <div className="w-12 h-12 rounded-full bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-600 text-xl font-bold">
              !
            </div>
            <div>
              <h2 className="text-sm font-semibold text-rose-700">Enlace no disponible</h2>
              <p className="text-xs text-slate-600 mt-1.5 leading-relaxed">
                {errorDetalle}
              </p>
            </div>
            <Link
              href="/login"
              className="mt-2 inline-flex items-center justify-center rounded-xl bg-[#0c161c] hover:bg-[#172a36] px-4 py-2 text-xs font-semibold text-white transition"
            >
              Ir a la pantalla de inicio de sesión
            </Link>
          </div>
        ) : detalle && exito ? (
          <div className="py-8 flex flex-col items-center text-center gap-3">
            <div className="w-12 h-12 rounded-full bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700 text-sm font-bold">
              OK
            </div>
            <h2 className="text-base font-semibold text-emerald-700">
              Cuenta activada con éxito
            </h2>
            <p className="text-xs text-slate-600">
              Ingresando directamente a tu estación de trabajo...
            </p>
          </div>
        ) : detalle ? (
          <div>
            <div className="bg-slate-50 border border-slate-200 rounded-xl p-4 mb-5 space-y-2.5">
              <div className="flex justify-between items-center text-xs gap-2">
                <span className="text-slate-500">Coliseo:</span>
                <span className="font-semibold text-slate-900 text-right">
                  {detalle.nombreColiseo}
                  <span className="text-slate-500 ml-1">({detalle.codigoColiseo})</span>
                </span>
              </div>
              {detalle.nombreEvento && (
                <div className="flex justify-between items-center text-xs gap-2">
                  <span className="text-slate-500">Evento asignado:</span>
                  <span className="font-semibold text-slate-900 text-right">
                    {detalle.nombreEvento}
                  </span>
                </div>
              )}
              <div className="flex justify-between items-center text-xs gap-2">
                <span className="text-slate-500">Puesto asignado:</span>
                <span className="font-semibold text-[#1b5a87] text-right">
                  {detalle.rolEtiqueta}
                </span>
              </div>
              <div className="flex justify-between items-center text-xs gap-2">
                <span className="text-slate-500">Nombre completo:</span>
                <span className="text-slate-800 text-right">{detalle.nombreCompleto}</span>
              </div>
              <div className="flex justify-between items-center text-xs gap-2">
                <span className="text-slate-500">Usuario:</span>
                <span className="font-mono text-slate-800">@{detalle.nombreUsuario}</span>
              </div>
            </div>

            {errorEnvio && (
              <div className="mb-4 p-3 bg-rose-50 border border-rose-200 rounded-xl text-xs text-rose-700">
                {errorEnvio}
              </div>
            )}

            {clerkHabilitado && clerkCargado && (
              <div className="mb-5 space-y-2">
                <button
                  type="button"
                  onClick={() => void manejarActivarConGoogle()}
                  disabled={procesandoGoogle || enviando}
                  className="w-full h-11 px-4 bg-white hover:bg-slate-50 disabled:opacity-50 border border-slate-300 text-slate-900 font-semibold text-xs rounded-[10px] transition flex items-center justify-center gap-2.5 cursor-pointer"
                >
                  {procesandoGoogle ? (
                    <div className="w-4 h-4 border-2 border-slate-700 border-t-transparent rounded-full animate-spin" />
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
                    className="w-full text-[11px] text-slate-500 hover:text-[#0c161c] underline cursor-pointer"
                  >
                    Cambiar cuenta de Google activa en este navegador
                  </button>
                )}

                <div className="flex items-center gap-3 pt-2">
                  <span className="h-px flex-1 bg-slate-200" />
                  <span className="text-[10px] uppercase tracking-wider text-slate-500">
                    O define una contraseña local
                  </span>
                  <span className="h-px flex-1 bg-slate-200" />
                </div>
              </div>
            )}

            <form onSubmit={manejarEnvio} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Nueva contraseña <span className="text-[#1b5a87]">*</span>
                </label>
                <div className="relative">
                  <input
                    type={mostrarClave ? "text" : "password"}
                    required
                    minLength={6}
                    value={clave}
                    onChange={(e) => setClave(e.target.value)}
                    placeholder="Mínimo 6 caracteres"
                    className="w-full h-11 bg-white border border-slate-300 rounded-[10px] px-3.5 pr-16 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0c161c]"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarClave((v) => !v)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-semibold text-slate-500 hover:text-[#0c161c] cursor-pointer"
                  >
                    {mostrarClave ? "Ocultar" : "Ver"}
                  </button>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5">
                  Confirmar contraseña <span className="text-[#1b5a87]">*</span>
                </label>
                <input
                  type={mostrarClave ? "text" : "password"}
                  required
                  minLength={6}
                  value={confirmarClave}
                  onChange={(e) => setConfirmarClave(e.target.value)}
                  placeholder="Repite la contraseña"
                  className="w-full h-11 bg-white border border-slate-300 rounded-[10px] px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:outline-none focus:border-[#0c161c]"
                />
              </div>

              <button
                type="submit"
                disabled={enviando || procesandoGoogle}
                className="w-full h-11 mt-2 bg-[#0c161c] hover:bg-[#172a36] disabled:opacity-50 text-white font-semibold text-xs rounded-[10px] transition-colors cursor-pointer"
              >
                {enviando ? "Activando cuenta..." : "Activar mi cuenta e ingresar"}
              </button>
            </form>

            <div className="mt-5 text-center">
              <Link
                href="/login"
                className="text-xs font-medium text-slate-600 hover:text-[#1b5a87] hover:underline"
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
        <main className="pagina-acceso pagina-acceso-centrada min-h-dvh bg-[#eef2f9] text-slate-900 flex flex-col justify-center items-center p-4">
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
