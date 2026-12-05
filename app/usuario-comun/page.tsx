"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import {
  IconoAlerta,
  IconoEscudo,
  IconoTelefono,
  IconoUsuario,
} from "@/componentes/comunes/Iconos";
import { EscudoMarcaColiseo } from "@/componentes/comunes/EscudoMarcaColiseo";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";
import { apiGallera } from "@/servicios/apiServicio";
import { formatearFechaLima } from "@/servicios/utilidadesTorneo";
import type {
  EstadoUsuarioComun,
  PeticionActualizarSolicitudDuenio,
} from "@/types/gallera";
import "./estilosUsuarioComun.css";

type Pestana = "titular" | "coliseo";
type VistaUsuario = "inicio" | "solicitud" | "ayuda";
type CampoId = "dni" | "telefono" | "nombre" | "ciudad" | "ruc" | "telefonoEmpresa";
type EstadoSolicitud = "aprobada" | "en_revision" | "rechazada" | "sin_solicitud";

interface FormularioSolicitud {
  documentoIdentidad: string;
  telefono: string;
  nombreComercial: string;
  ciudad: string;
  ruc: string;
  telefonoEmpresa: string;
  notaSolicitudDuenio: string;
}

const FORMULARIO_INICIAL: FormularioSolicitud = {
  documentoIdentidad: "",
  telefono: "",
  nombreComercial: "",
  ciudad: "Lima",
  ruc: "",
  telefonoEmpresa: "",
  notaSolicitudDuenio: "",
};

const ORDEN: Pestana[] = ["titular", "coliseo"];
const INTERVALO_POLLING_MS = 60_000;

const PASOS: { id: Pestana; titulo: string; detalle: string }[] = [
  { id: "titular", titulo: "Titular", detalle: "Identidad y contacto" },
  { id: "coliseo", titulo: "Coliseo", detalle: "Datos y confirmación" },
];

const CAMPOS_POR_PESTANA: Record<Pestana, CampoId[]> = {
  titular: ["dni", "telefono"],
  coliseo: ["nombre", "ciudad", "ruc", "telefonoEmpresa"],
};

const ID_DOM: Record<CampoId, string> = {
  dni: "uc-dni",
  telefono: "uc-telefono",
  nombre: "uc-nombre-comercial",
  ciudad: "uc-ciudad",
  ruc: "uc-ruc",
  telefonoEmpresa: "uc-telefono-empresa",
};

const CIUDADES_PERU = [
  "Lima",
  "Trujillo",
  "Arequipa",
  "Chiclayo",
  "Piura",
  "Cusco",
  "Huancayo",
  "Ica",
  "Cajamarca",
  "Tacna",
  "Pucallpa",
  "Iquitos",
];

const soloDigitos = (valor: string, max: number) =>
  valor.replace(/\D/g, "").slice(0, max);

const esDniValido = (v?: string | null) => Boolean(v && /^\d{8}$/.test(v.trim()));
const esCelularValido = (v?: string | null) => Boolean(v && /^9\d{8}$/.test(v.trim()));
const esRucValido = (v: string) => /^(10|15|17|20)\d{9}$/.test(v.trim());

/* ---------- Iconos ligeros y coherentes (trazo 1.75) ---------- */
interface SvgProps {
  className?: string;
}

function IconoSvg({
  className = "uc-svg",
  children,
}: SvgProps & { children: React.ReactNode }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.75"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {children}
    </svg>
  );
}

const IconoCheck = ({ className = "uc-svg-xs" }: SvgProps) => (
  <IconoSvg className={className}>
    <path d="M5 12.5 9.5 17 19 7.5" />
  </IconoSvg>
);

const IconoInicio = () => (
  <IconoSvg>
    <path d="M3 10.5 12 3l9 7.5" />
    <path d="M5 9.5V20h14V9.5" />
  </IconoSvg>
);

const IconoDocumento = () => (
  <IconoSvg>
    <path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z" />
    <path d="M14 3v5h5" />
    <path d="M9 13h6M9 17h4" />
  </IconoSvg>
);

const IconoAyuda = () => (
  <IconoSvg>
    <circle cx="12" cy="12" r="9" />
    <path d="M9.5 9.5a2.5 2.5 0 0 1 4.8.8c0 1.7-2.3 2.1-2.3 3.4" />
    <path d="M12 17.5h.01" />
  </IconoSvg>
);

const IconoChevron = () => (
  <IconoSvg className="uc-svg-xs">
    <path d="m6 9 6 6 6-6" />
  </IconoSvg>
);

const IconoSalir = () => (
  <IconoSvg>
    <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4" />
    <path d="m16 17 5-5-5-5" />
    <path d="M21 12H9" />
  </IconoSvg>
);

const IconoFlechaDer = () => (
  <IconoSvg className="uc-svg-sm">
    <path d="M5 12h14M13 6l6 6-6 6" />
  </IconoSvg>
);

const IconoFlechaIzq = () => (
  <IconoSvg className="uc-svg-sm">
    <path d="M19 12H5M11 18l-6-6 6-6" />
  </IconoSvg>
);

const IconoCalendario = () => (
  <IconoSvg>
    <rect x="3" y="5" width="18" height="16" rx="2" />
    <path d="M16 3v4M8 3v4M3 10h18" />
  </IconoSvg>
);

const IconoOperacion = () => (
  <IconoSvg>
    <path d="M4 6h16M4 12h10M4 18h14" />
    <circle cx="18" cy="12" r="2" />
  </IconoSvg>
);

const IconoEquipo = () => (
  <IconoSvg>
    <circle cx="9" cy="8" r="3" />
    <path d="M3 19a6 6 0 0 1 12 0" />
    <path d="M16 5.5a2.8 2.8 0 0 1 0 5.4M18 19a5 5 0 0 0-2.5-4.3" />
  </IconoSvg>
);

const IconoCorreo = () => (
  <IconoSvg className="uc-svg-sm">
    <rect x="3" y="5" width="18" height="14" rx="2" />
    <path d="m4 7 8 6 8-6" />
  </IconoSvg>
);

