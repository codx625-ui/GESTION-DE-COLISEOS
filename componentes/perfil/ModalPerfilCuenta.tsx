"use client";

import React, { useCallback, useEffect, useState } from "react";
import Image from "next/image";
import { apiGallera } from "@/servicios/apiServicio";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";
import { useEvento } from "@/contexto/EventoContexto";
import { useClerkGallera } from "@/contexto/ProveedorClerkOpcional";
import { useTema } from "@/contexto/TemaContexto";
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
  IconoLuna,
  IconoPantalla,
  IconoRotar,
  IconoSalir,
  IconoSol,
  IconoUsuario,
} from "@/componentes/comunes/Iconos";

type PestanaPerfil = "cuenta" | "empresa" | "seguridad" | "apariencia";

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
  apariencia: {
    titulo: "Apariencia",
    subtitulo: "Preferencias visuales guardadas para tu rol actual.",
  },
};

interface ModalPerfilCuentaPropiedades {
  abierto: boolean;
  alCerrar: () => void;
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
  const { temaActual, establecerTemaDirecto } = useTema();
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
        className="mpc-modal"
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
                  width={38}
                  height={38}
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
              ×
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

            {puedeGestionarSuCuenta && <button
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
            </button>}

            <button
              type="button"
              role="tab"
              aria-selected={pestana === "apariencia"}
              onClick={() => cambiarPestana("apariencia")}
              className={`mpc-nav-item ${
                pestana === "apariencia" ? "mpc-nav-activa" : ""
              }`}
            >
              {temaActual === "claro" ? (
                <IconoSol className="mpc-svg" />
              ) : (
                <IconoLuna className="mpc-svg" />
              )}
              <span>Apariencia</span>
            </button>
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
              ×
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

                    <div className="mpc-form-acciones">
                      <button
                        type="submit"
                        disabled={guardando}
                        className="mpc-btn-primario"
                      >
                        {guardando ? "Guardando..." : "Guardar cambios"}
                      </button>
                    </div>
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

                {pestana === "apariencia" && (
                  <div className="mpc-secciones">
                    <section className="mpc-seccion">
                      <div className="mpc-seccion-cab">
                        <div>
                          <h3>Tema del sistema</h3>
                          <p>
                            Elige la iluminación más cómoda para tu jornada.
                          </p>
                        </div>
                      </div>

                      <div className="mpc-tema-grid">
                        <button
                          type="button"
                          aria-pressed={temaActual === "claro"}
                          className={`mpc-tema-opcion ${
                            temaActual === "claro" ? "mpc-tema-activa" : ""
                          }`}
                          onClick={() => establecerTemaDirecto("claro")}
                        >
                          <div
                            className="mpc-tema-preview mpc-preview-claro"
                            aria-hidden="true"
                          >
                            <span className="mpc-pv-rail" />
                            <span className="mpc-pv-body">
                              <i />
                              <i />
                            </span>
                          </div>
                          <div className="mpc-tema-pie">
                            <IconoSol className="mpc-svg" />
                            <div>
                              <strong>Claro</strong>
                              <small>Ambientes iluminados</small>
                            </div>
                            {temaActual === "claro" && (
                              <span className="mpc-tema-check">
                                <IconoCheck className="mpc-svg-xs" />
                              </span>
                            )}
                          </div>
                        </button>

                        <button
                          type="button"
                          aria-pressed={temaActual === "oscuro"}
                          className={`mpc-tema-opcion ${
                            temaActual === "oscuro" ? "mpc-tema-activa" : ""
                          }`}
                          onClick={() => establecerTemaDirecto("oscuro")}
                        >
                          <div
                            className="mpc-tema-preview mpc-preview-oscuro"
                            aria-hidden="true"
                          >
                            <span className="mpc-pv-rail" />
                            <span className="mpc-pv-body">
                              <i />
                              <i />
                            </span>
                          </div>
                          <div className="mpc-tema-pie">
                            <IconoLuna className="mpc-svg" />
                            <div>
                              <strong>Oscuro</strong>
                              <small>Jornadas prolongadas</small>
                            </div>
                            {temaActual === "oscuro" && (
                              <span className="mpc-tema-check">
                                <IconoCheck className="mpc-svg-xs" />
                              </span>
                            )}
                          </div>
                        </button>
                      </div>
                    </section>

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
                  ×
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
            transform: translateY(10px) scale(0.985);
          }
          to {
            opacity: 1;
            transform: translateY(0) scale(1);
          }
        }

