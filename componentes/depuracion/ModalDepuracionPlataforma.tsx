"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiGallera } from "@/servicios/apiServicio";
import {
  formatearFechaLima,
  formatearHoraLima,
  obtenerMensajeError,
} from "@/servicios/utilidadesTorneo";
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

  if (!abierto) return null;

  const alternarId = (lista: number[], id: number) =>
    lista.includes(id) ? lista.filter((x) => x !== id) : [...lista, id];

  const totalSeleccionados =
    empresasRecortarSel.length +
    empresasEliminarSel.length +
    usuariosEliminarSel.length;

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
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/70 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-modal-depuracion-plataforma"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !ejecutando) {
          alCerrar();
        }
      }}
    >
      <div className="flex w-full max-w-3xl max-h-[90dvh] flex-col overflow-hidden rounded-2xl border border-slate-300 bg-white text-slate-900 shadow-2xl">
        {/* Cabecera fija */}
        <div className="flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5 shrink-0">
          <div>
            <h2
              id="titulo-modal-depuracion-plataforma"
              className="text-base font-bold text-slate-900"
            >
              Sugerencias de Depuración y Espacio en Base de Datos
            </h2>
            <p className="text-xs text-slate-500">
              Cuentas eliminadas en Clerk, empresas abandonadas y recorte a 2 eventos
            </p>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            disabled={ejecutando}
            aria-label="Cerrar ventana de sugerencias"
            className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-slate-300 bg-white text-lg font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
          >
            ×
          </button>
        </div>

        {/* Pestañas */}
        <div className="flex items-center gap-2 border-b border-slate-200 bg-white px-5 py-2 shrink-0">
          <button
            type="button"
            onClick={() => setPestana("sugerencias")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              pestana === "sugerencias"
                ? "bg-[#0c161c] text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Sugerencias ({sugerencias?.totalSugerenciasPendientes ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setPestana("actas")}
            className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition cursor-pointer ${
              pestana === "actas"
                ? "bg-[#0c161c] text-white"
                : "text-slate-600 hover:bg-slate-100"
            }`}
          >
            Hojas de reporte ({actas.length})
          </button>
        </div>

        {/* Cuerpo desplazable */}
        <div className="flex-1 overflow-y-auto p-5 space-y-4">
          {error && (
            <div
              role="alert"
              className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
            >
              {error}
            </div>
          )}

          {cargando ? (
            <p className="py-10 text-center text-xs text-slate-500">
              Auditando cuentas en Clerk, actividad de empresas y retención de eventos...
            </p>
          ) : pestana === "sugerencias" && sugerencias ? (
            <form
              id="form-depuracion-plataforma"
              onSubmit={manejarEjecutar}
              className="space-y-4"
            >
              {sugerencias.totalSugerenciasPendientes === 0 ? (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-4 text-center text-xs text-emerald-800">
                  La base de datos está optimizada: no hay cuentas inexistentes en Clerk,
                  empresas abandonadas ni empresas con más de 2 eventos acumulados.
                </div>
              ) : (
                <>
                  {/* 1. Empresas con más de 2 eventos */}
                  {sugerencias.empresasConExcesoEventos.length > 0 && (
                    <section className="space-y-2 rounded-xl border border-slate-200 p-3.5">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                        Empresas que superan el límite de 2 eventos (
                        {sugerencias.empresasConExcesoEventos.length})
                      </h3>
                      <div className="space-y-1.5">
                        {sugerencias.empresasConExcesoEventos.map((emp) => (
                          <label
                            key={`rec-${emp.empresaId}`}
                            className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs cursor-pointer"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={empresasRecortarSel.includes(emp.empresaId)}
                                onChange={() =>
                                  setEmpresasRecortarSel((prev) =>
                                    alternarId(prev, emp.empresaId)
                                  )
                                }
                              />
                              <span className="truncate">
                                <strong>{emp.nombreComercial}</strong> ({emp.codigoColiseo})
                                {" — "}
                                {emp.razonSugerencia}
                              </span>
                            </span>
                            <span className="shrink-0 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800">
                              -{emp.eventosExcedentesSobreDos} antiguos
                            </span>
                          </label>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* 2. Empresas abandonadas o cuyo dueño no existe */}
                  {sugerencias.empresasAbandonadasSugeridas.length > 0 && (
                    <section className="space-y-2 rounded-xl border border-red-200 bg-red-50/40 p-3.5">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-red-800">
                        Empresas inexistentes o abandonadas (
                        {sugerencias.empresasAbandonadasSugeridas.length})
                      </h3>
                      <div className="space-y-1.5">
                        {sugerencias.empresasAbandonadasSugeridas.map((emp) => (
                          <label
                            key={`emp-${emp.empresaId}`}
                            className="flex items-center justify-between gap-3 rounded-lg border border-red-200 bg-white px-3 py-2 text-xs cursor-pointer"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={empresasEliminarSel.includes(emp.empresaId)}
                                onChange={() =>
                                  setEmpresasEliminarSel((prev) =>
                                    alternarId(prev, emp.empresaId)
                                  )
                                }
                              />
                              <span className="truncate">
                                <strong>{emp.nombreComercial}</strong> ({emp.codigoColiseo})
                                {" · "}
                                <span className="text-red-700">{emp.razonSugerencia}</span>
                              </span>
                            </span>
                            <span className="shrink-0 text-[11px] text-slate-500">
                              {emp.totalEventos} ev. · {emp.totalUsuarios} us.
                            </span>
                          </label>
                        ))}
                      </div>
                    </section>
                  )}

                  {/* 3. Cuentas inexistentes o inactivas */}
                  {sugerencias.cuentasSugeridasEliminar.length > 0 && (
                    <section className="space-y-2 rounded-xl border border-slate-200 p-3.5">
                      <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                        Usuarios inexistentes en Clerk o inactivos (
                        {sugerencias.cuentasSugeridasEliminar.length})
                      </h3>
                      <div className="max-h-48 overflow-y-auto space-y-1.5 pr-1">
                        {sugerencias.cuentasSugeridasEliminar.map((u) => (
                          <label
                            key={`usr-${u.usuarioId}`}
                            className="flex items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs cursor-pointer"
                          >
                            <span className="flex items-center gap-2.5 min-w-0">
                              <input
                                type="checkbox"
                                checked={usuariosEliminarSel.includes(u.usuarioId)}
                                onChange={() =>
                                  setUsuariosEliminarSel((prev) =>
                                    alternarId(prev, u.usuarioId)
                                  )
                                }
                              />
                              <span className="truncate">
                                <strong>{u.nombreCompleto}</strong> (@{u.nombreUsuario}) ·{" "}
                                {u.rolEtiqueta} · {u.nombreEmpresa}
                              </span>
                            </span>
                            <span className="shrink-0 rounded-full bg-slate-200 px-2 py-0.5 text-[11px] font-semibold text-slate-700">
                              {u.razonEtiqueta}
                            </span>
                          </label>
                        ))}
                      </div>
                    </section>
                  )}

                  {totalSeleccionados > 0 && (
                    <div className="space-y-3 rounded-xl border border-amber-200 bg-amber-50/70 p-3.5 text-xs">
                      <p className="font-semibold text-amber-900">
                        Se depurarán {totalSeleccionados} elemento(s) y se emitirá
                        automáticamente la Hoja de Reporte A4 con fecha, hora y detalle.
                      </p>
                      <div>
                        <label
                          htmlFor="motivo-dep-plat"
                          className="mb-1 block font-semibold text-slate-700"
                        >
                          Motivo (opcional)
                        </label>
                        <input
                          id="motivo-dep-plat"
                          type="text"
                          maxLength={300}
                          value={motivo}
                          onChange={(e) => setMotivo(e.target.value)}
                          placeholder="Ej. Limpieza de cuentas eliminadas en Clerk y recorte a 2 eventos"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900"
                        />
                      </div>
                      <div>
                        <label
                          htmlFor="confirmar-dep-plat"
                          className="mb-1 block font-semibold text-slate-700"
                        >
                          Escribe <strong>ELIMINAR</strong> para confirmar *
                        </label>
                        <input
                          id="confirmar-dep-plat"
                          type="text"
                          required
                          value={confirmacion}
                          onChange={(e) => setConfirmacion(e.target.value)}
                          placeholder="ELIMINAR"
                          className="w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-xs font-semibold uppercase text-slate-900"
                        />
                      </div>
                    </div>
                  )}
                </>
              )}
            </form>
          ) : (
            <div className="space-y-2">
              {actas.length === 0 ? (
                <p className="py-8 text-center text-xs text-slate-500">
                  Aún no existen hojas de reporte de depuración registradas.
                </p>
              ) : (
                actas.map((acta) => (
                  <div
                    key={acta.id}
                    className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 p-3 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-bold text-slate-900">
                        {acta.codigoActa} · {acta.nombreEmpresa}
                      </p>
                      <p className="text-slate-500">
                        {formatearFechaLima(acta.fechaEjecucionUtc)}{" "}
                        {formatearHoraLima(acta.fechaEjecucionUtc)} ·{" "}
                        {acta.totalEmpresasEliminadas} emp.,{" "}
                        {acta.totalUsuariosEliminados} us.,{" "}
                        {acta.totalEventosEliminados} ev. ({acta.totalRegistrosEliminados} reg.)
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => alVerActa(acta)}
                      className="h-8 rounded-lg border border-slate-300 bg-white px-3 text-xs font-semibold text-slate-800 hover:bg-slate-50 cursor-pointer"
                    >
                      Ver / Imprimir hoja
                    </button>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Pie fijo */}
        <div className="flex items-center justify-end gap-2 border-t border-slate-200 bg-slate-50 px-5 py-3 shrink-0">
          <button
            type="button"
            onClick={alCerrar}
            disabled={ejecutando}
            className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-100 cursor-pointer"
          >
            Cerrar
          </button>
          {pestana === "sugerencias" && (
            <button
              type="submit"
              form="form-depuracion-plataforma"
              disabled={ejecutando || !confirmacionValida || totalSeleccionados === 0}
              className="h-9 rounded-lg bg-red-600 px-4 text-xs font-semibold text-white hover:bg-red-700 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
            >
              {ejecutando ? "Depurando..." : "Depurar seleccionados y generar hoja"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