/* ---------- Campo reutilizable ---------- */
interface CampoProps {
  id: string;
  etiqueta: string;
  opcional?: boolean;
  ancho?: boolean;
  ayuda?: string;
  error?: string | null;
  valido?: boolean;
  contador?: string;
  children: (a11y: {
    "aria-invalid": boolean;
    "aria-describedby": string;
  }) => React.ReactNode;
}

function Campo({
  id,
  etiqueta,
  opcional,
  ancho,
  ayuda,
  error,
  valido,
  contador,
  children,
}: CampoProps) {
  const idAyuda = `${id}-ayuda`;
  return (
    <div
      className={`uc-campo${ancho ? " uc-campo-ancho" : ""}`}
      data-invalido={!!error}
    >
      <div className="uc-campo-cabecera">
        <label htmlFor={id}>
          {etiqueta}
          {opcional && <span className="uc-opcional"> · Opcional</span>}
        </label>
        {valido && !error && (
          <span className="uc-valido">
            <IconoCheck /> Válido
          </span>
        )}
        {contador && <span className="uc-contador">{contador}</span>}
      </div>
      {children({ "aria-invalid": !!error, "aria-describedby": idAyuda })}
      <small id={idAyuda} className={error ? "uc-campo-error" : undefined}>
        {error ?? ayuda}
      </small>
    </div>
  );
}

function mapearEstadoAFormulario(r: EstadoUsuarioComun): FormularioSolicitud {
  return {
    documentoIdentidad: r.documentoIdentidad ?? "",
    telefono: r.telefono ?? "",
    nombreComercial: r.nombreComercialSolicitudDuenio ?? "",
    ciudad: r.ciudadSolicitudDuenio || "Lima",
    ruc: r.rucSolicitudDuenio ?? "",
    telefonoEmpresa: r.telefonoEmpresaSolicitudDuenio ?? "",
    notaSolicitudDuenio: r.notaSolicitudDuenio ?? "",
  };
}

const NAV_VISTAS: { id: VistaUsuario; etiqueta: string; icono: React.ReactNode }[] = [
  { id: "inicio", etiqueta: "Inicio", icono: <IconoInicio /> },
  { id: "solicitud", etiqueta: "Mi solicitud", icono: <IconoDocumento /> },
  { id: "ayuda", etiqueta: "Ayuda", icono: <IconoAyuda /> },
];

