"use client";

import React, { useMemo, useState } from "react";
import { IconoBuscar } from "@/componentes/comunes/Iconos";
import type {
  AporteApuesta,
  PactoApuesta,
  ResumenApuestasPelea,
} from "@/types/gallera";
import {
  formatearFechaHoraLima,
  formatearSoles,
  normalizarTextoBusqueda,
} from "./utilidadesApuestas";

interface PropiedadesLibroApuestasTabla {
  pelea: ResumenApuestasPelea;
  alAbrirTicket: (aporte: AporteApuesta) => void;
  alSolicitarAnular: (aporte: AporteApuesta) => void;
  alSolicitarAnularPacto?: (pacto: PactoApuesta) => void;
  alSolicitarDevolverSinCalce: (aporte: AporteApuesta) => void;
}

export function LibroApuestasTabla({
  pelea,
  alAbrirTicket,
  alSolicitarAnular,
  alSolicitarAnularPacto,
  alSolicitarDevolverSinCalce,
}: PropiedadesLibroApuestasTabla) {
  const [busqueda, setBusqueda] = useState("");

  const peleaAbierta = pelea.estadoPelea === "Programada";
  const peleaEnCurso =
    pelea.estadoPelea === "EnRuedo" || pelea.estadoPelea === "Pausada";

  const todosLosAportes = useMemo(() => {
    return [...pelea.aportesRojos, ...pelea.aportesAzules].sort(
      (a, b) =>
        new Date(b.fechaRegistro).getTime() -
        new Date(a.fechaRegistro).getTime()
    );
  }, [pelea.aportesRojos, pelea.aportesAzules]);

  const pactosPorId = useMemo(() => {
    const mapa = new Map<number, PactoApuesta>();
    for (const p of pelea.pactos ?? []) {
      mapa.set(p.id, p);
    }
    return mapa;
  }, [pelea.pactos]);

  const aportesFiltrados = useMemo(() => {
    const q = normalizarTextoBusqueda(busqueda);
    return todosLosAportes.filter((a) => {
      if (q) {
        const texto = normalizarTextoBusqueda(
          `#${a.id} ${a.id} ${a.nombreApostador} ${a.documentoIdentidad ?? ""} ${
            a.telefono ?? ""
          } ${a.numeroComprobante ?? ""}`
        );
        if (!texto.includes(q)) return false;
      }
      return true;
    });
  }, [todosLosAportes, busqueda]);

  return (
    <section className="ap-superficie space-y-5 rounded-2xl p-4 sm:p-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-base font-black tracking-tight sm:text-lg">
            Lista de apuestas · Pelea #{pelea.numeroPelea}
          </h2>
          <p className="ap-texto-sec mt-0.5 text-xs">
            Mostrando {aportesFiltrados.length} de {todosLosAportes.length}{" "}
            registros.
          </p>
        </div>

        <div className="relative w-full sm:w-72">
          <IconoBuscar className="ap-texto-tenue pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
          <input
            type="search"
            aria-label="Buscar aporte por número, nombre o DNI"
            placeholder="Buscar #ID, nombre o DNI..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="ap-campo h-10 w-full rounded-xl pl-9 pr-3 text-xs sm:text-sm"
          />
        </div>
      </div>

      {/* Vista móvil limpia con divisores sutiles (sin cajas sobre cajas) */}
      <div className="md:hidden">
        {aportesFiltrados.length === 0 ? (
          <p className="ap-texto-tenue py-8 text-center text-xs">
            No se encontraron apuestas registradas.
          </p>
        ) : (
          <div className="ap-divisor divide-y">
            {aportesFiltrados.map((a) => {
              const pactoAsociado = a.pactoApuestaId
                ? pactosPorId.get(a.pactoApuestaId) ?? null
                : null;
              const puedeAnular =
                peleaAbierta &&
                !a.pactoApuestaId &&
                a.estado === "Pendiente" &&
                a.montoEmparejadoSoles === 0;
              const puedeAnularPacto =
                peleaAbierta &&
                pactoAsociado !== null &&
                pactoAsociado.estado === "Vigente" &&
                Boolean(alSolicitarAnularPacto);
              const puedeDevolver = peleaEnCurso && a.montoPendienteSoles > 0;

              return (
                <article
                  key={a.id}
                  className="py-3.5 text-xs first:pt-1 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="ap-texto-tenue font-mono font-bold">
                        #{a.id}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          a.lado === "Rojo"
                            ? "bg-red-500/15 text-red-400"
                            : "bg-sky-500/15 text-sky-400"
                        }`}
                      >
                        {a.lado}
                      </span>
                      {(a.codigoPacto || a.modalidadRegistroEtiqueta) && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-400">
                          {a.codigoPacto ?? a.modalidadRegistroEtiqueta}
                        </span>
                      )}
                      <span className="ap-suave rounded px-2 py-0.5 text-[10px] font-semibold">
                        {a.estadoEtiqueta}
                      </span>
                    </div>
                    <span className="font-mono text-sm font-black">
                      {formatearSoles(a.montoAportadoSoles)}
                    </span>
                  </div>

                  <p className="mt-1.5 font-bold">{a.nombreApostador}</p>
                  {a.nombresContrapartes && a.nombresContrapartes.length > 0 && (
                    <p className="mt-0.5 text-[11px] text-emerald-400">
                      Contra: {a.nombresContrapartes.join(", ")}
                    </p>
                  )}

                  <div className="ap-texto-sec mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span>
                      {a.metodoPago} · Casado{" "}
                      {formatearSoles(a.montoEmparejadoSoles)}
                    </span>
                    <span>{formatearFechaHoraLima(a.fechaRegistro)}</span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => alAbrirTicket(a)}
                      className="ap-btn-secundario cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold"
                    >
                      Ticket
                    </button>
                    {puedeDevolver && (
                      <button
                        type="button"
                        onClick={() => alSolicitarDevolverSinCalce(a)}
                        className="cursor-pointer rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-400"
                      >
                        Devolver sin calce
                      </button>
                    )}
                    {puedeAnular && (
                      <button
                        type="button"
                        onClick={() => alSolicitarAnular(a)}
                        className="cursor-pointer rounded-lg bg-red-500/15 px-2.5 py-1 text-[11px] font-bold text-red-400"
                      >
                        Anular
                      </button>
                    )}
                    {puedeAnularPacto &&
                      pactoAsociado &&
                      alSolicitarAnularPacto && (
                        <button
                          type="button"
                          onClick={() => alSolicitarAnularPacto(pactoAsociado)}
                          className="cursor-pointer rounded-lg bg-red-500/15 px-2.5 py-1 text-[11px] font-bold text-red-400"
                        >
                          Anular pacto
                        </button>
                      )}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </div>

      {/* Vista escritorio en tabla con scroll horizontal */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full text-left text-xs">
          <thead className="ap-divisor ap-texto-sec border-b text-[11px] font-bold uppercase tracking-wider">
            <tr>
              <th className="py-3 pl-2">#ID</th>
              <th className="py-3">Apostador</th>
              <th className="py-3">Esquina</th>
              <th className="py-3">Medio</th>
              <th className="py-3">Aportado</th>
              <th className="py-3">Casado</th>
              <th className="py-3">En espera</th>
              <th className="py-3">Estado</th>
              <th className="py-3">Hora (Lima)</th>
              <th className="py-3 pr-2 text-right">Acciones</th>
            </tr>
          </thead>
          <tbody className="ap-divisor divide-y">
            {aportesFiltrados.length === 0 ? (
              <tr>
                <td
                  colSpan={10}
                  className="ap-texto-tenue py-10 text-center text-xs"
                >
                  No se encontraron apuestas registradas.
                </td>
              </tr>
            ) : (
              aportesFiltrados.map((a) => {
                const pactoAsociado = a.pactoApuestaId
                  ? pactosPorId.get(a.pactoApuestaId) ?? null
                  : null;
                const puedeAnular =
                  peleaAbierta &&
                  !a.pactoApuestaId &&
                  a.estado === "Pendiente" &&
                  a.montoEmparejadoSoles === 0;
                const puedeAnularPacto =
                  peleaAbierta &&
                  pactoAsociado !== null &&
                  pactoAsociado.estado === "Vigente" &&
                  Boolean(alSolicitarAnularPacto);
                const puedeDevolver = peleaEnCurso && a.montoPendienteSoles > 0;

                return (
                  <tr
                    key={a.id}
                    className="transition-colors hover:bg-zinc-500/5"
                  >
                    <td className="py-3 pl-2 font-mono font-bold">
                      <span>#{a.id}</span>
                      {(a.codigoPacto || a.modalidadRegistroEtiqueta) && (
                        <p className="mt-0.5 text-[10px] font-bold text-amber-400">
                          {a.codigoPacto ?? a.modalidadRegistroEtiqueta}
                        </p>
                      )}
                    </td>
                    <td className="py-3">
                      <p className="font-bold">{a.nombreApostador}</p>
                      {a.nombresContrapartes &&
                        a.nombresContrapartes.length > 0 && (
                          <p className="text-[11px] text-emerald-400">
                            Contra: {a.nombresContrapartes.join(", ")}
                          </p>
                        )}
                      {a.documentoIdentidad && (
                        <p className="ap-texto-tenue font-mono text-[11px]">
                          DNI: {a.documentoIdentidad}
                        </p>
                      )}
                    </td>
                    <td className="py-3">
                      <span
                        className={`rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          a.lado === "Rojo"
                            ? "bg-red-500/15 text-red-400"
                            : "bg-sky-500/15 text-sky-400"
                        }`}
                      >
                        {a.lado}
                      </span>
                    </td>
                    <td className="py-3">
                      <span>{a.metodoPago}</span>
                      {a.numeroComprobante && (
                        <p className="ap-texto-tenue font-mono text-[10px]">
                          {a.numeroComprobante}
                        </p>
                      )}
                    </td>
                    <td className="py-3 font-mono font-black">
                      {formatearSoles(a.montoAportadoSoles)}
                    </td>
                    <td className="py-3 font-mono font-bold text-emerald-400">
                      {formatearSoles(a.montoEmparejadoSoles)}
                    </td>
                    <td className="py-3 font-mono font-bold text-amber-400">
                      {formatearSoles(a.montoPendienteSoles)}
                    </td>
                    <td className="py-3">
                      <span className="ap-suave rounded-lg px-2 py-0.5 font-semibold">
                        {a.estadoEtiqueta}
                      </span>
                    </td>
                    <td className="ap-texto-sec py-3 whitespace-nowrap">
                      {formatearFechaHoraLima(a.fechaRegistro)}
                    </td>
                    <td className="py-3 pr-2 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => alAbrirTicket(a)}
                          className="ap-btn-secundario cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold"
                        >
                          Ticket
                        </button>
                        {puedeDevolver && (
                          <button
                            type="button"
                            onClick={() => alSolicitarDevolverSinCalce(a)}
                            className="cursor-pointer rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-400 hover:bg-amber-500/25"
                          >
                            Devolver
                          </button>
                        )}
                        {puedeAnular && (
                          <button
                            type="button"
                            onClick={() => alSolicitarAnular(a)}
                            className="cursor-pointer rounded-lg bg-red-500/15 px-2.5 py-1 text-xs font-bold text-red-400 hover:bg-red-500/25"
                          >
                            Anular
                          </button>
                        )}
                        {puedeAnularPacto &&
                          pactoAsociado &&
                          alSolicitarAnularPacto && (
                            <button
                              type="button"
                              onClick={() =>
                                alSolicitarAnularPacto(pactoAsociado)
                              }
                              className="cursor-pointer rounded-lg bg-red-500/15 px-2.5 py-1 text-xs font-bold text-red-400 hover:bg-red-500/25"
                            >
                              Anular pacto
                            </button>
                          )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
