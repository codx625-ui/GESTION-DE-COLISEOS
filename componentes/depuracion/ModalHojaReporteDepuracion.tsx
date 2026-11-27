"use client";

import React from "react";
import type { ActaDepuracionDatos } from "@/types/gallera";
import {
  formatearFechaLima,
  formatearHoraLima,
  formatearSoles,
} from "@/servicios/utilidadesTorneo";

interface ModalHojaReporteDepuracionPropiedades {
  acta: ActaDepuracionDatos | null;
  alCerrar: () => void;
}

export function ModalHojaReporteDepuracion({
  acta,
  alCerrar,
}: ModalHojaReporteDepuracionPropiedades) {
  if (!acta) return null;

  const desg = acta.detalle.desglose;
  const elementosDesglose = [
    { etiqueta: "Eventos", valor: desg.eventos },
    { etiqueta: "Galpones", valor: desg.galpones },
    { etiqueta: "Gallos", valor: desg.gallos },
    { etiqueta: "Peleas", valor: desg.peleas },
    { etiqueta: "Dictámenes", valor: desg.dictamenes },
    { etiqueta: "Taquilla", valor: desg.ventasTaquilla },
    { etiqueta: "Pactos apuesta", valor: desg.pactosApuesta },
    { etiqueta: "Aportes apuesta", valor: desg.aportesApuesta },
    { etiqueta: "Mov. tesorería", valor: desg.movimientosTesoreria },
    { etiqueta: "Cortes caja", valor: desg.cortesCaja },
    { etiqueta: "Auditoría", valor: desg.registrosAuditoria },
    { etiqueta: "Usuarios", valor: desg.usuarios },
    { etiqueta: "Empresas", valor: desg.empresas },
  ].filter((item) => item.valor > 0);

  return (
    <div
      className="capa-modal-hoja-depuracion fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/70 p-3 sm:p-5 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="titulo-hoja-depuracion"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) {
          alCerrar();
        }
      }}
    >
      <div className="caja-modal-hoja-depuracion flex w-full max-w-4xl max-h-[92dvh] flex-col overflow-hidden rounded-2xl border border-slate-300 bg-white text-slate-900 shadow-2xl">
        {/* Cabecera fija */}
        <div className="no-imprimir-depuracion flex items-center justify-between gap-3 border-b border-slate-200 bg-slate-50 px-5 py-3.5 shrink-0">
          <div>
            <h2
              id="titulo-hoja-depuracion"
              className="text-base font-bold text-slate-900"
            >
              Hoja de Reporte de Depuración y Blanqueo
            </h2>
            <p className="text-xs text-slate-500">
              Acta {acta.codigoActa} · Formato de 1 página A4
            </p>
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#0c161c] px-3.5 text-xs font-semibold text-white hover:bg-[#172a36] transition cursor-pointer"
            >
              <svg
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
                strokeLinecap="round"
                strokeLinejoin="round"
                className="w-4 h-4"
                aria-hidden="true"
              >
                <polyline points="6 9 6 2 18 2 18 9" />
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <rect x="6" y="14" width="12" height="8" />
              </svg>
              <span>Imprimir / Guardar PDF</span>
            </button>
            <button
              type="button"
              onClick={alCerrar}
              aria-label="Cerrar hoja de reporte"
              className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-slate-300 bg-white text-lg font-semibold text-slate-600 hover:bg-slate-100 cursor-pointer"
            >
              ×
            </button>
          </div>
        </div>

        {/* Cuerpo desplazable: Hoja A4 */}
        <div className="cuerpo-modal-hoja-depuracion flex-1 overflow-y-auto bg-slate-100 p-4 sm:p-6">
          <article className="hoja-reporte-depuracion mx-auto max-w-[780px] rounded-xl border border-slate-300 bg-white p-6 text-slate-900 shadow-sm space-y-4">
            {/* Membrete */}
            <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-[#0c161c] pb-3">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
                  COLISEO PRO · GESTIÓN GALLERA PERÚ
                </p>
                <h1 className="text-lg font-extrabold tracking-tight text-[#0c161c]">
                  ACTA OFICIAL DE BLANQUEO Y DEPURACIÓN DE BASE DE DATOS
                </h1>
                <p className="text-xs text-slate-600 mt-0.5">
                  {acta.tipoOperacionEtiqueta} · Ámbito: {acta.ambito}
                </p>
              </div>
              <div className="text-left sm:text-right">
                <span className="inline-block rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-bold text-[#0c161c]">
                  {acta.codigoActa}
                </span>
                <p className="mt-1 text-xs font-medium text-slate-700">
                  Fecha: <strong>{formatearFechaLima(acta.fechaEjecucionUtc)}</strong>
                </p>
                <p className="text-xs font-medium text-slate-700">
                  Hora (Lima): <strong>{formatearHoraLima(acta.fechaEjecucionUtc)}</strong>
                </p>
              </div>
            </header>

            {/* Metadatos del responsable y empresa */}
            <section className="grid grid-cols-1 sm:grid-cols-2 gap-3 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Responsable de la operación
                </p>
                <p className="font-semibold text-slate-900">
                  {acta.ejecutadoPorNombre} (@{acta.ejecutadoPorUsuario})
                </p>
                <p className="text-slate-600">Rol: {acta.ejecutadoPorRol}</p>
              </div>
              <div className="space-y-1">
                <p className="text-[11px] font-bold uppercase tracking-wide text-slate-500">
                  Coliseo / Alcance
                </p>
                <p className="font-semibold text-slate-900">
                  {acta.nombreEmpresa} ({acta.codigoColiseo})
                </p>
                <p className="text-slate-600">
                  {acta.rucEmpresa ? `RUC: ${acta.rucEmpresa}` : "Operación registrada"}
                </p>
              </div>
              <div className="sm:col-span-2 border-t border-slate-200 pt-2">
                <span className="font-semibold text-slate-700">Motivo / Regla: </span>
                <span className="text-slate-600">{acta.motivo}</span>
              </div>
            </section>

            {/* Indicadores resumen */}
            <section className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 text-center">
              <div className="rounded-lg border border-slate-200 p-2.5">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Eventos eliminados
                </span>
                <strong className="text-lg font-extrabold text-red-700">
                  {acta.totalEventosEliminados}
                </strong>
              </div>
              <div className="rounded-lg border border-slate-200 p-2.5">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Eventos activos conservados
                </span>
                <strong className="text-lg font-extrabold text-emerald-700">
                  {acta.totalEventosConservados}
                </strong>
              </div>
              <div className="rounded-lg border border-slate-200 p-2.5">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Registros purgados
                </span>
                <strong className="text-lg font-extrabold text-slate-900">
                  {acta.totalRegistrosEliminados}
                </strong>
              </div>
              <div className="rounded-lg border border-slate-200 p-2.5">
                <span className="block text-[11px] font-semibold text-slate-500">
                  Cuentas / Empresas
                </span>
                <strong className="text-lg font-extrabold text-slate-900">
                  {acta.totalUsuariosEliminados} / {acta.totalEmpresasEliminadas}
                </strong>
              </div>
            </section>

            {/* Respaldo financiero histórico en soles */}
            <section className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs">
              <div>
                <span className="block text-slate-500">Taquilla en eventos eliminados</span>
                <strong className="text-sm font-bold text-slate-900">
                  {formatearSoles(acta.totalTaquillaEliminadaSoles)}
                </strong>
              </div>
              <div>
                <span className="block text-slate-500">Comisiones en eventos eliminados</span>
                <strong className="text-sm font-bold text-slate-900">
                  {formatearSoles(acta.totalComisionesEliminadasSoles)}
                </strong>
              </div>
              <div>
                <span className="block text-slate-500">Balance neto de tesorería</span>
                <strong className="text-sm font-bold text-slate-900">
                  {formatearSoles(acta.totalMovimientosNetoSoles)}
                </strong>
              </div>
            </section>

            {/* Detalle de eventos eliminados y conservados */}
            {acta.detalle.eventosEliminados.length > 0 && (
              <section className="space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Eventos eliminados ({acta.detalle.eventosEliminados.length})
                </h3>
                <div className="overflow-x-auto rounded-lg border border-slate-200">
                  <table className="w-full text-left text-xs">
                    <thead className="bg-slate-50 text-[11px] uppercase text-slate-500">
                      <tr>
                        <th className="px-2.5 py-1.5">#</th>
                        <th className="px-2.5 py-1.5">Evento</th>
                        <th className="px-2.5 py-1.5">Empresa</th>
                        <th className="px-2.5 py-1.5">Fecha</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-200">
                      {acta.detalle.eventosEliminados.map((ev) => (
                        <tr key={ev.id}>
                          <td className="px-2.5 py-1.5 font-semibold">#{ev.numeroEvento}</td>
                          <td className="px-2.5 py-1.5">{ev.nombre}</td>
                          <td className="px-2.5 py-1.5 text-slate-600">{ev.empresaNombre}</td>
                          <td className="px-2.5 py-1.5 text-slate-600">
                            {formatearFechaLima(ev.fecha)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </section>
            )}

            {acta.detalle.eventosConservados.length > 0 && (
              <section className="space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-emerald-700">
                  Eventos conservados activos en BD ({acta.detalle.eventosConservados.length})
                </h3>
                <div className="flex flex-wrap gap-2">
                  {acta.detalle.eventosConservados.map((ev) => (
                    <span
                      key={ev.id}
                      className="rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-medium text-emerald-900"
                    >
                      #{ev.numeroEvento} · {ev.nombre} ({formatearFechaLima(ev.fecha)})
                    </span>
                  ))}
                </div>
              </section>
            )}

            {acta.detalle.empresasEliminadas.length > 0 && (
              <section className="space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Empresas eliminadas ({acta.detalle.empresasEliminadas.length})
                </h3>
                <ul className="space-y-1 text-xs text-slate-700">
                  {acta.detalle.empresasEliminadas.map((emp) => (
                    <li key={emp.empresaId} className="rounded border border-slate-200 px-2.5 py-1">
                      <strong>{emp.nombreComercial}</strong> ({emp.codigoColiseo}) — {emp.motivo}
                    </li>
                  ))}
                </ul>
              </section>
            )}

            {acta.detalle.usuariosEliminados.length > 0 && (
              <section className="space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Usuarios eliminados ({acta.detalle.usuariosEliminados.length})
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {acta.detalle.usuariosEliminados.map((u) => (
                    <span
                      key={u.usuarioId}
                      className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                    >
                      {u.nombreCompleto} (@{u.nombreUsuario}) · {u.rolEtiqueta}
                    </span>
                  ))}
                </div>
              </section>
            )}

            {elementosDesglose.length > 0 && (
              <section className="space-y-1.5">
                <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700">
                  Desglose de registros eliminados por módulo
                </h3>
                <div className="flex flex-wrap gap-1.5">
                  {elementosDesglose.map((item) => (
                    <span
                      key={item.etiqueta}
                      className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                    >
                      {item.etiqueta}: <strong>{item.valor}</strong>
                    </span>
                  ))}
                </div>
              </section>
            )}

            {/* Pie oficial */}
            <footer className="border-t border-slate-300 pt-3 text-[11px] text-slate-500 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
              <span>
                Documento generado automáticamente al concluir la depuración.
              </span>
              <span className="font-mono text-[10px] break-all">
                SHA-256: {acta.huellaSha256}
              </span>
            </footer>
          </article>
        </div>

        {/* Pie fijo del modal */}
        <div className="no-imprimir-depuracion flex items-center justify-end gap-2 border-t border-slate-200 bg-white px-5 py-3 shrink-0">
          <button
            type="button"
            onClick={alCerrar}
            className="h-9 rounded-lg border border-slate-300 bg-white px-4 text-xs font-semibold text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
