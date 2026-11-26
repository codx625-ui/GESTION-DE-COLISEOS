"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { SignIn, SignUp } from "@clerk/nextjs";
import {
  IconoUsuario,
  IconoCandado,
  IconoOjo,
  IconoOjoCerrado,
  IconoAlerta,
  IconoEscudo,
} from "@/componentes/comunes/Iconos";
import {
  CLAVE_CODIGO_COLISEO_RECORDADO,
  obtenerRutaPorRol,
  useAutenticacion,
} from "@/contexto/AutenticacionContexto";
import { useClerkGallera } from "@/contexto/ProveedorClerkOpcional";
import { apiGallera, ErrorApi } from "@/servicios/apiServicio";
import {
  AccesoRapidoGuardado,
  eliminarAccesoRapidoLocal,
  obtenerAccesosRapidosGuardados,
  obtenerEtiquetaDispositivo,
  obtenerOGenerarDispositivoId,
} from "@/servicios/dispositivoServicio";

interface TarjetaInicioSesionPropiedades {
  rutaRedireccion?: string;
}

type PestanaAcceso = "ingresar" | "crear";

interface DatosRegistroGooglePendiente {
  correo: string | null;
  nombre: string;
  fotoUrl: string | null;
}

const REGEX_RUC = /^\d{11}$/;
const REGEX_CELULAR = /^9\d{8}$/;

// Clerk se renderiza incrustado dentro de la tarjeta (sin caja, sombra ni modal propio)
// para que no existan modales dentro de modales. El cambio entre ingreso y registro
// lo controlan las pestañas de la tarjeta, por eso se oculta el pie de Clerk.
const APARIENCIA_AUTENTICACION = {
  variables: {
    colorPrimary: "#10243e",
    colorBackground: "#ffffff",
    colorText: "#172b43",
    colorTextSecondary: "#64748b",
    colorInputBackground: "#f8fafc",
    colorInputText: "#172b43",
    borderRadius: "10px",
    fontFamily: "Inter, system-ui, sans-serif",
    fontFamilyButtons: "Inter, system-ui, sans-serif",
  },
  elements: {
    rootBox: "w-full max-w-full",
    cardBox: "w-full max-w-full !shadow-none !border-0 !rounded-none",
    card: "w-full !shadow-none !border-0 !bg-transparent !p-0 gap-4",
    header: "hidden",
    socialButtonsBlockButton:
      "min-h-11 rounded-xl border border-slate-200 bg-white text-[#10243e] shadow-sm hover:bg-slate-50",
    socialButtonsIconButton:
      "min-h-11 rounded-xl border border-slate-200 bg-white shadow-sm hover:bg-slate-50",
    formFieldLabel: "mb-1 text-sm font-semibold text-slate-700",
    formFieldInput:
      "h-11 rounded-xl border-slate-200 bg-slate-50 text-sm text-[#172b43]",
    form: "gap-3",
    formFieldRow: "gap-3",
    dividerRow: "my-1",
    dividerText: "text-[11px] font-semibold uppercase tracking-wider text-slate-400",
    formButtonPrimary:
      "min-h-11 rounded-xl bg-[#10243e] font-bold text-white hover:bg-[#18365d] normal-case",
    footer: "hidden",
  },
};

// Intentos fallidos permitidos antes de activar el bloqueo temporal
const LIMITE_INTENTOS = 3;
const SEGUNDOS_BLOQUEO = 15;