        @keyframes mpcPanelIn {
          from {
            opacity: 0;
            transform: translateY(5px);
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
          background: rgb(15 23 42 / 36%);
          backdrop-filter: blur(8px);
          -webkit-backdrop-filter: blur(8px);
          overscroll-behavior: contain;
          animation: mpcFondoIn 180ms ease-out;
        }

        body[data-tema="oscuro"] .mpc-fondo {
          background: rgb(5 7 11 / 62%);
        }

        .mpc-modal {
          --mpc-bg: #ffffff;
          --mpc-rail: #f8f9fb;
          --mpc-surface: #f4f6f9;
          --mpc-input: #ffffff;
          --mpc-input-hover: #fbfcfd;
          --mpc-hover: rgb(15 23 42 / 4.5%);
          --mpc-border: rgb(15 23 42 / 8%);
          --mpc-border-strong: rgb(15 23 42 / 14%);
          --mpc-text: #0f172a;
          --mpc-muted: #64748b;
          --mpc-accent: #1b5a87;
          --mpc-accent-soft: rgb(27 90 135 / 8%);
          --mpc-accent-ring: rgb(27 90 135 / 16%);
          --mpc-accent-text: #ffffff;
          --mpc-nav-active-bg: #ffffff;
          --mpc-nav-active-shadow: 0 1px 2px rgb(15 23 42 / 6%), 0 0 0 1px rgb(15 23 42 / 5%);
          --mpc-danger-bg: #fef2f2;
          --mpc-danger-border: #fecaca;
          --mpc-danger-text: #b91c1c;
          --mpc-ok-bg: #ecfdf5;
          --mpc-ok-border: #a7f3d0;
          --mpc-ok-text: #047857;
          --mpc-sk-a: #edf1f5;
          --mpc-sk-b: #f7f9fb;

          width: min(790px, 100%);
          height: min(575px, 88dvh);
          max-height: 92dvh;
          display: grid;
          grid-template-columns: 214px minmax(0, 1fr);
          border: 1px solid var(--mpc-border);
          border-radius: 20px;
          background: var(--mpc-bg);
          color: var(--mpc-text);
          box-shadow:
            0 24px 60px -16px rgb(15 23 42 / 22%),
            0 4px 16px -4px rgb(15 23 42 / 8%);
          overflow: hidden;
          animation: mpcModalIn 230ms cubic-bezier(0.16, 1, 0.3, 1);
        }

        body[data-tema="oscuro"] .mpc-modal {
          --mpc-bg: #13161c;
          --mpc-rail: #0f1217;
          --mpc-surface: #181c24;
          --mpc-input: #171b22;
          --mpc-input-hover: #1b2029;
          --mpc-hover: rgb(255 255 255 / 5%);
          --mpc-border: rgb(255 255 255 / 8%);
          --mpc-border-strong: rgb(255 255 255 / 15%);
          --mpc-text: #f3f4f6;
          --mpc-muted: #8e98a8;
          --mpc-accent: #d6b579;
          --mpc-accent-soft: rgb(214 181 121 / 11%);
          --mpc-accent-ring: rgb(214 181 121 / 22%);
          --mpc-accent-text: #111318;
          --mpc-nav-active-bg: #1c2029;
          --mpc-nav-active-shadow: 0 1px 3px rgb(0 0 0 / 28%), 0 0 0 1px rgb(255 255 255 / 6%);
          --mpc-danger-bg: #261417;
          --mpc-danger-border: rgb(239 68 68 / 28%);
          --mpc-danger-text: #fca5a5;
          --mpc-ok-bg: #10241e;
          --mpc-ok-border: rgb(16 185 129 / 28%);
          --mpc-ok-text: #6ee7b7;
          --mpc-sk-a: #1c2029;
          --mpc-sk-b: #252b36;

          box-shadow:
            0 28px 70px -14px rgb(0 0 0 / 60%),
            0 0 0 1px rgb(255 255 255 / 6%);
        }

        .mpc-modal *,
        .mpc-modal *::before,
        .mpc-modal *::after {
          box-sizing: border-box;
        }

        .mpc-svg { width: 15px; height: 15px; flex-shrink: 0; }
        .mpc-svg-xs { width: 12px; height: 12px; flex-shrink: 0; }
        .mpc-svg-lg { width: 18px; height: 18px; flex-shrink: 0; }

        /* Riel lateral */
        .mpc-lateral {
          display: flex;
          flex-direction: column;
          min-height: 0;
          background: var(--mpc-rail);
          border-right: 1px solid var(--mpc-border);
          padding: 18px 12px 14px;
          gap: 18px;
        }

        .mpc-identidad {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 2px 6px;
          min-width: 0;
        }

        .mpc-avatar {
          width: 38px;
          height: 38px;
          border-radius: 999px;
          background: var(--mpc-accent-soft);
          color: var(--mpc-accent);
          display: flex;
          align-items: center;
          justify-content: center;
          overflow: hidden;
          flex-shrink: 0;
        }
        .mpc-avatar-img {
          width: 38px;
          height: 38px;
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
          line-height: 1.2;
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
          display: flex;
          align-items: center;
          gap: 9px;
          width: 100%;
          padding: 8px 11px;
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
            box-shadow 160ms ease,
            transform 120ms ease;
        }
        .mpc-nav-item:hover {
          background: var(--mpc-hover);
          color: var(--mpc-text);
        }
        .mpc-nav-item:active {
          transform: scale(0.985);
        }
        .mpc-nav-activa {
          background: var(--mpc-nav-active-bg);
          color: var(--mpc-text);
          font-weight: 600;
          box-shadow: var(--mpc-nav-active-shadow);
        }
        .mpc-nav-activa .mpc-svg {
          color: var(--mpc-accent);
        }
        .mpc-nav-activa:hover {
          background: var(--mpc-nav-active-bg);
        }

        .mpc-lateral-pie {
          display: flex;
          flex-direction: column;
          gap: 2px;
          padding-top: 8px;
        }

        .mpc-accion-sutil {
          display: flex;
          align-items: center;
          gap: 9px;
          width: 100%;
          padding: 7px 11px;
          border: none;
          border-radius: 9px;
          background: transparent;
          color: var(--mpc-muted);
          font-size: 12.5px;
          font-weight: 550;
          cursor: pointer;
          transition: background-color 150ms ease, color 150ms ease;
        }
        .mpc-accion-sutil:hover {
          background: var(--mpc-hover);
          color: var(--mpc-text);
        }
        .mpc-accion-peligro {
          color: var(--mpc-danger-text);
          opacity: 0.88;
        }
        .mpc-accion-peligro:hover {
          background: var(--mpc-danger-bg);
          color: var(--mpc-danger-text);
          opacity: 1;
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
          padding: 20px 26px 12px;
        }
        .mpc-cabecera-texto h2 {
          margin: 0;
          font-size: 16.5px;
          font-weight: 700;
          letter-spacing: -0.015em;
          line-height: 1.2;
        }
        .mpc-cabecera-texto p {
          margin: 3px 0 0;
          font-size: 12.5px;
          color: var(--mpc-muted);
        }

        .mpc-btn-cerrar {
          width: 30px;
          height: 30px;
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
          padding: 6px 26px 22px;
          scrollbar-width: thin;
          scrollbar-color: var(--mpc-border-strong) transparent;
        }
        .mpc-cuerpo::-webkit-scrollbar {
          width: 5px;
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
          left: 26px;
          bottom: 18px;
          max-width: calc(100% - 190px);
          z-index: 10;
          pointer-events: none;
        }

        .mpc-alerta {
          pointer-events: auto;
          display: inline-flex;
          align-items: center;
          gap: 8px;
          padding: 8px 12px;
          border-radius: 10px;
          font-size: 12px;
          font-weight: 600;
          box-shadow: 0 8px 24px -6px rgb(0 0 0 / 18%);
          animation: mpcToastIn 200ms cubic-bezier(0.16, 1, 0.3, 1);
        }
        .mpc-alerta span {
          min-width: 0;
          line-height: 1.3;
        }
        .mpc-alerta-x {
          border: none;
          background: transparent;
          color: inherit;
          opacity: 0.65;
          font-size: 15px;
          line-height: 1;
          cursor: pointer;
          padding: 2px 3px;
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
          margin-top: 3px;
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
          padding: 11px 14px;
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
          letter-spacing: 0.05em;
        }
        .mpc-codigo-valor {
          font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
          font-size: 15.5px;
          font-weight: 750;
          letter-spacing: 0.06em;
          color: var(--mpc-text);
        }
        .mpc-destacado small {
          display: block;
          margin-top: 2px;
          font-size: 11.5px;
          color: var(--mpc-muted);
        }

        /* Formularios y secciones */
        .mpc-form,
        .mpc-secciones {
          display: flex;
          flex-direction: column;
          gap: 15px;
        }

        .mpc-seccion {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .mpc-bloque-suave {
          padding: 16px;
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
          line-height: 1.45;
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
          gap: 12px;
        }
        .mpc-campo {
          display: flex;
          flex-direction: column;
          gap: 5px;
          min-width: 0;
        }
        .mpc-campo-full {
          grid-column: 1 / -1;
        }
        .mpc-campo span {
          font-size: 11.5px;
          font-weight: 550;
          color: var(--mpc-muted);
        }
        .mpc-campo input {
          height: 36px;
          width: 100%;
          padding: 0 11px;
          border-radius: 9px;
          border: 1px solid var(--mpc-border-strong);
          background: var(--mpc-input);
          color: var(--mpc-text);
          font-size: 13px;
          transition:
            border-color 150ms ease,
            background-color 150ms ease,
            box-shadow 150ms ease;
        }
        .mpc-campo input:hover {
          background: var(--mpc-input-hover);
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
          padding-top: 4px;
        }

        .mpc-estado-tag {
          padding: 2px 8px;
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

        /* Selector de tema con miniatura */
        .mpc-tema-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }
        .mpc-tema-opcion {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 10px;
          border-radius: 13px;
          border: 1px solid var(--mpc-border-strong);
          background: transparent;
          color: var(--mpc-text);
          text-align: left;
          cursor: pointer;
          transition:
            border-color 160ms ease,
            background-color 160ms ease,
            box-shadow 160ms ease,
            transform 120ms ease;
        }
        .mpc-tema-opcion:hover {
          background: var(--mpc-hover);
        }
        .mpc-tema-opcion:active {
          transform: scale(0.985);
        }
        .mpc-tema-activa {
          border-color: var(--mpc-accent);
          background: var(--mpc-accent-soft);
          box-shadow: 0 0 0 1px var(--mpc-accent);
        }

        .mpc-tema-preview {
          height: 58px;
          border-radius: 8px;
          display: grid;
          grid-template-columns: 32% 1fr;
          overflow: hidden;
          border: 1px solid rgb(128 128 128 / 18%);
        }
        .mpc-preview-claro {
          background: #ffffff;
        }
        .mpc-preview-claro .mpc-pv-rail {
          background: #f1f5f9;
          border-right: 1px solid #e2e8f0;
        }
        .mpc-preview-claro .mpc-pv-body i {
          background: #e2e8f0;
        }
        .mpc-preview-oscuro {
          background: #13161c;
        }
        .mpc-preview-oscuro .mpc-pv-rail {
          background: #0c0e13;
          border-right: 1px solid #232834;
        }
        .mpc-preview-oscuro .mpc-pv-body i {
          background: #252b38;
        }
        .mpc-pv-body {
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 6px;
          padding: 10px;
        }
        .mpc-pv-body i {
          display: block;
          height: 6px;
          border-radius: 999px;
          width: 78%;
        }
        .mpc-pv-body i:last-child {
          width: 48%;
          opacity: 0.7;
        }

        .mpc-tema-pie {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 0 2px;
        }
        .mpc-tema-pie strong {
          display: block;
          font-size: 13px;
          font-weight: 650;
          line-height: 1.2;
        }
        .mpc-tema-pie small {
          display: block;
          margin-top: 1px;
          font-size: 11px;
          color: var(--mpc-muted);
        }
        .mpc-tema-check {
          margin-left: auto;
          width: 20px;
          height: 20px;
          border-radius: 999px;
          background: var(--mpc-accent);
          color: var(--mpc-accent-text);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }

        /* Botones */
        .mpc-btn-primario,
        .mpc-btn-secundario,
        .mpc-btn-peligro {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          height: 35px;
          padding: 0 14px;
          border-radius: 9px;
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
        }
        .mpc-btn-primario:hover:not(:disabled) {
          opacity: 0.9;
        }
        .mpc-btn-secundario {
          background: var(--mpc-bg);
          border-color: var(--mpc-border-strong);
          color: var(--mpc-text);
        }
        .mpc-btn-secundario:hover:not(:disabled) {
          border-color: var(--mpc-accent);
          background: var(--mpc-hover);
        }
        .mpc-btn-exito {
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
        .mpc-btn-secundario:disabled {
          opacity: 0.5;
          cursor: not-allowed;
        }

        .mpc-nav-item:focus-visible,
        .mpc-accion-sutil:focus-visible,
        .mpc-btn-cerrar:focus-visible,
        .mpc-btn-primario:focus-visible,
        .mpc-btn-secundario:focus-visible,
        .mpc-btn-peligro:focus-visible,
        .mpc-tema-opcion:focus-visible {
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
          gap: 15px;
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
        .mpc-sk-input { width: 100%; height: 36px; border-radius: 9px; }
        .mpc-sk-boton { width: 136px; height: 35px; border-radius: 9px; }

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

        /* Pantallas de poca altura */
        @media (max-height: 660px) {
          .mpc-modal {
            height: min(535px, 94dvh);
          }
          .mpc-cabecera {
            padding: 15px 22px 8px;
          }
          .mpc-cuerpo {
            padding: 4px 22px 16px;
          }
          .mpc-form,
          .mpc-secciones {
            gap: 11px;
          }
          .mpc-grid {
            gap: 10px;
          }
          .mpc-campo input {
            height: 33px;
          }
        }

        /* Móvil y tablet angosto */
        @media (max-width: 700px) {
          .mpc-fondo {
            padding: 10px;
          }
          .mpc-modal {
            height: min(670px, 94dvh);
            border-radius: 16px;
            grid-template-columns: minmax(0, 1fr);
            grid-template-rows: auto minmax(0, 1fr);
          }
          .mpc-lateral {
            border-right: none;
            border-bottom: 1px solid var(--mpc-border);
            padding: 12px 14px 10px;
            gap: 10px;
          }
          .mpc-identidad {
            padding: 0;
          }
          .mpc-nav {
            flex-direction: row;
            overflow-x: auto;
            gap: 4px;
            scrollbar-width: none;
          }
          .mpc-nav::-webkit-scrollbar {
            display: none;
          }
          .mpc-nav-item {
            width: auto;
            flex-shrink: 0;
            padding: 7px 11px;
            font-size: 12px;
          }
          .mpc-lateral-pie,
          .mpc-solo-escritorio {
            display: none;
          }
          .mpc-solo-movil {
            display: inline-flex;
          }
          .mpc-cabecera {
            padding: 14px 16px 8px;
          }
          .mpc-cuerpo {
            padding: 4px 16px 16px;
          }
          .mpc-grid,
          .mpc-tema-grid {
            grid-template-columns: 1fr;
          }
          .mpc-toast-wrap {
            left: 16px;
            right: 16px;
            bottom: 66px;
            max-width: none;
          }
          .mpc-pie-movil {
            flex-shrink: 0;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            padding: 10px 16px;
            border-top: 1px solid var(--mpc-border);
            background: var(--mpc-rail);
          }
        }
      `}</style>
    </div>
  );
}