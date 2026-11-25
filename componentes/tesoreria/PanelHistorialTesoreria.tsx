"use client";

import { useEffect, useState } from "react";
import { IconoRecibo } from "@/componentes/comunes/Iconos";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import { apiGallera } from "@/servicios/apiServicio";
import {
  ETIQUETAS_ACCION_BITACORA,
  exportarCsvHistorialTesoreria,
  formatearFechaLimaTesoreria,
  formatearHoraLimaTesoreria,
  formatearSolesTesoreria,
} from "@/servicios/utilidadesTesoreria";
import type { HistorialTesoreriaPaginado } from "@/types/gallera";

interface PropiedadesPanelHistorial {
  eventoId: number;
  versionRefresco: number;
}

const clasesFiltro =
  "mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-500 transition focus:border-amber-500 focus:outline-none";

const TIPOS_ACCION = Object.entries(ETIQUETAS_ACCION_BITACORA);

export function PanelHistorialTesoreria({
  eventoId,
  versionRefresco,
}: PropiedadesPanelHistorial) {
  const [tipoAccion, setTipoAccion] = useState("");
  const [responsable, setResponsable] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [pagina, setPagina] = useState(1);
  const [datos, setDatos] = useState<HistorialTesoreriaPaginado | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useSincronizarMensajeCabecera(
    "tesoreria-historial-error",
    error
      ? {
          tipo: "error",
          texto: error,
          alCerrar: () => setError(null),
        }
      : null
  );

  useEffect(() => {
    let cancelado = false;
    const cargar = async () => {
      try {
        const respuesta = await apiGallera.obtenerHistorialTesoreria(eventoId, {
          tipoAccion: tipoAccion || undefined,
          responsable: responsable.trim() || undefined,
          busqueda: busqueda.trim() || undefined,
          pagina,
          tamanoPagina: 20,
        });
        if (!cancelado) {
          setDatos(respuesta);
          setError(null);
        }
      } catch (err: unknown) {
        if (!cancelado) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo cargar el historial de tesorería."
          );
        }
      } finally {
        if (!cancelado) {
          setCargando(false);
        }
      }
    };

    const temporizador = window.setTimeout(() => {
      void cargar();
    }, 300);
    return () => {
      cancelado = true;
      window.clearTimeout(temporizador);
    };
  }, [eventoId, tipoAccion, responsable, busqueda, pagina, versionRefresco]);

  const registros = datos?.registros ?? [];

  return (
    <section className="tesoreria-panel-contenido tesoreria-panel-historial space-y-4 rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-5">
      <div className="tesoreria-cabecera-seccion flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="tesoreria-titulo-seccion text-sm font-black uppercase tracking-wider text-zinc-200">
            Historial permanente de acciones ({datos?.totalRegistros ?? 0})
          </h3>
          <p className="mt-0.5 text-xs text-zinc-400">
            Registro inmutable con responsable, fecha, hora (Lima) y detalle de
            cada operación realizada en Tesorería.
          </p>
        </div>
        {registros.length > 0 && (
          <button
            type="button"
            onClick={() => exportarCsvHistorialTesoreria(eventoId, registros)}
            className="op-boton-secundario cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-bold text-zinc-200 transition hover:bg-zinc-700"
          >
            Exportar página CSV
          </button>
        )}
      </div>

      {/* Filtros */}
      <div className="tesoreria-panel-filtros grid grid-cols-1 gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-3.5 sm:grid-cols-3">
        <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
          Tipo de acción
          <select
            value={tipoAccion}
            onChange={(ev) => {
              setTipoAccion(ev.target.value);
              setPagina(1);
            }}
            className={clasesFiltro}
          >
            <option value="">Todas las acciones</option>
            {TIPOS_ACCION.map(([clave, etiqueta]) => (
              <option key={clave} value={clave}>
                {etiqueta}
              </option>
            ))}
          </select>
        </label>

        <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
          Responsable
          <input
            value={responsable}
            onChange={(ev) => {
              setResponsable(ev.target.value);
              setPagina(1);
            }}
            placeholder="Nombre o usuario"
            className={clasesFiltro}
          />
        </label>

        <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
          Detalle / búsqueda
          <input
            value={busqueda}
            onChange={(ev) => {
              setBusqueda(ev.target.value);
              setPagina(1);
            }}
            placeholder="Concepto, motivo, medio..."
            className={clasesFiltro}
          />
        </label>
      </div>

      {cargando && !datos ? (
        <div className="space-y-2" role="status" aria-label="Cargando historial">
          {[0, 1, 2, 3].map((i) => (
            <div
              key={i}
              className="h-14 animate-pulse rounded-xl bg-zinc-800/60"
            />
          ))}
        </div>
      ) : registros.length === 0 ? (
        <div className="tesoreria-estado-vacio flex flex-col items-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/40 px-6 py-10 text-center">
          <span className="tesoreria-icono-vacio mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-800 text-zinc-400">
            <IconoRecibo className="h-6 w-6" />
          </span>
          <p className="text-sm font-bold text-zinc-200">
            Sin acciones registradas en el historial
          </p>
          <p className="mt-1 text-xs text-zinc-400">
            Cada apertura de caja, ingreso, egreso, corrección, anulación y
            corte aparecerá aquí permanentemente.
          </p>
        </div>
      ) : (
        <>
          <div className="tesoreria-tabla-contenedor hidden overflow-x-auto rounded-2xl border border-zinc-800 md:block">
            <table className="w-full min-w-[860px] text-left text-sm">
              <thead className="bg-zinc-950 text-[10px] uppercase tracking-wider text-zinc-400">
                <tr>
                  <th className="px-4 py-3">Fecha y hora (Lima)</th>
                  <th className="px-4 py-3">Acción</th>
                  <th className="px-4 py-3">Responsable</th>
                  <th className="px-4 py-3">Detalle permanente</th>
                  <th className="px-4 py-3 text-right">Monto</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-800">
                {registros.map((reg) => {
                  const etiqueta =
                    ETIQUETAS_ACCION_BITACORA[reg.tipoAccion] ?? reg.tipoAccion;
                  const tonoAccion =
                    reg.tipoAccion === "Ingreso" ||
                    reg.tipoAccion === "AperturaCaja"
                      ? "bg-emerald-500/15 text-emerald-300"
                      : reg.tipoAccion === "Egreso" ||
                          reg.tipoAccion === "AnulacionMovimiento" ||
                          reg.tipoAccion === "CorteCierre"
                        ? "bg-rose-500/15 text-rose-300"
                        : "bg-amber-500/15 text-amber-300";

                  return (
                    <tr key={reg.id} className="hover:bg-zinc-800/40">
                      <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-300">
                        <span className="font-semibold">
                          {formatearFechaLimaTesoreria(reg.fechaRegistro)}
                        </span>
                        <p className="font-mono text-[11px] text-zinc-400">
                          {formatearHoraLimaTesoreria(reg.fechaRegistro)}
                        </p>
                      </td>
                      <td className="whitespace-nowrap px-4 py-3">
                        <span
                          className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wide ${tonoAccion}`}
                        >
                          {etiqueta}
                        </span>
                        <p className="mt-0.5 font-mono text-[11px] text-zinc-500">
                          #{reg.entidadId}
                          {reg.entidadOrigenId
                            ? ` (orig. #${reg.entidadOrigenId})`
                            : ""}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs text-zinc-200">
                        <p className="font-semibold">
                          {reg.nombreCompletoResponsable}
                        </p>
                        <p className="text-[11px] text-zinc-400">
                          @{reg.nombreUsuarioResponsable} · {reg.rolResponsable}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs leading-relaxed text-zinc-300">
                        {reg.detalle}
                      </td>
                      <td className="whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums text-zinc-100">
                        {formatearSolesTesoreria(reg.montoSoles)}
                        {reg.metodoPago && (
                          <p className="text-[11px] font-normal text-zinc-400">
                            {reg.metodoPago}
                          </p>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Tarjetas móvil */}
          <ul className="space-y-3 md:hidden">
            {registros.map((reg) => {
              const etiqueta =
                ETIQUETAS_ACCION_BITACORA[reg.tipoAccion] ?? reg.tipoAccion;
              return (
                <li
                  key={reg.id}
                  className="tesoreria-tarjeta space-y-2 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 text-xs"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="font-black uppercase text-amber-300">
                      {etiqueta}
                    </span>
                    <strong className="tabular-nums text-zinc-100">
                      {formatearSolesTesoreria(reg.montoSoles)}
                    </strong>
                  </div>
                  <p className="text-zinc-200">{reg.detalle}</p>
                  <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-zinc-400">
                    <span>
                      {formatearFechaLimaTesoreria(reg.fechaRegistro)}{" "}
                      {formatearHoraLimaTesoreria(reg.fechaRegistro)}
                    </span>
                    <span>
                      {reg.nombreCompletoResponsable} ({reg.rolResponsable})
                    </span>
                  </div>
                </li>
              );
            })}
          </ul>

          {datos && datos.totalPaginas > 1 && (
            <div className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-950/50 px-4 py-2.5 text-xs text-zinc-400">
              <span>
                Página {datos.pagina} de {datos.totalPaginas}
              </span>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPagina(Math.max(1, pagina - 1))}
                  disabled={datos.pagina <= 1}
                  className="cursor-pointer rounded-lg border border-zinc-700 px-3 py-1 font-bold hover:bg-zinc-800 disabled:opacity-40"
                >
                  Anterior
                </button>
                <button
                  type="button"
                  onClick={() =>
                    setPagina(Math.min(datos.totalPaginas, pagina + 1))
                  }
                  disabled={datos.pagina >= datos.totalPaginas}
                  className="cursor-pointer rounded-lg border border-zinc-700 px-3 py-1 font-bold hover:bg-zinc-800 disabled:opacity-40"
                >
                  Siguiente
                </button>
              </div>
            </div>
          )}
        </>
      )}
    </section>
  );
}