export function TarjetaInicioSesion({
  rutaRedireccion,
}: TarjetaInicioSesionPropiedades) {
  const router = useRouter();
  const {
    sesion,
    iniciarSesion,
    iniciarSesionRapida,
    aplicarSesion,
    cargando,
  } = useAutenticacion();
  const {
    clerkHabilitado,
    estaCargado: clerkCargado,
    estaAutenticadoClerk,
    usuarioClerk,
    obtenerTokenClerk,
    cerrarSesionClerk,
  } = useClerkGallera();

  const [pestana, setPestana] = useState<PestanaAcceso>("ingresar");

  // Estados de ingreso local
  const [codigoColiseo, setCodigoColiseo] = useState("");
  const [nombreUsuario, setNombreUsuario] = useState("");
  const [clave, setClave] = useState("");
  const [mostrarClave, setMostrarClave] = useState(false);
  const [recordarSesion, setRecordarSesion] = useState(true);
  const [errorLocal, setErrorLocal] = useState<string | null>(null);
  const [alertaSuspension, setAlertaSuspension] = useState<{
    mensaje: string;
    motivo?: string;
    whatsapp: string;
  } | null>(null);
  const [avisoInformativo, setAvisoInformativo] = useState<string | null>(null);
  const [accesosGuardados, setAccesosGuardados] = useState<
    AccesoRapidoGuardado[]
  >([]);
  const [mostrarFormularioManual, setMostrarFormularioManual] = useState(false);
  const [cargandoAccesoClave, setCargandoAccesoClave] = useState<string | null>(
    null
  );

  // Recuperación de contraseña con código de respaldo
  const [mostrarRecuperacion, setMostrarRecuperacion] = useState(false);
  const [recCodigoColiseo, setRecCodigoColiseo] = useState("");
  const [recUsuario, setRecUsuario] = useState("");
  const [recCodigo, setRecCodigo] = useState("");
  const [recNuevaClave, setRecNuevaClave] = useState("");
  const [recConfirmarClave, setRecConfirmarClave] = useState("");
  const [procesandoRecuperacion, setProcesandoRecuperacion] = useState(false);

  // Control de bloqueo por intentos fallidos
  const [intentosFallidos, setIntentosFallidos] = useState(0);
  const [bloqueadoHasta, setBloqueadoHasta] = useState<number | null>(null);
  const [segundosRestantes, setSegundosRestantes] = useState(0);

  // Estados de Clerk y onboarding de nuevo coliseo
  const [sincronizandoClerk, setSincronizandoClerk] = useState(false);
  const [datosGooglePendiente, setDatosGooglePendiente] =
    useState<DatosRegistroGooglePendiente | null>(null);
  const [nombreColiseoNuevo, setNombreColiseoNuevo] = useState("");
  const [ciudadColiseoNuevo, setCiudadColiseoNuevo] = useState("Lima");
  const [rucColiseoNuevo, setRucColiseoNuevo] = useState("");
  const [celularColiseoNuevo, setCelularColiseoNuevo] = useState("");
  const [nombreDuenioGoogle, setNombreDuenioGoogle] = useState("");
  const [guardandoColiseoGoogle, setGuardandoColiseoGoogle] = useState(false);

  const sincronizacionIntentadaRef = useRef<string | null>(null);

  // Cargar el último código de coliseo recordado o parámetros de la URL al montar
  useEffect(() => {
    let cancelado = false;
    Promise.resolve().then(() => {
      if (cancelado) return;
      try {
        if (typeof window !== "undefined") {
          const params = new URLSearchParams(window.location.search);
          const coliseoParam = params.get("coliseo");
          const usuarioParam = params.get("usuario");
          const modoParam = params.get("modo");

          if (modoParam === "crear") {
            setPestana("crear");
          }

          if (coliseoParam) {
            setCodigoColiseo(coliseoParam.trim().toUpperCase());
          } else {
            const guardado = localStorage.getItem(CLAVE_CODIGO_COLISEO_RECORDADO);
            if (guardado) {
              setCodigoColiseo(guardado);
            }
          }

          if (usuarioParam) {
            setNombreUsuario(usuarioParam.trim().toLowerCase());
          }

          const guardados = obtenerAccesosRapidosGuardados();
          setAccesosGuardados(guardados);
        }
      } catch {
        // Ignorar errores de almacenamiento o lectura de URL
      }
    });
    return () => {
      cancelado = true;
    };
  }, []);

  // Precargar rutas destino para transición instantánea al autenticarse
  useEffect(() => {
    router.prefetch("/propietario");
    router.prefetch("/equipo");
    router.prefetch("/panel");
  }, [router]);

  const sincronizarSesionClerkAhora = useCallback(async () => {
    setSincronizandoClerk(true);
    setErrorLocal(null);
    setAvisoInformativo(null);

    try {
      const tokenClerk = await obtenerTokenClerk();
      if (!tokenClerk) {
        setErrorLocal(
          "No se pudo obtener el token de sesión de Clerk. Inténtalo nuevamente."
        );
        return false;
      }

      const respuesta = await apiGallera.sincronizarConClerk({
        tokenClerk,
        codigoColiseo: codigoColiseo.trim() || undefined,
        dispositivoId: obtenerOGenerarDispositivoId(),
        etiquetaDispositivo: obtenerEtiquetaDispositivo(),
        nombreCompletoDuenio: usuarioClerk?.nombreCompleto,
        correoRespaldo: usuarioClerk?.correo ?? undefined,
        fotoPerfilUrlRespaldo: usuarioClerk?.fotoUrl ?? undefined,
      });

      if (respuesta.sesion) {
        aplicarSesion(respuesta.sesion, recordarSesion);
        const rutaDestino =
          rutaRedireccion ||
          (respuesta.esUsuarioNuevo && respuesta.sesion.rol === "Duenio"
            ? "/equipo"
            : obtenerRutaPorRol(respuesta.sesion.rol));
        router.replace(rutaDestino);
        return true;
      }

      // Respaldo solo si el servidor solicitara completar datos manualmente
      setPestana("crear");
      setDatosGooglePendiente({
        correo: respuesta.correoDetectado ?? usuarioClerk?.correo ?? null,
        nombre:
          respuesta.nombreDetectado ??
          usuarioClerk?.nombreCompleto ??
          "Propietario de Coliseo",
        fotoUrl: respuesta.fotoPerfilUrl ?? usuarioClerk?.fotoUrl ?? null,
      });
      setNombreDuenioGoogle(
        respuesta.nombreDetectado ?? usuarioClerk?.nombreCompleto ?? ""
      );
      return false;
    } catch (err: unknown) {
      if (err instanceof ErrorApi && err.cuentaSuspendida) {
        setAlertaSuspension({
          mensaje: err.message,
          motivo: err.motivoSuspension,
          whatsapp:
            err.whatsappSoporte ||
            process.env.NEXT_PUBLIC_WHATSAPP_SOPORTE ||
            "+51 999 000 000",
        });
        return false;
      }
      const mensaje =
        err instanceof Error
          ? err.message
          : "No se pudo validar tu cuenta de Google con el servidor.";
      setErrorLocal(mensaje);
      return false;
    } finally {
      setSincronizandoClerk(false);
    }
  }, [
    aplicarSesion,
    codigoColiseo,
    obtenerTokenClerk,
    recordarSesion,
    router,
    rutaRedireccion,
    usuarioClerk,
  ]);

  // Sincronización automática inmediata cuando Clerk ya tiene sesión activa
  useEffect(() => {
    const vieneDeSesionExpirada =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("expirada") === "1";

    if (
      vieneDeSesionExpirada ||
      !clerkHabilitado ||
      !clerkCargado ||
      !estaAutenticadoClerk ||
      sesion
    ) {
      return;
    }

    const claveIntento = usuarioClerk?.id || "sesion-clerk-activa";
    if (sincronizacionIntentadaRef.current === claveIntento) {
      return;
    }
    sincronizacionIntentadaRef.current = claveIntento;

    let cancelado = false;
    void Promise.resolve().then(() => {
      if (!cancelado) {
        void sincronizarSesionClerkAhora();
      }
    });

    return () => {
      cancelado = true;
    };
  }, [
    clerkHabilitado,
    clerkCargado,
    estaAutenticadoClerk,
    usuarioClerk?.id,
    sesion,
    sincronizarSesionClerkAhora,
  ]);

  // Actualiza el contador de bloqueo cada segundo
  useEffect(() => {
    if (!bloqueadoHasta) return;
    const actualizar = () => {
      const restantes = Math.ceil((bloqueadoHasta - Date.now()) / 1000);
      if (restantes <= 0) {
        setBloqueadoHasta(null);
        setSegundosRestantes(0);
      } else {
        setSegundosRestantes(restantes);
      }
    };
    actualizar();
    const intervalo = setInterval(actualizar, 500);
    return () => clearInterval(intervalo);
  }, [bloqueadoHasta]);

  const estaBloqueado = segundosRestantes > 0;

  const registrarIntentoFallido = () => {
    const nuevosIntentos = intentosFallidos + 1;
    if (nuevosIntentos >= LIMITE_INTENTOS) {
      setBloqueadoHasta(Date.now() + SEGUNDOS_BLOQUEO * 1000);
      setSegundosRestantes(SEGUNDOS_BLOQUEO);
      setIntentosFallidos(0);
    } else {
      setIntentosFallidos(nuevosIntentos);
    }
  };

  const limpiarMensajes = () => {
    setErrorLocal(null);
    setAlertaSuspension(null);
    setAvisoInformativo(null);
  };

  const manejarCambiarCuentaGoogle = async () => {
    limpiarMensajes();
    sincronizacionIntentadaRef.current = null;
    setDatosGooglePendiente(null);
    await cerrarSesionClerk();
  };

  const manejarCompletarColiseoGoogle = async (e: React.FormEvent) => {
    e.preventDefault();
    limpiarMensajes();

    const nombreColiseoLimpio = nombreColiseoNuevo.trim();
    if (nombreColiseoLimpio.length < 3 || nombreColiseoLimpio.length > 150) {
      setErrorLocal(
        "El nombre de tu coliseo o empresa debe tener entre 3 y 150 caracteres."
      );
      return;
    }

    const rucLimpio = rucColiseoNuevo.trim();
    if (rucLimpio && !REGEX_RUC.test(rucLimpio)) {
      setErrorLocal("El RUC debe tener exactamente 11 dígitos numéricos.");
      return;
    }

    const celularLimpio = celularColiseoNuevo.trim();
    if (celularLimpio && !REGEX_CELULAR.test(celularLimpio)) {
      setErrorLocal(
        "El celular de contacto debe tener 9 dígitos e iniciar con 9."
      );
      return;
    }

    const nombreDuenioLimpio = nombreDuenioGoogle.trim();
    if (nombreDuenioLimpio.length < 3 || nombreDuenioLimpio.length > 120) {
      setErrorLocal(
        "El nombre completo del dueño debe tener entre 3 y 120 caracteres."
      );
      return;
    }

    setGuardandoColiseoGoogle(true);
    try {
      const tokenClerk = await obtenerTokenClerk();
      if (!tokenClerk) {
        setErrorLocal(
          "La sesión temporal de Google expiró. Vuelve a continuar con Google."
        );
        return;
      }

      const respuesta = await apiGallera.sincronizarConClerk({
        tokenClerk,
        nombreComercial: nombreColiseoLimpio,
        ciudad: ciudadColiseoNuevo.trim() || "Lima",
        ruc: rucLimpio || undefined,
        telefonoEmpresa: celularLimpio || undefined,
        telefonoDuenio: celularLimpio || undefined,
        nombreCompletoDuenio: nombreDuenioLimpio,
        dispositivoId: obtenerOGenerarDispositivoId(),
        etiquetaDispositivo: obtenerEtiquetaDispositivo(),
        correoRespaldo:
          datosGooglePendiente?.correo ?? usuarioClerk?.correo ?? undefined,
        fotoPerfilUrlRespaldo:
          datosGooglePendiente?.fotoUrl ?? usuarioClerk?.fotoUrl ?? undefined,
      });

      if (respuesta.sesion) {
        aplicarSesion(respuesta.sesion, true);
        const rutaDestino =
          rutaRedireccion ||
          (respuesta.sesion.rol === "Duenio"
            ? "/equipo"
            : obtenerRutaPorRol(respuesta.sesion.rol));
        router.replace(rutaDestino);
      } else {
        setErrorLocal(
          "No se pudo finalizar el registro del coliseo. Inténtalo nuevamente."
        );
      }
    } catch (err: unknown) {
      setErrorLocal(
        err instanceof Error
          ? err.message
          : "Ocurrió un error al registrar tu coliseo."
      );
    } finally {
      setGuardandoColiseoGoogle(false);
    }
  };

  const manejarEnvio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (estaBloqueado) return;

    if (!nombreUsuario.trim()) {
      setErrorLocal("Por favor, ingrese su nombre de usuario.");
      return;
    }
    if (!clave) {
      setErrorLocal("Por favor, ingrese su contraseña.");
      return;
    }

    limpiarMensajes();

    try {
      const resultado = await iniciarSesion(
        nombreUsuario.trim(),
        clave,
        recordarSesion,
        codigoColiseo.trim() || undefined
      );
      setIntentosFallidos(0);
      setBloqueadoHasta(null);
      const rutaDestino = rutaRedireccion || obtenerRutaPorRol(resultado.rol);
      router.replace(rutaDestino);
    } catch (err: unknown) {
      if (err instanceof ErrorApi && err.cuentaSuspendida) {
        setAlertaSuspension({
          mensaje: err.message,
          motivo: err.motivoSuspension,
          whatsapp:
            err.whatsappSoporte ||
            process.env.NEXT_PUBLIC_WHATSAPP_SOPORTE ||
            "+51 999 000 000",
        });
        return;
      }
      if (err instanceof ErrorApi && err.sesionActivaEnOtroDispositivo) {
        setErrorLocal(err.message);
        return;
      }
      const mensaje =
        err instanceof Error
          ? err.message
          : "Credenciales incorrectas. Verifique el usuario y la contraseña.";
      setErrorLocal(mensaje);
      registrarIntentoFallido();
    }
  };

  const manejarIniciarAccesoRapido = async (perfil: AccesoRapidoGuardado) => {
    if (cargando || cargandoAccesoClave) return;
    limpiarMensajes();
    setCargandoAccesoClave(perfil.claveCuenta);
    try {
      const resultado = await iniciarSesionRapida(perfil);
      const rutaDestino = rutaRedireccion || obtenerRutaPorRol(resultado.rol);
      router.replace(rutaDestino);
    } catch (err: unknown) {
      if (err instanceof ErrorApi && err.cuentaSuspendida) {
        setAlertaSuspension({
          mensaje: err.message,
          motivo: err.motivoSuspension,
          whatsapp:
            err.whatsappSoporte ||
            process.env.NEXT_PUBLIC_WHATSAPP_SOPORTE ||
            "+51 999 000 000",
        });
        return;
      }
      if (err instanceof ErrorApi && err.accesoRapidoInvalido) {
        setAccesosGuardados(obtenerAccesosRapidosGuardados());
        setMostrarFormularioManual(true);
      }
      setErrorLocal(
        err instanceof Error
          ? err.message
          : "No se pudo iniciar sesión rápida en este dispositivo."
      );
    } finally {
      setCargandoAccesoClave(null);
    }
  };

  const manejarOlvidarAccesoRapido = async (perfil: AccesoRapidoGuardado) => {
    eliminarAccesoRapidoLocal(perfil.claveCuenta);
    const restantes = obtenerAccesosRapidosGuardados();
    setAccesosGuardados(restantes);
    if (restantes.length === 0) {
      setMostrarFormularioManual(true);
    }
    try {
      await apiGallera.revocarAccesoRapido({
        dispositivoId: obtenerOGenerarDispositivoId(),
        tokenAccesoRapido: perfil.tokenAccesoRapido,
      });
    } catch {
      // Ya fue eliminado localmente del navegador
    }
  };

  const manejarRecuperarClave = async (e: React.FormEvent) => {
    e.preventDefault();
    limpiarMensajes();

    if (!recCodigoColiseo.trim() || !recUsuario.trim() || !recCodigo.trim()) {
      setErrorLocal(
        "Complete el código de coliseo, el usuario y el código de recuperación."
      );
      return;
    }
    if (recNuevaClave.length < 6) {
      setErrorLocal("La nueva contraseña debe tener al menos 6 caracteres.");
      return;
    }
    if (recNuevaClave !== recConfirmarClave) {
      setErrorLocal("Las contraseñas nuevas no coinciden.");
      return;
    }

    setProcesandoRecuperacion(true);
    try {
      const resp = await apiGallera.recuperarClaveConCodigo({
        codigoColiseo: recCodigoColiseo.trim().toUpperCase(),
        nombreUsuario: recUsuario.trim().toLowerCase(),
        codigoRecuperacion: recCodigo.trim().toUpperCase(),
        nuevaClave: recNuevaClave,
      });
      setMostrarRecuperacion(false);
      setCodigoColiseo(recCodigoColiseo.trim().toUpperCase());
      setNombreUsuario(recUsuario.trim().toLowerCase());
      setClave("");
      setRecCodigo("");
      setRecNuevaClave("");
      setRecConfirmarClave("");
      setAvisoInformativo(
        resp.mensaje ||
          "Contraseña restablecida correctamente. Ya puedes iniciar sesión."
      );
    } catch (err: unknown) {
      setErrorLocal(
        err instanceof Error
          ? err.message
          : "No se pudo restablecer la contraseña."
      );
    } finally {
      setProcesandoRecuperacion(false);
    }
  };

  const textoBoton = estaBloqueado
    ? `Espere ${segundosRestantes}s`
    : cargando
      ? "VERIFICANDO..."
      : "INGRESAR";

  return (
    <div className="distribucion-acceso">
      {/* Tarjeta principal de inicio de sesión y registro */}
      <div className="tarjeta-acceso relative bg-white text-zinc-900 rounded-[32px] px-7 sm:px-9 pt-16 pb-8 border border-zinc-200">
        <Link
          href="/"
          className="absolute top-4 left-5 inline-flex items-center gap-1.5 text-[11px] font-bold text-zinc-500 hover:text-[#10243e] transition"
        >
          <span aria-hidden="true">←</span>
          <span>Portada</span>
        </Link>
        {/* Avatar circular saliente superior */}
        <div className="absolute -top-14 left-1/2 transform -translate-x-1/2">
          <div className="w-28 h-28 rounded-full bg-slate-300/40 p-2.5 flex items-center justify-center shadow-xl">
            <div className="w-full h-full rounded-full bg-[#10243e] flex items-center justify-center shadow-md overflow-hidden">
              {datosGooglePendiente?.fotoUrl ? (
                <Image
                  src={datosGooglePendiente.fotoUrl}
                  alt={datosGooglePendiente.nombre}
                  width={92}
                  height={92}
                  unoptimized
                  className="w-full h-full object-cover"
                />
              ) : (
                <svg
                  className="w-12 h-12 text-zinc-100"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth={1.8}
                  viewBox="0 0 24 24"
                  aria-hidden="true"
                >
                  <circle
                    cx="12"
                    cy="8"
                    r="4"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                  <path
                    d="M5.5 20.5C6.8 16.8 9.1 15 12 15C14.9 15 17.2 16.8 18.5 20.5"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
              )}
            </div>
          </div>
        </div>

        {/* Selector de pestañas (Iniciar sesión / Crear cuenta) */}
        {!datosGooglePendiente && (
          <div
            className="grid grid-cols-2 gap-1 p-1 mb-5 bg-zinc-100 rounded-xl border border-zinc-200"
            role="tablist"
            aria-label="Modo de acceso"
          >
            <button
              type="button"
              role="tab"
              aria-selected={pestana === "ingresar"}
              onClick={() => {
                setPestana("ingresar");
                limpiarMensajes();
              }}
              className={`py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                pestana === "ingresar"
                  ? "bg-[#10243e] text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              Iniciar sesión
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pestana === "crear"}
              onClick={() => {
                setPestana("crear");
                limpiarMensajes();
              }}
              className={`py-2 text-xs font-bold rounded-lg transition cursor-pointer ${
                pestana === "crear"
                  ? "bg-[#10243e] text-white shadow-sm"
                  : "text-zinc-600 hover:text-zinc-900"
              }`}
            >
              Crear cuenta
            </button>
          </div>
        )}

        {/* Estado de sincronización automática tras volver de Clerk */}
        {sincronizandoClerk && (
          <div className="mb-4 p-4 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-3 text-xs text-slate-700">
            <div className="w-4 h-4 shrink-0 border-2 border-[#10243e] border-t-transparent rounded-full animate-spin" />
            <span>Verificando tu cuenta con tu coliseo...</span>
          </div>
        )}

        {/* Alerta dedicada de cuenta suspendida con contacto de WhatsApp */}
        {alertaSuspension && (
          <div
            role="alert"
            className="mb-4 p-4 bg-red-50 border border-red-300 rounded-2xl space-y-2.5 text-left"
          >
            <div className="flex items-center gap-2 text-red-800">
              <IconoAlerta className="w-4 h-4 text-red-600 shrink-0" />
              <strong className="text-xs font-extrabold uppercase tracking-wide">
                Cuenta suspendida
              </strong>
            </div>
            <p className="text-xs text-red-700 leading-relaxed">
              {alertaSuspension.mensaje}
            </p>
            {alertaSuspension.motivo && (
              <p className="text-[11px] text-red-800 bg-red-100/80 border border-red-200 rounded-lg px-2.5 py-1.5">
                <strong>Motivo:</strong> {alertaSuspension.motivo}
              </p>
            )}
            <div className="pt-1 flex flex-col gap-1.5">
              <span className="text-[11px] font-bold text-zinc-700">
                WhatsApp del asesor: {alertaSuspension.whatsapp}
              </span>
              <a
                href={`https://wa.me/${alertaSuspension.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(
                  "Hola, mi cuenta en la plataforma fue suspendida y deseo regularizar mi acceso."
                )}`}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center justify-center w-full py-2 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition"
              >
                Comunicarse por WhatsApp
              </a>
            </div>
          </div>
        )}

        {/* Mensaje de error */}
        {errorLocal && (
          <div
            role="alert"
            className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-center gap-2 text-xs text-red-700"
          >
            <IconoAlerta className="w-4 h-4 text-red-500 shrink-0" />
            <span>{errorLocal}</span>
          </div>
        )}

        {/* Aviso informativo (ej. cuando falta configurar llave pública de Clerk) */}
        {avisoInformativo && (
          <div
            role="status"
            className="mb-4 p-3 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800 leading-relaxed"
          >
            {avisoInformativo}
          </div>
        )}

        {/* PASO ONBOARDING: completar datos del coliseo tras registrarse con Google */}
        {datosGooglePendiente ? (
          <form onSubmit={manejarCompletarColiseoGoogle} className="space-y-3.5">
            <div className="text-center space-y-1 pb-1">
              <span className="inline-block px-2.5 py-0.5 rounded-full bg-emerald-50 border border-emerald-200 text-[11px] font-bold text-emerald-700">
                Cuenta Google verificada
              </span>
              <h2 className="text-base font-black text-zinc-900 pt-1">
                Configura tu nuevo Coliseo
              </h2>
              {datosGooglePendiente.correo && (
                <p className="text-xs text-zinc-500">
                  {datosGooglePendiente.correo}
                </p>
              )}
            </div>

            <div>
              <label
                htmlFor="google-coliseo-nombre"
                className="block text-[11px] font-bold text-zinc-600 mb-1"
              >
                Nombre del coliseo o empresa *
              </label>
              <input
                id="google-coliseo-nombre"
                type="text"
                required
                value={nombreColiseoNuevo}
                onChange={(e) => {
                  setNombreColiseoNuevo(e.target.value);
                  limpiarMensajes();
                }}
                placeholder="Ej. Coliseo El Campeón"
                disabled={guardandoColiseoGoogle}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#d5d7d9] text-sm text-zinc-900 placeholder:text-zinc-500 font-medium focus:outline-none focus:ring-2 focus:ring-[#10243e]"
              />
            </div>

            <div>
              <label
                htmlFor="google-duenio-nombre"
                className="block text-[11px] font-bold text-zinc-600 mb-1"
              >
                Nombre del propietario *
              </label>
              <input
                id="google-duenio-nombre"
                type="text"
                required
                value={nombreDuenioGoogle}
                onChange={(e) => {
                  setNombreDuenioGoogle(e.target.value);
                  limpiarMensajes();
                }}
                placeholder="Nombre completo"
                disabled={guardandoColiseoGoogle}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#d5d7d9] text-sm text-zinc-900 placeholder:text-zinc-500 font-medium focus:outline-none focus:ring-2 focus:ring-[#10243e]"
              />
            </div>

            <div className="grid grid-cols-2 gap-2.5">
              <div>
                <label
                  htmlFor="google-coliseo-ciudad"
                  className="block text-[11px] font-bold text-zinc-600 mb-1"
                >
                  Ciudad
                </label>
                <input
                  id="google-coliseo-ciudad"
                  type="text"
                  value={ciudadColiseoNuevo}
                  onChange={(e) => setCiudadColiseoNuevo(e.target.value)}
                  placeholder="Lima"
                  disabled={guardandoColiseoGoogle}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#d5d7d9] text-sm text-zinc-900 placeholder:text-zinc-500 font-medium focus:outline-none focus:ring-2 focus:ring-[#10243e]"
                />
              </div>
              <div>
                <label
                  htmlFor="google-coliseo-celular"
                  className="block text-[11px] font-bold text-zinc-600 mb-1"
                >
                  Celular (opcional)
                </label>
                <input
                  id="google-coliseo-celular"
                  type="tel"
                  inputMode="numeric"
                  maxLength={9}
                  value={celularColiseoNuevo}
                  onChange={(e) => {
                    setCelularColiseoNuevo(e.target.value);
                    limpiarMensajes();
                  }}
                  placeholder="9XXXXXXXX"
                  disabled={guardandoColiseoGoogle}
                  className="w-full px-3 py-2.5 rounded-lg bg-[#d5d7d9] text-sm text-zinc-900 placeholder:text-zinc-500 font-medium focus:outline-none focus:ring-2 focus:ring-[#10243e]"
                />
              </div>
            </div>

            <div>
              <label
                htmlFor="google-coliseo-ruc"
                className="block text-[11px] font-bold text-zinc-600 mb-1"
              >
                RUC (opcional, 11 dígitos)
              </label>
              <input
                id="google-coliseo-ruc"
                type="text"
                inputMode="numeric"
                maxLength={11}
                value={rucColiseoNuevo}
                onChange={(e) => {
                  setRucColiseoNuevo(e.target.value);
                  limpiarMensajes();
                }}
                placeholder="20XXXXXXXXX"
                disabled={guardandoColiseoGoogle}
                className="w-full px-3.5 py-2.5 rounded-lg bg-[#d5d7d9] text-sm text-zinc-900 placeholder:text-zinc-500 font-medium focus:outline-none focus:ring-2 focus:ring-[#10243e]"
              />
            </div>

            <button
              type="submit"
              disabled={guardandoColiseoGoogle}
              className="w-full py-3.5 bg-[#10243e] hover:bg-[#18365d] disabled:bg-zinc-400 text-white font-black text-xs uppercase tracking-widest rounded-lg transition shadow-lg shadow-[#10243e]/30 flex items-center justify-center gap-2 cursor-pointer disabled:cursor-not-allowed"
            >
              {guardandoColiseoGoogle ? (
                <>
                  <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                  <span>CREANDO COLISEO...</span>
                </>
              ) : (
                <span>CREAR COLISEO E INGRESAR</span>
              )}
            </button>

            <button
              type="button"
              onClick={() => void manejarCambiarCuentaGoogle()}
              disabled={guardandoColiseoGoogle}
              className="w-full py-2 text-xs font-semibold text-zinc-500 hover:text-zinc-800 transition cursor-pointer"
            >
              Usar otra cuenta
            </button>
          </form>
        ) : pestana === "ingresar" ? (
          <>
            {/* Acceso nativo de Clerk (refleja todos los proveedores y métodos configurados en Clerk) */}
            <div className="space-y-3 mb-4">
              {clerkHabilitado ? (
                estaAutenticadoClerk ? (
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200 space-y-2 text-center">
                    <p className="text-xs font-semibold text-zinc-700">
                      Sesión activa detectada
                      {usuarioClerk?.correo ? ` (${usuarioClerk.correo})` : ""}.
                    </p>
                    <div className="flex items-center justify-center gap-2">
                      <button
                        type="button"
                        onClick={() => void sincronizarSesionClerkAhora()}
                        disabled={sincronizandoClerk}
                        className="px-3.5 py-2 rounded-lg bg-[#10243e] hover:bg-[#18365d] text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
                      >
                        Continuar
                      </button>
                      <button
                        type="button"
                        onClick={() => void manejarCambiarCuentaGoogle()}
                        disabled={sincronizandoClerk}
                        className="px-3 py-2 rounded-lg border border-zinc-300 text-zinc-700 hover:bg-zinc-100 text-xs font-semibold transition cursor-pointer"
                      >
                        Usar otra cuenta
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="w-full">
                    <SignIn
                      routing="hash"
                      fallbackRedirectUrl="/sso-callback?completado=1"
                      forceRedirectUrl="/sso-callback?completado=1"
                      appearance={APARIENCIA_AUTENTICACION}
                    />
                  </div>
                )
              ) : (
                <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 text-center">
                  Configura <code>NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> para habilitar el acceso con Clerk.
                </div>
              )}

              <div className="flex items-center gap-3 pt-1">
                <span className="h-px flex-1 bg-zinc-200" />
                <span className="text-[11px] font-semibold text-zinc-400 uppercase tracking-wider">
                  O ingresa con tu cuenta del coliseo
                </span>
                <span className="h-px flex-1 bg-zinc-200" />
              </div>
            </div>

            {/* Acceso rápido guardado en este dispositivo (1 clic) */}
            {accesosGuardados.length > 0 && !mostrarFormularioManual && (
              <div className="mb-4 space-y-2.5 rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-[11px] font-black uppercase tracking-wider text-emerald-800">
                    Acceso rápido guardado
                  </span>
                  <button
                    type="button"
                    onClick={() => setMostrarFormularioManual(true)}
                    className="text-[11px] font-bold text-[#10243e] hover:underline cursor-pointer"
                  >
                    Usar otra cuenta
                  </button>
                </div>

                <div className="space-y-2">
                  {accesosGuardados.map((perfil) => {
                    const cargandoEste =
                      cargandoAccesoClave === perfil.claveCuenta;
                    return (
                      <div
                        key={perfil.claveCuenta}
                        className="rounded-xl border border-zinc-200 bg-white p-3 space-y-2.5 shadow-sm"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <div className="min-w-0">
                            <p className="text-sm font-black text-zinc-900 truncate">
                              {perfil.nombreCompleto}
                            </p>
                            <p className="text-[11px] text-zinc-600 truncate">
                              @{perfil.nombreUsuario} ·{" "}
                              <strong className="text-[#10243e]">
                                {perfil.rolEtiqueta}
                              </strong>
                              {perfil.codigoColiseo
                                ? ` · ${perfil.codigoColiseo}`
                                : ""}
                            </p>
                          </div>
                          <button
                            type="button"
                            onClick={() =>
                              void manejarOlvidarAccesoRapido(perfil)
                            }
                            disabled={cargandoEste}
                            className="text-[11px] font-semibold text-zinc-500 hover:text-red-600 transition shrink-0 cursor-pointer"
                            title="Quitar acceso rápido de este dispositivo"
                          >
                            Olvidar
                          </button>
                        </div>
                        <button
                          type="button"
                          onClick={() => void manejarIniciarAccesoRapido(perfil)}
                          disabled={cargando || Boolean(cargandoAccesoClave)}
                          className="w-full py-2.5 rounded-xl bg-[#10243e] hover:bg-[#19355a] disabled:opacity-60 text-white text-xs font-black uppercase tracking-wider transition cursor-pointer"
                        >
                          {cargandoEste
                            ? "Iniciando sesión..."
                            : "Iniciar sesión"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Aviso de intentos restantes */}
            {intentosFallidos > 0 && !estaBloqueado && (
              <div className="mb-3 px-3 py-2 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-700 text-center">
                {LIMITE_INTENTOS - intentosFallidos} intento
                {LIMITE_INTENTOS - intentosFallidos !== 1 ? "s" : ""} restante
                {LIMITE_INTENTOS - intentosFallidos !== 1 ? "s" : ""} antes del
                bloqueo temporal.
              </div>
            )}

            {/* Formulario tradicional */}
            <form onSubmit={manejarEnvio} className="space-y-3.5" noValidate>
              {/* Campo código de coliseo (opcional para multi-coliseo) */}
              <div>
                <label
                  htmlFor="campo-codigo-coliseo"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Código del coliseo (opcional)
                </label>
                <div className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-slate-500 transition focus-within:ring-2 focus-within:ring-[#10243e]/20">
                  <div className="flex w-10 shrink-0 items-center justify-center">
                    <IconoEscudo className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <input
                    id="campo-codigo-coliseo"
                    type="text"
                    value={codigoColiseo}
                    onChange={(e) => {
                      setCodigoColiseo(e.target.value.toUpperCase());
                      limpiarMensajes();
                    }}
                    placeholder="COL-PRINCIPAL"
                    disabled={estaBloqueado || cargando}
                    className="w-full bg-transparent py-2.5 pr-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:opacity-60 uppercase"
                  />
                </div>
              </div>

              {/* Campo usuario */}
              <div>
                <label
                  htmlFor="campo-usuario"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Usuario
                </label>
                <div className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-slate-500 transition focus-within:ring-2 focus-within:ring-[#10243e]/20">
                  <div className="flex w-10 shrink-0 items-center justify-center">
                    <IconoUsuario className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <input
                    id="campo-usuario"
                    type="text"
                    autoComplete="username"
                    value={nombreUsuario}
                    onChange={(e) => {
                      setNombreUsuario(e.target.value);
                      limpiarMensajes();
                    }}
                    placeholder="Usuario"
                    disabled={estaBloqueado || cargando}
                    className="w-full bg-transparent py-2.5 pr-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:opacity-60"
                  />
                </div>
              </div>

              {/* Campo contraseña */}
              <div>
                <label
                  htmlFor="campo-clave"
                  className="mb-1.5 block text-xs font-semibold text-slate-700"
                >
                  Contraseña
                </label>
                <div className="flex items-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-slate-500 transition focus-within:ring-2 focus-within:ring-[#10243e]/20">
                  <div className="flex w-10 shrink-0 items-center justify-center">
                    <IconoCandado className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <input
                    id="campo-clave"
                    type={mostrarClave ? "text" : "password"}
                    autoComplete="current-password"
                    value={clave}
                    onChange={(e) => {
                      setClave(e.target.value);
                      limpiarMensajes();
                    }}
                    placeholder="Contraseña"
                    disabled={estaBloqueado || cargando}
                    className="w-full bg-transparent py-2.5 pr-3 text-sm font-medium text-slate-900 placeholder:text-slate-400 focus:outline-none disabled:opacity-60"
                  />
                  <button
                    type="button"
                    onClick={() => setMostrarClave(!mostrarClave)}
                    className="flex h-10 w-10 shrink-0 items-center justify-center text-slate-500 transition hover:text-slate-800"
                    tabIndex={-1}
                    aria-label={
                      mostrarClave ? "Ocultar contraseña" : "Ver contraseña"
                    }
                  >
                    {mostrarClave ? (
                      <IconoOjoCerrado className="w-4 h-4" />
                    ) : (
                      <IconoOjo className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>

              {/* Opciones de sesión y recuperación */}
              <div className="flex items-center justify-between flex-wrap gap-2 text-xs pt-1 text-zinc-500">
                <label
                  htmlFor="campo-recordar"
                  className="flex items-center gap-2 cursor-pointer select-none hover:text-zinc-800"
                >
                  <input
                    id="campo-recordar"
                    type="checkbox"
                    checked={recordarSesion}
                    onChange={(e) => setRecordarSesion(e.target.checked)}
                    className="w-4 h-4 rounded text-[#10243e] focus:ring-0 cursor-pointer"
                  />
                  <span>Recordar sesión</span>
                </label>

                <div className="flex items-center gap-3">
                  <button
                    type="button"
                    onClick={() => {
                      limpiarMensajes();
                      setRecCodigoColiseo(codigoColiseo);
                      setRecUsuario(nombreUsuario);
                      setMostrarRecuperacion((prev) => !prev);
                    }}
                    className="text-zinc-500 hover:text-[#10243e] font-semibold transition cursor-pointer"
                  >
                    {mostrarRecuperacion
                      ? "Volver al ingreso"
                      : "Recuperar contraseña"}
                  </button>

                  {/* Los accesos rápidos se deben eliminar al pasar a producción. */}
                </div>
              </div>

              {/* Botón principal */}
              <button
                type="submit"
                disabled={cargando || estaBloqueado}
                className="mt-1 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#10243e] py-3 text-sm font-bold uppercase tracking-wide text-white shadow-lg shadow-[#10243e]/20 transition hover:bg-[#18365d] active:bg-[#0a182b] disabled:cursor-not-allowed disabled:bg-zinc-400"
              >
                {cargando ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>VERIFICANDO...</span>
                  </>
                ) : (
                  <span>{textoBoton}</span>
                )}
              </button>
            </form>

            {mostrarRecuperacion && (
              <form
                onSubmit={manejarRecuperarClave}
                className="mt-4 p-4 bg-zinc-50 border border-zinc-200 rounded-xl space-y-2.5"
              >
                <p className="text-xs font-bold text-zinc-900">
                  Restablecer contraseña con código de recuperación
                </p>
                <input
                  type="text"
                  required
                  value={recCodigoColiseo}
                  onChange={(e) =>
                    setRecCodigoColiseo(e.target.value.toUpperCase())
                  }
                  placeholder="Código de coliseo (ej. COL-XXXXX)"
                  className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-300 text-xs text-zinc-900 uppercase"
                />
                <input
                  type="text"
                  required
                  value={recUsuario}
                  onChange={(e) => setRecUsuario(e.target.value)}
                  placeholder="Usuario"
                  className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-300 text-xs text-zinc-900"
                />
                <input
                  type="text"
                  required
                  value={recCodigo}
                  onChange={(e) => setRecCodigo(e.target.value.toUpperCase())}
                  placeholder="Código de recuperación (REC-XXXX-XXXX)"
                  className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-300 text-xs text-zinc-900 uppercase"
                />
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={recNuevaClave}
                    onChange={(e) => setRecNuevaClave(e.target.value)}
                    placeholder="Nueva contraseña"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-300 text-xs text-zinc-900"
                  />
                  <input
                    type="password"
                    required
                    minLength={6}
                    value={recConfirmarClave}
                    onChange={(e) => setRecConfirmarClave(e.target.value)}
                    placeholder="Confirmar contraseña"
                    className="w-full px-3 py-2 rounded-lg bg-white border border-zinc-300 text-xs text-zinc-900"
                  />
                </div>
                <button
                  type="submit"
                  disabled={procesandoRecuperacion}
                  className="w-full py-2.5 bg-[#10243e] hover:bg-[#18365d] disabled:bg-zinc-400 text-white font-bold text-xs uppercase tracking-wider rounded-lg transition cursor-pointer"
                >
                  {procesandoRecuperacion
                    ? "Restableciendo..."
                    : "Confirmar nueva contraseña"}
                </button>
              </form>
            )}

          </>
        ) : (
          /* PESTAÑA CREAR CUENTA */
          <div className="space-y-4">
            {clerkHabilitado ? (
              estaAutenticadoClerk ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-2.5 text-center">
                  <p className="text-xs font-semibold text-zinc-700">
                    Ya tienes una sesión activa
                    {usuarioClerk?.correo ? ` (${usuarioClerk.correo})` : ""}.
                  </p>
                  <div className="flex items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void sincronizarSesionClerkAhora()}
                      disabled={sincronizandoClerk}
                      className="px-3.5 py-2 rounded-lg bg-[#10243e] hover:bg-[#18365d] text-white text-xs font-bold transition cursor-pointer disabled:opacity-60"
                    >
                      Continuar con mi cuenta
                    </button>
                    <button
                      type="button"
                      onClick={() => void manejarCambiarCuentaGoogle()}
                      disabled={sincronizandoClerk}
                      className="px-3 py-2 rounded-lg border border-zinc-300 text-zinc-700 hover:bg-zinc-100 text-xs font-semibold transition cursor-pointer"
                    >
                      Usar otra cuenta
                    </button>
                  </div>
                </div>
              ) : (
                <div className="space-y-4">
                  <div className="space-y-1 text-center">
                    <h2 className="text-lg font-bold text-slate-900">
                      Crea tu cuenta
                    </h2>
                    <p className="text-sm text-slate-600">
                      Regístrate para administrar tu coliseo.
                    </p>
                  </div>
                  <SignUp
                    routing="hash"
                    fallbackRedirectUrl="/sso-callback?completado=1"
                    forceRedirectUrl="/sso-callback?completado=1"
                    appearance={APARIENCIA_AUTENTICACION}
                  />
                </div>
              )
            ) : (
              <div className="p-3 rounded-xl bg-amber-50 border border-amber-200 text-xs text-amber-800 text-center">
                Configura <code>NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY</code> para habilitar el registro con Clerk.
              </div>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
