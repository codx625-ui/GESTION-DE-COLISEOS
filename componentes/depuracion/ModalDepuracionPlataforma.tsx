"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiGallera } from "@/servicios/apiServicio";
import {
  formatearFechaLima,
  formatearHoraLima,
  obtenerMensajeError,
} from "@/servicios/utilidadesTorneo";
import { IconoAlerta, IconoCheck } from "@/componentes/comunes/Iconos";
import type {
  ActaDepuracionDatos,
  ResumenSugerenciasPlataforma,
} from "@/types/gallera";

interface ModalDepuracionPlataformaPropiedades {
  abierto: boolean;
  alCerrar: () => void;
  alCompletarDepuracion: (acta: ActaDepuracionDatos) => void;
  alVerActa: (acta: ActaDepuracionDatos) => void;
}

export function ModalDepuracionPlataforma({
  abierto,
  alCerrar,
  alCompletarDepuracion,
  alVerActa,
}: ModalDepuracionPlataformaPropiedades) {
  const [pestana, setPestana] = useState<"sugerencias" | "actas">("sugerencias");
  const [cargando, setCargando] = useState(false);
  const [ejecutando, setEjecutando] = useState(false);
  const [sugerencias, setSugerencias] =
    useState<ResumenSugerenciasPlataforma | null>(null);
  const [actas, setActas] = useState<ActaDepuracionDatos[]>([]);

  const [empresasRecortarSel, setEmpresasRecortarSel] = useState<number[]>([]);
  const [empresasEliminarSel, setEmpresasEliminarSel] = useState<number[]>([]);
  const [usuariosEliminarSel, setUsuariosEliminarSel] = useState<number[]>([]);
  const [confirmacion, setConfirmacion] = useState("");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);

  const cargarTodo = useCallback(async () => {
    setCargando(true);
    setError(null);
    setConfirmacion("");
    setMotivo("");
    try {
      const [resSug, resActas] = await Promise.all([
        apiGallera.obtenerSugerenciasDepuracionPlataforma(),
        apiGallera.obtenerActasDepuracionPlataforma(),
      ]);
      setSugerencias(resSug);
      setActas(resActas);
      setEmpresasRecortarSel(
        resSug.empresasConExcesoEventos.map((e) => e.empresaId)
      );
      setEmpresasEliminarSel([]);
      setUsuariosEliminarSel([]);
    } catch (err: unknown) {
      setError(
        obtenerMensajeError(
          err,
          "No se pudieron consultar las sugerencias de depuración."
        )
      );
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (!abierto) return;
    let cancelado = false;
    void Promise.resolve().then(() => {
      if (!cancelado) {
        void cargarTodo();
      }
    });
    return () => {
      cancelado = true;
    };
  }, [abierto, cargarTodo]);

  useEffect(() => {
    if (!abierto) return;
    const manejarTecla = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && !ejecutando) {
        alCerrar();
      }
    };
    document.addEventListener("keydown", manejarTecla);
    return () => document.removeEventListener("keydown", manejarTecla);
  }, [abierto, ejecutando, alCerrar]);

  if (!abierto) return null;

  const alternarId = (lista: number[], id: number) =>
    lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id];

  const totalSeleccionados =
    empresasRecortarSel.length +
    empresasEliminarSel.length +
    usuariosEliminarSel.length;

  const totalPendientes = sugerencias?.totalSugerenciasPendientes ?? 0;
  const confirmacionValida = confirmacion.trim().toUpperCase() === "ELIMINAR";

  const manejarEjecutar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmacionValida || totalSeleccionados === 0) return;

    setEjecutando(true);
    setError(null);
    try {
      const acta = await apiGallera.ejecutarDepuracionPlataforma({
        usuarioIdsEliminar: usuariosEliminarSel,
        empresaIdsEliminar: empresasEliminarSel,
        empresaIdsRecortarADosEventos: empresasRecortarSel,
        textoConfirmacion: confirmacion.trim(),
        motivo: motivo.trim() || undefined,
      });
      setConfirmacion("");
      setMotivo("");
      await cargarTodo();
      alCompletarDepuracion(acta);
    } catch (err: unknown) {
      setError(
        obtenerMensajeError(
          err,
          "No se pudo completar la depuración en la plataforma."
        )
      );
    } finally {
      setEjecutando(false);
    }
  };

  return (
    <div
      className="ppp-modal-fondo"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !ejecutando) {
          alCerrar();
        }
      }}
    >
      <div
        className="ppp-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-depuracion-plataforma"
      >
        <header className="ppp-modal-cabecera">
          <div>
            <span className="ppp-modal-subtitulo">PLATAFORMA</span>
            <h2 id="titulo-modal-depuracion-plataforma">Depuración de datos</h2>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            disabled={ejecutando}
            aria-label="Cerrar ventana de depuración"
            className="ppp-modal-cerrar"
          >
            ×
          </button>
        </header>

        <div className="ppp-modal-cuerpo">
          {error && (
            <div className="ppp-banner ppp-banner-error" role="alert">
              <IconoAlerta className="ppp-icono" />
              <span>{error}</span>
            </div>
          )}

          <div
            className="ppp-modal-pestanas"
            role="tablist"
            aria-label="Secciones de depuración"
          >
            <button
              type="button"
              role="tab"
              aria-selected={pestana === "sugerencias"}
              onClick={() => setPestana("sugerencias")}
              className={`ppp-modal-pestana ${
                pestana === "sugerencias" ? "ppp-modal-pestana-activa" : ""
              }`}
            >
              Sugerencias ({totalPendientes})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pestana === "actas"}
              onClick={() => setPestana("actas")}
              className={`ppp-modal-pestana ${
                pestana === "actas" ? "ppp-modal-pestana-activa" : ""
              }`}
            >
              Reportes ({actas.length})
            </button>
          </div>

          {cargando ? (
            <div className="ppp-dep-carga">
              <div className="ppp-spinner" aria-hidden="true" />
              <span>Consultando datos...</span>
            </div>
          ) : pestana === "sugerencias" && sugerencias ? (
            <form
              id="form-depuracion-plataforma"
              onSubmit={manejarEjecutar}
              className="ppp-celda-stack"
              style={{ gap: "10px" }}
            >
              {totalPendientes === 0 ? (
                <div className="ppp-banner ppp-banner-ok">
                  <IconoCheck className="ppp-icono" />
                  <span>Sin elementos pendientes por depurar.</span>
                </div>
              ) : (
                <>
                  {sugerencias.empresasConExcesoEventos.length > 0 && (
                    <section className="ppp-dep-grupo">
                      <h3 className="ppp-dep-grupo-titulo">
                        Exceso de eventos (
                        {sugerencias.empresasConExcesoEventos.length})
                      </h3>
                      <div className="ppp-dep-lista">
                        {sugerencias.empresasConExcesoEventos.map((emp) => (
                          <label
                            key={`rec-${emp.empresaId}`}
                            className="ppp-dep-item"
                            title={emp.razonSugerencia}
                          >
                            <span className="ppp-dep-item-izq">
                              <input
                                type="checkbox"
                                checked={empresasRecortarSel.includes(
                                  emp.empresaId
                                )}
                                onChange={() =>
                                  setEmpresasRecortarSel((prev) =>
                                    alternarId(prev, emp.empresaId)
                                  )
                                }
                              />
                              <span className="ppp-dep-item-texto">
                                <strong>{emp.nombreComercial}</strong>
                                <span>{emp.codigoColiseo}</span>
                              </span>
                            </span>
                            <span className="ppp-badge ppp-badge-titular">
                              -{emp.eventosExcedentesSobreDos} ev.
                            </span>
                          </label>
                        ))}
                      </div>
                    </section>
                  )}

                  {sugerencias.empresasAbandonadasSugeridas.length > 0 && (
                    <section className="ppp-dep-grupo ppp-dep-grupo-peligro">
                      <h3 className="ppp-dep-grupo-titulo">
                        Empresas inactivas (
                        {sugerencias.empresasAbandonadasSugeridas.length})
                      </h3>
                      <div className="ppp-dep-lista">
                        {sugerencias.empresasAbandonadasSugeridas.map((emp) => (
                          <label
                            key={`emp-${emp.empresaId}`}
                            className="ppp-dep-item"
                            title={emp.razonSugerencia}
                          >
                            <span className="ppp-dep-item-izq">
                              <input
                                type="checkbox"
                                checked={empresasEliminarSel.includes(
                                  emp.empresaId
                                )}
                                onChange={() =>
                                  setEmpresasEliminarSel((prev) =>
                                    alternarId(prev, emp.empresaId)
                                  )
                                }
                              />
                              <span className="ppp-dep-item-texto">
                                <strong>{emp.nombreComercial}</strong>
                                <span>
                                  {emp.codigoColiseo} · {emp.totalEventos} ev. ·{" "}
                                  {emp.totalUsuarios} us.
                                </span>
                              </span>
                            </span>
                            <span className="ppp-badge ppp-pill-suspendido">
                              {emp.razonSugerencia}
                            </span>
                          </label>
                        ))}
                      </div>
                    </section>
                  )}

                  {sugerencias.cuentasSugeridasEliminar.length > 0 && (
                    <section className="ppp-dep-grupo">
                      <h3 className="ppp-dep-grupo-titulo">
                        Usuarios sin acceso (
                        {sugerencias.cuentasSugeridasEliminar.length})
                      </h3>
                      <div className="ppp-dep-lista">
                        {sugerencias.cuentasSugeridasEliminar.map((u) => (
                          <label
                            key={`usr-${u.usuarioId}`}
                            className="ppp-dep-item"
                          >
                            <span className="ppp-dep-item-izq">
                              <input
                                type="checkbox"
                                checked={usuariosEliminarSel.includes(
                                  u.usuarioId
                                )}
                                onChange={() =>
                                  setUsuariosEliminarSel((prev) =>
                                    alternarId(prev, u.usuarioId)
                                  )
                                }
                              />
                              <span className="ppp-dep-item-texto">
                                <strong>{u.nombreCompleto}</strong>
                                <span>
                                  @{u.nombreUsuario} · {u.nombreEmpresa}
                                </span>
                              </span>
                            </span>
                            <span className="ppp-badge ppp-badge-operador">
                              {u.razonEtiqueta}
                            </span>
                          </label>
                        ))}
                      </div>
                    </section>
                  )}

                  {totalSeleccionados > 0 && (
                    <div className="ppp-caja-seccion ppp-dep-confirmacion">
                      <p className="ppp-dep-confirmacion-texto">
                        Se depurarán {totalSeleccionados} elemento(s) y se
                        generará un reporte.
                      </p>
                      <label className="ppp-campo">
                        <span>Motivo (opcional)</span>
                        <input
                          id="motivo-dep-plat"
                          type="text"
                          maxLength={300}
                          value={motivo}
                          onChange={(e) => setMotivo(e.target.value)}
                          placeholder="Ej. Limpieza mensual"
                        />
                      </label>
                      <label className="ppp-campo">
                        <span>
                          Escribe <strong>ELIMINAR</strong> para confirmar *
                        </span>
                        <input
                          id="confirmar-dep-plat"
                          type="text"
                          required
                          autoComplete="off"
                          value={confirmacion}
                          onChange={(e) => setConfirmacion(e.target.value)}
                          placeholder="ELIMINAR"
                          style={{ textTransform: "uppercase", fontWeight: 700 }}
                        />
                      </label>
                    </div>
                  )}
                </>
              )}
            </form>
          ) : (
            <div className="ppp-dep-lista">
              {actas.length === 0 ? (
                <div className="ppp-dep-vacio">
                  No hay reportes registrados.
                </div>
              ) : (
                actas.map((acta) => (
                  <div key={acta.id} className="ppp-dep-item" style={{ cursor: "default" }}>
                    <div className="ppp-dep-item-texto">
                      <strong>
                        {acta.codigoActa} · {acta.nombreEmpresa}
                      </strong>
                      <span>
                        {formatearFechaLima(acta.fechaEjecucionUtc)}{" "}
                        {formatearHoraLima(acta.fechaEjecucionUtc)} ·{" "}
                        {acta.totalRegistrosEliminados} reg.
                      </span>
                    </div>
                    <button
                      type="button"
                      onClick={() => alVerActa(acta)}
                      className="ppp-btn-accion"
                    >
                      Ver
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        <footer className="ppp-modal-pie">
          <button
            type="button"
            onClick={alCerrar}
            disabled={ejecutando}
            className="ppp-btn-secundario"
          >
            Cerrar
          </button>
          {pestana === "sugerencias" && totalPendientes > 0 && (
            <button
              type="submit"
              form="form-depuracion-plataforma"
              disabled={
                ejecutando || !confirmacionValida || totalSeleccionados === 0
              }
              className="ppp-btn-peligro"
            >
              {ejecutando
                ? "Depurando..."
                : `Depurar (${totalSeleccionados})`}
            </button>
          )}
        </footer>
      </div>
    </div>
  );
}
