"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { isValidPhoneNumber } from "libphonenumber-js/min";
import { apiGallera } from "@/servicios/apiServicio";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import { formatearFechaLima } from "@/servicios/utilidadesTorneo";
import type {
  ActaDepuracionDatos,
  DuenioResumenPlataforma,
  ListadoDueniosPlataforma,
  ListadoUsuariosComunesPlataforma,
  ResumenPersonasPlataforma,
  ResumenSugerenciasPlataforma,
  UsuarioComunResumenPlataforma,
} from "@/types/gallera";
import { ModalDepuracionPlataforma } from "@/componentes/depuracion/ModalDepuracionPlataforma";
import { ModalHojaReporteDepuracion } from "@/componentes/depuracion/ModalHojaReporteDepuracion";
import {
  IconoBasura,
  IconoTelefono,
  IconoUsuarios,
} from "@/componentes/comunes/Iconos";
import "./estilosPropietario.css";

type FiltroEstadoDuenio = "Todos" | "Activos" | "Suspendidos";
type PestanaRegistrosPlataforma = "solicitudes" | "duenios";

function obtenerCelularPeruano(valor: string | null | undefined): string {
  const digitos = valor?.replace(/\D/g, "") ?? "";
  const numeroNacional =
    digitos.startsWith("51") && digitos.length > 9
      ? digitos.slice(2)
      : digitos;
  return numeroNacional.slice(0, 9);
}

function solicitudCompletaParaAprobacion(
  solicitud: UsuarioComunResumenPlataforma
): boolean {
  return Boolean(
    solicitud.nombreComercialSolicitudDuenio?.trim() &&
      solicitud.documentoIdentidad &&
      /^\d{8}$/.test(solicitud.documentoIdentidad) &&
      solicitud.telefono &&
      /^9\d{8}$/.test(solicitud.telefono)
  );
}

