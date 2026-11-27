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

function extraerTerminosBusqueda(consulta: string): string[] {
  const limpio = normalizarTextoBusqueda(consulta);
  if (!limpio) return [];
  return Array.from(new Set(limpio.split(/\s+/).filter(Boolean)));
}

function resaltarCoincidencia(
  texto: string,
  consulta: string
): React.ReactNode {
  const terminos = extraerTerminosBusqueda(consulta);
  if (terminos.length === 0 || !texto) return texto;

  const caracteres = Array.from(texto.normalize("NFC"));
  const mapaOriginal: number[] = [];
  let normalizado = "";

  caracteres.forEach((caracter, idx) => {
    const norm = normalizarTextoBusqueda(caracter);
    for (let i = 0; i < norm.length; i++) {
      mapaOriginal.push(idx);
    }
    normalizado += norm;
  });

  const marcado = new Array<boolean>(caracteres.length).fill(false);
  let huboCoincidencia = false;

  for (const termino of terminos) {
    let cursor = 0;
    let indice = normalizado.indexOf(termino, cursor);
    while (indice !== -1) {
      huboCoincidencia = true;
      for (let k = indice; k < indice + termino.length; k++) {
        const origIdx = mapaOriginal[k];
        if (origIdx !== undefined) marcado[origIdx] = true;
      }
      cursor = indice + 1;
      indice = normalizado.indexOf(termino, cursor);
    }
  }

  if (!huboCoincidencia) return texto;

  const partes: React.ReactNode[] = [];
  let i = 0;
  while (i < caracteres.length) {
    const activo = marcado[i];
    let j = i + 1;
    while (j < caracteres.length && marcado[j] === activo) {
      j++;
    }
    const fragmento = caracteres.slice(i, j).join("");
    partes.push(
      activo ? (
        <mark key={`${i}-${j}`} className="ap-coincidencia">
          {fragmento}
        </mark>
      ) : (
        <React.Fragment key={`${i}-${j}`}>{fragmento}</React.Fragment>
      )
    );
    i = j;
  }

  return partes;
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

  const terminosBusqueda = useMemo(
    () => extraerTerminosBusqueda(busqueda),
    [busqueda]
  );

  const aportesFiltrados = useMemo(() => {
    if (terminosBusqueda.length === 0) return todosLosAportes;
    return todosLosAportes.filter((a) => {
      const etiquetaPacto = a.codigoPacto ?? a.modalidadRegistroEtiqueta ?? "";
      const contrapartes = a.nombresContrapartes?.join(", ") ?? "";
      const textoFila = normalizarTextoBusqueda(
        [
          `#${a.id}`,
          String(a.id),
          etiquetaPacto,
          a.nombreApostador,
          contrapartes,
          a.documentoIdentidad ?? "",
          a.telefono ?? "",
          a.lado,
          a.metodoPago,
          a.numeroComprobante ?? "",
          formatearSoles(a.montoAportadoSoles),
          String(a.montoAportadoSoles),
          formatearSoles(a.montoEmparejadoSoles),
          formatearSoles(a.montoPendienteSoles),
          a.estadoEtiqueta,
          formatearFechaHoraLima(a.fechaRegistro),
        ].join(" ")
      );
      return terminosBusqueda.every((termino) => textoFila.includes(termino));
    });
  }, [todosLosAportes, terminosBusqueda]);

  return (
    <section className="ap-superficie space-y-4 rounded-2xl p-4 sm:p-5">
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

        <div className="relative w-full sm:w-80">
          <IconoBuscar className="ap-texto-tenue pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2" />
          <input
            type="search"
            aria-label="Buscar apuesta por nombre, ID, pacto, monto o DNI"
            placeholder="Buscar nombre, #ID, pacto, monto o DNI..."
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            className="ap-campo h-10 w-full rounded-xl pl-9 pr-3 text-xs sm:text-sm"
          />
        </div>
      </div>

      {/* Vista móvil limpia con divisores sutiles y scroll interno (caja de 6 filas) */}
      <div className="ap-scroll-puestos h-[372px] max-h-[372px] overflow-y-auto overscroll-contain pr-1 md:hidden">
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
              const etiquetaPacto = a.codigoPacto ?? a.modalidadRegistroEtiqueta;

              return (
                <article
                  key={a.id}
                  className="py-3 text-xs first:pt-1 last:pb-0"
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="ap-texto-tenue font-mono font-bold">
                        {resaltarCoincidencia(`#${a.id}`, busqueda)}
                      </span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-[10px] font-bold ${
                          a.lado === "Rojo"
                            ? "bg-red-500/15 text-red-400"
                            : "bg-sky-500/15 text-sky-400"
                        }`}
                      >
                        {resaltarCoincidencia(a.lado, busqueda)}
                      </span>
                      {etiquetaPacto && (
                        <span className="rounded bg-amber-500/15 px-1.5 py-0.5 font-mono text-[10px] font-bold text-amber-400 whitespace-nowrap">
                          {resaltarCoincidencia(etiquetaPacto, busqueda)}
                        </span>
                      )}
                      <span className="ap-suave rounded px-2 py-0.5 text-[10px] font-semibold whitespace-nowrap">
                        {resaltarCoincidencia(a.estadoEtiqueta, busqueda)}
                      </span>
                    </div>
                    <span className="font-mono text-sm font-black whitespace-nowrap">
                      {resaltarCoincidencia(
                        formatearSoles(a.montoAportadoSoles),
                        busqueda
                      )}
                    </span>
                  </div>

                  <p className="mt-1.5 font-bold">
                    {resaltarCoincidencia(a.nombreApostador, busqueda)}
                  </p>
                  {a.nombresContrapartes && a.nombresContrapartes.length > 0 && (
                    <p className="mt-0.5 text-[11px] text-emerald-400">
                      Contra:{" "}
                      {resaltarCoincidencia(
                        a.nombresContrapartes.join(", "),
                        busqueda
                      )}
                    </p>
                  )}
                  {a.documentoIdentidad && (
                    <p className="ap-texto-tenue mt-0.5 font-mono text-[11px]">
                      DNI: {resaltarCoincidencia(a.documentoIdentidad, busqueda)}
                    </p>
                  )}

                  <div className="ap-texto-sec mt-1.5 flex flex-wrap items-center justify-between gap-2 text-[11px]">
                    <span>
                      {resaltarCoincidencia(a.metodoPago, busqueda)} · Casado{" "}
                      {resaltarCoincidencia(
                        formatearSoles(a.montoEmparejadoSoles),
                        busqueda
                      )}
                    </span>
                    <span>
                      {resaltarCoincidencia(
                        formatearFechaHoraLima(a.fechaRegistro),
                        busqueda
                      )}
                    </span>
                  </div>

                  <div className="mt-2.5 flex flex-wrap justify-end gap-1.5">
                    <button
                      type="button"
                      onClick={() => alAbrirTicket(a)}
                      className="ap-btn-secundario cursor-pointer rounded-lg px-2.5 py-1 text-[11px] font-semibold whitespace-nowrap"
                    >
                      Ticket
                    </button>
                    {puedeDevolver && (
                      <button
                        type="button"
                        onClick={() => alSolicitarDevolverSinCalce(a)}
                        className="cursor-pointer rounded-lg bg-amber-500/15 px-2.5 py-1 text-[11px] font-bold text-amber-400 whitespace-nowrap"
                      >
                        Devolver sin calce
                      </button>
                    )}
                    {puedeAnular && (
                      <button
                        type="button"
                        onClick={() => alSolicitarAnular(a)}
                        className="cursor-pointer rounded-lg bg-red-500/15 px-2.5 py-1 text-[11px] font-bold text-red-400 whitespace-nowrap"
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
                          className="cursor-pointer rounded-lg bg-red-500/15 px-2.5 py-1 text-[11px] font-bold text-red-400 whitespace-nowrap"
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

      {/* Vista escritorio en tabla con caja fija de 6 filas y scroll interno */}
      <div className="ap-tabla-contenedor hidden rounded-xl md:block">
        <table className="ap-tabla-libro w-full min-w-[980px] border-separate border-spacing-0 text-left text-xs">
          <thead className="ap-tabla-cabecera-fija ap-texto-sec text-[11px] font-bold uppercase tracking-wider">
            <tr>
              <th className="whitespace-nowrap px-3">#ID</th>
              <th className="whitespace-nowrap px-3">Apostador</th>
              <th className="whitespace-nowrap px-3">Esquina</th>
              <th className="whitespace-nowrap px-3">Medio</th>
              <th className="whitespace-nowrap px-3 text-right">
                Aportado
              </th>
              <th className="whitespace-nowrap px-3 text-right">
                Casado
              </th>
              <th className="whitespace-nowrap px-3 text-right">
                En espera
              </th>
              <th className="whitespace-nowrap px-3">Estado</th>
              <th className="whitespace-nowrap px-3">Hora (Lima)</th>
              <th className="whitespace-nowrap px-3 text-right">
                Acciones
              </th>
            </tr>
          </thead>
          <tbody>
            {aportesFiltrados.length === 0 ? (
              <tr>
                <td
                  colSpan={10}
                  className="ap-celda-vacia ap-texto-tenue text-center text-xs"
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
                const etiquetaPacto =
                  a.codigoPacto ?? a.modalidadRegistroEtiqueta;
                const textoContrapartes =
                  a.nombresContrapartes && a.nombresContrapartes.length > 0
                    ? a.nombresContrapartes.join(", ")
                    : null;

                return (
                  <tr
                    key={a.id}
                    className="align-middle transition-colors hover:bg-zinc-500/5"
                  >
                    <td className="whitespace-nowrap px-3 py-2.5 font-mono font-bold">
                      <span>{resaltarCoincidencia(`#${a.id}`, busqueda)}</span>
                      {etiquetaPacto && (
                        <p className="mt-0.5 text-[10px] font-bold text-amber-400 whitespace-nowrap">
                          {resaltarCoincidencia(etiquetaPacto, busqueda)}
                        </p>
                      )}
                    </td>
                    <td className="min-w-[200px] max-w-[270px] px-3 py-2.5">
                      <p className="truncate font-bold" title={a.nombreApostador}>
                        {resaltarCoincidencia(a.nombreApostador, busqueda)}
                      </p>
                      {textoContrapartes && (
                        <p
                          className="truncate text-[11px] text-emerald-400"
                          title={`Contra: ${textoContrapartes}`}
                        >
                          Contra: {resaltarCoincidencia(textoContrapartes, busqueda)}
                        </p>
                      )}
                      {a.documentoIdentidad && (
                        <p className="ap-texto-tenue truncate font-mono text-[11px]">
                          DNI:{" "}
                          {resaltarCoincidencia(a.documentoIdentidad, busqueda)}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span
                        className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-bold ${
                          a.lado === "Rojo"
                            ? "bg-red-500/15 text-red-400"
                            : "bg-sky-500/15 text-sky-400"
                        }`}
                      >
                        {resaltarCoincidencia(a.lado, busqueda)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span>{resaltarCoincidencia(a.metodoPago, busqueda)}</span>
                      {a.numeroComprobante && (
                        <p className="ap-texto-tenue font-mono text-[10px]">
                          {resaltarCoincidencia(a.numeroComprobante, busqueda)}
                        </p>
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-black tabular-nums">
                      {resaltarCoincidencia(
                        formatearSoles(a.montoAportadoSoles),
                        busqueda
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-bold text-emerald-400 tabular-nums">
                      {resaltarCoincidencia(
                        formatearSoles(a.montoEmparejadoSoles),
                        busqueda
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right font-mono font-bold text-amber-400 tabular-nums">
                      {resaltarCoincidencia(
                        formatearSoles(a.montoPendienteSoles),
                        busqueda
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5">
                      <span className="ap-suave inline-block whitespace-nowrap rounded-lg px-2.5 py-0.5 text-[11px] font-semibold">
                        {resaltarCoincidencia(a.estadoEtiqueta, busqueda)}
                      </span>
                    </td>
                    <td className="ap-texto-sec whitespace-nowrap px-3 py-2.5 tabular-nums">
                      {resaltarCoincidencia(
                        formatearFechaHoraLima(a.fechaRegistro),
                        busqueda
                      )}
                    </td>
                    <td className="whitespace-nowrap px-3 py-2.5 text-right">
                      <div className="inline-flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => alAbrirTicket(a)}
                          className="ap-btn-secundario cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold whitespace-nowrap"
                        >
                          Ticket
                        </button>
                        {puedeDevolver && (
                          <button
                            type="button"
                            onClick={() => alSolicitarDevolverSinCalce(a)}
                            className="cursor-pointer rounded-lg bg-amber-500/15 px-2.5 py-1 text-xs font-bold text-amber-400 whitespace-nowrap hover:bg-amber-500/25"
                          >
                            Devolver
                          </button>
                        )}
                        {puedeAnular && (
                          <button
                            type="button"
                            onClick={() => alSolicitarAnular(a)}
                            className="cursor-pointer rounded-lg bg-red-500/15 px-2.5 py-1 text-xs font-bold text-red-400 whitespace-nowrap hover:bg-red-500/25"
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
                              className="cursor-pointer rounded-lg bg-red-500/15 px-2.5 py-1 text-xs font-bold text-red-400 whitespace-nowrap hover:bg-red-500/25"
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