export default function PaginaUsuarioComun() {
  const { sesion, cerrarSesion } = useAutenticacion();
  const [estado, setEstado] = useState<EstadoUsuarioComun | null>(null);
  const [cargando, setCargando] = useState(true);
  const [enviando, setEnviando] = useState(false);

  const [pestanaActiva, setPestanaActiva] = useState<Pestana>("titular");
  const [vistaActiva, setVistaActiva] = useState<VistaUsuario>("inicio");
  const [error, setError] = useState<string | null>(null);
  const [errorActualizacion, setErrorActualizacion] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [perfilAbierto, setPerfilAbierto] = useState(false);

  const [formulario, setFormulario] =
    useState<FormularioSolicitud>(FORMULARIO_INICIAL);
  const [tocados, setTocados] = useState<Partial<Record<CampoId, boolean>>>({});

  const montadoRef = useRef(true);
  const consultaEnCursoRef = useRef(false);
  const formularioModificadoRef = useRef(false);
  const perfilRef = useRef<HTMLDivElement | null>(null);
  const botonPerfilRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    montadoRef.current = true;
    return () => {
      montadoRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!perfilAbierto) return;

    const cerrarAlHacerClicFuera = (evento: PointerEvent) => {
      if (
        evento.target instanceof Node &&
        !perfilRef.current?.contains(evento.target)
      ) {
        setPerfilAbierto(false);
      }
    };
    const cerrarConEscape = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        setPerfilAbierto(false);
        botonPerfilRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", cerrarAlHacerClicFuera);
    document.addEventListener("keydown", cerrarConEscape);
    return () => {
      document.removeEventListener("pointerdown", cerrarAlHacerClicFuera);
      document.removeEventListener("keydown", cerrarConEscape);
    };
  }, [perfilAbierto]);

  const actualizarCampo = useCallback(
    <K extends keyof FormularioSolicitud>(
      campo: K,
      valor: FormularioSolicitud[K]
    ) => {
      formularioModificadoRef.current = true;
      setError(null);
      setFormulario((prev) => ({ ...prev, [campo]: valor }));
    },
    []
  );

  const cargarEstado = useCallback(
    async (opciones?: { mostrarCarga?: boolean; forzarHidratacion?: boolean }) => {
      const { mostrarCarga = false, forzarHidratacion = false } = opciones ?? {};
      if (consultaEnCursoRef.current) return;
      consultaEnCursoRef.current = true;

      try {
        const r = await apiGallera.obtenerEstadoUsuarioComun();
        if (!montadoRef.current) return;

        if (mostrarCarga) {
          setError(null);
        }
        setEstado(r);
        if (forzarHidratacion || !formularioModificadoRef.current) {
          setFormulario(mapearEstadoAFormulario(r));
        }
        setErrorActualizacion(null);
      } catch (err: unknown) {
        if (!montadoRef.current) return;
        const mensaje =
          err instanceof Error
            ? err.message
            : "No se pudo consultar el estado de tu cuenta.";
        if (mostrarCarga) {
          setError(mensaje);
        } else {
          setErrorActualizacion(mensaje);
        }
      } finally {
        consultaEnCursoRef.current = false;
        if (montadoRef.current && mostrarCarga) {
          setCargando(false);
        }
      }
    },
    []
  );

  useEffect(() => {
    if (sesion?.rol !== "UsuarioComun") return;

    let cancelada = false;
    void Promise.resolve().then(() => {
      if (!cancelada) {
        void cargarEstado({ mostrarCarga: true, forzarHidratacion: true });
      }
    });

    return () => {
      cancelada = true;
    };
  }, [sesion?.rol, cargarEstado]);

  const estadoSolicitud = useMemo<EstadoSolicitud>(() => {
    if (estado?.esUsuarioComun === false) return "aprobada";

    const completa = Boolean(
      estado?.quiereSerDuenio &&
        estado.nombreComercialSolicitudDuenio?.trim() &&
        esDniValido(estado.documentoIdentidad) &&
        esCelularValido(estado.telefono)
    );
    if (completa) return "en_revision";

    if (
      !estado?.quiereSerDuenio &&
      estado?.motivoRechazoSolicitudDuenio?.trim()
    ) {
      return "rechazada";
    }
    return "sin_solicitud";
  }, [estado]);

  const estaEnRevision = estadoSolicitud === "en_revision";
  const fueRechazada = estadoSolicitud === "rechazada";
  const fueAprobada = estadoSolicitud === "aprobada";

  useEffect(() => {
    if (!estaEnRevision || cargando) return;

    const actualizarSiVisible = () => {
      if (document.visibilityState === "visible") {
        void cargarEstado();
      }
    };
    const intervalo = window.setInterval(actualizarSiVisible, INTERVALO_POLLING_MS);
    document.addEventListener("visibilitychange", actualizarSiVisible);

    return () => {
      window.clearInterval(intervalo);
      document.removeEventListener("visibilitychange", actualizarSiVisible);
    };
  }, [estaEnRevision, cargando, cargarEstado]);

  const errores = useMemo<Record<CampoId, string | null>>(() => {
    const nombre = formulario.nombreComercial.trim();
    const ciudadLimpia = formulario.ciudad.trim();
    const rucLimpio = formulario.ruc.trim();
    const telEmpresaLimpio = formulario.telefonoEmpresa.trim();

    return {
      dni: esDniValido(formulario.documentoIdentidad)
        ? null
        : "Ingresa un DNI válido de 8 dígitos.",
      telefono: esCelularValido(formulario.telefono)
        ? null
        : "Ingresa un celular de 9 dígitos que inicie con 9.",
      nombre:
        nombre.length >= 3 && nombre.length <= 150
          ? null
          : "El nombre debe tener entre 3 y 150 caracteres.",
      ciudad:
        ciudadLimpia.length > 0 && ciudadLimpia.length <= 80
          ? null
          : "Ingresa una ciudad válida (máx. 80 caracteres).",
      ruc:
        !rucLimpio || esRucValido(rucLimpio)
          ? null
          : "El RUC debe tener 11 dígitos e iniciar con 10, 15, 17 o 20.",
      telefonoEmpresa:
        !telEmpresaLimpio || esCelularValido(telEmpresaLimpio)
          ? null
          : "Debe tener 9 dígitos e iniciar con 9.",
    };
  }, [formulario]);

  const pestanaCompleta = (p: Pestana) =>
    CAMPOS_POR_PESTANA[p].every((c) => !errores[c]);

  const errorVisible = (c: CampoId) => (tocados[c] ? errores[c] : null);
  const tocar = (c: CampoId) => setTocados((t) => ({ ...t, [c]: true }));

  const validarAntesDe = (hasta: number): boolean => {
    for (let i = 0; i < hasta; i++) {
      const pestana = ORDEN[i];
      const camposInvalidos = CAMPOS_POR_PESTANA[pestana].filter((c) => errores[c]);
      if (camposInvalidos.length > 0) {
        setTocados((t) => {
          const siguientes = { ...t };
          for (const c of CAMPOS_POR_PESTANA[pestana]) {
            siguientes[c] = true;
          }
          return siguientes;
        });
        const primerInvalido = camposInvalidos[0];
        setError(errores[primerInvalido]);
        setPestanaActiva(pestana);
        window.requestAnimationFrame(() =>
          document.getElementById(ID_DOM[primerInvalido])?.focus()
        );
        return false;
      }
    }
    return true;
  };

  const irA = (destino: Pestana) => {
    setError(null);
    const idxDestino = ORDEN.indexOf(destino);
    const idxActual = ORDEN.indexOf(pestanaActiva);
    if (idxDestino > idxActual && !validarAntesDe(idxDestino)) return;
    setPestanaActiva(destino);
  };

  const enviarSolicitud = async (e: React.FormEvent) => {
    e.preventDefault();
    if (enviando) return;
    setError(null);
    setAviso(null);

    const idx = ORDEN.indexOf(pestanaActiva);
    if (idx < ORDEN.length - 1) {
      irA(ORDEN[idx + 1]);
      return;
    }
    if (!validarAntesDe(ORDEN.length)) return;

    const rucLimpio = formulario.ruc.trim();
    const telEmpresaLimpio = formulario.telefonoEmpresa.trim();
    const notaLimpia = formulario.notaSolicitudDuenio.trim();

    const peticion: PeticionActualizarSolicitudDuenio = {
      documentoIdentidad: formulario.documentoIdentidad.trim(),
      telefono: formulario.telefono.trim(),
      nombreComercial: formulario.nombreComercial.trim(),
      ciudad: formulario.ciudad.trim(),
      ...(rucLimpio ? { ruc: rucLimpio } : {}),
      ...(telEmpresaLimpio ? { telefonoEmpresa: telEmpresaLimpio } : {}),
      ...(notaLimpia ? { notaSolicitudDuenio: notaLimpia } : {}),
    };

    setEnviando(true);
    try {
      const resultado = await apiGallera.actualizarSolicitudDuenio(peticion);
      if (!montadoRef.current) return;
      formularioModificadoRef.current = false;
      setEstado(resultado);
      setFormulario(mapearEstadoAFormulario(resultado));
      setTocados({});
      setPestanaActiva("titular");
      setAviso(
        "Solicitud recibida. El resultado aparecerá aquí; el sistema no envía un correo automático."
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    } catch (err: unknown) {
      if (!montadoRef.current) return;
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo enviar la solicitud. Inténtalo nuevamente."
      );
    } finally {
      if (montadoRef.current) {
        setEnviando(false);
      }
    }
  };

  const nombreUsuario =
    estado?.nombreCompleto || sesion?.nombreCompleto || "Usuario";
  const primerNombre = nombreUsuario.trim().split(/\s+/)[0] || "Usuario";
  const correoUsuario =
    estado?.correoElectronico || sesion?.correoElectronico || "";
  const inicial = nombreUsuario.trim().charAt(0).toUpperCase() || "U";
  const digitosSoporte = estado?.whatsappSoporte?.replace(/\D/g, "") ?? "";

  const enlaceSoporte = useMemo(() => {
    if (digitosSoporte.length < 10 || digitosSoporte.length > 15) return null;
    const texto = fueRechazada
      ? "Hola, me gustaría que aprueben mi solicitud para ser dueño de mi empresa o coliseo en su plataforma."
      : "Hola, necesito consultar el estado de mi solicitud para ser Dueño en Gallera.";
    return `https://wa.me/${digitosSoporte}?text=${encodeURIComponent(texto)}`;
  }, [digitosSoporte, fueRechazada]);

  const indiceActivo = ORDEN.indexOf(pestanaActiva);

  const metaEstado = cargando
    ? { etiqueta: "Consultando", tono: "neutro" }
    : fueRechazada
      ? { etiqueta: "Rechazada", tono: "error" }
      : fueAprobada
        ? { etiqueta: "Aprobada", tono: "exito" }
        : estaEnRevision
          ? { etiqueta: "En revisión", tono: "aviso" }
          : { etiqueta: "Pendiente", tono: "neutro" };

  return (
    <ProtectorRuta rolesPermitidos={["UsuarioComun"]} requiereEventoActivo={false}>
      <div className="uc-pagina">
        <header className="uc-cabecera">
          <div className="uc-cabecera-interior">
            <div className="uc-marca">
              <span className="uc-marca-icono" aria-hidden="true">
                <EscudoMarcaColiseo className="w-8 h-8" />
              </span>
              <span className="uc-marca-texto">Gallera</span>
              {!fueRechazada && (
                <span className="uc-estado-pill" data-tono={metaEstado.tono}>
                  {metaEstado.etiqueta}
                </span>
              )}
            </div>

            <div className="uc-cabecera-der" ref={perfilRef}>
              <button
                ref={botonPerfilRef}
                type="button"
                className="uc-perfil-boton"
                aria-label="Abrir menú de perfil"
                aria-expanded={perfilAbierto}
                aria-controls="uc-menu-perfil"
                onClick={() => setPerfilAbierto((abierto) => !abierto)}
              >
                <span className="uc-avatar" aria-hidden="true">
                  <IconoUsuario className="uc-icono-perfil" />
                </span>
                <span className="uc-perfil-nombre">{primerNombre}</span>
                <IconoChevron />
              </button>

              {perfilAbierto && (
                <div id="uc-menu-perfil" className="uc-menu-perfil" role="menu">
                  <div className="uc-menu-perfil-identidad">
                    <span className="uc-menu-perfil-nombre">{nombreUsuario}</span>
                    {correoUsuario && (
                      <span className="uc-menu-perfil-correo">{correoUsuario}</span>
                    )}
                  </div>
                  <button
                    type="button"
                    role="menuitem"
                    className="uc-cerrar-sesion"
                    onClick={() => cerrarSesion({ redirigir: true })}
                  >
                    <IconoSalir />
                    <span>Cerrar sesión</span>
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <main className="uc-contenido">
          {!fueRechazada && (
            <nav className="uc-navegacion" aria-label="Secciones de tu espacio">
              {NAV_VISTAS.map(({ id, etiqueta, icono }) => (
                <button
                  key={id}
                  type="button"
                  className="uc-navegacion-boton"
                  aria-current={vistaActiva === id ? "page" : undefined}
                  onClick={() => setVistaActiva(id)}
                >
                  {icono}
                  <span>{etiqueta}</span>
                  {id === "solicitud" && !cargando && (estaEnRevision || fueAprobada) && (
                    <span
                      className="uc-nav-indicador"
                      data-tono={fueAprobada ? "exito" : "aviso"}
                      aria-hidden="true"
                    />
                  )}
                </button>
              ))}
            </nav>
          )}

          {/* ==================== VISTA INICIO ==================== */}
          {!fueRechazada && vistaActiva === "inicio" && (
            <section className="uc-tarjeta" aria-labelledby="uc-inicio-titulo">
              <div className="uc-hero">
                <span className="uc-etiqueta">Espacio personal</span>
                <h1 id="uc-inicio-titulo">Hola, {primerNombre}</h1>
                <p>
                  {fueAprobada
                    ? "Tu cuenta de Dueño está aprobada y lista para iniciar."
                    : estaEnRevision
                      ? "Tu solicitud está en revisión. Te mostraremos el resultado aquí."
                      : "Completa tu solicitud de Dueño para administrar tu coliseo en Gallera."}
                </p>
              </div>

              <div className="uc-cuerpo">
                {cargando ? (
                  <div className="uc-skeleton" role="status">
                    <div className="uc-skeleton-linea" />
                    <div className="uc-skeleton-grid">
                      <div className="uc-skeleton-caja" />
                      <div className="uc-skeleton-caja" />
                    </div>
                    <span className="uc-sr-only">
                      Consultando el estado de tu cuenta...
                    </span>
                  </div>
                ) : (
                  <>
                    {error && (
                      <p className="uc-aviso-error" role="alert">
                        <IconoAlerta className="uc-svg-sm" />
                        <span>{error}</span>
                      </p>
                    )}

                    <div className="uc-resumen-estado" data-tono={metaEstado.tono}>
                      <div className="uc-resumen-estado-info">
                        <span className="uc-resumen-estado-icono" aria-hidden="true">
                          <IconoEscudo className="uc-icono" />
                        </span>
                        <div>
                          <strong>
                            {fueAprobada
                              ? "Acceso de Dueño habilitado"
                              : estaEnRevision
                                ? estado?.nombreComercialSolicitudDuenio ||
                                  "Solicitud enviada"
                                : "Aún no envías tu solicitud"}
                          </strong>
                          <p>
                            {fueAprobada
                              ? "Vuelve a iniciar sesión para cargar tus permisos."
                              : estaEnRevision
                                ? "Validamos tus datos; la pantalla se actualiza cada minuto."
                                : "Solo toma dos pasos con tu DNI y los datos de tu coliseo."}
                          </p>
                        </div>
                      </div>

                      {fueAprobada ? (
                        <button
                          type="button"
                          className="uc-boton-primario"
                          onClick={() => cerrarSesion({ redirigir: true })}
                        >
                          <span>Iniciar sesión</span>
                          <IconoFlechaDer />
                        </button>
                      ) : (
                        <button
                          type="button"
                          className={
                            estaEnRevision ? "uc-boton-secundario" : "uc-boton-primario"
                          }
                          onClick={() => setVistaActiva("solicitud")}
                        >
                          <span>
                            {estaEnRevision ? "Ver mi solicitud" : "Completar solicitud"}
                          </span>
                          <IconoFlechaDer />
                        </button>
                      )}
                    </div>

                    <div className="uc-inicio-columnas">
                      <section className="uc-bloque">
                        <span className="uc-etiqueta">
                          {estaEnRevision ? "Mientras tanto" : "Proceso"}
                        </span>
                        <h2>¿Qué sigue?</h2>
                        <ol className="uc-lista-pasos">
                          <li>
                            <span>1</span>
                            <div>
                              <strong>
                                {estaEnRevision
                                  ? "Revisamos la solicitud"
                                  : "Envías tus datos"}
                              </strong>
                              <p>
                                {estaEnRevision
                                  ? "Validamos tu identidad y la información del coliseo."
                                  : "Registra tu DNI, celular y datos básicos del coliseo."}
                              </p>
                            </div>
                          </li>
                          <li>
                            <span>2</span>
                            <div>
                              <strong>Consultas el resultado aquí</strong>
                              <p>
                                El estado se refresca automáticamente cada minuto
                                mientras mantengas esta página abierta.
                              </p>
                            </div>
                          </li>
                          <li>
                            <span>3</span>
                            <div>
                              <strong>Accedes con tu nuevo rol</strong>
                              <p>
                                Al aprobarse, vuelve a iniciar sesión para activar
                                tus permisos de Dueño.
                              </p>
                            </div>
                          </li>
                        </ol>
                      </section>

                      <section className="uc-bloque">
                        <span className="uc-etiqueta">Al habilitarse</span>
                        <h2>Tu espacio de trabajo</h2>
                        <ul className="uc-funciones">
                          <li>
                            <span className="uc-funcion-icono" aria-hidden="true">
                              <IconoCalendario />
                            </span>
                            <div>
                              <strong>Eventos</strong>
                              <p>Organiza jornadas y administra su información.</p>
                            </div>
                          </li>
                          <li>
                            <span className="uc-funcion-icono" aria-hidden="true">
                              <IconoOperacion />
                            </span>
                            <div>
                              <strong>Operación</strong>
                              <p>Coordina inscripciones, cotejo y resultados.</p>
                            </div>
                          </li>
                          <li>
                            <span className="uc-funcion-icono" aria-hidden="true">
                              <IconoEquipo />
                            </span>
                            <div>
                              <strong>Equipo</strong>
                              <p>Invita colaboradores y asigna sus funciones.</p>
                            </div>
                          </li>
                        </ul>
                      </section>
                    </div>
                  </>
                )}
              </div>
            </section>
          )}

          {/* ==================== VISTA SOLICITUD ==================== */}
          {!fueRechazada && vistaActiva === "solicitud" && (
            <section className="uc-tarjeta" aria-labelledby="uc-titulo">
              <div className="uc-hero">
                <span className="uc-etiqueta">Activación de coliseo</span>
                <h1 id="uc-titulo">
                  {fueAprobada
                    ? "Tu cuenta fue aprobada"
                    : estaEnRevision
                      ? "Solicitud en revisión"
                      : "Activa tu cuenta de Dueño"}
                </h1>
                <p>
                  {fueAprobada
                    ? "Tus permisos de Dueño ya están activos. Vuelve a iniciar sesión para ingresar a tu coliseo."
                    : estaEnRevision
                      ? "Estamos validando tus datos. Aquí verás el resultado en cuanto cambie."
                      : "Completa los datos del titular y de tu coliseo en dos pasos."}
                </p>
              </div>

              {cargando ? (
                <div className="uc-cuerpo">
                  <div className="uc-skeleton" role="status">
                    <div className="uc-skeleton-linea" />
                    <div className="uc-skeleton-grid">
                      <div className="uc-skeleton-caja" />
                      <div className="uc-skeleton-caja" />
                    </div>
                    <div className="uc-skeleton-boton" />
                    <span className="uc-sr-only">
                      Consultando el estado de tu cuenta...
                    </span>
                  </div>
                </div>
              ) : fueAprobada ? (
                <div className="uc-cuerpo" aria-live="polite">
                  <p className="uc-mensaje-exito">
                    <IconoCheck className="uc-svg-sm" />
                    <span>
                      Tu solicitud fue aprobada. Cierra y vuelve a iniciar sesión
                      para cargar tus permisos de Dueño.
                    </span>
                  </p>

                  <ol className="uc-linea-tiempo" aria-label="Progreso de tu solicitud">
                    <li data-estado="hecho">
                      <span>Solicitud enviada</span>
                    </li>
                    <li data-estado="hecho">
                      <span>Revisión completada</span>
                    </li>
                    <li data-estado="hecho">
                      <span>Acceso habilitado</span>
                    </li>
                  </ol>

                  <div className="uc-estado-acciones">
                    <span>Todo listo para comenzar en tu coliseo.</span>
                    <button
                      type="button"
                      className="uc-boton-primario"
                      onClick={() => cerrarSesion({ redirigir: true })}
                    >
                      <span>Iniciar sesión de nuevo</span>
                      <IconoFlechaDer />
                    </button>
                  </div>
                </div>
              ) : estaEnRevision ? (
                <div className="uc-cuerpo" aria-live="polite">
                  {aviso && (
                    <p className="uc-mensaje-exito">
                      <IconoCheck className="uc-svg-sm" />
                      <span>{aviso}</span>
                    </p>
                  )}

                  <div className="uc-estado-banner">
                    <span className="uc-estado-icono" aria-hidden="true">
                      <IconoEscudo className="uc-icono" />
                    </span>
                    <div className="uc-estado-texto">
                      <span className="uc-estado-etiqueta">Coliseo solicitado</span>
                      <h2>{estado?.nombreComercialSolicitudDuenio}</h2>
                    </div>
                    <span className="uc-badge-pendiente">
                      <span className="uc-punto-pulso" aria-hidden="true" />
                      En revisión
                    </span>
                  </div>

                  <ol className="uc-linea-tiempo" aria-label="Progreso de tu solicitud">
                    <li data-estado="hecho">
                      <span>Solicitud enviada</span>
                    </li>
                    <li data-estado="actual">
                      <span>En revisión</span>
                    </li>
                    <li data-estado="pendiente">
                      <span>Acceso habilitado</span>
                    </li>
                  </ol>

                  <dl className="uc-resumen-grid">
                    <div>
                      <dt>Titular</dt>
                      <dd>{nombreUsuario}</dd>
                    </div>
                    <div>
                      <dt>DNI</dt>
                      <dd>{estado?.documentoIdentidad}</dd>
                    </div>
                    <div>
                      <dt>Celular</dt>
                      <dd>{estado?.telefono}</dd>
                    </div>
                    <div>
                      <dt>Fecha de envío</dt>
                      <dd>
                        {estado?.fechaSolicitudDuenioUtc
                          ? formatearFechaLima(estado.fechaSolicitudDuenioUtc)
                          : "Recientemente"}
                      </dd>
                    </div>
                  </dl>

                  <p className="uc-estado-pie">
                    El sistema no envía correo automático. El resultado aparecerá aquí
                    y consultamos actualizaciones cada minuto mientras la ventana siga
                    abierta.
                  </p>

                  {errorActualizacion && (
                    <p className="uc-aviso-error" role="alert">
                      <IconoAlerta className="uc-svg-sm" />
                      <span>
                        No se pudo actualizar el estado. Volveremos a consultarlo
                        automáticamente.
                      </span>
                    </p>
                  )}
                </div>
              ) : (
                <form className="uc-formulario" noValidate onSubmit={enviarSolicitud}>
                  <div
                    className="uc-stepper"
                    role="tablist"
                    aria-label="Pasos de la solicitud"
                    onKeyDown={(e) => {
                      if (e.key !== "ArrowLeft" && e.key !== "ArrowRight") return;
                      e.preventDefault();
                      const n = ORDEN.length;
                      const sig =
                        ORDEN[
                          e.key === "ArrowRight"
                            ? (indiceActivo + 1) % n
                            : (indiceActivo - 1 + n) % n
                        ];
                      irA(sig);
                      window.requestAnimationFrame(() =>
                        document.getElementById(`uc-tab-${sig}`)?.focus()
                      );
                    }}
                  >
                    {PASOS.map((paso, i) => {
                      const activa = pestanaActiva === paso.id;
                      const hecha = i < indiceActivo && pestanaCompleta(paso.id);
                      return (
                        <button
                          key={paso.id}
                          id={`uc-tab-${paso.id}`}
                          type="button"
                          role="tab"
                          aria-selected={activa}
                          aria-controls={`uc-panel-${paso.id}`}
                          tabIndex={activa ? 0 : -1}
                          disabled={enviando}
                          className="uc-paso-boton"
                          data-activa={activa}
                          data-hecha={hecha}
                          onClick={() => irA(paso.id)}
                        >
                          <span className="uc-paso-numero">
                            {hecha ? <IconoCheck /> : i + 1}
                          </span>
                          <span className="uc-paso-textos">
                            <span className="uc-paso-titulo">{paso.titulo}</span>
                            <span className="uc-paso-detalle">{paso.detalle}</span>
                          </span>
                        </button>
                      );
                    })}
                  </div>

                  <div className="uc-cuerpo">
                    <section
                      id="uc-panel-titular"
                      className="uc-panel"
                      role="tabpanel"
                      aria-labelledby="uc-tab-titular"
                      hidden={pestanaActiva !== "titular"}
                    >
                      <div className="uc-identidad">
                        <span
                          className="uc-avatar uc-avatar-grande"
                          aria-hidden="true"
                        >
                          {inicial}
                        </span>
                        <div className="uc-identidad-datos">
                          <span className="uc-identidad-nombre">{nombreUsuario}</span>
                          {correoUsuario && (
                            <span className="uc-identidad-correo">
                              {correoUsuario}
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="uc-campos">
                        <Campo
                          id="uc-dni"
                          etiqueta="DNI"
                          ayuda="8 dígitos numéricos."
                          error={errorVisible("dni")}
                          valido={!errores.dni}
                        >
                          {(a11y) => (
                            <input
                              {...a11y}
                              id="uc-dni"
                              type="text"
                              inputMode="numeric"
                              autoComplete="off"
                              maxLength={8}
                              placeholder="71234567"
                              aria-required="true"
                              disabled={enviando}
                              value={formulario.documentoIdentidad}
                              onBlur={() => tocar("dni")}
                              onChange={(e) =>
                                actualizarCampo(
                                  "documentoIdentidad",
                                  soloDigitos(e.target.value, 8)
                                )
                              }
                            />
                          )}
                        </Campo>

                        <Campo
                          id="uc-telefono"
                          etiqueta="Celular personal"
                          ayuda="9 dígitos, inicia con 9."
                          error={errorVisible("telefono")}
                          valido={!errores.telefono}
                        >
                          {(a11y) => (
                            <input
                              {...a11y}
                              id="uc-telefono"
                              type="tel"
                              inputMode="numeric"
                              autoComplete="tel-national"
                              maxLength={9}
                              placeholder="987654321"
                              aria-required="true"
                              disabled={enviando}
                              value={formulario.telefono}
                              onBlur={() => tocar("telefono")}
                              onChange={(e) =>
                                actualizarCampo(
                                  "telefono",
                                  soloDigitos(e.target.value, 9)
                                )
                              }
                            />
                          )}
                        </Campo>
                      </div>
                    </section>

                    <section
                      id="uc-panel-coliseo"
                      className="uc-panel"
                      role="tabpanel"
                      aria-labelledby="uc-tab-coliseo"
                      hidden={pestanaActiva !== "coliseo"}
                    >
                      <div className="uc-campos">
                        <Campo
                          id="uc-nombre-comercial"
                          etiqueta="Nombre del coliseo o empresa"
                          ancho
                          ayuda="Así aparecerá registrado en la plataforma."
                          error={errorVisible("nombre")}
                          valido={
                            Boolean(formulario.nombreComercial.trim()) &&
                            !errores.nombre
                          }
                        >
                          {(a11y) => (
                            <input
                              {...a11y}
                              id="uc-nombre-comercial"
                              type="text"
                              minLength={3}
                              maxLength={150}
                              placeholder="Coliseo El Campeón"
                              aria-required="true"
                              disabled={enviando}
                              value={formulario.nombreComercial}
                              onBlur={() => tocar("nombre")}
                              onChange={(e) =>
                                actualizarCampo("nombreComercial", e.target.value)
                              }
                            />
                          )}
                        </Campo>

                        <Campo
                          id="uc-ciudad"
                          etiqueta="Ciudad"
                          error={errorVisible("ciudad")}
                          valido={!errores.ciudad}
                        >
                          {(a11y) => (
                            <>
                              <input
                                {...a11y}
                                id="uc-ciudad"
                                type="text"
                                list="lista-ciudades-peru"
                                maxLength={80}
                                aria-required="true"
                                disabled={enviando}
                                value={formulario.ciudad}
                                onBlur={() => tocar("ciudad")}
                                onChange={(e) =>
                                  actualizarCampo("ciudad", e.target.value)
                                }
                              />
                              <datalist id="lista-ciudades-peru">
                                {CIUDADES_PERU.map((c) => (
                                  <option key={c} value={c} />
                                ))}
                              </datalist>
                            </>
                          )}
                        </Campo>

                        <Campo
                          id="uc-ruc"
                          etiqueta="RUC"
                          opcional
                          ayuda="11 dígitos (inicia con 10, 15, 17 o 20)."
                          error={errorVisible("ruc")}
                          valido={Boolean(formulario.ruc.trim()) && !errores.ruc}
                        >
                          {(a11y) => (
                            <input
                              {...a11y}
                              id="uc-ruc"
                              type="text"
                              inputMode="numeric"
                              maxLength={11}
                              placeholder="20123456789"
                              disabled={enviando}
                              value={formulario.ruc}
                              onBlur={() => tocar("ruc")}
                              onChange={(e) =>
                                actualizarCampo("ruc", soloDigitos(e.target.value, 11))
                              }
                            />
                          )}
                        </Campo>

                        <Campo
                          id="uc-telefono-empresa"
                          etiqueta="Celular de contacto del coliseo"
                          opcional
                          ancho
                          error={errorVisible("telefonoEmpresa")}
                          valido={
                            Boolean(formulario.telefonoEmpresa.trim()) &&
                            !errores.telefonoEmpresa
                          }
                        >
                          {(a11y) => (
                            <input
                              {...a11y}
                              id="uc-telefono-empresa"
                              type="tel"
                              inputMode="numeric"
                              maxLength={9}
                              placeholder="912345678"
                              disabled={enviando}
                              value={formulario.telefonoEmpresa}
                              onBlur={() => tocar("telefonoEmpresa")}
                              onChange={(e) =>
                                actualizarCampo(
                                  "telefonoEmpresa",
                                  soloDigitos(e.target.value, 9)
                                )
                              }
                            />
                          )}
                        </Campo>
                      </div>

                      <div className="uc-revision-inline">
                        <h2>Resumen antes de enviar</h2>
                        <dl className="uc-resumen-grid">
                          <div>
                            <dt>Coliseo</dt>
                            <dd>{formulario.nombreComercial.trim() || "—"}</dd>
                          </div>
                          <div>
                            <dt>Ciudad</dt>
                            <dd>{formulario.ciudad.trim() || "—"}</dd>
                          </div>
                          <div>
                            <dt>DNI del titular</dt>
                            <dd>{formulario.documentoIdentidad || "—"}</dd>
                          </div>
                          <div>
                            <dt>Celular personal</dt>
                            <dd>{formulario.telefono || "—"}</dd>
                          </div>
                        </dl>

                        <Campo
                          id="uc-nota"
                          etiqueta="Nota para la revisión"
                          opcional
                          contador={`${formulario.notaSolicitudDuenio.length}/300`}
                          ayuda="Referencia o detalle adicional para el equipo revisor."
                        >
                          {(a11y) => (
                            <textarea
                              {...a11y}
                              id="uc-nota"
                              rows={3}
                              maxLength={300}
                              placeholder="Cuéntanos algo que ayude a validar tu coliseo."
                              disabled={enviando}
                              value={formulario.notaSolicitudDuenio}
                              onChange={(e) =>
                                actualizarCampo("notaSolicitudDuenio", e.target.value)
                              }
                            />
                          )}
                        </Campo>
                      </div>
                    </section>
                  </div>

                  <div className="uc-pie-formulario">
                    {error && (
                      <p className="uc-error-linea" role="alert">
                        <IconoAlerta className="uc-svg-sm" />
                        <span>{error}</span>
                      </p>
                    )}

                    <div className="uc-pie-acciones">
                      {indiceActivo === 0 ? (
                        <span className="uc-paso-indicador">Paso 1 de 2</span>
                      ) : (
                        <button
                          type="button"
                          className="uc-boton-secundario"
                          disabled={enviando}
                          onClick={() => irA(ORDEN[indiceActivo - 1])}
                        >
                          <IconoFlechaIzq />
                          <span>Volver</span>
                        </button>
                      )}

                      <button
                        type="submit"
                        className="uc-boton-primario"
                        disabled={enviando}
                      >
                        {enviando && <span className="uc-spinner" aria-hidden="true" />}
                        <span>
                          {enviando
                            ? "Enviando..."
                            : indiceActivo < ORDEN.length - 1
                              ? "Siguiente"
                              : "Enviar solicitud"}
                        </span>
                        {!enviando && indiceActivo < ORDEN.length - 1 && (
                          <IconoFlechaDer />
                        )}
                      </button>
                    </div>
                  </div>
                </form>
              )}
            </section>
          )}

          {/* ==================== VISTA AYUDA ==================== */}
          {!fueRechazada && vistaActiva === "ayuda" && (
            <section className="uc-tarjeta" aria-labelledby="uc-ayuda-titulo">
              <div className="uc-hero uc-ayuda-hero">
                <div className="uc-ayuda-encabezado">
                  <span className="uc-etiqueta">Soporte</span>
                  <h1 id="uc-ayuda-titulo">¿Tienes dudas?</h1>
                  <p>
                    Resuelve consultas sobre tu solicitud o escribe al equipo de
                    soporte.
                  </p>
                </div>
                {enlaceSoporte && (
                  <a
                    className="uc-enlace-soporte"
                    href={enlaceSoporte}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <IconoTelefono className="uc-svg-sm" />
                    <span>Consultar por WhatsApp</span>
                  </a>
                )}
              </div>

              <div className="uc-cuerpo uc-ayuda-lista">
                <article className="uc-pregunta">
                  <h2>¿Cuánto demora la revisión?</h2>
                  <p>
                    No tenemos un plazo fijo. Puedes seguir el avance desde{" "}
                    <button
                      type="button"
                      className="uc-enlace-texto"
                      onClick={() => setVistaActiva("solicitud")}
                    >
                      Mi solicitud
                    </button>
                    ; mientras mantengas la ventana abierta, se actualiza cada minuto.
                  </p>
                </article>

                <article className="uc-pregunta">
                  <h2>¿Me avisarán por correo?</h2>
                  <p>
                    Por ahora el sistema no envía un correo automático cuando cambia
                    la decisión. Consulta el resultado directamente en tu cuenta.
                  </p>
                </article>

                <article className="uc-pregunta">
                  <h2>¿Cómo puedo comunicarme con soporte?</h2>
                  {enlaceSoporte || estado?.correoSoporte ? (
                    <>
                      <p>
                        Usa cualquiera de los canales habilitados para consultar tu
                        solicitud:
                      </p>
                      <div className="uc-canales-soporte">
                        {enlaceSoporte && (
                          <a
                            className="uc-enlace-soporte"
                            href={enlaceSoporte}
                            target="_blank"
                            rel="noopener noreferrer"
                          >
                            <IconoTelefono className="uc-svg-sm" />
                            <span>WhatsApp de soporte</span>
                          </a>
                        )}
                        {estado?.correoSoporte && (
                          <a
                            className="uc-enlace-correo"
                            href={`mailto:${estado.correoSoporte}?subject=${encodeURIComponent(
                              "Consulta sobre mi solicitud en Gallera"
                            )}`}
                          >
                            <IconoCorreo />
                            <span>{estado.correoSoporte}</span>
                          </a>
                        )}
                      </div>
                    </>
                  ) : (
                    <p>
                      Aún no se configuró un canal de contacto. Vuelve a consultar
                      esta sección más adelante.
                    </p>
                  )}
                </article>
              </div>
            </section>
          )}

          {/* ==================== VISTA RECHAZADA ==================== */}
          {fueRechazada && (
            <section
              className="uc-tarjeta uc-solicitud-rechazada"
              aria-labelledby="uc-rechazo-titulo"
            >
              <div className="uc-hero uc-rechazo-hero">
                <span className="uc-rechazo-icono" aria-hidden="true">
                  <IconoAlerta className="uc-icono" />
                </span>
                <div>
                  <span className="uc-etiqueta">Estado de cuenta</span>
                  <h1 id="uc-rechazo-titulo">Solicitud rechazada</h1>
                </div>
              </div>

              <div
                className="uc-cuerpo uc-rechazo-contenido"
                role="status"
                aria-live="polite"
              >
                <p className="uc-rechazo-mensaje">
                  No hemos podido aprobar tu solicitud. Ponte en contacto con un
                  asesor para conocer los pasos disponibles.
                </p>

                {estado?.motivoRechazoSolicitudDuenio?.trim() && (
                  <div className="uc-rechazo-motivo">
                    <span>Mensaje del administrador</span>
                    <p>{estado.motivoRechazoSolicitudDuenio}</p>
                  </div>
                )}

                {enlaceSoporte ? (
                  <a
                    className="uc-enlace-soporte uc-rechazo-whatsapp"
                    href={enlaceSoporte}
                    target="_blank"
                    rel="noopener noreferrer"
                  >
                    <IconoTelefono className="uc-svg-sm" />
                    <span>Contactar a un asesor por WhatsApp</span>
                  </a>
                ) : (
                  <p className="uc-aviso-error" role="alert">
                    <IconoAlerta className="uc-svg-sm" />
                    <span>
                      No se ha configurado un número de WhatsApp para contactar al
                      asesor.
                    </span>
                  </p>
                )}
              </div>
            </section>
          )}
        </main>
      </div>
    </ProtectorRuta>
  );
}