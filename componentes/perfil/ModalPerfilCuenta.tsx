"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { apiGallera } from "@/servicios/apiServicio";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";
import { useEvento } from "@/contexto/EventoContexto";
import { useClerkGallera } from "@/contexto/ProveedorClerkOpcional";
import { useAccionPerfil } from "@/contexto/AccionPerfilContexto";
import {
  REGEX_CELULAR_PERU,
  formatearFechaLima,
  normalizarEntradaCelularPeru,
} from "@/servicios/utilidadesTorneo";
import {
  esRolOperativoBloqueadoEnEvento,
  type EmpresaColiseo,
  type RespuestaCodigoRecuperacion,
  type UsuarioSistema,
} from "@/types/gallera";
import {
  IconoAlerta,
  IconoCandado,
  IconoCheck,
  IconoEscudo,
  IconoPantalla,
  IconoRotar,
  IconoSalir,
  IconoUsuario,
} from "@/componentes/comunes/Iconos";

type PestanaPerfil = "cuenta" | "empresa" | "seguridad";

const REGEX_DNI = /^\d{8}$/;
const REGEX_RUC = /^\d{11}$/;
const REGEX_CELULAR = REGEX_CELULAR_PERU;
const REGEX_CORREO = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;

const TITULOS_PESTANA: Record<
  PestanaPerfil,
  { titulo: string; subtitulo: string }
> = {
  cuenta: {
    titulo: "Mi cuenta",
    subtitulo: "Información personal y datos de contacto de tu usuario.",
  },
  empresa: {
    titulo: "Mi empresa",
    subtitulo: "Datos del coliseo y código de acceso para tu equipo.",
  },
  seguridad: {
    titulo: "Seguridad",
    subtitulo: "Contraseña de acceso y recuperación de cuenta.",
  },
};

interface ModalPerfilCuentaPropiedades {
  abierto: boolean;
  alCerrar: () => void;
}

function IconoCerrarLocal({ className }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M6 6l12 12M18 6L6 18" />
    </svg>
  );
}

function EsqueletoPerfil({ pestana }: { pestana: PestanaPerfil }) {
  return (
    <div
      className="mpc-skeleton"
      role="status"
      aria-label="Cargando información de la cuenta"
    >
      <div className="mpc-sk-meta">
        <span className="mpc-sk-barra mpc-sk-pill" />
        <span className="mpc-sk-barra mpc-sk-pill" />
        <span className="mpc-sk-barra mpc-sk-pill" />
      </div>

      <div className="mpc-grid">
        <div
          className={`mpc-sk-campo ${
            pestana === "empresa" ? "" : "mpc-campo-full"
          }`}
        >
          <span className="mpc-sk-barra mpc-sk-sm" />
          <span className="mpc-sk-input" />
        </div>
        {pestana === "empresa" && (
          <div className="mpc-sk-campo">
            <span className="mpc-sk-barra mpc-sk-sm" />
            <span className="mpc-sk-input" />
          </div>
        )}
        <div className="mpc-sk-campo">
          <span className="mpc-sk-barra mpc-sk-sm" />
          <span className="mpc-sk-input" />
        </div>
        <div className="mpc-sk-campo">
          <span className="mpc-sk-barra mpc-sk-sm" />
          <span className="mpc-sk-input" />
        </div>
        {pestana === "empresa" && (
          <>
            <div className="mpc-sk-campo">
              <span className="mpc-sk-barra mpc-sk-sm" />
              <span className="mpc-sk-input" />
            </div>
            <div className="mpc-sk-campo">
              <span className="mpc-sk-barra mpc-sk-sm" />
              <span className="mpc-sk-input" />
            </div>
          </>
        )}
        <div className="mpc-sk-campo mpc-campo-full">
          <span className="mpc-sk-barra mpc-sk-sm" />
          <span className="mpc-sk-input" />
        </div>
      </div>

      <div className="mpc-form-acciones">
        <span className="mpc-sk-boton" />
      </div>
    </div>
  );
}

