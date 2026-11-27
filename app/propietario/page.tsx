"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiGallera } from "@/servicios/apiServicio";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import { formatearFechaLima } from "@/servicios/utilidadesTorneo";
import type {
  ActaDepuracionDatos,
  DuenioResumenPlataforma,
  ListadoDueniosPlataforma,
  ResumenPersonasPlataforma,
  ResumenSugerenciasPlataforma,
} from "@/types/gallera";
import { ModalDepuracionPlataforma } from "@/componentes/depuracion/ModalDepuracionPlataforma";
import { ModalHojaReporteDepuracion } from "@/componentes/depuracion/ModalHojaReporteDepuracion";
import {
  IconoEscudo,
  IconoRotar,
  IconoUsuarios,
} from "@/componentes/comunes/Iconos";
import "./estilosPropietario.css";

type FiltroEstadoDuenio = "Todos" | "Activos" | "Suspendidos";

export default function PaginaPanelPropietarioPlataforma() {
  const { sesion } = useAutenticacion();

  const [resumen, setResumen] = useState<ResumenPersonasPlataforma | null>(null);
  const [listado, setListado] = useState<ListadoDueniosPlataforma | null>(null);
  const [busqueda, setBusqueda] = useState("");
  const [estadoFiltro, setEstadoFiltro] = useState<FiltroEstadoDuenio>("Todos");

  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  // Modal simple para suspender o reactivar a un dueño
  const [duenioSeleccionado, setDuenioSeleccionado] =
    useState<DuenioResumenPlataforma | null>(null);
  const [motivoAccion, setMotivoAccion] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [errorModal, setErrorModal] = useState<string | null>(null);
  const [sugerenciasDepuracion, setSugerenciasDepuracion] =
    useState<ResumenSugerenciasPlataforma | null>(null);
  const [modalDepuracionAbierto, setModalDepuracionAbierto] = useState(false);
  const [actaReporteVisible, setActaReporteVisible] =
    useState<ActaDepuracionDatos | null>(null);

  const cargarDatos = useCallback(async () => {
    setCargando(true);
    try {
      const [resGeneral, resDuenios, resSugerencias] = await Promise.all([
        apiGallera.obtenerResumenPlataforma(),
        apiGallera.obtenerDueniosPlataforma({
          busqueda: busqueda.trim() || undefined,
          estado: estadoFiltro === "Todos" ? undefined : estadoFiltro,
        }),
        apiGallera
          .obtenerSugerenciasDepuracionPlataforma()
          .catch(() => null),
      ]);
      setResumen(resGeneral);
      setListado(resDuenios);
      setSugerenciasDepuracion(resSugerencias);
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
  }, [busqueda, estadoFiltro]);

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

  const duenios = listado?.duenios ?? [];
  const totalDuenios = listado?.totalDuenios ?? resumen?.totalTitularesRegistrados ?? 0;
  const totalPersonas =
    listado?.totalPersonasEnEmpresas ?? resumen?.totalPersonasRegistradas ?? 0;
  const totalSuspendidos = listado?.totalDueniosSuspendidos ?? 0;
  const whatsappSoporte = listado?.whatsappSoporte || "+51 999 000 000";

  return (
    <ProtectorRuta
      rolesPermitidos={["PropietarioPlataforma"]}
      requiereEventoActivo={false}
    >
      <div className="ppp-pantalla">
        {/* Cabecera simple */}
        <header className="ppp-barra-superior">
          <div className="ppp-titulo-grupo">
            <h1>Panel de Plataforma</h1>
            <span className="ppp-etiqueta-aislado">
              <IconoEscudo className="w-3.5 h-3.5" />
              <span>Solo métricas y control de dueños</span>
            </span>
          </div>

          <div className="ppp-controles-derecha">
            <button
              type="button"
              className="ppp-btn-secundario"
              onClick={() => setModalDepuracionAbierto(true)}
            >
              <span>Depuración y espacio</span>
              {(sugerenciasDepuracion?.totalSugerenciasPendientes ?? 0) > 0 && (
                <span className="ml-1 rounded-full bg-amber-500 px-1.5 py-0.5 text-[10px] font-bold text-slate-950">
                  {sugerenciasDepuracion?.totalSugerenciasPendientes}
                </span>
              )}
            </button>

            <button
              type="button"
              className="ppp-btn-secundario"
              onClick={() => void cargarDatos()}
              disabled={cargando}
            >
              <IconoRotar
                className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
              />
              <span>Actualizar</span>
            </button>
          </div>
        </header>

        {(sugerenciasDepuracion?.totalSugerenciasPendientes ?? 0) > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-300 bg-amber-50 px-3.5 py-2 text-xs text-amber-950 shrink-0">
            <span>
              Sugerencia de espacio: hay{" "}
              <strong>{sugerenciasDepuracion?.cuentasSugeridasEliminar.length ?? 0}</strong>{" "}
              cuenta(s) inexistentes/inactivas,{" "}
              <strong>{sugerenciasDepuracion?.empresasAbandonadasSugeridas.length ?? 0}</strong>{" "}
              empresa(s) abandonada(s) y{" "}
              <strong>{sugerenciasDepuracion?.empresasConExcesoEventos.length ?? 0}</strong>{" "}
              empresa(s) con más de 2 eventos.
            </span>
            <button
              type="button"
              onClick={() => setModalDepuracionAbierto(true)}
              className="rounded-lg bg-amber-600 px-3 py-1 text-[11px] font-bold text-white hover:bg-amber-700 cursor-pointer"
            >
              Revisar y depurar
            </button>
          </div>
        )}

        {/* 4 métricas globales de la plataforma */}
        <section className="ppp-kpis" aria-label="Métricas generales de la plataforma">
          <article className="ppp-kpi-tarjeta">
            <span className="ppp-kpi-etiqueta">Dueños registrados</span>
            <strong className="ppp-kpi-valor">{totalDuenios}</strong>
            <div className="ppp-kpi-desglose">
              <span>{Math.max(0, totalDuenios - totalSuspendidos)} activos</span>
            </div>
          </article>

          <article className="ppp-kpi-tarjeta">
            <span className="ppp-kpi-etiqueta">Personas en empresas</span>
            <strong className="ppp-kpi-valor">{totalPersonas}</strong>
            <div className="ppp-kpi-desglose">
              <span>Total entre dueños y su personal</span>
            </div>
          </article>

          <article className="ppp-kpi-tarjeta">
            <span className="ppp-kpi-etiqueta">Dueños suspendidos</span>
            <strong
              className="ppp-kpi-valor"
              style={{ color: totalSuspendidos > 0 ? "var(--ppp-danger)" : undefined }}
            >
              {totalSuspendidos}
            </strong>
            <div className="ppp-kpi-desglose">
              <span>WhatsApp asesor: {whatsappSoporte}</span>
            </div>
          </article>

          <article className="ppp-kpi-tarjeta">
            <span className="ppp-kpi-etiqueta">Crecimiento reciente</span>
            <strong className="ppp-kpi-valor">
              {resumen?.totalNuevasUltimos30Dias ?? 0}
            </strong>
            <div className="ppp-kpi-desglose">
              <span>
                Altas en 30 días · {resumen?.totalActivasUltimas24Horas ?? 0} activas hoy
              </span>
            </div>
          </article>
        </section>

        {/* Tabla principal única: dueños registrados y cantidad de personas en su empresa */}
        <section className="ppp-contenido" aria-label="Dueños registrados por empresa">
          <div className="ppp-tabla-panel">
            <div className="ppp-filtros-barra">
              <input
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder="Buscar dueño, @usuario, coliseo o ciudad..."
                aria-label="Buscar dueño o empresa"
                className="ppp-input-busqueda"
              />

              <div className="ppp-pestanas" role="group" aria-label="Filtrar dueños por estado">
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
            </div>

            <div className="ppp-tabla-scroll">
              {cargando && duenios.length === 0 ? (
                <div className="ppp-estado-vacio">Cargando dueños registrados...</div>
              ) : duenios.length === 0 ? (
                <div className="ppp-estado-vacio">
                  <IconoUsuarios className="w-7 h-7 opacity-50" />
                  <p>No se encontraron dueños con los filtros actuales.</p>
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
          </div>
        </section>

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
                    <strong>Cuenta suspendida</strong> con el motivo indicado y el
                    número de WhatsApp del asesor (<strong>{whatsappSoporte}</strong>).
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