export default function PaginaPanelPropietarioPlataforma() {
  const { sesion } = useAutenticacion();

  const [resumen, setResumen] = useState<ResumenPersonasPlataforma | null>(null);
  const [listado, setListado] = useState<ListadoDueniosPlataforma | null>(null);
  const [listadoUsuariosComunes, setListadoUsuariosComunes] =
    useState<ListadoUsuariosComunesPlataforma | null>(null);
  const [busquedaDuenios, setBusquedaDuenios] = useState("");
  const [busquedaSolicitudes, setBusquedaSolicitudes] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState<FiltroEstadoDuenio>("Todos");
  const [pestanaRegistros, setPestanaRegistros] =
    useState<PestanaRegistrosPlataforma>("solicitudes");

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  // Modal simple para suspender o reactivar a un dueño
  const [duenioSeleccionado, setDuenioSeleccionado] =
    useState<DuenioResumenPlataforma | null>(null);
  const [motivoAccion, setMotivoAccion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [errorModal, setErrorModal] = useState<string | null>(null);
  const [solicitudSeleccionada, setSolicitudSeleccionada] =
    useState<UsuarioComunResumenPlataforma | null>(null);
  const [rechazandoSolicitud, setRechazandoSolicitud] = useState(false);
  const [motivoRechazoSolicitud, setMotivoRechazoSolicitud] = useState("");
  const [guardandoSolicitud, setGuardandoSolicitud] = useState(false);
  const [errorSolicitud, setErrorSolicitud] = useState<string | null>(null);
  const [sugerenciasDepuracion, setSugerenciasDepuracion] =
    useState<ResumenSugerenciasPlataforma | null>(null);
  const [modalDepuracionAbierto, setModalDepuracionAbierto] = useState(false);
  const [actaReporteVisible, setActaReporteVisible] =
    useState<ActaDepuracionDatos | null>(null);
  const [modalContactoAbierto, setModalContactoAbierto] = useState(false);
  const [telefonoWhatsapp, setTelefonoWhatsapp] = useState("");
  const [correoSoporte, setCorreoSoporte] = useState("");
  const [guardandoContacto, setGuardandoContacto] = useState(false);
  const [errorContacto, setErrorContacto] = useState<string | null>(null);
  const botonContactoRef = useRef<HTMLButtonElement | null>(null);
  const dialogoContactoRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    if (!modalContactoAbierto) return;

    const botonOrigen = botonContactoRef.current;
    dialogoContactoRef.current
      ?.querySelector<HTMLInputElement>("input")
      ?.focus();

    return () => botonOrigen?.focus();
  }, [modalContactoAbierto]);

  useEffect(() => {
    if (!modalContactoAbierto) return;

    const manejarTecla = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && !guardandoContacto) {
        setModalContactoAbierto(false);
      }
    };

    window.addEventListener("keydown", manejarTecla);
    return () => {
      window.removeEventListener("keydown", manejarTecla);
    };
  }, [guardandoContacto, modalContactoAbierto]);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    try {
      const [
        resGeneral,
        resDuenios,
        resUsuariosComunes,
        resSugerencias,
        resContacto,
      ] = await Promise.all([
        apiGallera.obtenerResumenPlataforma(),
        apiGallera.obtenerDueniosPlataforma({
          busqueda: busquedaDuenios.trim() || undefined,
          estado: estadoFiltro === "Todos" ? undefined : estadoFiltro,
        }),
        apiGallera.obtenerUsuariosComunesPlataforma({
          busqueda: busquedaSolicitudes.trim() || undefined,
          estado: "solicitante",
          pagina: 1,
          tamanoPagina: 100,
        }),
        apiGallera
          .obtenerSugerenciasDepuracionPlataforma()
          .catch(() => null),
        apiGallera.obtenerContactoSoportePlataforma(),
      ]);
      setResumen(resGeneral);
      setListado(resDuenios);
      setListadoUsuariosComunes(resUsuariosComunes);
      setSugerenciasDepuracion(resSugerencias);
      setTelefonoWhatsapp(obtenerCelularPeruano(resContacto.telefonoWhatsapp));
      setCorreoSoporte(resContacto.correoSoporte ?? "");
      setError(null);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar las métricas de la plataforma."
      );
    } finally {
      setCargando(false);
    }
  }, [busquedaDuenios, busquedaSolicitudes, estadoFiltro]);

  useEffect(() => {
    if (sesion?.rol !== "PropietarioPlataforma") return;
    const temporizador = window.setTimeout(() => {
      void cargarDatos();
    }, 150);
    return () => window.clearTimeout(temporizador);
  }, [sesion?.rol, cargarDatos]);

  useSincronizarMensajeCabecera(
    "propietario-plataforma-mensaje",
    error
      ? {
          tipo: "error",
          texto: error,
          alCerrar: () => setError(null),
        }
      : aviso
        ? {
            tipo: "exito",
            texto: aviso,
            alCerrar: () => setAviso(null),
          }
        : (sugerenciasDepuracion?.totalSugerenciasPendientes ?? 0) > 0
          ? {
              tipo: "aviso",
              titulo: "Sugerencia de espacio",
              texto: `Hay ${sugerenciasDepuracion?.cuentasSugeridasEliminar.length ?? 0} cuentas inactivas, ${sugerenciasDepuracion?.empresasAbandonadasSugeridas.length ?? 0} empresas abandonadas y ${sugerenciasDepuracion?.empresasConExcesoEventos.length ?? 0} con exceso de eventos.`,
              acciones: [
                {
                  etiqueta: "Revisar",
                  alEjecutar: () => setModalDepuracionAbierto(true),
                },
              ],
            }
          : null
  );

  const abrirModalSuspension = (duenio: DuenioResumenPlataforma) => {
    setErrorModal(null);
    setDuenioSeleccionado(duenio);
    setMotivoAccion("");
  };

  const confirmarSuspension = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!duenioSeleccionado) return;
    const motivoLimpio = motivoAccion.trim();
    if (motivoLimpio.length < 5) {
      setErrorModal("Indica un motivo claro de al menos 5 caracteres.");
      return;
    }

    const suspender = !duenioSeleccionado.suspendidoPorPlataforma;
    setGuardando(true);
    setErrorModal(null);
    try {
      await apiGallera.suspenderPersonaPlataforma(duenioSeleccionado.usuarioId, {
        suspendido: suspender,
        motivo: motivoLimpio,
      });
      setAviso(
        suspender
          ? `Cuenta de ${duenioSeleccionado.nombreCompleto} suspendida correctamente.`
          : `Cuenta de ${duenioSeleccionado.nombreCompleto} reactivada correctamente.`
      );
      setDuenioSeleccionado(null);
      setMotivoAccion("");
      await cargarDatos();
    } catch (err: unknown) {
      setErrorModal(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar el estado del dueño."
      );
    } finally {
      setGuardando(false);
    }
  };

  const aprobarSolicitudDuenio = async () => {
    if (!solicitudSeleccionada) return;
    if (!solicitudCompletaParaAprobacion(solicitudSeleccionada)) {
      setErrorSolicitud(
        "La solicitud no tiene DNI, celular y nombre de coliseo válidos. El usuario debe completar sus datos antes de aprobarla."
      );
      return;
    }

    setGuardandoSolicitud(true);
    setErrorSolicitud(null);
    try {
      const resultado = await apiGallera.asignarDuenioPlataforma(
        solicitudSeleccionada.id,
        {
          nombreComercial:
            solicitudSeleccionada.nombreComercialSolicitudDuenio!.trim(),
          ciudad: solicitudSeleccionada.ciudadSolicitudDuenio?.trim() || "Lima",
          ...(solicitudSeleccionada.rucSolicitudDuenio
            ? { ruc: solicitudSeleccionada.rucSolicitudDuenio }
            : {}),
          ...(solicitudSeleccionada.telefonoEmpresaSolicitudDuenio
            ? {
                telefonoEmpresa:
                  solicitudSeleccionada.telefonoEmpresaSolicitudDuenio,
              }
            : {}),
        }
      );
      setAviso(
        `Solicitud aprobada. Se creó ${resultado.nombreColiseo}; ${resultado.nombreCompleto} deberá volver a iniciar sesión para ingresar como Dueño.`
      );
      setSolicitudSeleccionada(null);
      await cargarDatos();
    } catch (err: unknown) {
      setErrorSolicitud(
        err instanceof Error
          ? err.message
          : "No se pudo aprobar la solicitud."
      );
    } finally {
      setGuardandoSolicitud(false);
    }
  };

  const rechazarSolicitudDuenio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!solicitudSeleccionada) return;
    const motivo = motivoRechazoSolicitud.trim();
    if (motivo.length < 5 || motivo.length > 300) {
      setErrorSolicitud("El motivo debe tener entre 5 y 300 caracteres.");
      return;
    }

    setGuardandoSolicitud(true);
    setErrorSolicitud(null);
    try {
      await apiGallera.rechazarSolicitudDuenioPlataforma(
        solicitudSeleccionada.id,
        { motivo }
      );
      setAviso(
        `Solicitud de ${solicitudSeleccionada.nombreCompleto} rechazada. Podrá volver a enviarla con los datos corregidos.`
      );
      setSolicitudSeleccionada(null);
      setRechazandoSolicitud(false);
      setMotivoRechazoSolicitud("");
      await cargarDatos();
    } catch (err: unknown) {
      setErrorSolicitud(
        err instanceof Error
          ? err.message
          : "No se pudo rechazar la solicitud."
      );
    } finally {
      setGuardandoSolicitud(false);
    }
  };

  const guardarContactoSoporte = async (e: React.FormEvent) => {
    e.preventDefault();
    const telefonoLimpio = telefonoWhatsapp.trim();
    const correoLimpio = correoSoporte.trim();
    const campoCorreo =
      e.currentTarget.querySelector<HTMLInputElement>("#ppp-contacto-correo");

    if (!telefonoLimpio && !correoLimpio) {
      setErrorContacto("Configura al menos un canal de contacto.");
      return;
    }

    if (telefonoLimpio) {
      if (!isValidPhoneNumber(telefonoLimpio, "PE")) {
        setErrorContacto("Ingresa un celular peruano válido.");
        return;
      }
    }

    if (
      correoLimpio &&
      (correoLimpio.length > 254 || !campoCorreo?.checkValidity())
    ) {
      setErrorContacto("Ingresa una dirección de correo válida.");
      return;
    }

    setGuardandoContacto(true);
    setErrorContacto(null);
    try {
      const actualizado = await apiGallera.actualizarContactoSoportePlataforma({
        telefonoWhatsapp: telefonoLimpio ? `+51${telefonoLimpio}` : "",
        correoSoporte: correoLimpio,
      });
      setTelefonoWhatsapp(obtenerCelularPeruano(actualizado.telefonoWhatsapp));
      setCorreoSoporte(actualizado.correoSoporte ?? "");
      setModalContactoAbierto(false);
      setAviso("Los canales de atención se actualizaron correctamente.");
      await cargarDatos();
    } catch (err: unknown) {
      setErrorContacto(
        err instanceof Error
          ? err.message
          : "No se pudieron guardar los canales de atención."
      );
    } finally {
      setGuardandoContacto(false);
    }
  };

  const duenios = listado?.duenios ?? [];
  const solicitudesPendientes = listadoUsuariosComunes?.usuarios ?? [];
  const totalDuenios = listado?.totalDuenios ?? resumen?.totalTitularesRegistrados ?? 0;
  const totalPersonas =
    listado?.totalPersonasEnEmpresas ?? resumen?.totalPersonasRegistradas ?? 0;
  const totalSuspendidos = listado?.totalDueniosSuspendidos ?? 0;
  const whatsappSoporte = resumen?.whatsappSoporte || "No configurado";
  const correoContactoSoporte = resumen?.correoSoporte || "No configurado";
  const busquedaActiva =
    pestanaRegistros === "solicitudes"
      ? busquedaSolicitudes
      : busquedaDuenios;

  const manejarTeclasPestana = (
    evento: React.KeyboardEvent<HTMLButtonElement>,
    pestanaActual: PestanaRegistrosPlataforma
  ) => {
    if (evento.key !== "ArrowLeft" && evento.key !== "ArrowRight") return;
    evento.preventDefault();
    const pestanaSiguiente =
      pestanaActual === "solicitudes" ? "duenios" : "solicitudes";
    setPestanaRegistros(pestanaSiguiente);
    document.getElementById(`ppp-tab-${pestanaSiguiente}`)?.focus();
  };

  return (
    <ProtectorRuta
      rolesPermitidos={["PropietarioPlataforma"]}
      requiereEventoActivo={false}
    >
      <div className="ppp-pantalla">
        <h1 className="sr-only">Panel de Plataforma</h1>

        {/* 4 métricas globales de la plataforma */}
        <section className="ppp-kpis" aria-label="Métricas generales de la plataforma">
          <article className="ppp-kpi-tarjeta ppp-kpi-tarjeta-destacada">
            <span className="ppp-kpi-etiqueta">Dueños registrados</span>
            <strong className="ppp-kpi-valor">{totalDuenios}</strong>
            <div className="ppp-kpi-desglose">
              <span className="ppp-kpi-pill-clara">
                {Math.max(0, totalDuenios - totalSuspendidos)} activos
              </span>
            </div>
          </article>

          <article className="ppp-kpi-tarjeta">
            <span className="ppp-kpi-etiqueta">Personas en empresas</span>
            <strong className="ppp-kpi-valor">{totalPersonas}</strong>
            <div className="ppp-kpi-desglose">
              <span>Total entre dueños y su personal</span>
            </div>
          </article>

          <article className="ppp-kpi-tarjeta ppp-kpi-tarjeta-con-accion">
            <button
              ref={botonContactoRef}
              type="button"
              className="ppp-kpi-accion"
              title="Canales de atención"
              aria-label="Abrir canales de atención"
              onClick={() => {
                setErrorContacto(null);
                setTelefonoWhatsapp(
                  obtenerCelularPeruano(resumen?.whatsappSoporte)
                );
                setCorreoSoporte(resumen?.correoSoporte ?? "");
                setModalContactoAbierto(true);
              }}
            >
              <span aria-hidden="true">
                <IconoTelefono className="w-4 h-4" />
              </span>
            </button>
            <span className="ppp-kpi-etiqueta">Dueños suspendidos</span>
            <strong
              className="ppp-kpi-valor"
              style={{ color: totalSuspendidos > 0 ? "var(--ppp-danger)" : undefined }}
            >
              {totalSuspendidos}
            </strong>
            <div className="ppp-kpi-desglose">
              <span>WhatsApp: {whatsappSoporte}</span>
              <span>Correo: {correoContactoSoporte}</span>
            </div>
          </article>

          <article className="ppp-kpi-tarjeta ppp-kpi-tarjeta-con-accion">
            <button
              type="button"
              className="ppp-kpi-accion"
              title="Depuración y espacio"
              aria-label={`Abrir depuración y espacio. ${sugerenciasDepuracion?.totalSugerenciasPendientes ?? 0} sugerencias pendientes.`}
              onClick={() => setModalDepuracionAbierto(true)}
            >
              <span aria-hidden="true">
                <IconoBasura className="w-4 h-4" />
              </span>
            </button>
            <span className="ppp-kpi-etiqueta">Crecimiento reciente</span>
            <div className="ppp-kpi-valor-barra">
              <strong className="ppp-kpi-valor">
                {resumen?.totalNuevasUltimos30Dias ?? 0}
              </strong>
              <div className="ppp-kpi-barra-pista" aria-hidden="true">
                <div
                  className="ppp-kpi-barra-relleno"
                  style={{
                    width: `${
                      (resumen?.totalNuevasUltimos30Dias ?? 0) > 0
                        ? Math.min(
                            100,
                            Math.max(
                              24,
                              Math.round(
                                ((resumen?.totalNuevasUltimos30Dias ?? 0) /
                                  Math.max(
                                    resumen?.totalNuevasUltimos30Dias ?? 1,
                                    16
                                  )) *
                                  100
                              )
                            )
                          )
                        : 0
                    }%`,
                  }}
                />
              </div>
            </div>
            <div className="ppp-kpi-desglose">
              <span>
                Altas en 30 días · {resumen?.totalActivasUltimas24Horas ?? 0} activas hoy
              </span>
            </div>
          </article>
        </section>

        <section className="ppp-registros" aria-label="Solicitudes y dueños">
          <div className="ppp-registros-barra">
            <input
              type="search"
              value={busquedaActiva}
              onChange={(evento) => {
                if (pestanaRegistros === "solicitudes") {
                  setBusquedaSolicitudes(evento.target.value);
                } else {
                  setBusquedaDuenios(evento.target.value);
                }
              }}
              placeholder={
                pestanaRegistros === "solicitudes"
                  ? "Buscar por nombre, usuario, DNI, celular o coliseo..."
                  : "Buscar dueño, usuario, coliseo, ciudad o número..."
              }
              aria-label={
                pestanaRegistros === "solicitudes"
                  ? "Buscar solicitudes por texto o número"
                  : "Buscar dueños por texto o número"
              }
              className="ppp-input-busqueda"
            />

            <div
              className="ppp-registros-pestanas"
              role="tablist"
              aria-label="Registros de la plataforma"
            >
              <button
                id="ppp-tab-solicitudes"
                type="button"
                role="tab"
                aria-selected={pestanaRegistros === "solicitudes"}
                aria-controls="ppp-panel-solicitudes"
                tabIndex={pestanaRegistros === "solicitudes" ? 0 : -1}
                className={`ppp-registros-pestana ${
                  pestanaRegistros === "solicitudes"
                    ? "ppp-registros-pestana-activa"
                    : ""
                }`}
                onClick={() => setPestanaRegistros("solicitudes")}
                onKeyDown={(evento) =>
                  manejarTeclasPestana(evento, "solicitudes")
                }
              >
                Solicitudes
                <span>{listadoUsuariosComunes?.totalSolicitantes ?? 0}</span>
              </button>
              <button
                id="ppp-tab-duenios"
                type="button"
                role="tab"
                aria-selected={pestanaRegistros === "duenios"}
                aria-controls="ppp-panel-duenios"
                tabIndex={pestanaRegistros === "duenios" ? 0 : -1}
                className={`ppp-registros-pestana ${
                  pestanaRegistros === "duenios"
                    ? "ppp-registros-pestana-activa"
                    : ""
                }`}
                onClick={() => setPestanaRegistros("duenios")}
                onKeyDown={(evento) => manejarTeclasPestana(evento, "duenios")}
              >
                Dueños registrados
                <span>{listado?.totalDuenios ?? 0}</span>
              </button>
            </div>

            {pestanaRegistros === "duenios" ? (
              <div
                className="ppp-registros-filtros ppp-pestanas"
                role="group"
                aria-label="Filtrar dueños por estado"
              >
                {(["Todos", "Activos", "Suspendidos"] as const).map((opcion) => (
                  <button
                    key={opcion}
                    type="button"
                    className={`ppp-pestana ${
                      estadoFiltro === opcion ? "ppp-pestana-activa" : ""
                    }`}
                    onClick={() => setEstadoFiltro(opcion)}
                  >
                    {opcion}
                  </button>
                ))}
              </div>
            ) : (
              <div
                className="ppp-registros-filtros-reserva"
                aria-hidden="true"
              />
            )}
          </div>

          <section
            id="ppp-panel-solicitudes"
            hidden={pestanaRegistros !== "solicitudes"}
            className="ppp-solicitudes ppp-registro-panel"
            role="tabpanel"
            aria-labelledby="ppp-tab-solicitudes"
            tabIndex={0}
          >
              <div className="ppp-solicitudes-cabecera">
                <span className="ppp-solicitudes-columna ppp-solicitudes-columna-usuario">
                  Usuario
                </span>
                <span className="ppp-solicitudes-columna ppp-solicitudes-columna-coliseo">
                  Coliseo
                </span>
                <span className="ppp-solicitudes-columna ppp-solicitudes-columna-acciones">
                  Acciones
                </span>
                <span className="ppp-solicitudes-columna-movil">
                  Usuario y coliseo
                </span>
              </div>

              {cargando && solicitudesPendientes.length === 0 ? (
                <p className="ppp-solicitudes-vacio">Cargando solicitudes...</p>
              ) : solicitudesPendientes.length === 0 ? (
                <p className="ppp-solicitudes-vacio">
                  {busquedaSolicitudes.trim()
                    ? "No se encontraron coincidencias. Prueba otro nombre o número."
                    : "No hay solicitudes pendientes de revisión."}
                </p>
              ) : (
                <div className="ppp-solicitudes-lista">
                  {solicitudesPendientes.map((solicitud) => (
                    <article
                      className="ppp-solicitud-tarjeta"
                      key={solicitud.id}
                    >
                      <div className="ppp-solicitud-identidad">
                        <strong>{solicitud.nombreCompleto}</strong>
                        <span>
                          @{solicitud.nombreUsuario}
                          {solicitud.correoElectronico
                            ? ` · ${solicitud.correoElectronico}`
                            : ""}
                        </span>
                      </div>
                      <div className="ppp-solicitud-coliseo">
                        <strong>
                          {solicitud.nombreComercialSolicitudDuenio ||
                            "Datos de coliseo incompletos"}
                        </strong>
                        <span>
                          {solicitud.ciudadSolicitudDuenio || "Ciudad pendiente"}
                          {solicitud.fechaSolicitudDuenioUtc
                            ? ` · ${formatearFechaLima(
                                solicitud.fechaSolicitudDuenioUtc
                              )}`
                            : ""}
                        </span>
                      </div>
                      <button
                        type="button"
                        className="ppp-btn-revisar-solicitud"
                        onClick={() => {
                          setSolicitudSeleccionada(solicitud);
                          setRechazandoSolicitud(false);
                          setMotivoRechazoSolicitud("");
                          setErrorSolicitud(null);
                        }}
                      >
                        Revisar
                      </button>
                    </article>
                  ))}
                </div>
              )}
          </section>

          <section
            id="ppp-panel-duenios"
            hidden={pestanaRegistros !== "duenios"}
            className="ppp-tabla-panel ppp-registro-panel"
            role="tabpanel"
            aria-labelledby="ppp-tab-duenios"
            tabIndex={0}
          >
            <div className="ppp-tabla-scroll">
              {cargando && duenios.length === 0 ? (
                <div className="ppp-estado-vacio">Cargando dueños registrados...</div>
              ) : duenios.length === 0 ? (
                <div className="ppp-estado-vacio">
                  <IconoUsuarios className="w-7 h-7 opacity-50" />
                  <p>
                    {busquedaDuenios.trim()
                      ? "No se encontraron coincidencias. Prueba otro nombre o número."
                      : "No se encontraron dueños con los filtros actuales."}
                  </p>
                </div>
              ) : (
                <table className="ppp-tabla">
                  <thead>
                    <tr>
                      <th>Dueño</th>
                      <th>Empresa / Coliseo</th>
                      <th>Personas registradas</th>
                      <th>Estado</th>
                      <th>Registro</th>
                      <th style={{ textAlign: "right" }}>Acción</th>
                    </tr>
                  </thead>
                  <tbody>
                    {duenios.map((duenio) => (
                      <tr key={duenio.usuarioId}>
                        <td>
                          <div className="ppp-celda-stack">
                            <strong>{duenio.nombreCompleto}</strong>
                            <span className="ppp-texto-secundario">
                              @{duenio.nombreUsuario}
                              {duenio.correoElectronico
                                ? ` · ${duenio.correoElectronico}`
                                : ""}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className="ppp-celda-stack">
                            <strong>{duenio.nombreColiseo}</strong>
                            <span className="ppp-texto-secundario">
                              {duenio.ciudad}
                            </span>
                          </div>
                        </td>

                        <td>
                          <div className="ppp-celda-stack">
                            <span className="ppp-conteo-empresa">
                              {duenio.cantidadPersonasEmpresa}{" "}
                              {duenio.cantidadPersonasEmpresa === 1
                                ? "persona"
                                : "personas"}
                            </span>
                            <span className="ppp-texto-secundario">
                              {duenio.cantidadOperadoresEmpresa}{" "}
                              {duenio.cantidadOperadoresEmpresa === 1
                                ? "operador"
                                : "operadores"}{" "}
                              + dueño
                            </span>
                          </div>
                        </td>

                        <td>
                          {duenio.suspendidoPorPlataforma ? (
                            <div className="ppp-celda-stack">
                              <span className="ppp-badge ppp-badge-peligro">
                                Suspendido
                              </span>
                              {duenio.motivoSuspensionPlataforma && (
                                <span
                                  className="ppp-texto-secundario"
                                  title={duenio.motivoSuspensionPlataforma}
                                >
                                  {duenio.motivoSuspensionPlataforma}
                                </span>
                              )}
                            </div>
                          ) : (
                            <span className="ppp-badge ppp-badge-ok">Activo</span>
                          )}
                        </td>

                        <td>
                          <div className="ppp-celda-stack">
                            <span>{formatearFechaLima(duenio.fechaRegistro)}</span>
                            <span className="ppp-texto-secundario">
                              {duenio.ultimoAcceso
                                ? `Últ. acceso: ${formatearFechaLima(duenio.ultimoAcceso)}`
                                : "Sin accesos recientes"}
                            </span>
                          </div>
                        </td>

                        <td style={{ textAlign: "right" }}>
                          <button
                            type="button"
                            className={
                              duenio.suspendidoPorPlataforma
                                ? "ppp-btn-reactivar"
                                : "ppp-btn-suspender"
                            }
                            onClick={() => abrirModalSuspension(duenio)}
                          >
                            {duenio.suspendidoPorPlataforma
                              ? "Reactivar"
                              : "Suspender"}
                          </button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </section>
        </section>

        {solicitudSeleccionada && (
          <div
            className="ppp-modal-fondo"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ppp-modal-solicitud-titulo"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !guardandoSolicitud) {
                setSolicitudSeleccionada(null);
                setRechazandoSolicitud(false);
                setErrorSolicitud(null);
              }
            }}
          >
            <div className="ppp-modal-caja ppp-modal-solicitud">
              <div className="ppp-modal-cabecera">
                <h2 id="ppp-modal-solicitud-titulo">Revisar solicitud</h2>
                <button
                  type="button"
                  className="ppp-modal-cerrar"
                  aria-label="Cerrar ventana"
                  onClick={() => {
                    setSolicitudSeleccionada(null);
                    setRechazandoSolicitud(false);
                    setErrorSolicitud(null);
                  }}
                  disabled={guardandoSolicitud}
                >
                  ×
                </button>
              </div>

              <div className="ppp-modal-solicitud-contenido">
                <dl className="ppp-solicitud-datos">
                  <div>
                    <dt>Solicitante</dt>
                    <dd>{solicitudSeleccionada.nombreCompleto}</dd>
                  </div>
                  <div>
                    <dt>Correo</dt>
                    <dd>{solicitudSeleccionada.correoElectronico || "No registrado"}</dd>
                  </div>
                  <div>
                    <dt>DNI</dt>
                    <dd>{solicitudSeleccionada.documentoIdentidad || "Incompleto"}</dd>
                  </div>
                  <div>
                    <dt>Celular personal</dt>
                    <dd>{solicitudSeleccionada.telefono || "Incompleto"}</dd>
                  </div>
                  <div>
                    <dt>Coliseo o empresa</dt>
                    <dd>
                      {solicitudSeleccionada.nombreComercialSolicitudDuenio ||
                        "No indicado"}
                    </dd>
                  </div>
                  <div>
                    <dt>Ciudad</dt>
                    <dd>{solicitudSeleccionada.ciudadSolicitudDuenio || "Lima"}</dd>
                  </div>
                  <div>
                    <dt>RUC</dt>
                    <dd>{solicitudSeleccionada.rucSolicitudDuenio || "No indicado"}</dd>
                  </div>
                  <div>
                    <dt>Teléfono del coliseo</dt>
                    <dd>
                      {solicitudSeleccionada.telefonoEmpresaSolicitudDuenio ||
                        "No indicado"}
                    </dd>
                  </div>
                  {solicitudSeleccionada.notaSolicitudDuenio && (
                    <div className="ppp-solicitud-datos-nota">
                      <dt>Nota del solicitante</dt>
                      <dd>{solicitudSeleccionada.notaSolicitudDuenio}</dd>
                    </div>
                  )}
                </dl>

                {!solicitudCompletaParaAprobacion(solicitudSeleccionada) && (
                  <p className="ppp-solicitud-advertencia" role="status">
                    Faltan datos válidos. El usuario debe completar su DNI,
                    celular y nombre de coliseo antes de poder aprobar la solicitud.
                  </p>
                )}

                {errorSolicitud && (
                  <p className="ppp-solicitud-error" role="alert">
                    {errorSolicitud}
                  </p>
                )}

                {rechazandoSolicitud ? (
                  <form
                    className="ppp-solicitud-rechazo-formulario"
                    onSubmit={rechazarSolicitudDuenio}
                  >
                    <label htmlFor="ppp-motivo-rechazo">
                      Motivo del rechazo *
                    </label>
                    <textarea
                      id="ppp-motivo-rechazo"
                      required
                      minLength={5}
                      maxLength={300}
                      rows={3}
                      value={motivoRechazoSolicitud}
                      onChange={(e) => setMotivoRechazoSolicitud(e.target.value)}
                      disabled={guardandoSolicitud}
                    />
                    <div className="ppp-solicitud-acciones">
                      <button
                        type="button"
                        className="ppp-btn-secundario"
                        onClick={() => setRechazandoSolicitud(false)}
                        disabled={guardandoSolicitud}
                      >
                        Volver
                      </button>
                      <button
                        type="submit"
                        className="ppp-btn-rechazar-solicitud"
                        disabled={guardandoSolicitud}
                      >
                        {guardandoSolicitud ? "Guardando..." : "Confirmar rechazo"}
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="ppp-solicitud-acciones">
                    <button
                      type="button"
                      className="ppp-btn-secundario"
                      onClick={() => {
                        setRechazandoSolicitud(true);
                        setErrorSolicitud(null);
                      }}
                      disabled={guardandoSolicitud}
                    >
                      Rechazar
                    </button>
                    <button
                      type="button"
                      className="ppp-btn-aprobar-solicitud"
                      onClick={() => void aprobarSolicitudDuenio()}
                      disabled={
                        guardandoSolicitud ||
                        !solicitudCompletaParaAprobacion(solicitudSeleccionada)
                      }
                    >
                      {guardandoSolicitud
                        ? "Creando coliseo..."
                        : "Aprobar y crear coliseo"}
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* Modal simple de suspensión / reactivación */}
        {duenioSeleccionado && (
          <div
            className="ppp-modal-fondo"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ppp-modal-titulo"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !guardando) {
                setDuenioSeleccionado(null);
              }
            }}
          >
            <div className="ppp-modal-caja">
              <div className="ppp-modal-cabecera">
                <h2 id="ppp-modal-titulo">
                  {duenioSeleccionado.suspendidoPorPlataforma
                    ? "Reactivar cuenta del dueño"
                    : "Suspender cuenta del dueño"}
                </h2>
                <button
                  type="button"
                  className="ppp-modal-cerrar"
                  aria-label="Cerrar ventana"
                  onClick={() => setDuenioSeleccionado(null)}
                  disabled={guardando}
                >
                  ×
                </button>
              </div>

              <form onSubmit={confirmarSuspension} className="ppp-modal-form">
                <p className="ppp-modal-resumen">
                  <strong>{duenioSeleccionado.nombreCompleto}</strong> ·{" "}
                  {duenioSeleccionado.nombreColiseo} ({duenioSeleccionado.cantidadPersonasEmpresa}{" "}
                  personas en su empresa)
                </p>

                {!duenioSeleccionado.suspendidoPorPlataforma && (
                  <div className="ppp-whatsapp-nota">
                    Al intentar iniciar sesión, este dueño verá un aviso de{" "}
                    <strong>Cuenta suspendida</strong> con el motivo indicado y los
                    canales de soporte configurados: WhatsApp (
                    <strong>{whatsappSoporte}</strong>) y correo (
                    <strong>{correoContactoSoporte}</strong>).
                  </div>
                )}

                <label className="ppp-campo-label" htmlFor="ppp-motivo-input">
                  Motivo *
                </label>
                <textarea
                  id="ppp-motivo-input"
                  rows={3}
                  required
                  minLength={5}
                  maxLength={300}
                  value={motivoAccion}
                  onChange={(e) => setMotivoAccion(e.target.value)}
                  placeholder={
                    duenioSeleccionado.suspendidoPorPlataforma
                      ? "Ej. Pago regularizado con asesor comercial."
                      : "Ej. Suscripción vencida / regularizar pago con asesor."
                  }
                  className="ppp-textarea"
                  disabled={guardando}
                />

                {errorModal && (
                  <p role="alert" className="ppp-error-modal">
                    {errorModal}
                  </p>
                )}

                <div className="ppp-modal-acciones">
                  <button
                    type="button"
                    className="ppp-btn-secundario"
                    onClick={() => setDuenioSeleccionado(null)}
                    disabled={guardando}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className={
                      duenioSeleccionado.suspendidoPorPlataforma
                        ? "ppp-btn-reactivar"
                        : "ppp-btn-suspender"
                    }
                    disabled={guardando}
                  >
                    {guardando
                      ? "Guardando..."
                      : duenioSeleccionado.suspendidoPorPlataforma
                        ? "Confirmar reactivación"
                        : "Confirmar suspensión"}
                  </button>
                </div>
              </form>
            </div>
          </div>
        )}

        {modalContactoAbierto && (
          <div
            className="ppp-modal-fondo"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget && !guardandoContacto) {
                setModalContactoAbierto(false);
              }
            }}
          >
            <section
              ref={dialogoContactoRef}
              className="ppp-modal-caja"
              role="dialog"
              aria-modal="true"
              aria-labelledby="ppp-contacto-titulo"
            >
              <div className="ppp-modal-cabecera">
                <div>
                  <span className="ppp-modal-subtitulo">Atención a usuarios</span>
                  <h2 id="ppp-contacto-titulo">Canales de contacto</h2>
                </div>
                <button
                  type="button"
                  className="ppp-modal-cerrar"
                  aria-label="Cerrar configuración de contacto"
                  onClick={() => setModalContactoAbierto(false)}
                  disabled={guardandoContacto}
                >
                  ×
                </button>
              </div>

              <form
                className="ppp-modal-form"
                noValidate
                onSubmit={guardarContactoSoporte}
              >
                <p className="ppp-modal-resumen">
                  Se mostrarán en el área de ayuda. Configura al menos un canal.
                </p>

                <label className="ppp-campo-label" htmlFor="ppp-contacto-whatsapp">
                  WhatsApp
                </label>
                <div className="ppp-campo-telefono">
                  <span aria-hidden="true">+51</span>
                  <input
                    id="ppp-contacto-whatsapp"
                    className="ppp-campo-telefono-input"
                    type="tel"
                    inputMode="numeric"
                    autoComplete="tel-national"
                    maxLength={9}
                    pattern="9[0-9]{8}"
                    placeholder="987654321"
                    value={telefonoWhatsapp}
                    onChange={(e) =>
                      setTelefonoWhatsapp(obtenerCelularPeruano(e.target.value))
                    }
                    disabled={guardandoContacto}
                    aria-describedby="ppp-contacto-whatsapp-ayuda"
                  />
                </div>
                <small
                  id="ppp-contacto-whatsapp-ayuda"
                  className="ppp-contacto-ayuda"
                >
                  Celular peruano: 9 dígitos.
                </small>

                <label className="ppp-campo-label" htmlFor="ppp-contacto-correo">
                  Correo de soporte
                </label>
                <input
                  id="ppp-contacto-correo"
                  className="ppp-campo-contacto"
                  type="email"
                  autoComplete="email"
                  autoCapitalize="none"
                  spellCheck={false}
                  maxLength={254}
                  placeholder="soporte@tuempresa.pe"
                  value={correoSoporte}
                  onChange={(e) => setCorreoSoporte(e.target.value)}
                  disabled={guardandoContacto}
                />
                <small className="ppp-contacto-ayuda">
                  Déjalo vacío si prefieres ofrecer solo WhatsApp.
                </small>

                {errorContacto && (
                  <p className="ppp-error-modal" role="alert">
                    {errorContacto}
                  </p>
                )}

                <div className="ppp-modal-acciones">
                  <button
                    type="button"
                    className="ppp-btn-secundario"
                    onClick={() => setModalContactoAbierto(false)}
                    disabled={guardandoContacto}
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="ppp-btn-marino"
                    disabled={guardandoContacto}
                  >
                    {guardandoContacto ? "Guardando..." : "Guardar contactos"}
                  </button>
                </div>
              </form>
            </section>
          </div>
        )}

        <ModalDepuracionPlataforma
          abierto={modalDepuracionAbierto}
          alCerrar={() => setModalDepuracionAbierto(false)}
          alCompletarDepuracion={(acta) => {
            setModalDepuracionAbierto(false);
            setActaReporteVisible(acta);
            setAviso(
              `Depuración completada (${acta.codigoActa}): ${acta.totalRegistrosEliminados} registros eliminados.`
            );
            void cargarDatos();
          }}
          alVerActa={(acta) => {
            setModalDepuracionAbierto(false);
            setActaReporteVisible(acta);
          }}
        />

        <ModalHojaReporteDepuracion
          acta={actaReporteVisible}
          alCerrar={() => setActaReporteVisible(null)}
        />
      </div>
    </ProtectorRuta>
  );
}