export function ModalPerfilCuenta({
  abierto,
  alCerrar,
}: ModalPerfilCuentaPropiedades) {
  const { sesion, actualizarDatosSesionLocal, cerrarSesion } =
    useAutenticacion();
  const { eventoIniciado } = useEvento();
  const { clerkHabilitado, abrirPerfilUsuarioClerk } = useClerkGallera();
  const { accionPerfil } = useAccionPerfil();

  const esDuenio = sesion?.rol === "Duenio";
  const esPropietarioPlataforma = sesion?.rol === "PropietarioPlataforma";
  const salidaBloqueadaPorEvento =
    esRolOperativoBloqueadoEnEvento(sesion?.rol) && eventoIniciado;
  const puedeGestionarSuCuenta = esDuenio || esPropietarioPlataforma;
  const esCuentaClerk = sesion?.proveedorAutenticacion === "Clerk";

  const [pestana, setPestana] = useState<PestanaPerfil>("cuenta");
  const [cargando, setCargando] = useState(false);
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [perfil, setPerfil] = useState<UsuarioSistema | null>(null);
  const [empresa, setEmpresa] = useState<EmpresaColiseo | null>(null);

  const [formCuenta, setFormCuenta] = useState({
    nombreCompleto: "",
    documentoIdentidad: "",
    telefono: "",
    correoElectronico: "",
  });

  const [formEmpresa, setFormEmpresa] = useState({
    nombreComercial: "",
    razonSocial: "",
    ruc: "",
    ciudad: "Lima",
    direccion: "",
    telefono: "",
    correoContacto: "",
  });

  const [formClave, setFormClave] = useState({
    claveActual: "",
    nuevaClave: "",
    confirmarClave: "",
  });

  const [codigoRecuperacionGenerado, setCodigoRecuperacionGenerado] =
    useState<RespuestaCodigoRecuperacion | null>(null);
  const [codigoColiseoCopiado, setCodigoColiseoCopiado] = useState(false);
  const [codigoRecCopiado, setCodigoRecCopiado] = useState(false);

  const cargarInformacion = useCallback(async () => {
    if (!sesion) return;
    setCargando(true);
    setError(null);
    try {
      const [datosPerfil, datosEmpresa] = await Promise.all([
        apiGallera.obtenerMiPerfil(),
        esDuenio ? apiGallera.obtenerEmpresaActual() : Promise.resolve(null),
      ]);

      setPerfil(datosPerfil);
      setFormCuenta({
        nombreCompleto: datosPerfil.nombreCompleto ?? "",
        documentoIdentidad: datosPerfil.documentoIdentidad ?? "",
        telefono: datosPerfil.telefono ?? "",
        correoElectronico: datosPerfil.correoElectronico ?? "",
      });

      if (datosEmpresa) {
        setEmpresa(datosEmpresa);
        setFormEmpresa({
          nombreComercial: datosEmpresa.nombreComercial ?? "",
          razonSocial: datosEmpresa.razonSocial ?? "",
          ruc: datosEmpresa.ruc ?? "",
          ciudad: datosEmpresa.ciudad ?? "Lima",
          direccion: datosEmpresa.direccion ?? "",
          telefono: datosEmpresa.telefono ?? "",
          correoContacto: datosEmpresa.correoContacto ?? "",
        });
      }
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo cargar la información de la cuenta."
      );
    } finally {
      setCargando(false);
    }
  }, [sesion, esDuenio]);

  useEffect(() => {
    if (!abierto) return;
    let cancelado = false;
    void Promise.resolve().then(() => {
      if (cancelado) return;
      setPestana("cuenta");
      setAviso(null);
      setError(null);
      setCodigoRecuperacionGenerado(null);
      setFormClave({ claveActual: "", nuevaClave: "", confirmarClave: "" });
      void cargarInformacion();
    });
    return () => {
      cancelado = true;
    };
  }, [abierto, cargarInformacion]);

  useEffect(() => {
    if (!abierto) return;
    const manejarTecla = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        alCerrar();
      }
    };
    document.addEventListener("keydown", manejarTecla);
    return () => document.removeEventListener("keydown", manejarTecla);
  }, [abierto, alCerrar]);

  useEffect(() => {
    if (!aviso) return;
    const timer = window.setTimeout(() => setAviso(null), 4500);
    return () => window.clearTimeout(timer);
  }, [aviso]);

  if (!abierto || !sesion) return null;

  const cambiarPestana = (nueva: PestanaPerfil) => {
    if (nueva === "empresa" && !esDuenio) return;
    if (nueva === "seguridad" && !puedeGestionarSuCuenta) return;
    setPestana(nueva);
    setError(null);
    setAviso(null);
  };

  const alternarPantallaCompleta = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const copiarTexto = async (texto: string, tipo: "coliseo" | "recuperacion") => {
    if (!texto) return;
    try {
      await navigator.clipboard.writeText(texto);
      if (tipo === "coliseo") {
        setCodigoColiseoCopiado(true);
        window.setTimeout(() => setCodigoColiseoCopiado(false), 2200);
      } else {
        setCodigoRecCopiado(true);
        window.setTimeout(() => setCodigoRecCopiado(false), 2200);
      }
    } catch {
      // Ignorar si el navegador restringe el portapapeles
    }
  };

  const guardarDatosCuenta = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAviso(null);

    const nombre = formCuenta.nombreCompleto.trim();

    if (nombre.length < 2) {
      setError("Ingrese su nombre completo (mínimo 2 caracteres).");
      return;
    }
    const doc = formCuenta.documentoIdentidad.trim();
    const tel = formCuenta.telefono.trim();
    const correo = formCuenta.correoElectronico.trim();
    if (doc && !REGEX_DNI.test(doc) && !REGEX_RUC.test(doc)) {
      setError("El documento debe ser un DNI de 8 dígitos o RUC de 11 dígitos.");
      return;
    }
    if (tel && !REGEX_CELULAR.test(tel)) {
      setError("El celular debe tener 9 dígitos e iniciar con 9.");
      return;
    }
    if (correo && !REGEX_CORREO.test(correo)) {
      setError("Ingrese un correo electrónico válido.");
      return;
    }

    setGuardando(true);
    try {
      const actualizado = await apiGallera.actualizarMiPerfil({
        nombreCompleto: nombre,
        documentoIdentidad: doc || undefined,
        telefono: tel || undefined,
        correoElectronico: correo || undefined,
      });
      setPerfil(actualizado);
      setFormCuenta({
        nombreCompleto: actualizado.nombreCompleto ?? "",
        documentoIdentidad: actualizado.documentoIdentidad ?? "",
        telefono: actualizado.telefono ?? "",
        correoElectronico: actualizado.correoElectronico ?? "",
      });
      actualizarDatosSesionLocal({
        nombreCompleto: actualizado.nombreCompleto,
        correoElectronico: actualizado.correoElectronico ?? null,
      });
      setAviso("Datos de tu cuenta actualizados.");
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron guardar los datos de la cuenta."
      );
    } finally {
      setGuardando(false);
    }
  };

  const guardarDatosEmpresa = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAviso(null);

    const nombreComercial = formEmpresa.nombreComercial.trim();
    const ruc = formEmpresa.ruc.trim();
    const telefono = formEmpresa.telefono.trim();
    const correoContacto = formEmpresa.correoContacto.trim();

    if (nombreComercial.length < 3) {
      setError("El nombre comercial debe tener al menos 3 caracteres.");
      return;
    }
    if (ruc && !REGEX_RUC.test(ruc)) {
      setError("El RUC debe tener exactamente 11 dígitos numéricos.");
      return;
    }
    if (telefono && !REGEX_CELULAR.test(telefono)) {
      setError("El teléfono de la empresa debe tener 9 dígitos e iniciar con 9.");
      return;
    }
    if (correoContacto && !REGEX_CORREO.test(correoContacto)) {
      setError("El correo de contacto de la empresa no tiene un formato válido.");
      return;
    }

    setGuardando(true);
    try {
      const actualizada = await apiGallera.actualizarEmpresaActual({
        nombreComercial,
        razonSocial: formEmpresa.razonSocial.trim() || undefined,
        ruc: ruc || undefined,
        ciudad: formEmpresa.ciudad.trim() || "Lima",
        direccion: formEmpresa.direccion.trim() || undefined,
        telefono: telefono || undefined,
        correoContacto: formEmpresa.correoContacto.trim() || undefined,
      });
      setEmpresa(actualizada);
      actualizarDatosSesionLocal({
        nombreEmpresa: actualizada.nombreComercial,
        codigoColiseo: actualizada.codigoAcceso,
      });
      setAviso("Datos de la empresa actualizados.");
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron guardar los datos de la empresa."
      );
    } finally {
      setGuardando(false);
    }
  };

  const guardarCambioClave = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setAviso(null);

    if (!puedeGestionarSuCuenta) {
      setError("Las credenciales del equipo solo las administra el Dueño.");
      return;
    }

    if (!formClave.claveActual) {
      setError("Ingrese su contraseña actual.");
      return;
    }
    if (formClave.nuevaClave.length < 6 || formClave.nuevaClave.length > 128) {
      setError("La nueva contraseña debe tener entre 6 y 128 caracteres.");
      return;
    }
    if (formClave.nuevaClave !== formClave.confirmarClave) {
      setError("La confirmación de la nueva contraseña no coincide.");
      return;
    }

    setGuardando(true);
    try {
      const resp = await apiGallera.cambiarMiClave({
        claveActual: formClave.claveActual,
        nuevaClave: formClave.nuevaClave,
      });
      setFormClave({ claveActual: "", nuevaClave: "", confirmarClave: "" });
      setAviso(resp.mensaje || "Contraseña actualizada.");
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar la contraseña."
      );
    } finally {
      setGuardando(false);
    }
  };

  const generarCodigoRecuperacion = async () => {
    if (!puedeGestionarSuCuenta) {
      setError("El código de recuperación solo lo administra el Dueño.");
      return;
    }
    setError(null);
    setAviso(null);
    setGuardando(true);
    try {
      const respuesta = await apiGallera.generarMiCodigoRecuperacion();
      setCodigoRecuperacionGenerado(respuesta);
      setPerfil((prev) =>
        prev ? { ...prev, tieneCodigoRecuperacionVigente: true } : prev
      );
      setAviso(respuesta.mensaje);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo generar el código de recuperación."
      );
    } finally {
      setGuardando(false);
    }
  };

  const encabezadoActual =
    !puedeGestionarSuCuenta && pestana === "cuenta"
      ? {
          titulo: "Mi cuenta",
          subtitulo: "Identidad asignada por el Dueño del Coliseo.",
        }
      : TITULOS_PESTANA[pestana];
  const cuentaModificada =
    perfil !== null &&
    (formCuenta.nombreCompleto !== (perfil.nombreCompleto ?? "") ||
      formCuenta.documentoIdentidad !== (perfil.documentoIdentidad ?? "") ||
      formCuenta.telefono !== (perfil.telefono ?? "") ||
      formCuenta.correoElectronico !== (perfil.correoElectronico ?? ""));
  const correoInvitacionAceptada =
    perfil?.estadoInvitacion === "Aceptada"
      ? perfil.correoElectronico?.trim()
      : undefined;
  const nombreMostrado =
    !puedeGestionarSuCuenta && correoInvitacionAceptada
      ? correoInvitacionAceptada
      : perfil?.nombreCompleto || sesion.nombreCompleto;
  const correoMostrado = perfil?.correoElectronico || sesion.correoElectronico;
  const codigoAcceso = empresa?.codigoAcceso || sesion.codigoColiseo || "";

  return (
    <div
      className="mpc-fondo"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) {
          alCerrar();
        }
      }}
    >
      <section
        className={`mpc-modal ${
          !puedeGestionarSuCuenta ? "mpc-modal-compacto" : ""
        }`}
        role="dialog"
        aria-modal="true"
        aria-labelledby="mpc-titulo"
      >
        {/* Riel lateral liviano */}
        <aside className="mpc-lateral">
          <div className="mpc-identidad">
            <div className="mpc-avatar">
              {sesion.fotoPerfilUrl ? (
                <Image
                  src={sesion.fotoPerfilUrl}
                  alt={sesion.nombreCompleto}
                  width={40}
                  height={40}
                  unoptimized
                  className="mpc-avatar-img"
                />
              ) : (
                <IconoUsuario className="mpc-svg-lg" />
              )}
            </div>

            <div className="mpc-identidad-texto">
              <strong title={nombreMostrado}>{nombreMostrado}</strong>
              {puedeGestionarSuCuenta && (
                <span className="mpc-identidad-sub" title={correoMostrado || ""}>
                  {esPropietarioPlataforma ? "Propietario" : "Dueño"} · @{sesion.nombreUsuario}
                </span>
              )}
            </div>

            <button
              type="button"
              className="mpc-btn-cerrar mpc-solo-movil"
              onClick={alCerrar}
              aria-label="Cerrar ventana de perfil"
            >
              <IconoCerrarLocal className="mpc-svg" />
            </button>
          </div>

          <nav className="mpc-nav" role="tablist" aria-label="Secciones de cuenta">
            <button
              type="button"
              role="tab"
              aria-selected={pestana === "cuenta"}
              onClick={() => cambiarPestana("cuenta")}
              className={`mpc-nav-item ${
                pestana === "cuenta" ? "mpc-nav-activa" : ""
              }`}
            >
              <IconoUsuario className="mpc-svg" />
              <span>Mi cuenta</span>
            </button>

            {esDuenio && (
              <button
                type="button"
                role="tab"
                aria-selected={pestana === "empresa"}
                onClick={() => cambiarPestana("empresa")}
                className={`mpc-nav-item ${
                  pestana === "empresa" ? "mpc-nav-activa" : ""
                }`}
              >
                <IconoEscudo className="mpc-svg" />
                <span>Mi empresa</span>
              </button>
            )}

            {puedeGestionarSuCuenta && (
              <button
                type="button"
                role="tab"
                aria-selected={pestana === "seguridad"}
                onClick={() => cambiarPestana("seguridad")}
                className={`mpc-nav-item ${
                  pestana === "seguridad" ? "mpc-nav-activa" : ""
                }`}
              >
                <IconoCandado className="mpc-svg" />
                <span>Seguridad</span>
              </button>
            )}
          </nav>

          <div className="mpc-lateral-pie">
            <button
              type="button"
              className="mpc-accion-sutil"
              onClick={alternarPantallaCompleta}
            >
              <IconoPantalla className="mpc-svg" />
              <span>Pantalla completa</span>
            </button>

            <button
              type="button"
              className="mpc-accion-sutil mpc-accion-peligro"
              disabled={salidaBloqueadaPorEvento}
              title={
                salidaBloqueadaPorEvento
                  ? "No es posible salir del puesto mientras el evento esté en curso"
                  : "Cerrar sesión"
              }
              onClick={() => {
                if (salidaBloqueadaPorEvento) return;
                alCerrar();
                cerrarSesion();
              }}
            >
              <IconoSalir className="mpc-svg" />
              <span>
                {salidaBloqueadaPorEvento
                  ? "Salida bloqueada (evento activo)"
                  : "Cerrar sesión"}
              </span>
            </button>
          </div>
        </aside>

        {/* Lienzo derecho */}
        <div className="mpc-principal">
          <header className="mpc-cabecera">
            <div className="mpc-cabecera-texto">
              <h2 id="mpc-titulo">{encabezadoActual.titulo}</h2>
              <p>{encabezadoActual.subtitulo}</p>
            </div>
            <button
              type="button"
              className="mpc-btn-cerrar mpc-solo-escritorio"
              onClick={alCerrar}
              aria-label="Cerrar ventana de perfil"
            >
              <IconoCerrarLocal className="mpc-svg" />
            </button>
          </header>

          <div className="mpc-cuerpo">
            {cargando ? (
              <EsqueletoPerfil pestana={pestana} />
            ) : (
              <div key={pestana} className="mpc-panel-animado">
                {pestana === "cuenta" && !puedeGestionarSuCuenta && (
                  <section className="mpc-seccion mpc-bloque-suave">
                    <h3>{nombreMostrado}</h3>
                  </section>
                )}

                {pestana === "cuenta" && puedeGestionarSuCuenta && (
                  <form onSubmit={guardarDatosCuenta} className="mpc-form">
                    <div className="mpc-meta-tira">
                      <span>
                        <strong>@{sesion.nombreUsuario}</strong>
                      </span>
                      <span className="mpc-sep" aria-hidden="true" />
                      <span>
                        {esCuentaClerk ? "Cuenta vinculada (Clerk)" : "Cuenta local"}
                      </span>
                      <span className="mpc-sep" aria-hidden="true" />
                      <span>
                        Último ingreso:{" "}
                        <strong>
                          {perfil?.ultimoAcceso
                            ? formatearFechaLima(perfil.ultimoAcceso)
                            : "Sesión activa"}
                        </strong>
                      </span>
                    </div>

                    <div className="mpc-grid">
                      <label className="mpc-campo mpc-campo-full">
                        <span>Nombre completo</span>
                        <input
                          type="text"
                          required
                          minLength={2}
                          maxLength={120}
                          value={formCuenta.nombreCompleto}
                          onChange={(e) =>
                            setFormCuenta((prev) => ({
                              ...prev,
                              nombreCompleto: e.target.value,
                            }))
                          }
                        />
                      </label>

                      <label className="mpc-campo">
                        <span>DNI (8) o RUC (11)</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={11}
                          placeholder="Ej. 45891234"
                          value={formCuenta.documentoIdentidad}
                          onChange={(e) =>
                            setFormCuenta((prev) => ({
                              ...prev,
                              documentoIdentidad: e.target.value.replace(
                                /\D/g,
                                ""
                              ),
                            }))
                          }
                        />
                      </label>

                      <label className="mpc-campo">
                        <span>Celular (+51)</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={9}
                          pattern="9[0-9]{8}"
                          title="Celular peruano de 9 dígitos que inicie con 9"
                          placeholder="Ej. 987654321"
                          value={formCuenta.telefono}
                          onChange={(e) =>
                            setFormCuenta((prev) => ({
                              ...prev,
                              telefono: normalizarEntradaCelularPeru(
                                e.target.value,
                                prev.telefono
                              ),
                            }))
                          }
                        />
                      </label>

                      <label className="mpc-campo mpc-campo-full">
                        <span>Correo electrónico</span>
                        <input
                          type="email"
                          maxLength={150}
                          placeholder="correo@ejemplo.com"
                          value={formCuenta.correoElectronico}
                          onChange={(e) =>
                            setFormCuenta((prev) => ({
                              ...prev,
                              correoElectronico: e.target.value,
                            }))
                          }
                        />
                      </label>
                    </div>

                    {cuentaModificada && (
                      <div className="mpc-form-acciones">
                        <button
                          type="submit"
                          disabled={guardando}
                          className="mpc-btn-primario"
                        >
                          {guardando ? "Guardando..." : "Guardar cambios"}
                        </button>
                      </div>
                    )}

                    {accionPerfil && (
                      <>
                        <hr className="mpc-divisor" />
                        <section className="mpc-seccion">
                          <div className="mpc-seccion-cab">
                            <div>
                              <h3>Acción rápida del módulo</h3>
                              <p>
                                Ejecuta la actualización del panel en el que te
                                encuentras.
                              </p>
                            </div>
                            <button
                              type="button"
                              className="mpc-btn-secundario"
                              disabled={accionPerfil.cargando}
                              onClick={() => {
                                void accionPerfil.alEjecutar();
                                alCerrar();
                              }}
                            >
                              <IconoRotar className="mpc-svg" />
                              <span>
                                {accionPerfil.cargando
                                  ? "Actualizando..."
                                  : accionPerfil.etiqueta}
                              </span>
                            </button>
                          </div>
                        </section>
                      </>
                    )}
                  </form>
                )}

                {pestana === "empresa" && esDuenio && (
                  <form onSubmit={guardarDatosEmpresa} className="mpc-form">
                    <div className="mpc-destacado">
                      <div className="mpc-destacado-info">
                        <div className="mpc-destacado-linea">
                          <span className="mpc-etiqueta-mini">
                            Código del coliseo
                          </span>
                          <strong className="mpc-codigo-valor">
                            {codigoAcceso || "—"}
                          </strong>
                        </div>
                        <div className="mpc-meta-tira mpc-meta-compacta">
                          <span>
                            <strong>{empresa?.totalEventos ?? 0}</strong> eventos
                          </span>
                          <span className="mpc-sep" aria-hidden="true" />
                          <span>
                            <strong>{empresa?.totalUsuariosActivos ?? 1}</strong>{" "}
                            en equipo
                          </span>
                          {empresa?.fechaRegistro && (
                            <>
                              <span className="mpc-sep" aria-hidden="true" />
                              <span>
                                Desde {formatearFechaLima(empresa.fechaRegistro)}
                              </span>
                            </>
                          )}
                        </div>
                      </div>
                      <button
                        type="button"
                        className={`mpc-btn-secundario ${
                          codigoColiseoCopiado ? "mpc-btn-exito" : ""
                        }`}
                        disabled={!codigoAcceso}
                        onClick={() => void copiarTexto(codigoAcceso, "coliseo")}
                      >
                        {codigoColiseoCopiado && (
                          <IconoCheck className="mpc-svg" />
                        )}
                        <span>
                          {codigoColiseoCopiado ? "Copiado" : "Copiar"}
                        </span>
                      </button>
                    </div>

                    <div className="mpc-grid">
                      <label className="mpc-campo">
                        <span>Nombre comercial</span>
                        <input
                          type="text"
                          required
                          minLength={3}
                          maxLength={150}
                          value={formEmpresa.nombreComercial}
                          onChange={(e) =>
                            setFormEmpresa((prev) => ({
                              ...prev,
                              nombreComercial: e.target.value,
                            }))
                          }
                        />
                      </label>

                      <label className="mpc-campo">
                        <span>Razón social</span>
                        <input
                          type="text"
                          maxLength={180}
                          value={formEmpresa.razonSocial}
                          onChange={(e) =>
                            setFormEmpresa((prev) => ({
                              ...prev,
                              razonSocial: e.target.value,
                            }))
                          }
                        />
                      </label>

                      <label className="mpc-campo">
                        <span>RUC (11 dígitos)</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={11}
                          placeholder="20XXXXXXXXX"
                          value={formEmpresa.ruc}
                          onChange={(e) =>
                            setFormEmpresa((prev) => ({
                              ...prev,
                              ruc: e.target.value.replace(/\D/g, ""),
                            }))
                          }
                        />
                      </label>

                      <label className="mpc-campo">
                        <span>Ciudad</span>
                        <input
                          type="text"
                          maxLength={80}
                          value={formEmpresa.ciudad}
                          onChange={(e) =>
                            setFormEmpresa((prev) => ({
                              ...prev,
                              ciudad: e.target.value,
                            }))
                          }
                        />
                      </label>

                      <label className="mpc-campo">
                        <span>Teléfono de contacto</span>
                        <input
                          type="text"
                          inputMode="numeric"
                          maxLength={9}
                          pattern="9[0-9]{8}"
                          title="Celular peruano de 9 dígitos que inicie con 9"
                          placeholder="9XXXXXXXX"
                          value={formEmpresa.telefono}
                          onChange={(e) =>
                            setFormEmpresa((prev) => ({
                              ...prev,
                              telefono: normalizarEntradaCelularPeru(
                                e.target.value,
                                prev.telefono
                              ),
                            }))
                          }
                        />
                      </label>

                      <label className="mpc-campo">
                        <span>Correo de contacto</span>
                        <input
                          type="email"
                          maxLength={150}
                          value={formEmpresa.correoContacto}
                          onChange={(e) =>
                            setFormEmpresa((prev) => ({
                              ...prev,
                              correoContacto: e.target.value,
                            }))
                          }
                        />
                      </label>

                      <label className="mpc-campo mpc-campo-full">
                        <span>Dirección del coliseo</span>
                        <input
                          type="text"
                          maxLength={200}
                          value={formEmpresa.direccion}
                          onChange={(e) =>
                            setFormEmpresa((prev) => ({
                              ...prev,
                              direccion: e.target.value,
                            }))
                          }
                        />
                      </label>
                    </div>

                    <div className="mpc-form-acciones">
                      <button
                        type="submit"
                        disabled={guardando}
                        className="mpc-btn-primario"
                      >
                        {guardando ? "Guardando..." : "Guardar empresa"}
                      </button>
                    </div>
                  </form>
                )}

                {pestana === "seguridad" && puedeGestionarSuCuenta && (
                  <div className="mpc-secciones">
                    {esCuentaClerk ? (
                      <section className="mpc-seccion mpc-bloque-suave">
                        <h3>Acceso vinculado con Clerk</h3>
                        <p>
                          Tu contraseña, proveedores conectados y recuperación
                          se administran directamente desde tu cuenta vinculada.
                        </p>
                        {clerkHabilitado && (
                          <div className="mpc-seccion-acciones">
                            <button
                              type="button"
                              className="mpc-btn-primario"
                              onClick={() => {
                                alCerrar();
                                abrirPerfilUsuarioClerk();
                              }}
                            >
                              Gestionar cuenta en Clerk
                            </button>
                          </div>
                        )}
                      </section>
                    ) : (
                      <>
                        <form onSubmit={guardarCambioClave} className="mpc-seccion">
                          <div className="mpc-seccion-cab">
                            <div>
                              <h3>Cambiar contraseña</h3>
                              <p>
                                Usa al menos 6 caracteres para mantener tu cuenta
                                protegida.
                              </p>
                            </div>
                          </div>

                          <div className="mpc-grid">
                            <label className="mpc-campo mpc-campo-full">
                              <span>Contraseña actual</span>
                              <input
                                type="password"
                                required
                                autoComplete="current-password"
                                value={formClave.claveActual}
                                onChange={(e) =>
                                  setFormClave((prev) => ({
                                    ...prev,
                                    claveActual: e.target.value,
                                  }))
                                }
                              />
                            </label>

                            <label className="mpc-campo">
                              <span>Nueva contraseña</span>
                              <input
                                type="password"
                                required
                                minLength={6}
                                autoComplete="new-password"
                                value={formClave.nuevaClave}
                                onChange={(e) =>
                                  setFormClave((prev) => ({
                                    ...prev,
                                    nuevaClave: e.target.value,
                                  }))
                                }
                              />
                            </label>

                            <label className="mpc-campo">
                              <span>Confirmar contraseña</span>
                              <input
                                type="password"
                                required
                                minLength={6}
                                autoComplete="new-password"
                                value={formClave.confirmarClave}
                                onChange={(e) =>
                                  setFormClave((prev) => ({
                                    ...prev,
                                    confirmarClave: e.target.value,
                                  }))
                                }
                              />
                            </label>
                          </div>

                          <div className="mpc-form-acciones">
                            <button
                              type="submit"
                              disabled={guardando}
                              className="mpc-btn-primario"
                            >
                              {guardando
                                ? "Actualizando..."
                                : "Actualizar contraseña"}
                            </button>
                          </div>
                        </form>

                        <hr className="mpc-divisor" />

                        <section className="mpc-seccion">
                          <div className="mpc-seccion-cab">
                            <div>
                              <div className="mpc-titulo-con-tag">
                                <h3>Código de recuperación</h3>
                                <span
                                  className={`mpc-estado-tag ${
                                    perfil?.tieneCodigoRecuperacionVigente
                                      ? "mpc-tag-ok"
                                      : "mpc-tag-neutro"
                                  }`}
                                >
                                  {perfil?.tieneCodigoRecuperacionVigente
                                    ? "Activo"
                                    : "Sin código"}
                                </span>
                              </div>
                              <p>
                                Código de un solo uso para recuperar tu acceso si
                                olvidas tu contraseña.
                              </p>
                            </div>

                            <button
                              type="button"
                              disabled={guardando}
                              className="mpc-btn-secundario"
                              onClick={() => void generarCodigoRecuperacion()}
                            >
                              {perfil?.tieneCodigoRecuperacionVigente
                                ? "Regenerar código"
                                : "Generar código"}
                            </button>
                          </div>

                          {codigoRecuperacionGenerado && (
                            <div className="mpc-destacado">
                              <div className="mpc-destacado-info">
                                <span className="mpc-etiqueta-mini">
                                  Guarda este código ahora
                                </span>
                                <strong className="mpc-codigo-valor">
                                  {codigoRecuperacionGenerado.codigoRecuperacion}
                                </strong>
                                <small>
                                  Válido hasta{" "}
                                  {formatearFechaLima(
                                    codigoRecuperacionGenerado.expiraUtc
                                  )}
                                </small>
                              </div>
                              <button
                                type="button"
                                className={`mpc-btn-secundario ${
                                  codigoRecCopiado ? "mpc-btn-exito" : ""
                                }`}
                                onClick={() =>
                                  void copiarTexto(
                                    codigoRecuperacionGenerado.codigoRecuperacion,
                                    "recuperacion"
                                  )
                                }
                              >
                                {codigoRecCopiado && (
                                  <IconoCheck className="mpc-svg" />
                                )}
                                <span>
                                  {codigoRecCopiado ? "Copiado" : "Copiar"}
                                </span>
                              </button>
                            </div>
                          )}
                        </section>
                      </>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Toast flotante sin saltos de layout */}
          {(aviso || error) && (
            <div className="mpc-toast-wrap" aria-live="polite">
              <div
                className={`mpc-alerta ${
                  error ? "mpc-alerta-error" : "mpc-alerta-ok"
                }`}
                role={error ? "alert" : "status"}
              >
                {error ? (
                  <IconoAlerta className="mpc-svg" />
                ) : (
                  <IconoCheck className="mpc-svg" />
                )}
                <span>{error || aviso}</span>
                <button
                  type="button"
                  onClick={() => {
                    setAviso(null);
                    setError(null);
                  }}
                  aria-label="Ocultar mensaje"
                  className="mpc-alerta-x"
                >
                  <IconoCerrarLocal className="mpc-svg-xs" />
                </button>
              </div>
            </div>
          )}

          {/* Pie visible únicamente en móvil/tablet */}
          <footer className="mpc-pie-movil">
            <button
              type="button"
              className="mpc-btn-secundario"
              onClick={alternarPantallaCompleta}
            >
              <IconoPantalla className="mpc-svg" />
              <span>Pantalla completa</span>
            </button>

            <button
              type="button"
              className="mpc-btn-peligro"
              disabled={salidaBloqueadaPorEvento}
              title={
                salidaBloqueadaPorEvento
                  ? "No es posible salir del puesto mientras el evento esté en curso"
                  : "Cerrar sesión"
              }
              onClick={() => {
                if (salidaBloqueadaPorEvento) return;
                alCerrar();
                cerrarSesion();
              }}
            >
              <IconoSalir className="mpc-svg" />
              <span>
                {salidaBloqueadaPorEvento
                  ? "Salida bloqueada"
                  : "Cerrar sesión"}
              </span>
            </button>
          </footer>
        </div>
      </section>

      <style>{`
        @keyframes mpcFondoIn {
          from { opacity: 0; }
          to { opacity: 1; }
        }

        @keyframes mpcModalIn {
          from {
            opacity: 0;
            transform: translateY(8px) scale(0.985);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes mpcSheetIn {
          from {
            opacity: 0;
            transform: translateY(24px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes mpcPanelIn {
          from {
            opacity: 0;
            transform: translateY(4px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }

        @keyframes mpcToastIn {
          from {
            opacity: 0;
            transform: translateY(8px) scale(0.98);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        .mpc-fondo {
          position: fixed;
          inset: 0;
          z-index: 120;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
          background: rgb(15 23 42 / 40%);
          backdrop-filter: blur(6px);
          -webkit-backdrop-filter: blur(6px);
          overscroll-behavior: contain;
          animation: mpcFondoIn 180ms ease-out;
        }

        .mpc-modal {
          --mpc-bg: #ffffff;
          --mpc-rail: #f7f8fa;
          --mpc-surface: #f5f7fa;
          --mpc-input: #ffffff;
          --mpc-input-hover: #fbfcfd;
          --mpc-hover: rgb(15 23 42 / 5%);
          --mpc-border: rgb(15 23 42 / 8%);
          --mpc-border-strong: rgb(15 23 42 / 15%);
          --mpc-text: #0f172a;
          --mpc-muted: #64748b;
          --mpc-accent: #1b5a87;
          --mpc-accent-soft: rgb(27 90 135 / 9%);
          --mpc-accent-ring: rgb(27 90 135 / 18%);
          --mpc-accent-text: #ffffff;
          --mpc-danger-bg: #fef2f2;
          --mpc-danger-border: #fecaca;
          --mpc-danger-text: #b91c1c;
          --mpc-ok-bg: #ecfdf5;
          --mpc-ok-border: #a7f3d0;
          --mpc-ok-text: #047857;
          --mpc-sk-a: #edf1f5;
          --mpc-sk-b: #f7f9fb;

          width: min(740px, 100%);
          height: auto;
          min-height: min(430px, 88dvh);
          max-height: 90dvh;
          display: grid;
          grid-template-columns: 208px minmax(0, 1fr);
          grid-template-rows: minmax(0, 1fr);
          border: 1px solid var(--mpc-border);
          border-radius: 18px;
          background: var(--mpc-bg);
          color: var(--mpc-text);
          box-shadow:
            0 28px 64px -18px rgb(15 23 42 / 26%),
            0 4px 14px -4px rgb(15 23 42 / 8%);
          overflow: hidden;
          animation: mpcModalIn 220ms cubic-bezier(0.16, 1, 0.3, 1);
          -webkit-font-smoothing: antialiased;
        }

        .mpc-modal *,
        .mpc-modal *::before,
        .mpc-modal *::after {
          box-sizing: border-box;
        }

        .mpc-svg { width: 16px; height: 16px; flex-shrink: 0; }
        .mpc-svg-xs { width: 12px; height: 12px; flex-shrink: 0; }
        .mpc-svg-lg { width: 19px; height: 19px; flex-shrink: 0; }

        /* Vista simple (solo identidad): modal compacto que se ajusta al contenido */
        .mpc-modal.mpc-modal-compacto {
          width: min(520px, 100%);
          min-height: 0;
          grid-template-columns: 184px minmax(0, 1fr);
        }
        .mpc-modal-compacto .mpc-cuerpo {
          padding-bottom: 20px;
        }

        /* Riel lateral */
        .mpc-lateral {
          display: flex;
          flex-direction: column;
          min-height: 0;
          background: var(--mpc-rail);
          border-right: 1px solid var(--mpc-border);
          padding: 18px 12px 14px;
          gap: 16px;
        }

        .mpc-identidad {
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 4px 6px 14px;
          border-bottom: 1px solid var(--mpc-border);
          min-width: 0;
        }

        .mpc-avatar {
          width: 40px;
          height: 40px;
          border-radius: 999px;
          background: var(--mpc-accent-soft);
          color: var(--mpc-accent);
          box-shadow: 0 0 0 1px var(--mpc-border);
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          flex-shrink: 0;
        }
        .mpc-avatar-img {
          width: 40px;
          height: 40px;
          object-fit: cover;
        }

        .mpc-identidad-texto {
          display: flex;
          flex-direction: column;
          min-width: 0;
          flex: 1;
          gap: 2px;
        }
        .mpc-identidad-texto strong {
          font-size: 13px;
          font-weight: 650;
          line-height: 1.25;
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .mpc-identidad-sub {
          font-size: 11px;
          color: var(--mpc-muted);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }

        .mpc-nav {
          display: flex;
          flex-direction: column;
          gap: 2px;
          flex: 1;
          min-height: 0;
        }

        .mpc-nav-item {
          position: relative;
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          padding: 9px 12px;
          border: none;
          border-radius: 10px;
          background: transparent;
          color: var(--mpc-muted);
          font-size: 13px;
          font-weight: 550;
          text-align: left;
          cursor: pointer;
          transition:
            background-color 160ms ease,
            color 160ms ease,
            transform 120ms ease;
        }
        .mpc-nav-item:hover {
          background: var(--mpc-hover);
          color: var(--mpc-text);
        }
        .mpc-nav-item:active {
          transform: scale(0.985);
        }
        .mpc-nav-activa,
        .mpc-nav-activa:hover {
          background: var(--mpc-accent-soft);
          color: var(--mpc-accent);
          font-weight: 620;
        }
        .mpc-nav-activa::before {
          content: "";
          position: absolute;
          left: -12px;
          top: 9px;
          bottom: 9px;
          width: 3px;
          border-radius: 0 3px 3px 0;
          background: var(--mpc-accent);
        }

        .mpc-lateral-pie {
          display: flex;
          flex-direction: column;
          gap: 2px;
          padding-top: 10px;
          border-top: 1px solid var(--mpc-border);
        }

        .mpc-accion-sutil {
          display: flex;
          align-items: center;
          gap: 10px;
          width: 100%;
          padding: 8px 12px;
          border: none;
          border-radius: 9px;
          background: transparent;
          color: var(--mpc-muted);
          font-size: 12.5px;
          font-weight: 550;
          text-align: left;
          cursor: pointer;
          transition: background-color 150ms ease, color 150ms ease;
        }
        .mpc-accion-sutil:hover:not(:disabled) {
          background: var(--mpc-hover);
          color: var(--mpc-text);
        }
        .mpc-accion-sutil:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }
        .mpc-accion-peligro {
          color: var(--mpc-danger-text);
        }
        .mpc-accion-peligro:hover:not(:disabled) {
          background: var(--mpc-danger-bg);
          color: var(--mpc-danger-text);
        }

        /* Lienzo derecho */
        .mpc-principal {
          position: relative;
          display: flex;
          flex-direction: column;
          min-width: 0;
          min-height: 0;
          overflow: hidden;
        }

        .mpc-cabecera {
          flex-shrink: 0;
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          padding: 22px 28px 14px;
          border-bottom: 1px solid var(--mpc-border);
        }
        .mpc-cabecera-texto h2 {
          margin: 0;
          font-size: 17px;
          font-weight: 700;
          letter-spacing: -0.015em;
          line-height: 1.2;
        }
        .mpc-cabecera-texto p {
          margin: 4px 0 0;
          font-size: 12.5px;
          color: var(--mpc-muted);
          line-height: 1.4;
        }

        .mpc-btn-cerrar {
          width: 32px;
          height: 32px;
          border-radius: 999px;
          border: none;
          background: transparent;
          color: var(--mpc-muted);
          font-size: 20px;
          line-height: 1;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          flex-shrink: 0;
          transition: background-color 150ms ease, color 150ms ease, transform 120ms ease;
        }
        .mpc-btn-cerrar:hover {
          background: var(--mpc-hover);
          color: var(--mpc-text);
        }
        .mpc-btn-cerrar:active {
          transform: scale(0.92);
        }

        .mpc-cuerpo {
          flex: 1 1 auto;
          min-height: 0;
          overflow-y: auto;
          overscroll-behavior: contain;
          padding: 20px 28px 26px;
          scrollbar-width: thin;
          scrollbar-color: var(--mpc-border-strong) transparent;
        }
        .mpc-cuerpo::-webkit-scrollbar {
          width: 6px;
        }
        .mpc-cuerpo::-webkit-scrollbar-thumb {
          background: var(--mpc-border-strong);
          border-radius: 999px;
        }

        .mpc-panel-animado {
          animation: mpcPanelIn 190ms cubic-bezier(0.16, 1, 0.3, 1);
        }

        /* Toast flotante */
        .mpc-toast-wrap {
          position: absolute;
          left: 28px;
          bottom: 18px;
          max-width: calc(100% - 56px);
          z-index: 10;
          pointer-events: none;
        }

        .mpc-alerta {
          pointer-events: auto;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 9px 12px;
          border-radius: 11px;
          font-size: 12.5px;
          font-weight: 600;
          box-shadow: 0 10px 26px -8px rgb(0 0 0 / 22%);
          animation: mpcToastIn 200ms cubic-bezier(0.16, 1, 0.3, 1);
        }
        .mpc-alerta span {
          min-width: 0;
          line-height: 1.35;
        }
        .mpc-alerta-x {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: none;
          background: transparent;
          color: inherit;
          opacity: 0.6;
          line-height: 1;
          cursor: pointer;
          padding: 4px;
          border-radius: 6px;
        }
        .mpc-alerta-x:hover {
          opacity: 1;
        }
        .mpc-alerta-ok {
          background: var(--mpc-ok-bg);
          border: 1px solid var(--mpc-ok-border);
          color: var(--mpc-ok-text);
        }
        .mpc-alerta-error {
          background: var(--mpc-danger-bg);
          border: 1px solid var(--mpc-danger-border);
          color: var(--mpc-danger-text);
        }

        /* Tira de metadatos ligera */
        .mpc-meta-tira {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
          font-size: 12px;
          color: var(--mpc-muted);
          font-variant-numeric: tabular-nums;
        }
        .mpc-meta-tira strong {
          color: var(--mpc-text);
          font-weight: 600;
        }
        .mpc-meta-compacta {
          margin-top: 4px;
          font-size: 11.5px;
        }
        .mpc-sep {
          width: 3px;
          height: 3px;
          border-radius: 999px;
          background: var(--mpc-border-strong);
          flex-shrink: 0;
        }

        /* Bloque destacado (código de coliseo / recuperación) */
        .mpc-destacado {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          padding: 13px 15px;
          border-radius: 12px;
          background: var(--mpc-surface);
          border: 1px solid var(--mpc-border);
        }
        .mpc-destacado-info {
          min-width: 0;
        }
        .mpc-destacado-linea {
          display: flex;
          align-items: baseline;
          gap: 10px;
          flex-wrap: wrap;
        }
        .mpc-etiqueta-mini {
          font-size: 10.5px;
          font-weight: 700;
          color: var(--mpc-accent);
          text-transform: uppercase;
          letter-spacing: 0.06em;
        }
        .mpc-codigo-valor {
          display: block;
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 15.5px;
          font-weight: 750;
          letter-spacing: 0.06em;
          color: var(--mpc-text);
          overflow-wrap: anywhere;
        }
        .mpc-destacado-linea .mpc-codigo-valor {
          display: inline;
        }
        .mpc-destacado small {
          display: block;
          margin-top: 3px;
          font-size: 11.5px;
          color: var(--mpc-muted);
        }

        /* Formularios y secciones */
        .mpc-form,
        .mpc-secciones {
          display: flex;
          flex-direction: column;
          gap: 18px;
        }

        .mpc-seccion {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        .mpc-bloque-suave {
          padding: 18px;
          border-radius: 12px;
          background: var(--mpc-surface);
          border: 1px solid var(--mpc-border);
        }
        .mpc-seccion h3 {
          margin: 0;
          font-size: 13.5px;
          font-weight: 650;
        }
        .mpc-seccion p {
          margin: 3px 0 0;
          font-size: 12px;
          color: var(--mpc-muted);
          line-height: 1.5;
        }
        .mpc-seccion-cab {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
        }
        .mpc-titulo-con-tag {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .mpc-seccion-acciones {
          display: flex;
          align-items: center;
          gap: 8px;
          padding-top: 4px;
        }

        .mpc-divisor {
          border: none;
          border-top: 1px solid var(--mpc-border);
          margin: 2px 0;
        }

        .mpc-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 14px;
        }
        .mpc-campo {
          display: flex;
          flex-direction: column;
          gap: 6px;
          min-width: 0;
        }
        .mpc-campo-full {
          grid-column: 1 / -1;
        }
        .mpc-campo span {
          font-size: 12px;
          font-weight: 600;
          color: #475569;
        }
        .mpc-campo input {
          height: 38px;
          width: 100%;
          padding: 0 12px;
          border-radius: 10px;
          border: 1px solid var(--mpc-border-strong);
          background: var(--mpc-input);
          color: var(--mpc-text);
          font-size: 13.5px;
          transition:
            border-color 150ms ease,
            background-color 150ms ease,
            box-shadow 150ms ease;
        }
        .mpc-campo input::placeholder {
          color: #94a3b8;
        }
        .mpc-campo input:hover {
          background: var(--mpc-input-hover);
          border-color: rgb(15 23 42 / 24%);
        }
        .mpc-campo input:focus {
          outline: none;
          border-color: var(--mpc-accent);
          background: var(--mpc-input);
          box-shadow: 0 0 0 3px var(--mpc-accent-ring);
        }

        .mpc-form-acciones {
          display: flex;
          justify-content: flex-end;
          gap: 8px;
          padding-top: 2px;
        }

        .mpc-estado-tag {
          padding: 2px 9px;
          border-radius: 999px;
          font-size: 10.5px;
          font-weight: 650;
          white-space: nowrap;
        }
        .mpc-tag-ok {
          background: var(--mpc-ok-bg);
          color: var(--mpc-ok-text);
        }
        .mpc-tag-neutro {
          background: var(--mpc-hover);
          color: var(--mpc-muted);
        }

        /* Botones */
        .mpc-btn-primario,
        .mpc-btn-secundario,
        .mpc-btn-peligro {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          height: 36px;
          padding: 0 15px;
          border-radius: 10px;
          font-size: 12.5px;
          font-weight: 600;
          cursor: pointer;
          border: 1px solid transparent;
          white-space: nowrap;
          transition:
            opacity 140ms ease,
            border-color 140ms ease,
            background-color 140ms ease,
            color 140ms ease,
            box-shadow 140ms ease,
            transform 110ms ease;
        }
        .mpc-btn-primario:active:not(:disabled),
        .mpc-btn-secundario:active:not(:disabled),
        .mpc-btn-peligro:active:not(:disabled) {
          transform: scale(0.975);
        }
        .mpc-btn-primario {
          background: var(--mpc-accent);
          color: var(--mpc-accent-text);
          box-shadow: 0 1px 2px rgb(15 23 42 / 14%);
        }
        .mpc-btn-primario:hover:not(:disabled) {
          opacity: 0.92;
          box-shadow: 0 4px 12px -4px rgb(27 90 135 / 50%);
        }
        .mpc-btn-secundario {
          background: var(--mpc-bg);
          border-color: var(--mpc-border-strong);
          color: var(--mpc-text);
        }
        .mpc-btn-secundario:hover:not(:disabled) {
          border-color: var(--mpc-accent);
          background: var(--mpc-accent-soft);
          color: var(--mpc-accent);
        }
        .mpc-btn-exito,
        .mpc-btn-exito:hover:not(:disabled) {
          border-color: var(--mpc-ok-border);
          background: var(--mpc-ok-bg);
          color: var(--mpc-ok-text);
        }
        .mpc-btn-peligro {
          background: var(--mpc-danger-bg);
          border-color: var(--mpc-danger-border);
          color: var(--mpc-danger-text);
        }
        .mpc-btn-primario:disabled,
        .mpc-btn-secundario:disabled,
        .mpc-btn-peligro:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .mpc-nav-item:focus-visible,
        .mpc-accion-sutil:focus-visible,
        .mpc-btn-cerrar:focus-visible,
        .mpc-btn-primario:focus-visible,
        .mpc-btn-secundario:focus-visible,
        .mpc-btn-peligro:focus-visible {
          outline: 2px solid var(--mpc-accent);
          outline-offset: 2px;
        }

        /* Skeleton */
        @keyframes mpcShimmer {
          0% { background-position: 200% 0; }
          100% { background-position: -200% 0; }
        }
        .mpc-skeleton {
          display: flex;
          flex-direction: column;
          gap: 18px;
        }
        .mpc-sk-meta {
          display: flex;
          gap: 10px;
        }
        .mpc-sk-campo {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .mpc-sk-barra,
        .mpc-sk-input,
        .mpc-sk-boton {
          display: block;
          border-radius: 7px;
          background: linear-gradient(
            90deg,
            var(--mpc-sk-a) 25%,
            var(--mpc-sk-b) 50%,
            var(--mpc-sk-a) 75%
          );
          background-size: 200% 100%;
          animation: mpcShimmer 1.3s ease-in-out infinite;
        }
        .mpc-sk-pill { width: 92px; height: 14px; }
        .mpc-sk-sm { width: 38%; height: 11px; }
        .mpc-sk-input { width: 100%; height: 38px; border-radius: 10px; }
        .mpc-sk-boton { width: 136px; height: 36px; border-radius: 10px; }

        @media (prefers-reduced-motion: reduce) {
          .mpc-fondo,
          .mpc-modal,
          .mpc-panel-animado,
          .mpc-alerta,
          .mpc-sk-barra,
          .mpc-sk-input,
          .mpc-sk-boton {
            animation: none;
          }
        }

        .mpc-solo-movil,
        .mpc-pie-movil {
          display: none;
        }

        /* Tablet / escritorio angosto */
        @media (max-width: 780px) and (min-width: 701px) {
          .mpc-modal {
            grid-template-columns: 188px minmax(0, 1fr);
          }
          .mpc-modal.mpc-modal-compacto {
            grid-template-columns: 172px minmax(0, 1fr);
          }
          .mpc-cabecera {
            padding: 20px 22px 12px;
          }
          .mpc-cuerpo {
            padding: 18px 22px 22px;
          }
          .mpc-toast-wrap {
            left: 22px;
            max-width: calc(100% - 44px);
          }
        }

        /* Pantallas de poca altura */
        @media (max-height: 660px) {
          .mpc-modal {
            min-height: 0;
            max-height: 94dvh;
          }
          .mpc-cabecera {
            padding: 16px 24px 10px;
          }
          .mpc-cuerpo {
            padding: 14px 24px 18px;
          }
          .mpc-form,
          .mpc-secciones {
            gap: 13px;
          }
          .mpc-grid {
            gap: 10px;
          }
          .mpc-campo input {
            height: 35px;
          }
        }

        /* Móvil: hoja inferior */
        @media (max-width: 700px) {
          .mpc-fondo {
            padding: 0;
            align-items: flex-end;
          }
          .mpc-modal,
          .mpc-modal.mpc-modal-compacto {
            width: 100%;
            height: auto;
            min-height: 0;
            max-height: 92dvh;
            border-radius: 20px 20px 0 0;
            border-bottom: none;
            grid-template-columns: minmax(0, 1fr);
            grid-template-rows: auto minmax(0, 1fr);
            animation: mpcSheetIn 260ms cubic-bezier(0.16, 1, 0.3, 1);
          }
          .mpc-lateral {
            border-right: none;
            border-bottom: 1px solid var(--mpc-border);
            padding: 14px 14px 10px;
            gap: 10px;
          }
          .mpc-identidad {
            padding: 0;
            border-bottom: none;
          }
          .mpc-nav {
            flex-direction: row;
            overflow-x: auto;
            gap: 6px;
            scrollbar-width: none;
          }
          .mpc-nav::-webkit-scrollbar {
            display: none;
          }
          .mpc-nav-item {
            width: auto;
            flex-shrink: 0;
            padding: 8px 13px;
            font-size: 12.5px;
            border-radius: 999px;
          }
          .mpc-nav-activa::before {
            display: none;
          }
          .mpc-lateral-pie,
          .mpc-solo-escritorio {
            display: none;
          }
          .mpc-solo-movil {
            display: inline-flex;
          }
          .mpc-cabecera {
            padding: 14px 16px 10px;
          }
          .mpc-cuerpo {
            padding: 16px 16px 18px;
          }
          .mpc-grid {
            grid-template-columns: minmax(0, 1fr);
          }
          .mpc-campo input {
            height: 42px;
            font-size: 16px; /* evita el zoom automático en iOS */
          }
          .mpc-btn-primario,
          .mpc-btn-secundario,
          .mpc-btn-peligro {
            height: 42px;
          }
          .mpc-form-acciones .mpc-btn-primario {
            width: 100%;
          }
          .mpc-destacado .mpc-btn-secundario {
            width: 100%;
          }
          .mpc-seccion-cab > .mpc-btn-secundario {
            width: 100%;
          }
          .mpc-toast-wrap {
            left: 16px;
            right: 16px;
            bottom: calc(72px + env(safe-area-inset-bottom, 0px));
            max-width: none;
          }
          .mpc-alerta {
            width: 100%;
          }
          .mpc-alerta span {
            flex: 1;
          }
          .mpc-pie-movil {
            flex-shrink: 0;
            display: grid;
            grid-template-columns: 1fr 1fr;
            align-items: center;
            gap: 8px;
            padding: 10px 16px calc(10px + env(safe-area-inset-bottom, 0px));
            border-top: 1px solid var(--mpc-border);
            background: var(--mpc-rail);
          }
        }

        @media (max-width: 380px) {
          .mpc-pie-movil {
            grid-template-columns: minmax(0, 1fr);
          }
        }
      `}</style>
    </div>
  );
}