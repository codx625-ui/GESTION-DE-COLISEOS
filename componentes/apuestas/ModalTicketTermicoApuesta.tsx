"use client";

import React, { useEffect } from "react";
import {
  IconoCheck,
  IconoCruz,
  IconoImprimir,
} from "@/componentes/comunes/Iconos";
import type { AporteApuesta, ResumenApuestasPelea } from "@/types/gallera";
import { formatearFechaHoraLima, formatearSoles } from "./utilidadesApuestas";

interface PropiedadesModalTicketTermico {
  aporte: AporteApuesta | null;
  nombreEvento: string;
  pelea: ResumenApuestasPelea | null;
  alCerrar: () => void;
}

export function ModalTicketTermicoApuesta({
  aporte,
  nombreEvento,
  pelea,
  alCerrar,
}: PropiedadesModalTicketTermico) {
  useEffect(() => {
    if (!aporte) return;
    const alPresionarEscape = (e: KeyboardEvent) => {
      if (e.key === "Escape") alCerrar();
    };
    window.addEventListener("keydown", alPresionarEscape);
    return () => window.removeEventListener("keydown", alPresionarEscape);
  }, [aporte, alCerrar]);

  if (!aporte) return null;

  const codigoTicket = `AP-${String(aporte.id).padStart(6, "0")}`;
  const numeroPelea = aporte.numeroPelea || pelea?.numeroPelea || "—";
  const esRojo = aporte.lado === "Rojo";
  const galponElegida = esRojo
    ? pelea?.nombreGalponRoja
    : pelea?.nombreGalponAzul;
  const tieneLiquidacion = aporte.montoNetoEntregableSoles > 0;
  const modalidadTexto = aporte.codigoPacto
    ? `${aporte.codigoPacto} · ${aporte.modalidadRegistroEtiqueta ?? "Pacto P2P"}`
    : aporte.modalidadRegistroEtiqueta ?? "Bolsa P2P";
  const altoHojaTermicaMm = tieneLiquidacion ? 148 : 118;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-3 backdrop-blur-xs sm:p-4"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) alCerrar();
      }}
    >
      <style>{`
        @media print {
          @page {
            size: 80mm ${altoHojaTermicaMm}mm;
            margin: 0;
          }
          html,
          body {
            width: 80mm !important;
            height: ${altoHojaTermicaMm}mm !important;
            max-height: ${altoHojaTermicaMm}mm !important;
            min-height: 0 !important;
            margin: 0 !important;
            padding: 0 !important;
            overflow: hidden !important;
            background: #ffffff !important;
          }
          body:has(.apuestas-pantalla) .aplicacion-principal,
          body:has(.apuestas-pantalla) .marco-pagina,
          body:has(.apuestas-pantalla) .apuestas-pantalla {
            height: ${altoHojaTermicaMm}mm !important;
            max-height: ${altoHojaTermicaMm}mm !important;
            min-height: 0 !important;
            overflow: hidden !important;
          }
          body:has(.apuestas-pantalla) #ticket-imprimible-apuesta {
            position: fixed !important;
            left: 0 !important;
            top: 0 !important;
            width: 80mm !important;
            max-width: 80mm !important;
            max-height: ${altoHojaTermicaMm}mm !important;
            margin: 0 !important;
            padding: 3mm 3.5mm !important;
            border: 0 !important;
            border-radius: 0 !important;
            background: #ffffff !important;
            color: #000000 !important;
            overflow: hidden !important;
            break-inside: avoid !important;
            page-break-inside: avoid !important;
          }
        }
      `}</style>
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-ticket-apuesta"
        className="ap-superficie flex max-h-[94dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl shadow-2xl"
      >
        {/* Nivel 1: Cabecera jerárquica con identidad del comprobante */}
        <header className="ap-divisor flex shrink-0 items-center justify-between gap-3 border-b px-5 py-3.5">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <h3
                id="titulo-modal-ticket-apuesta"
                className="font-mono text-base font-black tracking-tight"
              >
                {codigoTicket}
              </h3>
              <span className="ap-suave rounded-full px-2.5 py-0.5 text-[10.5px] font-bold uppercase tracking-wider">
                {aporte.estadoEtiqueta}
              </span>
              <span className="ap-texto-tenue hidden text-[11px] sm:inline">
                · Pelea #{numeroPelea}
              </span>
            </div>
            <p className="ap-texto-sec mt-0.5 truncate text-xs">
              {nombreEvento}
            </p>
          </div>

          <button
            type="button"
            onClick={alCerrar}
            aria-label="Cerrar comprobante"
            className="ap-btn-secundario flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-lg"
          >
            <IconoCruz className="h-4 w-4" />
          </button>
        </header>

        {/* Cuerpo compacto y jerárquico (imprimible en 80mm) */}
        <div
          id="ticket-imprimible-apuesta"
          className="min-h-0 flex-1 overflow-y-auto px-5 py-4 space-y-3.5 sm:overflow-visible print:space-y-1.5"
        >
          {/* Encabezado exclusivo para impresión térmica 80mm */}
          <div className="hidden text-center font-mono print:block">
            <p className="text-sm font-black uppercase tracking-widest">
              COLISEO GALLERO OFICIAL
            </p>
            <p className="text-[11px]">{nombreEvento}</p>
            <p className="mt-0.5 text-[10px]">
              Comprobante de intermediación P2P · {codigoTicket} · Pelea #
              {numeroPelea}
            </p>
            <div className="my-2 border-b border-dashed border-black" />
          </div>

          {/* Nivel 2: Bloque protagonista (Apostador, Esquina y Monto clave) */}
          <div
            className={`rounded-xl p-3.5 print:p-2.5 ${
              esRojo ? "ap-esquina-roja" : "ap-esquina-azul"
            }`}
          >
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between print:flex-col print:items-stretch print:gap-2">
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-1.5">
                  <span
                    className={`h-2 w-2 shrink-0 rounded-full ${
                      esRojo ? "bg-red-500" : "bg-sky-500"
                    }`}
                  />
                  <span
                    className={`text-[11px] font-extrabold uppercase tracking-wider ${
                      esRojo ? "text-red-400" : "text-sky-400"
                    }`}
                  >
                    Esquina {aporte.lado}
                  </span>
                  {galponElegida && (
                    <span className="ap-texto-sec truncate text-xs font-semibold print:whitespace-normal">
                      · {galponElegida}
                    </span>
                  )}
                </div>

                <p className="mt-1 truncate text-base font-black tracking-tight sm:text-lg print:whitespace-normal print:break-words print:text-sm">
                  {aporte.nombreApostador}
                </p>

                <div className="ap-texto-sec mt-0.5 flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-[11px]">
                  {aporte.documentoIdentidad && (
                    <span className="font-mono">
                      DNI {aporte.documentoIdentidad}
                    </span>
                  )}
                  <span>{modalidadTexto}</span>
                </div>
              </div>

              <div className="ap-divisor shrink-0 border-t pt-2.5 sm:border-t-0 sm:pt-0 sm:text-right print:flex print:items-baseline print:justify-between print:border-t print:pt-1.5">
                <p className="ap-texto-sec text-[10px] font-bold uppercase tracking-wider">
                  {tieneLiquidacion
                    ? aporte.entregado
                      ? "Total entregado"
                      : "Pendiente de cobro"
                    : "Monto aportado"}
                </p>
                <p
                  className={`mt-0.5 font-mono text-xl font-black leading-none tabular-nums sm:text-2xl print:mt-0 print:text-base ${
                    tieneLiquidacion ? "text-emerald-400" : ""
                  }`}
                >
                  {formatearSoles(
                    tieneLiquidacion
                      ? aporte.entregado
                        ? aporte.montoNetoEntregableSoles
                        : aporte.montoPendienteEntregaSoles
                      : aporte.montoAportadoSoles
                  )}
                </p>
              </div>
            </div>
          </div>

          {/* Nivel 3A: Resumen financiero horizontal (3 métricas en una fila) */}
          <div className="ap-suave ap-grilla-fija grid grid-cols-3 divide-x divide-white/10 rounded-xl py-2.5 text-center print:py-1.5">
            <div className="px-2">
              <p className="ap-texto-tenue text-[10px] font-bold uppercase tracking-wider">
                Aportado
              </p>
              <p className="mt-0.5 font-mono text-xs font-black sm:text-sm">
                {formatearSoles(aporte.montoAportadoSoles)}
              </p>
            </div>
            <div className="px-2">
              <p className="ap-texto-tenue text-[10px] font-bold uppercase tracking-wider">
                Casado
              </p>
              <p className="mt-0.5 font-mono text-xs font-black text-emerald-400 sm:text-sm">
                {formatearSoles(aporte.montoEmparejadoSoles)}
              </p>
            </div>
            <div className="px-2">
              <p className="ap-texto-tenue text-[10px] font-bold uppercase tracking-wider">
                En espera
              </p>
              <p className="mt-0.5 font-mono text-xs font-black text-amber-400 sm:text-sm">
                {formatearSoles(aporte.montoPendienteSoles)}
              </p>
            </div>
          </div>

          {/* Nivel 3B: Liquidación (si corresponde) en banda compacta */}
          {tieneLiquidacion && (
            <div className="rounded-xl border border-emerald-500/30 bg-emerald-950/25 px-3.5 py-2.5 text-xs print:px-2.5 print:py-1.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[10.5px] font-extrabold uppercase tracking-wider text-emerald-400">
                  Liquidación
                </span>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-xs">
                  <span>
                    <span className="ap-texto-sec">Premio: </span>
                    <strong className="text-emerald-400">
                      {formatearSoles(aporte.montoPremioPagadoSoles)}
                    </strong>
                  </span>
                  <span>
                    <span className="ap-texto-sec">Devolución: </span>
                    <strong>{formatearSoles(aporte.montoReembolsadoSoles)}</strong>
                  </span>
                  {aporte.montoReembolsoAnticipadoEntregadoSoles > 0 && (
                    <span>
                      <span className="ap-texto-sec">Anticipado: </span>
                      <strong>
                        {formatearSoles(
                          aporte.montoReembolsoAnticipadoEntregadoSoles
                        )}
                      </strong>
                    </span>
                  )}
                </div>
              </div>

              {aporte.entregado && (
                <p className="mt-1.5 inline-flex items-center gap-1 text-[11px] text-emerald-400">
                  <IconoCheck className="h-3.5 w-3.5 shrink-0" />
                  <span>
                    Pagado el {formatearFechaHoraLima(aporte.fechaEntrega)} por{" "}
                    {aporte.usuarioEntrega}
                  </span>
                </p>
              )}
            </div>
          )}

          {/* Nivel 3C: Detalles operativos en grilla limpia de 2 columnas */}
          <dl className="ap-divisor grid grid-cols-1 gap-x-4 gap-y-2 border-t pt-3 text-xs sm:grid-cols-2 print:grid-cols-2 print:gap-y-1.5 print:pt-2">
            <div className="sm:col-span-2">
              <dt className="ap-texto-tenue text-[10px] font-bold uppercase tracking-wider">
                Contra
              </dt>
              {aporte.nombresContrapartes &&
              aporte.nombresContrapartes.length > 0 ? (
                <dd className="mt-0.5 font-semibold">
                  {aporte.nombresContrapartes.join(", ")}
                </dd>
              ) : aporte.montoEmparejadoSoles === 0 ? (
                <dd className="mt-0.5 font-bold text-amber-400">
                  En espera de pareja (no juega contra la casa)
                </dd>
              ) : (
                <dd className="ap-texto-sec mt-0.5">—</dd>
              )}
            </div>

            <div>
              <dt className="ap-texto-tenue text-[10px] font-bold uppercase tracking-wider">
                Medio de pago
              </dt>
              <dd className="mt-0.5 font-semibold">
                {aporte.metodoPago}
                {aporte.numeroComprobante ? ` (${aporte.numeroComprobante})` : ""}
              </dd>
            </div>

            <div>
              <dt className="ap-texto-tenue text-[10px] font-bold uppercase tracking-wider">
                Registro (Lima)
              </dt>
              <dd className="mt-0.5 font-mono font-semibold print:text-[10px]">
                {formatearFechaHoraLima(aporte.fechaRegistro)}
              </dd>
            </div>

            <div>
              <dt className="ap-texto-tenue text-[10px] font-bold uppercase tracking-wider">
                Operador
              </dt>
              <dd className="mt-0.5 truncate font-semibold">
                {aporte.nombreUsuarioOperador}
              </dd>
            </div>

            <div>
              <dt className="ap-texto-tenue text-[10px] font-bold uppercase tracking-wider">
                Pelea
              </dt>
              <dd className="mt-0.5 font-mono font-semibold">#{numeroPelea}</dd>
            </div>
          </dl>

          <p className="ap-texto-tenue ap-divisor border-t pt-2.5 text-center text-[10.5px] print:pt-1.5 print:text-[9.5px]">
            Conserve este comprobante oficial para cobros o reembolsos en
            ventanilla.
          </p>
        </div>

        {/* Nivel 4: Acciones fijas al pie */}
        <footer className="ap-divisor flex shrink-0 items-center justify-end gap-2.5 border-t px-5 py-3">
          <button
            type="button"
            onClick={alCerrar}
            className="ap-btn-secundario h-9 cursor-pointer rounded-xl px-4 text-xs font-bold"
          >
            Cerrar
          </button>
          <button
            type="button"
            onClick={() => window.print()}
            className="ap-btn-primario inline-flex h-9 cursor-pointer items-center justify-center gap-2 rounded-xl px-5 text-xs font-black"
          >
            <IconoImprimir className="h-4 w-4" />
            <span>Imprimir ticket</span>
          </button>
        </footer>
      </section>
    </div>
  );
}
