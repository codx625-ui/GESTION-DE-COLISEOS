"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { SignIn, SignUp } from "@clerk/nextjs";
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
import { useClerkGallera } from "@/contexto/ProveedorClerkOpcional";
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

type VistaFormulario = "ingresar" | "crear" | "personal" | "recuperacion";

interface DatosRegistroGooglePendiente {
  correo: string | null;
  nombre: string;
  fotoUrl: string | null;
}

const REGEX_RUC = /^\d{11}$/;
const REGEX_CELULAR = /^9\d{8}$/;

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
    obtenerTokenClerk,
    cerrarSesionClerk,
  } = useClerkGallera();

  const [vistaManual, setVistaManual] = useState<VistaFormulario | null>(null);

  const vistaPorUrl: VistaFormulario =
    !clerkHabilitado || usuarioUrlParam || coliseoUrlParam
      ? "personal"
      : modoUrl === "crear"
        ? "crear"
        : "ingresar";

  const vista: VistaFormulario = vistaManual ?? vistaPorUrl;

  // Estados de ingreso con cuenta operativa del coliseo (detección automática sin código)
  const codigoColiseoUrl = coliseoUrlParam?.trim().toUpperCase() || undefined;
  const [identificadorPersonal, setIdentificadorPersonal] = useState(
    () => usuarioUrlParam?.trim() ?? ""
  );
  const [clave, setClave] = useState("");
  const [mostrarClave, setMostrarClave] = useState(false);
  const [recordarSesion, setRecordarSesion] = useState(true);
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

  // Recuperación de contraseña con código de respaldo (también sin pedir código de coliseo)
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

  // Sincroniza el cambio de modo cuando se navega entre /login y /login?modo=crear
  useEffect(() => {
    let cancelado = false;
    Promise.resolve().then(() => {
      if (cancelado) return;
      setVistaManual(null);
      if (usuarioUrlParam) {
        setIdentificadorPersonal(usuarioUrlParam.trim());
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

  const sincronizarSesionClerkAhora = useCallback(async () => {
    setSincronizandoClerk(true);
    setErrorLocal(null);
    setAvisoInformativo(null);

    try {
      const tokenClerk = await obtenerTokenClerk();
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
      setSincronizandoClerk(false);
    }
  }, [
    aplicarSesion,
    codigoColiseoUrl,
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

  const ejecutarIngresoPersonal = async (codigoSeleccionado?: string) => {
    if (estaBloqueado) return;

    if (!identificadorPersonal.trim()) {
      setErrorLocal("Ingresa tu usuario, celular o DNI.");
      return;
    }
    if (!clave) {
      setErrorLocal("Ingresa tu contraseña.");
      return;
    }

    limpiarMensajes();

    try {
      const resultado = await iniciarSesion(
        identificadorPersonal.trim(),
        clave,
        recordarSesion,
        codigoSeleccionado ?? codigoColiseoUrl
      );
      setIntentosFallidos(0);
      setSegundosRestantes(0);
      setColiseosParaElegir(null);
      const rutaDestino = rutaRedireccion || obtenerRutaPorRol(resultado.rol);
      router.replace(rutaDestino);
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
      const mensaje =
        err instanceof Error
          ? err.message
          : "Credenciales incorrectas. Verifica tus datos de acceso.";
      setErrorLocal(mensaje);
      registrarIntentoFallido();
    }
  };

  const manejarEnvioPersonal = async (e: React.FormEvent) => {
    e.preventDefault();
    await ejecutarIngresoPersonal();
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
      setIdentificadorPersonal(recUsuario.trim());
      setClave("");
      setRecCodigo("");
      setRecNuevaClave("");
      setRecConfirmarClave("");
      setVistaManual("personal");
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

  const textoBotonPersonal = estaBloqueado
    ? `Espera ${segundosRestantes}s`
    : cargando
      ? "Verificando..."
      : "Ingresar a mi puesto";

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
                    value={celularColiseoNuevo}
                    onChange={(e) => {
                      setCelularColiseoNuevo(e.target.value);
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
          ) : (vista === "ingresar" || vista === "crear") && clerkHabilitado ? (
            /* VISTA 2 (DIRECTA): Iniciar sesión o Crear cuenta según la opción elegida */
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
              ) : vista === "crear" ? (
                <SignUp
                  routing="hash"
                  signInUrl="/login"
                  fallbackRedirectUrl="/sso-callback?completado=1"
                  forceRedirectUrl="/sso-callback?completado=1"
                  appearance={APARIENCIA_AUTENTICACION}
                />
              ) : (
                <SignIn
                  routing="hash"
                  signUpUrl="/login?modo=crear"
                  transferable
                  fallbackRedirectUrl="/sso-callback?completado=1"
                  forceRedirectUrl="/sso-callback?completado=1"
                  appearance={APARIENCIA_AUTENTICACION}
                />
              )}

              <div className="pie-alternar-acceso">
                <p className="m-0 text-[13px] text-slate-500">
                  ¿Eres personal del coliseo?{" "}
                  <button
                    type="button"
                    onClick={() => {
                      limpiarMensajes();
                      setColiseosParaElegir(null);
                      setVistaManual("personal");
                    }}
                    className="enlace-alternar-acceso"
                  >
                    Acceder a mi puesto
                  </button>
                </p>
              </div>
            </div>
          ) : vista === "recuperacion" ? (
            /* VISTA 3: Recuperación de contraseña con código de respaldo (sin código de coliseo) */
            <form onSubmit={manejarRecuperarClave} className="space-y-3.5">
              <div className="space-y-1">
                <h2 className="text-xl font-bold tracking-tight text-slate-900">
                  Restablecer contraseña
                </h2>
                <p className="text-sm text-slate-500 leading-relaxed">
                  Ingresa tu usuario y el código de respaldo de un solo uso.
                </p>
              </div>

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

              <div className="pie-alternar-acceso">
                <button
                  type="button"
                  onClick={() => {
                    limpiarMensajes();
                    setVistaManual("personal");
                  }}
                  className="enlace-alternar-acceso"
                >
                  ← Volver al acceso de personal
                </button>
              </div>
            </form>
          ) : coliseosParaElegir ? (
            /* Selección de 1 clic solo si las mismas credenciales coinciden en más de un coliseo */
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="text-xl font-bold tracking-tight text-slate-900">
                  Elige tu coliseo
                </h2>
                <p className="text-sm text-slate-500 leading-relaxed">
                  Tu cuenta está activa en varios coliseos. Toca el que deseas abrir:
                </p>
              </div>

              <div className="space-y-2.5">
                {coliseosParaElegir.map((opcion) => (
                  <button
                    key={opcion.codigoColiseo}
                    type="button"
                    disabled={cargando}
                    onClick={() => void ejecutarIngresoPersonal(opcion.codigoColiseo)}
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
                  ← Usar otro usuario
                </button>
              </div>
            </div>
          ) : (
            /* VISTA 4: Ingreso directo para personal (solo 2 campos, detección automática de coliseo) */
            <div>
              <div className="space-y-1 mb-4">
                <h2 className="text-xl font-bold tracking-tight text-slate-900">
                  Acceso de personal
                </h2>
                <p className="text-sm text-slate-500 leading-relaxed">
                  Ingresa directo a tu puesto. Detectamos tu coliseo automáticamente.
                </p>
              </div>

              {intentosFallidos > 0 && !estaBloqueado && (
                <div className="mb-3.5 px-3 py-2 bg-amber-50 border border-amber-200 rounded-xl text-xs text-amber-800">
                  Quedan {LIMITE_INTENTOS - intentosFallidos} intento
                  {LIMITE_INTENTOS - intentosFallidos !== 1 ? "s" : ""} antes del
                  bloqueo temporal.
                </div>
              )}

              <form onSubmit={manejarEnvioPersonal} className="space-y-3.5" noValidate>
                <div>
                  <label
                    htmlFor="campo-usuario"
                    className="mb-1 block text-xs font-semibold text-slate-700"
                  >
                    Usuario, celular o DNI
                  </label>
                  <div className="grupo-campo-acceso">
                    <span className="icono-campo-acceso" aria-hidden="true">
                      <IconoUsuario className="h-4 w-4" />
                    </span>
                    <input
                      id="campo-usuario"
                      type="text"
                      autoComplete="username"
                      value={identificadorPersonal}
                      onChange={(e) => {
                        setIdentificadorPersonal(e.target.value);
                        limpiarMensajes();
                      }}
                      placeholder="Ej. juez, 999888777 o DNI"
                      disabled={estaBloqueado || cargando}
                      className="entrada-grupo-acceso"
                    />
                  </div>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <label
                      htmlFor="campo-clave"
                      className="text-xs font-semibold text-slate-700"
                    >
                      Contraseña
                    </label>
                    <button
                      type="button"
                      onClick={() => {
                        limpiarMensajes();
                        setRecUsuario(identificadorPersonal);
                        setVistaManual("recuperacion");
                      }}
                      className="text-xs font-semibold text-[#1b5a87] hover:text-[#0f1e2b] transition cursor-pointer"
                    >
                      ¿Olvidaste tu clave?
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
                      disabled={estaBloqueado || cargando}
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
                      className="w-4 h-4 rounded border-slate-300 text-[#0f1e2b] focus:ring-0 cursor-pointer"
                    />
                    <span>Mantener sesión iniciada</span>
                  </label>
                </div>

                <button
                  type="submit"
                  disabled={cargando || estaBloqueado}
                  className="boton-acceso-primario"
                >
                  {cargando ? (
                    <>
                      <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                      <span>Verificando...</span>
                    </>
                  ) : (
                    <span>{textoBotonPersonal}</span>
                  )}
                </button>
              </form>

              {clerkHabilitado && (
                <div className="pie-alternar-acceso">
                  <button
                    type="button"
                    onClick={() => {
                      limpiarMensajes();
                      setColiseosParaElegir(null);
                      setVistaManual("crear");
                    }}
                    className="enlace-alternar-acceso"
                  >
                    Crear cuenta
                  </button>
                </div>
              )}
            </div>
          )}
          </div>
        </div>
      </section>
    </div>
  );
}
