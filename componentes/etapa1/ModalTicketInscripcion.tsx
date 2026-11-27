"use client";

import React, { useEffect, useMemo, useState } from "react";
import { Galpon, PagoInscripcion } from "@/types/gallera";
import { IconoCheck, IconoImprimir } from "@/componentes/comunes/Iconos";
import {
  formatearFechaPagoInscripcion,
  formatearSolesInscripcion,
} from "./utilidadesInscripcion";

export interface ContextoTicketInscripcion {
  galpon: Galpon | null;
  pagos: PagoInscripcion[];
  pagoSeleccionadoInicialId?: number | null;
  anillosGalpon: string[];
}

interface PropiedadesModalTicketInscripcion {
  contexto: ContextoTicketInscripcion | null;
  nombreEvento: string;
  tarifaInscripcionSoles: number;
  alCerrar: () => void;
  alIrACobrar?: (galpon: Galpon) => void;
}

function IconoCopiarTicket({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="7" y="7" width="9" height="9" rx="2" />
      <path d="M4.5 13H4a1.5 1.5 0 0 1-1.5-1.5V4A1.5 1.5 0 0 1 4 2.5h7.5A1.5 1.5 0 0 1 13 4v.5" />
    </svg>
  );
}

function escaparHtml(texto: string): string {
  return texto
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

export function ModalTicketInscripcion({
  contexto,
  nombreEvento,
  tarifaInscripcionSoles,
  alCerrar,
  alIrACobrar,
}: PropiedadesModalTicketInscripcion) {
  const [pagoActivoId, setPagoActivoId] = useState<number | null>(null);
  const [copiado, setCopiado] = useState(false);

  const pagosOrdenados = useMemo(() => {
    if (!contexto) return [];
    return [...contexto.pagos].sort((a, b) => b.id - a.id);
  }, [contexto]);

  const pagoActivo = useMemo(() => {
    if (pagosOrdenados.length === 0) return null;
    if (pagoActivoId !== null) {
      const encontrado = pagosOrdenados.find((p) => p.id === pagoActivoId);
      if (encontrado) return encontrado;
    }
    if (contexto?.pagoSeleccionadoInicialId) {
      const inicial = pagosOrdenados.find(
        (p) => p.id === contexto.pagoSeleccionadoInicialId
      );
      if (inicial) return inicial;
    }
    return pagosOrdenados[0];
  }, [pagosOrdenados, pagoActivoId, contexto]);

  useEffect(() => {
    if (!contexto) return;
    const manejarTecla = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        alCerrar();
      }
    };
    window.addEventListener("keydown", manejarTecla);
    return () => window.removeEventListener("keydown", manejarTecla);
  }, [contexto, alCerrar]);

  if (!contexto) return null;

  const { galpon, anillosGalpon } = contexto;
  const nombreGalpon =
    pagoActivo?.nombreGalpon || galpon?.nombreGalpon || "Galpón registrado";
  const nombreDuenio =
    pagoActivo?.nombreDuenio || galpon?.nombreDuenio || "Dueño no registrado";
  const documentoIdentidad =
    pagoActivo?.documentoIdentidad || galpon?.documentoIdentidad || "—";
  const telefono = pagoActivo?.telefono || galpon?.telefono || "";
  const ciudadPais = pagoActivo
    ? [pagoActivo.ciudad, pagoActivo.pais].filter(Boolean).join(", ")
    : galpon
      ? [galpon.ciudad, galpon.pais].filter(Boolean).join(", ")
      : "";

  const anillosMostrar =
    pagoActivo?.anillosGallos && pagoActivo.anillosGallos.length > 0
      ? pagoActivo.anillosGallos
      : anillosGalpon;

  const cantidadGallosTicket = pagoActivo
    ? pagoActivo.cantidadGallos
    : anillosMostrar.length;
  const tarifaTicket = pagoActivo
    ? pagoActivo.tarifaUnitariaSoles
    : tarifaInscripcionSoles;
  const totalTicket = pagoActivo
    ? pagoActivo.totalSoles
    : cantidadGallosTicket * tarifaInscripcionSoles;
  const codigoTicket = pagoActivo?.codigoTicket || "SIN PAGO";
  const fechaTicket = pagoActivo
    ? formatearFechaPagoInscripcion(pagoActivo.fechaPago)
    : galpon?.fechaRegistro
      ? formatearFechaPagoInscripcion(galpon.fechaRegistro)
      : "—";

  const construirTextoResumen = () => {
    const lineas = [
      `Inscripción Oficial - ${nombreEvento || "Evento"}`,
      `Ticket: ${codigoTicket}`,
      `Galpón: ${nombreGalpon}`,
      `Dueño: ${nombreDuenio}`,
      `DNI: ${documentoIdentidad}`,
    ];
    if (telefono) lineas.push(`Celular: +51 ${telefono}`);
    lineas.push(
      `Gallos: ${cantidadGallosTicket} ${
        cantidadGallosTicket === 1 ? "gallo" : "gallos"
      } (${formatearSolesInscripcion(tarifaTicket)} c/u)`
    );
    if (anillosMostrar.length > 0) {
      lineas.push(`Anillos: ${anillosMostrar.join(", ")}`);
    }
    if (pagoActivo) {
      lineas.push(
        `Pago: ${formatearSolesInscripcion(totalTicket)} (${pagoActivo.metodoPago})`
      );
      if (pagoActivo.numeroComprobante) {
        lineas.push(`Comprobante: ${pagoActivo.numeroComprobante}`);
      }
    } else {
      lineas.push(
        `Estado: Pendiente de pago (${formatearSolesInscripcion(totalTicket)})`
      );
    }
    lineas.push(`Fecha: ${fechaTicket}`);
    return lineas.join("\n");
  };

  const copiarDetalle = async () => {
    try {
      await navigator.clipboard.writeText(construirTextoResumen());
      setCopiado(true);
      window.setTimeout(() => setCopiado(false), 2000);
    } catch {
      // Portapapeles no disponible
    }
  };

  const imprimirTicket = () => {
    const html = `<!doctype html>
<html lang="es">
<head>
  <meta charset="utf-8" />
  <title>Ticket ${escaparHtml(codigoTicket)}</title>
  <style>
    body { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; margin: 0; padding: 16px; color: #111; background: #fff; }
    .caja { max-width: 320px; margin: 0 auto; border: 1px dashed #333; padding: 14px; border-radius: 8px; }
    .sub { font-size: 11px; text-transform: uppercase; letter-spacing: 0.08em; color: #555; margin: 0; }
    h1 { font-size: 16px; margin: 4px 0 10px; }
    .fila { display: flex; justify-content: space-between; gap: 8px; font-size: 12px; margin: 5px 0; }
    .etq { color: #555; }
    .val { font-weight: 700; text-align: right; }
    .sep { border-top: 1px dashed #444; margin: 12px 0; }
    .total { font-size: 18px; font-weight: 900; }
    @media print { body { padding: 0; } .caja { border: none; max-width: 100%; } }
  </style>
</head>
<body>
  <div class="caja">
    <p class="sub">Inscripción oficial</p>
    <h1>${escaparHtml(nombreEvento || "Evento")}</h1>
    <div class="fila"><span class="etq">Ticket</span><span class="val">${escaparHtml(codigoTicket)}</span></div>
    <div class="fila"><span class="etq">Galpón</span><span class="val">${escaparHtml(nombreGalpon)}</span></div>
    <div class="fila"><span class="etq">Dueño</span><span class="val">${escaparHtml(nombreDuenio)}</span></div>
    <div class="fila"><span class="etq">DNI</span><span class="val">${escaparHtml(documentoIdentidad)}</span></div>
    ${telefono ? `<div class="fila"><span class="etq">Celular</span><span class="val">+51 ${escaparHtml(telefono)}</span></div>` : ""}
    <div class="fila"><span class="etq">Cantidad</span><span class="val">${cantidadGallosTicket} ${cantidadGallosTicket === 1 ? "gallo" : "gallos"}</span></div>
    <div class="fila"><span class="etq">Tarifa / gallo</span><span class="val">${escaparHtml(formatearSolesInscripcion(tarifaTicket))}</span></div>
    ${anillosMostrar.length > 0 ? `<div class="fila"><span class="etq">Anillos</span><span class="val">${escaparHtml(anillosMostrar.join(", "))}</span></div>` : ""}
    <div class="fila"><span class="etq">Método</span><span class="val">${escaparHtml(pagoActivo ? pagoActivo.metodoPago : "Pendiente")}</span></div>
    ${pagoActivo?.numeroComprobante ? `<div class="fila"><span class="etq">Operación</span><span class="val">${escaparHtml(pagoActivo.numeroComprobante)}</span></div>` : ""}
    <div class="fila"><span class="etq">Fecha</span><span class="val">${escaparHtml(fechaTicket)}</span></div>
    <div class="sep"></div>
    <div class="fila"><span class="etq">Total</span><span class="total">${escaparHtml(formatearSolesInscripcion(totalTicket))}</span></div>
  </div>
</body>
</html>`;

    const marco = document.createElement("iframe");
    marco.setAttribute("aria-hidden", "true");
    marco.setAttribute("sandbox", "allow-modals allow-same-origin");
    marco.style.position = "fixed";
    marco.style.width = "0";
    marco.style.height = "0";
    marco.style.border = "0";
    marco.style.opacity = "0";
    marco.style.pointerEvents = "none";

    const limpiarMarco = () => {
      if (marco.parentNode) {
        marco.parentNode.removeChild(marco);
      }
    };

    marco.onload = () => {
      try {
        marco.contentWindow?.focus();
        marco.contentWindow?.print();
      } catch {
        window.print();
      } finally {
        window.setTimeout(limpiarMarco, 1500);
      }
    };

    marco.srcdoc = html;
    document.body.appendChild(marco);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-3 backdrop-blur-xs"
      onClick={alCerrar}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-ticket-inscripcion"
        className="my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[486px] flex-col overflow-hidden rounded-2xl border border-slate-400/20 bg-[#141923] shadow-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Cabecera fija */}
        <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-4">
          <h2
            id="titulo-ticket-inscripcion"
            className="font-mono text-lg font-bold text-neutral-100"
          >
            Ticket de inscripción
          </h2>
          <button
            type="button"
            onClick={alCerrar}
            className="cursor-pointer rounded-lg px-2.5 py-1 text-neutral-400 transition hover:bg-neutral-800 hover:text-white"
            aria-label="Cerrar ticket de inscripción"
          >
            ✕
          </button>
        </div>

        {/* Cuerpo con scroll propio */}
        <div className="min-h-0 flex-1 overflow-y-auto p-5">
          {pagosOrdenados.length > 1 && (
            <div
              className="mb-3 flex flex-wrap items-center gap-1.5"
              role="tablist"
              aria-label="Tickets emitidos para este dueño"
            >
              {pagosOrdenados.map((pago) => {
                const seleccionado = pagoActivo?.id === pago.id;
                return (
                  <button
                    key={pago.id}
                    type="button"
                    role="tab"
                    aria-selected={seleccionado}
                    onClick={() => {
                      setCopiado(false);
                      setPagoActivoId(pago.id);
                    }}
                    className={`cursor-pointer rounded-lg border px-2.5 py-1 font-mono text-[11px] font-bold transition ${
                      seleccionado
                        ? "border-amber-400 bg-amber-400/15 text-amber-300"
                        : "border-neutral-700 bg-neutral-900 text-neutral-400 hover:border-neutral-500 hover:text-neutral-200"
                    }`}
                  >
                    {pago.codigoTicket} · {formatearSolesInscripcion(pago.totalSoles)}
                  </button>
                );
              })}
            </div>
          )}

          <article className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900 font-mono">
            <header className="border-b border-neutral-800 border-l-4 border-l-amber-400 px-5 py-4">
              <div className="flex items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  Inscripción oficial
                </p>
                {pagoActivo ? (
                  <span className="rounded border-0 bg-[#10261e] px-2 py-0.5 text-[10px] font-bold text-[#34d399]">
                    {pagoActivo.metodoPago}
                  </span>
                ) : (
                  <span className="rounded border-0 bg-amber-500/15 px-2 py-0.5 text-[10px] font-bold text-amber-300">
                    Pendiente de pago
                  </span>
                )}
              </div>
              <h3 className="mt-1.5 text-lg font-black leading-snug text-neutral-100">
                {nombreEvento || "Evento"}
              </h3>
            </header>

            <div className="relative px-5 py-5">
              <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                <div className="min-w-0">
                  <p className="text-neutral-400">Galpón</p>
                  <p className="mt-0.5 break-words font-bold text-neutral-100">
                    {nombreGalpon}
                  </p>
                </div>
                <div className="min-w-0">
                  <p className="text-neutral-400">Dueño / Jugador</p>
                  <p className="mt-0.5 break-words font-bold text-neutral-100">
                    {nombreDuenio}
                  </p>
                </div>
                <div>
                  <p className="text-neutral-400">DNI</p>
                  <p className="mt-0.5 font-bold tabular-nums text-neutral-100">
                    {documentoIdentidad}
                  </p>
                </div>
                <div>
                  <p className="text-neutral-400">Celular</p>
                  <p className="mt-0.5 font-bold tabular-nums text-neutral-100">
                    {telefono ? `+51 ${telefono}` : "—"}
                  </p>
                </div>
                <div>
                  <p className="text-neutral-400">
                    {pagoActivo ? "Gallos pagados" : "Gallos inscritos"}
                  </p>
                  <p className="mt-0.5 font-bold text-neutral-100">
                    {cantidadGallosTicket}{" "}
                    {cantidadGallosTicket === 1 ? "gallo" : "gallos"}
                  </p>
                </div>
                <div>
                  <p className="text-neutral-400">Tarifa por gallo</p>
                  <p className="mt-0.5 font-bold tabular-nums text-neutral-100">
                    {formatearSolesInscripcion(tarifaTicket)}
                  </p>
                </div>

                {anillosMostrar.length > 0 && (
                  <div className="col-span-2 min-w-0">
                    <p className="text-neutral-400">Anillos registrados</p>
                    <p className="mt-0.5 break-words font-bold text-amber-300">
                      {anillosMostrar.join(" · ")}
                    </p>
                  </div>
                )}

                {pagoActivo?.numeroComprobante && (
                  <div className="col-span-2 min-w-0">
                    <p className="text-neutral-400">N.º de comprobante / operación</p>
                    <p className="mt-0.5 break-words font-bold text-neutral-100">
                      {pagoActivo.numeroComprobante}
                    </p>
                  </div>
                )}

                <div className="col-span-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-neutral-400">Fecha y hora</p>
                    <p className="mt-0.5 font-bold leading-snug text-neutral-100">
                      {fechaTicket}
                    </p>
                  </div>
                  {ciudadPais && (
                    <div className="text-right">
                      <p className="text-neutral-400">Procedencia</p>
                      <p className="mt-0.5 font-bold text-neutral-200">
                        {ciudadPais}
                      </p>
                    </div>
                  )}
                </div>
              </div>

              <div className="relative my-5 border-t border-dashed border-neutral-700">
                <span
                  aria-hidden="true"
                  className="absolute -left-5 -top-2 h-4 w-2 rounded-r-full border border-l-0 border-neutral-700 bg-neutral-950"
                />
                <span
                  aria-hidden="true"
                  className="absolute -right-5 -top-2 h-4 w-2 rounded-l-full border border-r-0 border-neutral-700 bg-neutral-950"
                />
              </div>

              <div className="flex items-end justify-between gap-4">
                <div className="min-w-0">
                  <p className="text-xs text-neutral-400">Ticket</p>
                  <p className="mt-0.5 break-words text-base font-black tracking-wider text-amber-400">
                    {codigoTicket}
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="text-xs text-neutral-400">
                    {pagoActivo ? "Total pagado" : "Pendiente"}
                  </p>
                  <p
                    className={`mt-0.5 text-2xl font-black tabular-nums ${
                      pagoActivo ? "text-emerald-400" : "text-amber-300"
                    }`}
                  >
                    {formatearSolesInscripcion(totalTicket)}
                  </p>
                </div>
              </div>
            </div>
          </article>
        </div>

        {/* Pie fijo */}
        <div className="flex shrink-0 flex-wrap items-center justify-end gap-2 border-t border-white/10 px-5 py-3.5">
          {!pagoActivo && galpon && !galpon.suspendida && alIrACobrar && (
            <button
              type="button"
              onClick={() => {
                alCerrar();
                alIrACobrar(galpon);
              }}
              className="mr-auto flex h-9 cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 text-xs font-black text-neutral-950 transition hover:bg-emerald-400"
            >
              Ir a cobrar pago
            </button>
          )}
          <button
            type="button"
            onClick={() => void copiarDetalle()}
            className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-700 bg-neutral-900 px-3.5 text-xs font-bold text-neutral-200 transition hover:bg-neutral-800"
          >
            {copiado ? (
              <>
                <IconoCheck className="h-3.5 w-3.5 text-emerald-400" />
                <span className="text-emerald-300">Copiado</span>
              </>
            ) : (
              <>
                <IconoCopiarTicket className="h-3.5 w-3.5" />
                <span>Copiar detalle</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={imprimirTicket}
            className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-700 bg-neutral-900 px-3.5 text-xs font-bold text-neutral-200 transition hover:bg-neutral-800"
          >
            <IconoImprimir className="h-3.5 w-3.5" />
            <span>Imprimir</span>
          </button>
          <button
            type="button"
            onClick={alCerrar}
            className="h-9 cursor-pointer rounded-xl bg-amber-500 px-4 text-xs font-black text-neutral-950 transition hover:bg-amber-400"
          >
            Cerrar
          </button>
        </div>
      </section>
    </div>
  );
}
