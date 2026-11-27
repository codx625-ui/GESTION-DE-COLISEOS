"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { SignUp } from "@clerk/nextjs";
import {
  IconoUsuario,
  IconoCandado,
  IconoOjo,
  IconoOjoCerrado,
  IconoAlerta,
  IconoEscudo,
} from "@/componentes/comunes/Iconos";
import { EscudoMarcaColiseo } from "@/componentes/comunes/EscudoMarcaColiseo";
import {
  obtenerRutaPorRol,
  useAutenticacion,
} from "@/contexto/AutenticacionContexto";
import {
  ProveedorOAuthClerk,
  useClerkGallera,
} from "@/contexto/ProveedorClerkOpcional";
import {
  REGEX_CELULAR_PERU,
  normalizarEntradaCelularPeru,
} from "@/servicios/utilidadesTorneo";
import { apiGallera, ErrorApi } from "@/servicios/apiServicio";
import type { OpcionColiseoAcceso } from "@/types/gallera";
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

type VistaFormulario = "ingresar" | "crear" | "recuperacion" | "codigo_clerk";
type ModoRecuperacion = "correo" | "codigo_respaldo";

interface DatosRegistroGooglePendiente {
  correo: string | null;
  nombre: string;
  fotoUrl: string | null;
}

const REGEX_RUC = /^\d{11}$/;
const REGEX_CELULAR = REGEX_CELULAR_PERU;

// Apariencia plana e integrada para el flujo combinado (ingreso + registro en un solo lugar)
const APARIENCIA_AUTENTICACION = {
  variables: {
    colorPrimary: "#0c161c",
    colorBackground: "#ffffff",
    colorText: "#0c161c",
    colorTextSecondary: "#64748b",
    colorNeutral: "#0c161c",
    colorInputBackground: "#ffffff",
    colorInputText: "#0f172a",
    colorDanger: "#dc2626",
    borderRadius: "10px",
    fontFamily: "var(--fuente-inter), Inter, system-ui, sans-serif",
    fontFamilyButtons: "var(--fuente-inter), Inter, system-ui, sans-serif",
  },
  elements: {
    rootBox: "w-full max-w-full",
    cardBox: "w-full max-w-full shadow-none border-0 rounded-none bg-transparent",
    card: "w-full shadow-none border-0 bg-transparent p-0 gap-4",
    header: "text-left space-y-1 p-0",
    headerTitle: "text-[22px] font-bold tracking-tight text-[#0c161c]",
    headerSubtitle: "text-[13.5px] text-slate-500 leading-relaxed",
    socialButtons: "gap-2.5",
    socialButtonsBlockButton:
      "h-11 rounded-[10px] border border-slate-300 bg-white text-slate-800 text-[13.5px] font-semibold shadow-none hover:bg-slate-50 hover:border-slate-400 transition",
    socialButtonsIconButton:
      "h-11 rounded-[10px] border border-slate-300 bg-white shadow-none hover:bg-slate-50 hover:border-slate-400 transition",
    dividerRow: "my-0.5",
    dividerLine: "bg-slate-200",
    dividerText: "text-[11px] font-semibold uppercase tracking-wider text-slate-400",
    form: "gap-4",
    formFieldRow: "gap-3",
    formFieldLabel: "text-[13px] font-semibold text-slate-700",
    formFieldAction: "text-xs font-semibold text-[#1b5a87] hover:text-[#0c161c]",
    formFieldInput:
      "h-11 rounded-[10px] border border-slate-300 bg-white px-3.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-[#0c161c] shadow-none",
    formButtonPrimary:
      "h-11 rounded-[10px] bg-[#0c161c] hover:bg-[#172a36] text-sm font-semibold text-white shadow-none transition normal-case",
    footer: "bg-transparent border-0 shadow-none pt-3",
    footerAction: "p-0 justify-center bg-transparent",
    footerActionText: "text-[13px] text-slate-500",
    footerActionLink: "text-[13px] font-bold text-[#0c161c] hover:text-[#1b5a87] hover:underline",
  },
};

const LIMITE_INTENTOS = 3;
const SEGUNDOS_BLOQUEO = 15;

export function TarjetaInicioSesion({
  rutaRedireccion,
}: TarjetaInicioSesionPropiedades) {
  const router = useRouter();
  const parametrosBusqueda = useSearchParams();
  const modoUrl = parametrosBusqueda.get("modo");
  const coliseoUrlParam = parametrosBusqueda.get("coliseo");
  const usuarioUrlParam = parametrosBusqueda.get("usuario");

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
    iniciarConProveedorOAuth,
    iniciarConCorreoYClaveClerk,
    verificarCodigoIngresoClerk,
    enviarCodigoRecuperacionClerk,
    confirmarRecuperacionClaveClerk,
    obtenerTokenClerk,
    cerrarSesionClerk,
  } = useClerkGallera();

  const [vistaManual, setVistaManual] = useState<VistaFormulario | null>(null);

  const vistaPorUrl: VistaFormulario =
    modoUrl === "crear" && clerkHabilitado ? "crear" : "ingresar";

  const vista: VistaFormulario = vistaManual ?? vistaPorUrl;

  // Estados del formulario único de ingreso (correo, usuario, DNI o celular + contraseña)
  const codigoColiseoUrl = coliseoUrlParam?.trim().toUpperCase() || undefined;
  const [identificadorAcceso, setIdentificadorAcceso] = useState(
    () => usuarioUrlParam?.trim() ?? ""
  );
  const [clave, setClave] = useState("");
  const [mostrarClave, setMostrarClave] = useState(false);
  const [recordarSesion, setRecordarSesion] = useState(false);
  const [procesandoIngreso, setProcesandoIngreso] = useState(false);
  const [cargandoProveedorOAuth, setCargandoProveedorOAuth] =
    useState<ProveedorOAuthClerk | null>(null);
  const [coliseosParaElegir, setColiseosParaElegir] = useState<
    OpcionColiseoAcceso[] | null
  >(null);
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
  const [ocultarAccesosRapidos, setOcultarAccesosRapidos] = useState(false);
  const [cargandoAccesoClave, setCargandoAccesoClave] = useState<string | null>(
    null
  );

  // Verificación de código enviado por correo cuando Clerk lo requiere en un equipo nuevo
  const [correoVerificacionClerk, setCorreoVerificacionClerk] = useState("");
  const [codigoVerificacionClerk, setCodigoVerificacionClerk] = useState("");
  const [procesandoCodigoClerk, setProcesandoCodigoClerk] = useState(false);

  // Recuperación unificada de contraseña (por correo en Clerk o código de respaldo en coliseo)
  const [modoRecuperacion, setModoRecuperacion] =
    useState<ModoRecuperacion>("correo");
  const [pasoRecuperacionCorreo, setPasoRecuperacionCorreo] = useState<
    "solicitar" | "confirmar"
  >("solicitar");
  const [recCorreo, setRecCorreo] = useState("");
  const [recCodigoCorreo, setRecCodigoCorreo] = useState("");
  const [recUsuario, setRecUsuario] = useState("");
  const [recCodigo, setRecCodigo] = useState("");
  const [recNuevaClave, setRecNuevaClave] = useState("");
  const [recConfirmarClave, setRecConfirmarClave] = useState("");
  const [procesandoRecuperacion, setProcesandoRecuperacion] = useState(false);

  // Control de bloqueo por intentos fallidos
  const [intentosFallidos, setIntentosFallidos] = useState(0);
  const [segundosRestantes, setSegundosRestantes] = useState(0);

  // Estados de Clerk y respaldo de datos de nuevo coliseo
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
  const sincronizacionEnCursoRef = useRef(false);

  // Sincroniza el cambio de modo cuando se navega entre /login y /login?modo=crear
  useEffect(() => {
    let cancelado = false;
    Promise.resolve().then(() => {
      if (cancelado) return;
      setVistaManual(null);
      if (usuarioUrlParam) {
        setIdentificadorAcceso(usuarioUrlParam.trim());
      }
      try {
        const guardados = obtenerAccesosRapidosGuardados();
        setAccesosGuardados(guardados);
      } catch {
        // Ignorar errores de almacenamiento
      }
    });
    return () => {
      cancelado = true;
    };
  }, [modoUrl, coliseoUrlParam, usuarioUrlParam]);

  // Precargar rutas destino para transición inmediata al autenticarse
  useEffect(() => {
    router.prefetch("/propietario");
    router.prefetch("/equipo");
    router.prefetch("/panel");
  }, [router]);

  const sincronizarSesionClerkAhora = useCallback(
    async (tokenClerkDirecto?: string | null) => {
      if (sincronizacionEnCursoRef.current) {
        return false;
      }
      sincronizacionEnCursoRef.current = true;
      sincronizacionIntentadaRef.current =
        usuarioClerk?.id || "sesion-clerk-activa";
      setSincronizandoClerk(true);
      setErrorLocal(null);
      setAvisoInformativo(null);

      try {
        const tokenClerk = tokenClerkDirecto || (await obtenerTokenClerk());
        if (!tokenClerk) {
          setErrorLocal(
            "No se pudo obtener el token de sesión. Inténtalo nuevamente."
          );
          return false;
        }

        const respuesta = await apiGallera.sincronizarConClerk({
          tokenClerk,
          codigoColiseo: codigoColiseoUrl,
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
            : "No se pudo validar tu cuenta con el servidor.";
        setErrorLocal(mensaje);
        return false;
      } finally {
        sincronizacionEnCursoRef.current = false;
        setSincronizandoClerk(false);
      }
    },
    [
      aplicarSesion,
      codigoColiseoUrl,
      obtenerTokenClerk,
      recordarSesion,
      router,
      rutaRedireccion,
      usuarioClerk,
    ]
  );

  // Sincronización automática inmediata cuando Clerk ya tiene sesión activa
  useEffect(() => {
    const vieneDeSesionExpirada =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("expirada") === "1";

    if (!estaAutenticadoClerk) {
      sincronizacionIntentadaRef.current = null;
      return;
    }

    if (
      vieneDeSesionExpirada ||
      !clerkHabilitado ||
      !clerkCargado ||
      sesion ||
      sincronizacionEnCursoRef.current ||
      sincronizacionIntentadaRef.current
    ) {
      return;
    }

    const claveIntento = usuarioClerk?.id || "sesion-clerk-activa";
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
    if (segundosRestantes <= 0) return;
    const temporizador = setTimeout(() => {
      setSegundosRestantes((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => clearTimeout(temporizador);
  }, [segundosRestantes]);

  const estaBloqueado = segundosRestantes > 0;

  const registrarIntentoFallido = useCallback(() => {
    setIntentosFallidos((prev) => {
      const nuevosIntentos = prev + 1;
      if (nuevosIntentos >= LIMITE_INTENTOS) {
        setSegundosRestantes(SEGUNDOS_BLOQUEO);
        return 0;
      }
      return nuevosIntentos;
    });
  }, []);

  const limpiarMensajes = () => {
    setErrorLocal(null);
    setAlertaSuspension(null);
    setAvisoInformativo(null);
  };

  const manejarCambiarCuentaExterna = async () => {
    limpiarMensajes();
    sincronizacionEnCursoRef.current = false;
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
        "El nombre completo del propietario debe tener entre 3 y 120 caracteres."
      );
      return;
    }

    setGuardandoColiseoGoogle(true);
    try {
      const tokenClerk = await obtenerTokenClerk();
      if (!tokenClerk) {
        setErrorLocal("La sesión temporal expiró. Vuelve a iniciar el acceso.");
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

  const ejecutarIngresoUnificado = async (codigoSeleccionado?: string) => {
    if (estaBloqueado || procesandoIngreso) return;

    const identificadorLimpio = identificadorAcceso.trim();
    if (!identificadorLimpio) {
      setErrorLocal(
        "Ingresa tu correo electrónico, usuario, DNI o celular."
      );
      return;
    }
    if (!clave) {
      setErrorLocal("Ingresa tu contraseña.");
      return;
    }

    limpiarMensajes();
    setProcesandoIngreso(true);

    try {
      let falloPorCredenciales = false;

      // Paso A: Validación directa contra PostgreSQL (dueños, plataforma y personal)
      try {
        const resultado = await iniciarSesion(
          identificadorLimpio,
          clave,
          recordarSesion,
          codigoSeleccionado ?? codigoColiseoUrl
        );
        setIntentosFallidos(0);
        setSegundosRestantes(0);
        setColiseosParaElegir(null);
        const rutaDestino = rutaRedireccion || obtenerRutaPorRol(resultado.rol);
        router.replace(rutaDestino);
        return;
      } catch (err: unknown) {
        if (
          err instanceof ErrorApi &&
          err.requiereSeleccionColiseo &&
          err.coliseosDisponibles &&
          err.coliseosDisponibles.length > 0
        ) {
          setColiseosParaElegir(err.coliseosDisponibles);
          return;
        }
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
        if (err instanceof ErrorApi && err.estadoHttp === 401) {
          falloPorCredenciales = true;
        } else {
          const mensaje =
            err instanceof Error
              ? err.message
              : "No se pudo validar tu acceso en este momento.";
          setErrorLocal(mensaje);
          return;
        }
      }

      // Paso B: Respaldo transparente en Clerk para cuentas externas creadas por correo
      if (
        falloPorCredenciales &&
        clerkHabilitado &&
        identificadorLimpio.includes("@") &&
        !codigoSeleccionado
      ) {
        const resClerk = await iniciarConCorreoYClaveClerk(
          identificadorLimpio,
          clave
        );
        if (resClerk.estado === "completado") {
          setIntentosFallidos(0);
          setSegundosRestantes(0);
          await sincronizarSesionClerkAhora(resClerk.tokenClerk);
          return;
        }
        if (resClerk.estado === "requiere_codigo_correo") {
          setCorreoVerificacionClerk(
            resClerk.correoDestino ?? identificadorLimpio
          );
          setCodigoVerificacionClerk("");
          setVistaManual("codigo_clerk");
          setAvisoInformativo(
            "Ingresa el código de 6 dígitos enviado a tu correo electrónico."
          );
          return;
        }
        if (
          resClerk.codigo === "form_password_compromised__sign_in" ||
          resClerk.codigo === "form_password_pwned" ||
          resClerk.codigo === "too_many_requests"
        ) {
          setErrorLocal(resClerk.mensaje);
          return;
        }
      }

      setErrorLocal(
        "Correo, usuario o contraseña incorrectos. Verifica tus datos de acceso."
      );
      registrarIntentoFallido();
    } finally {
      setProcesandoIngreso(false);
    }
  };

  const manejarEnvioUnificado = async (e: React.FormEvent) => {
    e.preventDefault();
    await ejecutarIngresoUnificado();
  };

  const manejarIngresoSocial = async (proveedor: ProveedorOAuthClerk) => {
    if (estaBloqueado || procesandoIngreso || cargandoProveedorOAuth) return;
    limpiarMensajes();
    setCargandoProveedorOAuth(proveedor);
    try {
      await iniciarConProveedorOAuth(proveedor, "ingreso");
    } catch (err: unknown) {
      setErrorLocal(
        err instanceof Error
          ? err.message
          : "No se pudo abrir el inicio de sesión externo."
      );
      setCargandoProveedorOAuth(null);
    }
  };

  const manejarVerificarCodigoClerk = async (e: React.FormEvent) => {
    e.preventDefault();
    if (procesandoCodigoClerk) return;
    const codigoLimpio = codigoVerificacionClerk.trim();
    if (codigoLimpio.length < 4) {
      setErrorLocal("Ingresa el código de verificación enviado a tu correo.");
      return;
    }

    limpiarMensajes();
    setProcesandoCodigoClerk(true);
    try {
      const resultado = await verificarCodigoIngresoClerk(codigoLimpio);
      if (resultado.estado === "completado") {
        setIntentosFallidos(0);
        setSegundosRestantes(0);
        await sincronizarSesionClerkAhora(resultado.tokenClerk);
        return;
      }
      if (resultado.estado === "error") {
        setErrorLocal(resultado.mensaje);
      } else {
        setErrorLocal("Aún falta completar la verificación.");
      }
    } finally {
      setProcesandoCodigoClerk(false);
    }
  };

  const manejarIniciarAccesoRapido = async (perfil: AccesoRapidoGuardado) => {
    if (cargando || procesandoIngreso || cargandoAccesoClave) return;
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
        setOcultarAccesosRapidos(true);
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
      setOcultarAccesosRapidos(true);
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

  const manejarSolicitarCodigoRecuperacionCorreo = async (
    e: React.FormEvent
  ) => {
    e.preventDefault();
    limpiarMensajes();

    const correoLimpio = recCorreo.trim().toLowerCase();
    if (!correoLimpio || !correoLimpio.includes("@")) {
      setErrorLocal("Ingresa un correo electrónico válido.");
      return;
    }

    setProcesandoRecuperacion(true);
    try {
      const resp = await enviarCodigoRecuperacionClerk(correoLimpio);
      if (!resp.exito) {
        setErrorLocal(resp.mensaje);
        return;
      }
      setPasoRecuperacionCorreo("confirmar");
      setRecCodigoCorreo("");
      setRecNuevaClave("");
      setRecConfirmarClave("");
      setAvisoInformativo(resp.mensaje);
    } finally {
      setProcesandoRecuperacion(false);
    }
  };

  const manejarConfirmarRecuperacionCorreo = async (e: React.FormEvent) => {
    e.preventDefault();
    limpiarMensajes();

    if (!recCodigoCorreo.trim()) {
      setErrorLocal("Ingresa el código de verificación enviado a tu correo.");
      return;
    }
    if (recNuevaClave.length < 15) {
      setErrorLocal("La nueva contraseña debe tener al menos 15 caracteres.");
      return;
    }
    if (recNuevaClave !== recConfirmarClave) {
      setErrorLocal("Las contraseñas nuevas no coinciden.");
      return;
    }

    setProcesandoRecuperacion(true);
    try {
      const res = await confirmarRecuperacionClaveClerk(
        recCodigoCorreo,
        recNuevaClave
      );
      if (res.estado === "completado") {
        setClave("");
        await sincronizarSesionClerkAhora(res.tokenClerk);
        return;
      }
      if (res.estado === "error") {
        setErrorLocal(res.mensaje);
      }
    } finally {
      setProcesandoRecuperacion(false);
    }
  };

  const manejarRecuperarClave = async (e: React.FormEvent) => {
    e.preventDefault();
    limpiarMensajes();

    if (!recUsuario.trim() || !recCodigo.trim()) {
      setErrorLocal("Completa tu usuario y el código de recuperación.");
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
        codigoColiseo: codigoColiseoUrl,
        nombreUsuario: recUsuario.trim(),
        codigoRecuperacion: recCodigo.trim().toUpperCase(),
        nuevaClave: recNuevaClave,
      });
      setIdentificadorAcceso(recUsuario.trim());
      setClave("");
      setRecCodigo("");
      setRecNuevaClave("");
      setRecConfirmarClave("");
      setVistaManual("ingresar");
      setAvisoInformativo(
        resp.mensaje ||
          "Contraseña restablecida correctamente. Ya puedes ingresar."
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

  const estaEnviandoIngreso =
    procesandoIngreso || cargando || sincronizandoClerk;

  const textoBotonIngreso = estaBloqueado
    ? `Espera ${segundosRestantes}s`
    : estaEnviandoIngreso
      ? "Verificando..."
      : "Iniciar sesión";

  const mostrarTarjetasRapidas =
    !datosGooglePendiente &&
    !coliseosParaElegir &&
    accesosGuardados.length > 0 &&
    !ocultarAccesosRapidos;

  return (
    <div className="distribucion-acceso">
      {/* Panel editorial izquierdo (escritorio) coherente con la portada COLISEO PRO */}
      <aside className="panel-marca-acceso" aria-label="Información de COLISEO PRO">
        <div className="panel-marca-superior">
          <Link
            href="/"
            className="marca-panel-enlace"
            aria-label="COLISEO PRO — Volver a la portada"
          >
            <span className="marca-acceso-emblema" aria-hidden="true">
              <EscudoMarcaColiseo className="w-10 h-10" />
            </span>
            <span className="marca-acceso-textos">
              <span className="marca-panel-titulo">COLISEO PRO</span>
              <span className="marca-panel-subtitulo">Gestión Gallera Perú</span>
            </span>
          </Link>
        </div>

        <div className="panel-marca-cuerpo">
          <div className="space-y-3">
            <h1 className="panel-marca-titular">
              El control total de tu{" "}
              <span className="panel-marca-titular-acento">coliseo</span> en vivo.
            </h1>
            <p className="panel-marca-descripcion">
              Administra balanza, cotejo, consola de ruedo, pantalla TV y tesorería
              desde una sola plataforma pensada para cada puesto operativo.
            </p>
          </div>

          <ul className="lista-pilares-acceso">
            <li className="pilar-acceso-item">
              <span className="pilar-acceso-icono" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-[22px] h-[22px]"
                >
                  <path d="M12 3v17" />
                  <path d="M8 20h8" />
                  <path d="M5 7h14" />
                  <path
                    d="M5 7 2.75 13.2a2.4 2.4 0 0 0 4.5 0L5 7Z"
                    fill="currentColor"
                    fillOpacity="0.14"
                  />
                  <path
                    d="M19 7l-2.25 6.2a2.4 2.4 0 0 0 4.5 0L19 7Z"
                    fill="currentColor"
                    fillOpacity="0.14"
                  />
                  <circle cx="12" cy="7" r="1.25" fill="currentColor" />
                </svg>
              </span>
              <div>
                <p className="pilar-acceso-titulo">Balanza y cotejo inteligente</p>
                <p className="pilar-acceso-texto">
                  Pesaje rápido, control de tolerancias y emparejamiento sin errores.
                </p>
              </div>
            </li>

            <li className="pilar-acceso-item">
              <span className="pilar-acceso-icono" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-[22px] h-[22px]"
                >
                  <rect
                    x="2.5"
                    y="4"
                    width="19"
                    height="13"
                    rx="2.5"
                    fill="currentColor"
                    fillOpacity="0.12"
                  />
                  <path d="M8 20h8" />
                  <path d="M12 17v3" />
                  <path d="M9.5 8.5 14.5 10.5 9.5 12.5V8.5Z" fill="currentColor" />
                </svg>
              </span>
              <div>
                <p className="pilar-acceso-titulo">Consola de ruedo y pantalla TV</p>
                <p className="pilar-acceso-texto">
                  Cronómetro oficial, orden de peleas y resultados sincronizados al instante.
                </p>
              </div>
            </li>

            <li className="pilar-acceso-item">
              <span className="pilar-acceso-icono" aria-hidden="true">
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.65"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  className="w-[22px] h-[22px]"
                >
                  <path
                    d="M12 3 4.5 6.2v5.3c0 4.6 3.2 8.2 7.5 9.5 4.3-1.3 7.5-4.9 7.5-9.5V6.2L12 3Z"
                    fill="currentColor"
                    fillOpacity="0.12"
                  />
                  <path d="m9 12 2 2 4-4.2" />
                </svg>
              </span>
              <div>
                <p className="pilar-acceso-titulo">Tesorería y accesos por rol</p>
                <p className="pilar-acceso-texto">
                  Taquilla, apuestas, liquidación y auditoría separadas para cada puesto.
                </p>
              </div>
            </li>
          </ul>
        </div>
      </aside>

      {/* Panel derecho de acceso */}
      <section className="panel-formulario-acceso">
        <div className="barra-superior-formulario">
          <Link
            href="/"
            className="marca-acceso-enlace marca-acceso-movil"
            aria-label="COLISEO PRO — Volver a la portada"
          >
            <span className="marca-acceso-emblema" aria-hidden="true">
              <EscudoMarcaColiseo className="w-9 h-9" />
            </span>
            <span className="marca-acceso-textos">
              <span className="marca-acceso-titulo">COLISEO PRO</span>
              <span className="marca-acceso-subtitulo">Gestión Gallera Perú</span>
            </span>
          </Link>

          <Link href="/" className="enlace-volver-portada">
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.85"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="enlace-volver-icono"
              aria-hidden="true"
            >
              <path d="m15 18-6-6 6-6" />
            </svg>
            <span>Volver al inicio</span>
          </Link>
        </div>

        <div className="contenedor-acceso-unico">
          {/* Tarjeta única para iniciar sesión, registrarse o entrar como personal */}
          <div className="tarjeta-acceso">
          {/* Sincronización en curso */}
          {sincronizandoClerk && (
            <div className="mb-4 p-3.5 bg-slate-50 border border-slate-200 rounded-xl flex items-center gap-3 text-xs font-medium text-slate-700">
              <div className="w-4 h-4 shrink-0 border-2 border-[#0f1e2b] border-t-transparent rounded-full animate-spin" />
              <span>Conectando con tu coliseo...</span>
            </div>
          )}

          {/* Alerta de cuenta suspendida */}
          {alertaSuspension && (
            <div
              role="alert"
              className="mb-4 p-4 bg-red-50 border border-red-200 rounded-xl space-y-2.5 text-left"
            >
              <div className="flex items-center gap-2 text-red-800">
                <IconoAlerta className="w-4 h-4 text-red-600 shrink-0" />
                <strong className="text-xs font-bold uppercase tracking-wide">
                  Cuenta suspendida
                </strong>
              </div>
              <p className="text-xs text-red-700 leading-relaxed">
                {alertaSuspension.mensaje}
              </p>
              {alertaSuspension.motivo && (
                <p className="text-[11px] text-red-800 bg-red-100/70 border border-red-200 rounded-lg px-2.5 py-1.5">
                  <strong>Motivo:</strong> {alertaSuspension.motivo}
                </p>
              )}
              <div className="pt-1 flex flex-col gap-1.5">
                <span className="text-[11px] font-semibold text-slate-700">
                  WhatsApp de soporte: {alertaSuspension.whatsapp}
                </span>
                <a
                  href={`https://wa.me/${alertaSuspension.whatsapp.replace(/\D/g, "")}?text=${encodeURIComponent(
                    "Hola, mi cuenta en la plataforma fue suspendida y deseo regularizar mi acceso."
                  )}`}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center justify-center w-full py-2.5 px-3 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold transition"
                >
                  Comunicarse por WhatsApp
                </a>
              </div>
            </div>
          )}

          {/* Mensaje de error local */}
          {errorLocal && (
            <div
              role="alert"
              className="mb-4 p-3 bg-red-50 border border-red-200 rounded-xl flex items-start gap-2.5 text-xs text-red-700 leading-relaxed"
            >
              <IconoAlerta className="w-4 h-4 text-red-500 shrink-0 mt-0.5" />
              <span>{errorLocal}</span>
            </div>
          )}

          {/* Aviso informativo */}
          {avisoInformativo && (
            <div
              role="status"
              className="mb-4 p-3 bg-emerald-50 border border-emerald-200 rounded-xl text-xs text-emerald-800 leading-relaxed"
            >
              {avisoInformativo}
            </div>
          )}

          {/* Accesos rápidos guardados en este dispositivo (1 clic) */}
          {mostrarTarjetasRapidas && (
            <div className="mb-5 space-y-2.5 rounded-xl border border-slate-200 bg-slate-50/80 p-3.5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-600">
                  Acceso rápido en este equipo
                </span>
                <button
                  type="button"
                  onClick={() => setOcultarAccesosRapidos(true)}
                  className="text-[11px] font-semibold text-[#1b5a87] hover:text-[#0f1e2b] cursor-pointer"
                >
                  Ocultar
                </button>
              </div>

              <div className="space-y-2">
                {accesosGuardados.map((perfil) => {
                  const cargandoEste =
                    cargandoAccesoClave === perfil.claveCuenta;
                  return (
                    <div
                      key={perfil.claveCuenta}
                      className="rounded-xl border border-slate-200 bg-white p-3 flex items-center justify-between gap-3 shadow-2xs"
                    >
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {perfil.nombreCompleto}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          @{perfil.nombreUsuario} ·{" "}
                          <span className="font-semibold text-slate-700">
                            {perfil.rolEtiqueta}
                          </span>
                          {perfil.nombreEmpresa
                            ? ` · ${perfil.nombreEmpresa}`
                            : ""}
                        </p>
                      </div>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() =>
                            void manejarOlvidarAccesoRapido(perfil)
                          }
                          disabled={cargandoEste}
                          className="px-2 py-1.5 text-xs font-medium text-slate-400 hover:text-red-600 transition cursor-pointer"
                          title="Quitar acceso rápido de este dispositivo"
                        >
                          Quitar
                        </button>
                        <button
                          type="button"
                          onClick={() => void manejarIniciarAccesoRapido(perfil)}
                          disabled={cargando || Boolean(cargandoAccesoClave)}
                          className="px-3.5 py-2 rounded-lg bg-[#0f1e2b] hover:bg-[#183148] disabled:opacity-60 text-white text-xs font-semibold transition cursor-pointer"
                        >
                          {cargandoEste ? "Entrando..." : "Entrar"}
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* VISTA 1: Completar datos del coliseo (respaldo si el servidor los solicita) */}
          {datosGooglePendiente ? (
            <form onSubmit={manejarCompletarColiseoGoogle} className="space-y-3.5">
              <div className="flex items-center gap-3 pb-1">
                {datosGooglePendiente.fotoUrl && (
                  <Image
                    src={datosGooglePendiente.fotoUrl}
                    alt={datosGooglePendiente.nombre}
                    width={44}
                    height={44}
                    unoptimized
                    className="w-11 h-11 rounded-full object-cover border border-slate-200 shrink-0"
                  />
                )}
                <div className="min-w-0">
                  <span className="inline-block text-[11px] font-semibold text-emerald-700">
                    Cuenta verificada
                  </span>
                  <h2 className="text-lg font-bold text-slate-900 leading-tight">
                    Configura tu coliseo
                  </h2>
                  {datosGooglePendiente.correo && (
                    <p className="text-xs text-slate-500 truncate">
                      {datosGooglePendiente.correo}
                    </p>
                  )}
                </div>
              </div>

              <div>
                <label
                  htmlFor="google-coliseo-nombre"
                  className="block text-xs font-semibold text-slate-700 mb-1"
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
                  className="campo-acceso-nativo"
                />
              </div>

              <div>
                <label
                  htmlFor="google-duenio-nombre"
                  className="block text-xs font-semibold text-slate-700 mb-1"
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
                  placeholder="Nombre y apellidos"
                  disabled={guardandoColiseoGoogle}
                  className="campo-acceso-nativo"
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="google-coliseo-ciudad"
                    className="block text-xs font-semibold text-slate-700 mb-1"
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
                    className="campo-acceso-nativo"
                  />
                </div>
                <div>
                  <label
                    htmlFor="google-coliseo-celular"
                    className="block text-xs font-semibold text-slate-700 mb-1"
                  >
                    Celular (opcional)
                  </label>
                  <input
                    id="google-coliseo-celular"
                    type="tel"
                    inputMode="numeric"
                    maxLength={9}
                    pattern="9[0-9]{8}"
                    title="Celular peruano de 9 dígitos que inicie con 9"
                    value={celularColiseoNuevo}
                    onChange={(e) => {
                      const valor = e.target.value;
                      setCelularColiseoNuevo((prev) =>
                        normalizarEntradaCelularPeru(valor, prev)
                      );
                      limpiarMensajes();
                    }}
                    placeholder="999888777"
                    disabled={guardandoColiseoGoogle}
                    className="campo-acceso-nativo"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="google-coliseo-ruc"
                  className="block text-xs font-semibold text-slate-700 mb-1"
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
                  placeholder="20123456789"
                  disabled={guardandoColiseoGoogle}
                  className="campo-acceso-nativo"
                />
              </div>

              <button
                type="submit"
                disabled={guardandoColiseoGoogle}
                className="boton-acceso-primario"
              >
                {guardandoColiseoGoogle ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Creando coliseo...</span>
                  </>
                ) : (
                  <span>Crear coliseo e ingresar</span>
                )}
              </button>

              <button
                type="button"
                onClick={() => void manejarCambiarCuentaExterna()}
                disabled={guardandoColiseoGoogle}
                className="w-full py-2 text-xs font-semibold text-slate-500 hover:text-slate-800 transition cursor-pointer"
              >
                Usar otra cuenta
              </button>
            </form>
          ) : vista === "crear" && clerkHabilitado ? (
            /* VISTA 2: Registro de nueva cuenta */
            <div>
              {estaAutenticadoClerk ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-center">
                  <div className="space-y-1">
                    <h2 className="text-base font-bold text-slate-900">
                      Sesión lista para continuar
                    </h2>
                    {usuarioClerk?.correo && (
                      <p className="text-xs text-slate-600">
                        {usuarioClerk.correo}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void sincronizarSesionClerkAhora()}
                      disabled={sincronizandoClerk}
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#0f1e2b] hover:bg-[#183148] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-60"
                    >
                      Entrar a mi coliseo
                    </button>
                    <button
                      type="button"
                      onClick={() => void manejarCambiarCuentaExterna()}
                      disabled={sincronizandoClerk}
                      className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
                    >
                      Cambiar cuenta
                    </button>
                  </div>
                </div>
              ) : (
                <SignUp
                  routing="hash"
                  signInUrl="/login"
                  fallbackRedirectUrl="/sso-callback?completado=1"
                  forceRedirectUrl="/sso-callback?completado=1"
                  appearance={APARIENCIA_AUTENTICACION}
                />
              )}
            </div>
          ) : vista === "codigo_clerk" ? (
            /* VISTA 3: Verificación puntual por código enviado al correo (Clerk) */
            <form onSubmit={manejarVerificarCodigoClerk} className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-[22px] font-bold tracking-tight text-[#0c161c]">
                  Verifica tu correo
                </h2>
                <p className="text-[13.5px] text-slate-500 leading-relaxed">
                  Ingresa el código de 6 dígitos enviado a{" "}
                  <strong className="text-slate-700">
                    {correoVerificacionClerk}
                  </strong>
                  .
                </p>
              </div>

              <div>
                <label
                  htmlFor="campo-codigo-clerk"
                  className="mb-1.5 block text-[13px] font-semibold text-slate-700"
                >
                  Código de verificación
                </label>
                <input
                  id="campo-codigo-clerk"
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  required
                  value={codigoVerificacionClerk}
                  onChange={(e) => {
                    setCodigoVerificacionClerk(e.target.value);
                    limpiarMensajes();
                  }}
                  placeholder="Ej. 123456"
                  disabled={procesandoCodigoClerk || sincronizandoClerk}
                  className="campo-acceso-nativo tracking-widest text-center font-semibold"
                />
              </div>

              <button
                type="submit"
                disabled={procesandoCodigoClerk || sincronizandoClerk}
                className="boton-acceso-primario"
              >
                {procesandoCodigoClerk || sincronizandoClerk ? (
                  <>
                    <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    <span>Verificando...</span>
                  </>
                ) : (
                  <span>Verificar e ingresar</span>
                )}
              </button>

              <div className="pie-alternar-acceso">
                <button
                  type="button"
                  onClick={() => {
                    limpiarMensajes();
                    setCodigoVerificacionClerk("");
                    setVistaManual("ingresar");
                  }}
                  className="enlace-alternar-acceso"
                >
                  ← Volver a iniciar sesión
                </button>
              </div>
            </form>
          ) : vista === "recuperacion" ? (
            /* VISTA 4: Recuperación unificada (por correo electrónico o código de respaldo) */
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-[22px] font-bold tracking-tight text-[#0c161c]">
                  Restablecer contraseña
                </h2>
                <p className="text-[13.5px] text-slate-500 leading-relaxed">
                  Recupera el acceso a tu cuenta con tu correo o con tu código de respaldo.
                </p>
              </div>

              {clerkHabilitado && (
                <div
                  role="tablist"
                  aria-label="Método de recuperación"
                  className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={modoRecuperacion === "correo"}
                    onClick={() => {
                      limpiarMensajes();
                      setModoRecuperacion("correo");
                    }}
                    className={`rounded-lg py-2 px-3 text-xs font-semibold transition cursor-pointer ${
                      modoRecuperacion === "correo"
                        ? "bg-white text-[#0c161c] shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Por correo electrónico
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={modoRecuperacion === "codigo_respaldo"}
                    onClick={() => {
                      limpiarMensajes();
                      setModoRecuperacion("codigo_respaldo");
                    }}
                    className={`rounded-lg py-2 px-3 text-xs font-semibold transition cursor-pointer ${
                      modoRecuperacion === "codigo_respaldo"
                        ? "bg-white text-[#0c161c] shadow-2xs"
                        : "text-slate-600 hover:text-slate-900"
                    }`}
                  >
                    Con código de respaldo
                  </button>
                </div>
              )}

              {clerkHabilitado && modoRecuperacion === "correo" ? (
                pasoRecuperacionCorreo === "solicitar" ? (
                  <form
                    onSubmit={manejarSolicitarCodigoRecuperacionCorreo}
                    className="space-y-3.5"
                  >
                    <div>
                      <label
                        htmlFor="rec-correo-clerk"
                        className="block text-[13px] font-semibold text-slate-700 mb-1"
                      >
                        Correo electrónico
                      </label>
                      <input
                        id="rec-correo-clerk"
                        type="email"
                        required
                        autoComplete="email"
                        value={recCorreo}
                        onChange={(e) => {
                          setRecCorreo(e.target.value);
                          limpiarMensajes();
                        }}
                        placeholder="correo@ejemplo.com"
                        disabled={procesandoRecuperacion}
                        className="campo-acceso-nativo"
                      />
                    </div>

                    <button
                      type="submit"
                      disabled={procesandoRecuperacion}
                      className="boton-acceso-primario"
                    >
                      {procesandoRecuperacion
                        ? "Enviando código..."
                        : "Enviar código de recuperación"}
                    </button>
                  </form>
                ) : (
                  <form
                    onSubmit={manejarConfirmarRecuperacionCorreo}
                    className="space-y-3.5"
                  >
                    <div>
                      <label
                        htmlFor="rec-codigo-correo"
                        className="block text-[13px] font-semibold text-slate-700 mb-1"
                      >
                        Código enviado a {recCorreo}
                      </label>
                      <input
                        id="rec-codigo-correo"
                        type="text"
                        inputMode="numeric"
                        autoComplete="one-time-code"
                        required
                        value={recCodigoCorreo}
                        onChange={(e) => {
                          setRecCodigoCorreo(e.target.value);
                          limpiarMensajes();
                        }}
                        placeholder="Ej. 123456"
                        disabled={procesandoRecuperacion}
                        className="campo-acceso-nativo"
                      />
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div>
                        <label
                          htmlFor="rec-nueva-clave-correo"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Nueva contraseña
                        </label>
                        <input
                          id="rec-nueva-clave-correo"
                          type="password"
                          required
                          minLength={15}
                          value={recNuevaClave}
                          onChange={(e) => {
                            setRecNuevaClave(e.target.value);
                            limpiarMensajes();
                          }}
                          placeholder="Mínimo 15 caracteres"
                          disabled={procesandoRecuperacion}
                          className="campo-acceso-nativo"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="rec-confirmar-clave-correo"
                          className="block text-xs font-semibold text-slate-700 mb-1"
                        >
                          Confirmar contraseña
                        </label>
                        <input
                          id="rec-confirmar-clave-correo"
                          type="password"
                          required
                          minLength={15}
                          value={recConfirmarClave}
                          onChange={(e) => {
                            setRecConfirmarClave(e.target.value);
                            limpiarMensajes();
                          }}
                          placeholder="Repite la contraseña"
                          disabled={procesandoRecuperacion}
                          className="campo-acceso-nativo"
                        />
                      </div>
                    </div>

                    <button
                      type="submit"
                      disabled={procesandoRecuperacion}
                      className="boton-acceso-primario"
                    >
                      {procesandoRecuperacion
                        ? "Guardando..."
                        : "Guardar nueva contraseña"}
                    </button>

                    <button
                      type="button"
                      onClick={() => {
                        limpiarMensajes();
                        setPasoRecuperacionCorreo("solicitar");
                      }}
                      className="w-full py-1.5 text-xs font-semibold text-slate-500 hover:text-slate-800 transition cursor-pointer"
                    >
                      Cambiar correo electrónico
                    </button>
                  </form>
                )
              ) : (
                <form onSubmit={manejarRecuperarClave} className="space-y-3.5">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="rec-usuario"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Usuario, celular o DNI
                      </label>
                      <input
                        id="rec-usuario"
                        type="text"
                        required
                        value={recUsuario}
                        onChange={(e) => setRecUsuario(e.target.value)}
                        placeholder="usuario o 999888777"
                        className="campo-acceso-nativo"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="rec-codigo"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Código de respaldo
                      </label>
                      <input
                        id="rec-codigo"
                        type="text"
                        required
                        value={recCodigo}
                        onChange={(e) => setRecCodigo(e.target.value.toUpperCase())}
                        placeholder="REC-XXXX-XXXX"
                        className="campo-acceso-nativo uppercase"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label
                        htmlFor="rec-nueva-clave"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Nueva contraseña
                      </label>
                      <input
                        id="rec-nueva-clave"
                        type="password"
                        required
                        minLength={6}
                        value={recNuevaClave}
                        onChange={(e) => setRecNuevaClave(e.target.value)}
                        placeholder="Mínimo 6 caracteres"
                        className="campo-acceso-nativo"
                      />
                    </div>
                    <div>
                      <label
                        htmlFor="rec-confirmar-clave"
                        className="block text-xs font-semibold text-slate-700 mb-1"
                      >
                        Confirmar contraseña
                      </label>
                      <input
                        id="rec-confirmar-clave"
                        type="password"
                        required
                        minLength={6}
                        value={recConfirmarClave}
                        onChange={(e) => setRecConfirmarClave(e.target.value)}
                        placeholder="Repite la contraseña"
                        className="campo-acceso-nativo"
                      />
                    </div>
                  </div>

                  <button
                    type="submit"
                    disabled={procesandoRecuperacion}
                    className="boton-acceso-primario"
                  >
                    {procesandoRecuperacion
                      ? "Restableciendo..."
                      : "Guardar nueva contraseña"}
                  </button>
                </form>
              )}

              <div className="pie-alternar-acceso">
                <button
                  type="button"
                  onClick={() => {
                    limpiarMensajes();
                    setPasoRecuperacionCorreo("solicitar");
                    setVistaManual("ingresar");
                  }}
                  className="enlace-alternar-acceso"
                >
                  ← Volver a iniciar sesión
                </button>
              </div>
            </div>
          ) : coliseosParaElegir ? (
            /* Selección de 1 clic solo si las mismas credenciales coinciden en más de un coliseo */
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-[22px] font-bold tracking-tight text-[#0c161c]">
                  Elige tu coliseo
                </h2>
                <p className="text-[13.5px] text-slate-500 leading-relaxed">
                  Tu cuenta está activa en varios coliseos. Toca el que deseas abrir:
                </p>
              </div>

              <div className="space-y-2.5">
                {coliseosParaElegir.map((opcion) => (
                  <button
                    key={opcion.codigoColiseo}
                    type="button"
                    disabled={estaEnviandoIngreso}
                    onClick={() => void ejecutarIngresoUnificado(opcion.codigoColiseo)}
                    className="w-full p-3.5 rounded-xl border border-slate-200 hover:border-[#0f1e2b] bg-white hover:bg-slate-50 text-left flex items-center justify-between gap-3 transition cursor-pointer disabled:opacity-60"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-9 h-9 rounded-lg bg-slate-100 text-[#0f1e2b] flex items-center justify-center shrink-0">
                        <IconoEscudo className="w-4 h-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-slate-900 truncate">
                          {opcion.nombreEmpresa}
                        </p>
                        <p className="text-xs text-slate-500 truncate">
                          {opcion.rolEtiqueta}
                          {opcion.ciudad ? ` · ${opcion.ciudad}` : ""}
                        </p>
                      </div>
                    </div>
                    <span className="text-xs font-semibold text-[#0f1e2b] shrink-0">
                      Entrar →
                    </span>
                  </button>
                ))}
              </div>

              <div className="pie-alternar-acceso">
                <button
                  type="button"
                  onClick={() => {
                    limpiarMensajes();
                    setColiseosParaElegir(null);
                  }}
                  className="enlace-alternar-acceso"
                >
                  ← Usar otra cuenta
                </button>
              </div>
            </div>
          ) : (
            /* VISTA PRINCIPAL ÚNICA: OAuth + Correo/Usuario + Contraseña en un solo paso */
            <div>
              <div className="space-y-1 mb-4">
                <h2 className="text-[22px] font-bold tracking-tight text-[#0c161c]">
                  Iniciar sesión
                </h2>
                <p className="text-[13.5px] text-slate-500 leading-relaxed">
                  Ingresa tus credenciales para acceder a tu coliseo o puesto.
                </p>
              </div>

              {clerkHabilitado && estaAutenticadoClerk ? (
                <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 space-y-3 text-center">
                  <div className="space-y-1">
                    <h3 className="text-base font-bold text-slate-900">
                      Sesión lista para continuar
                    </h3>
                    {usuarioClerk?.correo && (
                      <p className="text-xs text-slate-600">
                        {usuarioClerk.correo}
                      </p>
                    )}
                  </div>
                  <div className="flex flex-col sm:flex-row items-center justify-center gap-2">
                    <button
                      type="button"
                      onClick={() => void sincronizarSesionClerkAhora()}
                      disabled={sincronizandoClerk}
                      className="w-full sm:w-auto px-4 py-2.5 rounded-xl bg-[#0f1e2b] hover:bg-[#183148] text-white text-xs font-semibold transition cursor-pointer disabled:opacity-60"
                    >
                      Entrar a mi coliseo
                    </button>
                    <button
                      type="button"
                      onClick={() => void manejarCambiarCuentaExterna()}
                      disabled={sincronizandoClerk}
                      className="w-full sm:w-auto px-3.5 py-2.5 rounded-xl border border-slate-300 bg-white text-slate-700 hover:bg-slate-50 text-xs font-semibold transition cursor-pointer"
                    >
                      Cambiar cuenta
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {clerkHabilitado && (
                    <div className="mb-4 space-y-3.5">
                      <div className="grid grid-cols-2 gap-2.5">
                        <button
                          type="button"
                          onClick={() => void manejarIngresoSocial("oauth_github")}
                          disabled={
                            estaEnviandoIngreso || Boolean(cargandoProveedorOAuth)
                          }
                          className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border border-slate-300 bg-white px-3 text-[13.5px] font-semibold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            className="h-4 w-4 shrink-0 fill-current text-slate-900"
                            aria-hidden="true"
                          >
                            <path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.56 0-.28-.01-1.02-.02-2-3.2.7-3.88-1.54-3.88-1.54-.52-1.33-1.28-1.69-1.28-1.69-1.05-.72.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.77 2.7 1.26 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.1-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.18 1.18a11.05 11.05 0 0 1 5.8 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.81 1.19 1.84 1.19 3.1 0 4.42-2.69 5.39-5.26 5.68.42.36.79 1.07.79 2.15 0 1.56-.01 2.81-.01 3.19 0 .31.21.68.8.56A11.51 11.51 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
                          </svg>
                          <span>
                            {cargandoProveedorOAuth === "oauth_github"
                              ? "Abriendo..."
                              : "GitHub"}
                          </span>
                        </button>

                        <button
                          type="button"
                          onClick={() => void manejarIngresoSocial("oauth_google")}
                          disabled={
                            estaEnviandoIngreso || Boolean(cargandoProveedorOAuth)
                          }
                          className="inline-flex h-11 items-center justify-center gap-2 rounded-[10px] border border-slate-300 bg-white px-3 text-[13.5px] font-semibold text-slate-800 transition hover:border-slate-400 hover:bg-slate-50 disabled:cursor-not-allowed disabled:opacity-60 cursor-pointer"
                        >
                          <svg
                            viewBox="0 0 24 24"
                            className="h-4 w-4 shrink-0"
                            aria-hidden="true"
                          >
                            <path
                              fill="#4285F4"
                              d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47a5.54 5.54 0 0 1-2.4 3.63v3h3.88c2.27-2.09 3.54-5.17 3.54-8.87Z"
                            />
                            <path
                              fill="#34A853"
                              d="M12 24c3.24 0 5.95-1.07 7.93-2.9l-3.88-3c-1.07.72-2.44 1.15-4.05 1.15-3.12 0-5.76-2.11-6.7-4.95H1.29v3.1A12 12 0 0 0 12 24Z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M5.3 14.3a7.17 7.17 0 0 1 0-4.6V6.6H1.29a12 12 0 0 0 0 10.8l4.01-3.1Z"
                            />
                            <path
                              fill="#EA4335"
                              d="M12 4.75c1.76 0 3.34.61 4.58 1.8l3.44-3.44C17.95 1.19 15.24 0 12 0A12 12 0 0 0 1.29 6.6l4.01 3.1C6.24 6.86 8.88 4.75 12 4.75Z"
                            />
                          </svg>
                          <span>
                            {cargandoProveedorOAuth === "oauth_google"
                              ? "Abriendo..."
                              : "Google"}
                          </span>
                        </button>
                      </div>

                      <div className="flex items-center gap-3">
                        <span className="h-px flex-1 bg-slate-200" />
                        <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                          o
                        </span>
                        <span className="h-px flex-1 bg-slate-200" />
                      </div>
                    </div>
                  )}

                  {intentosFallidos > 0 && !estaBloqueado && (
                    <div className="mb-3.5 px-3 py-2 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                      Quedan {LIMITE_INTENTOS - intentosFallidos} intento
                      {LIMITE_INTENTOS - intentosFallidos !== 1 ? "s" : ""} antes del
                      bloqueo temporal.
                    </div>
                  )}

                  <form
                    onSubmit={manejarEnvioUnificado}
                    className="space-y-3.5"
                    noValidate
                  >
                    <div>
                      <label
                        htmlFor="campo-identificador"
                        className="mb-1 block text-[13px] font-semibold text-slate-700"
                      >
                        Correo electrónico o usuario
                      </label>
                      <div className="grupo-campo-acceso">
                        <span className="icono-campo-acceso" aria-hidden="true">
                          <IconoUsuario className="h-4 w-4" />
                        </span>
                        <input
                          id="campo-identificador"
                          type="text"
                          autoComplete="username"
                          value={identificadorAcceso}
                          onChange={(e) => {
                            setIdentificadorAcceso(e.target.value);
                            limpiarMensajes();
                          }}
                          placeholder="correo@ejemplo.com, usuario, DNI o celular"
                          disabled={estaBloqueado || estaEnviandoIngreso}
                          className="entrada-grupo-acceso"
                        />
                      </div>
                    </div>

                    <div>
                      <div className="mb-1 flex items-center justify-between gap-2">
                        <label
                          htmlFor="campo-clave"
                          className="text-[13px] font-semibold text-slate-700"
                        >
                          Contraseña
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            limpiarMensajes();
                            const valorActual = identificadorAcceso.trim();
                            if (valorActual.includes("@") && clerkHabilitado) {
                              setModoRecuperacion("correo");
                              setRecCorreo(valorActual);
                            } else {
                              setModoRecuperacion(
                                clerkHabilitado ? "correo" : "codigo_respaldo"
                              );
                              setRecUsuario(valorActual);
                            }
                            setPasoRecuperacionCorreo("solicitar");
                            setVistaManual("recuperacion");
                          }}
                          className="text-xs font-semibold text-[#1b5a87] hover:text-[#0c161c] transition cursor-pointer"
                        >
                          ¿Olvidaste tu contraseña?
                        </button>
                      </div>
                      <div className="grupo-campo-acceso">
                        <span className="icono-campo-acceso" aria-hidden="true">
                          <IconoCandado className="h-4 w-4" />
                        </span>
                        <input
                          id="campo-clave"
                          type={mostrarClave ? "text" : "password"}
                          autoComplete="current-password"
                          value={clave}
                          onChange={(e) => {
                            setClave(e.target.value);
                            limpiarMensajes();
                          }}
                          placeholder="Ingresa tu contraseña"
                          disabled={estaBloqueado || estaEnviandoIngreso}
                          className="entrada-grupo-acceso"
                        />
                        <button
                          type="button"
                          onClick={() => setMostrarClave(!mostrarClave)}
                          className="flex h-10 w-10 shrink-0 items-center justify-center text-slate-400 transition hover:text-slate-700 cursor-pointer"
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

                    <div className="flex items-center justify-between pt-0.5 text-xs text-slate-600">
                      <label
                        htmlFor="campo-recordar"
                        className="inline-flex items-center gap-2 cursor-pointer select-none hover:text-slate-900"
                      >
                        <input
                          id="campo-recordar"
                          type="checkbox"
                          checked={recordarSesion}
                          onChange={(e) => setRecordarSesion(e.target.checked)}
                          className="w-4 h-4 rounded border-slate-300 text-[#0c161c] focus:ring-0 cursor-pointer"
                        />
                        <span>Mantener sesión iniciada</span>
                      </label>
                    </div>

                    <button
                      type="submit"
                      disabled={estaEnviandoIngreso || estaBloqueado}
                      className="boton-acceso-primario"
                    >
                      {estaEnviandoIngreso ? (
                        <>
                          <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          <span>Verificando...</span>
                        </>
                      ) : (
                        <span>{textoBotonIngreso}</span>
                      )}
                    </button>
                  </form>

                  {clerkHabilitado && (
                    <div className="pie-alternar-acceso">
                      <p className="m-0 text-[13px] text-slate-500">
                        ¿Aún no tienes cuenta?{" "}
                        <button
                          type="button"
                          onClick={() => {
                            limpiarMensajes();
                            setColiseosParaElegir(null);
                            router.push("/login?modo=crear");
                          }}
                          className="enlace-alternar-acceso"
                        >
                          Crear cuenta
                        </button>
                      </p>
                    </div>
                  )}
                </>
              )}
            </div>
          )}
          </div>
        </div>
      </section>
    </div>
  );
}
