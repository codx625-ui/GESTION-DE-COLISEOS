"use client";

import React, { useEffect, useRef, useState } from "react";
import { IconoAlerta, IconoCruz } from "@/componentes/comunes/Iconos";
import { METODOS_PAGO_APUESTAS, formatearSoles } from "./utilidadesApuestas";

const MOTIVOS_ANULACION_RAPIDOS = [
  "Error de digitación en ventanilla",
  "Apostador desistió antes del inicio",
  "Monto o esquina equivocada",
];

export type SolicitudConfirmacionApuesta =
  | {
      tipo: "anular";
      aporteId: number;
      peleaId: number;
      nombreApostador: string;
      montoSoles: number;
    }
  | {
      tipo: "anularPacto";
      pactoId: number;
      peleaId: number;
      codigoPacto: string;
      descripcionParticipantes: string;
      pozoTotalSoles: number;
    }
  | {
      tipo: "reembolsoAnticipado";
      aporteId: number;
      peleaId: number;
      nombreApostador: string;
      montoDevolverSoles: number;
    }
  | {
      tipo: "liquidar";
      peleaId: number;
      numeroPelea: number;
      resultadoEtiqueta: string;
      pozoCasado: number;
      comisionEstimada: number;
      totalPremios: number;
      totalDevoluciones: number;
    }
  | {
      tipo: "entregar";
      aporteId: number;
      peleaId: number;
      nombreApostador: string;
      montoEntregarSoles: number;
    }
  | {
      tipo: "entregarLote";
      aporteIds: number[];
      descripcion: string;
      montoTotalEntregarSoles: number;
    }
  | {
      tipo: "conciliar";
      peleaId: number | null;
      numeroPelea?: number;
      cantidadPeleas?: number;
      montoComisionSoles: number;
    };

interface PropiedadesModalConfirmacion {
  solicitud: SolicitudConfirmacionApuesta | null;
  procesando: boolean;
  alCerrar: () => void;
  alConfirmarAnular: (
    aporteId: number,
    peleaId: number,
    motivo: string
  ) => Promise<void>;
  alConfirmarAnularPacto: (
    pactoId: number,
    peleaId: number,
    motivo: string
  ) => Promise<void>;
  alConfirmarReembolsoAnticipado: (
    aporteId: number,
    peleaId: number
  ) => Promise<void>;
  alConfirmarLiquidar: (peleaId: number) => Promise<void>;
  alConfirmarEntregar: (aporteId: number, peleaId: number) => Promise<void>;
  alConfirmarEntregarLote: (aporteIds: number[]) => Promise<void>;
  alConfirmarConciliar: (
    peleaId: number | null,
    datos: {
      metodoPago: string;
      numeroComprobante?: string;
      observaciones?: string;
    }
  ) => Promise<void>;
}

function obtenerClaveSolicitud(solicitud: SolicitudConfirmacionApuesta): string {
  switch (solicitud.tipo) {
    case "anular":
      return `anular-${solicitud.aporteId}`;
    case "anularPacto":
      return `anular-pacto-${solicitud.pactoId}`;
    case "reembolsoAnticipado":
      return `reembolso-${solicitud.aporteId}`;
    case "liquidar":
      return `liquidar-${solicitud.peleaId}`;
    case "entregar":
      return `entregar-${solicitud.aporteId}`;
    case "entregarLote":
      return `lote-${solicitud.aporteIds.join(",")}`;
    case "conciliar":
      return `conciliar-${solicitud.peleaId ?? "todas"}`;
  }
}

function ContenidoModalConfirmacion({
  solicitud,
  procesando,
  alCerrar,
  alConfirmarAnular,
  alConfirmarAnularPacto,
  alConfirmarReembolsoAnticipado,
  alConfirmarLiquidar,
  alConfirmarEntregar,
  alConfirmarEntregarLote,
  alConfirmarConciliar,
}: Omit<PropiedadesModalConfirmacion, "solicitud"> & {
  solicitud: SolicitudConfirmacionApuesta;
}) {
  const [motivoAnulacion, setMotivoAnulacion] = useState(
    MOTIVOS_ANULACION_RAPIDOS[0]
  );
  const [metodoPagoConciliacion, setMetodoPagoConciliacion] =
    useState<string>("Efectivo");
  const [comprobanteConciliacion, setComprobanteConciliacion] = useState("");
  const [observacionesConciliacion, setObservacionesConciliacion] = useState(
    () =>
      solicitud.tipo === "conciliar" && solicitud.numeroPelea
        ? `Comisión oficial por liquidación de Pelea #${solicitud.numeroPelea}`
        : solicitud.tipo === "conciliar"
        ? "Conciliación consolidada de comisiones de apuestas"
        : ""
  );
  const [billeteEntregado, setBilleteEntregado] = useState<string>("");
  const botonCancelarRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    botonCancelarRef.current?.focus();
    const alPresionarTecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !procesando) {
        alCerrar();
      }
    };
    window.addEventListener("keydown", alPresionarTecla);
    return () => window.removeEventListener("keydown", alPresionarTecla);
  }, [procesando, alCerrar]);

  const titulo =
    solicitud.tipo === "anular"
      ? `Anular aporte #${solicitud.aporteId}`
      : solicitud.tipo === "anularPacto"
      ? `Anular pacto ${solicitud.codigoPacto}`
      : solicitud.tipo === "reembolsoAnticipado"
      ? `Devolver saldo sin calce #${solicitud.aporteId}`
      : solicitud.tipo === "liquidar"
      ? `Liquidar Pelea #${solicitud.numeroPelea}`
      : solicitud.tipo === "entregar"
      ? `Entregar fondos · Ticket #${solicitud.aporteId}`
      : solicitud.tipo === "entregarLote"
      ? "Entregar fondos en lote"
      : solicitud.peleaId
      ? `Conciliar Pelea #${solicitud.numeroPelea} con Tesorería`
      : "Conciliar todas las comisiones pendientes";

  const ejecutarConfirmacion = async () => {
    switch (solicitud.tipo) {
      case "anular":
        await alConfirmarAnular(
          solicitud.aporteId,
          solicitud.peleaId,
          motivoAnulacion.trim() || MOTIVOS_ANULACION_RAPIDOS[0]
        );
        break;
      case "anularPacto":
        await alConfirmarAnularPacto(
          solicitud.pactoId,
          solicitud.peleaId,
          motivoAnulacion.trim() || MOTIVOS_ANULACION_RAPIDOS[0]
        );
        break;
      case "reembolsoAnticipado":
        await alConfirmarReembolsoAnticipado(
          solicitud.aporteId,
          solicitud.peleaId
        );
        break;
      case "liquidar":
        await alConfirmarLiquidar(solicitud.peleaId);
        break;
      case "entregar":
        await alConfirmarEntregar(solicitud.aporteId, solicitud.peleaId);
        break;
      case "entregarLote":
        await alConfirmarEntregarLote(solicitud.aporteIds);
        break;
      case "conciliar":
        await alConfirmarConciliar(solicitud.peleaId, {
          metodoPago: metodoPagoConciliacion,
          numeroComprobante: comprobanteConciliacion.trim() || undefined,
          observaciones: observacionesConciliacion.trim() || undefined,
        });
        break;
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-xs"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !procesando) alCerrar();
      }}
    >
      <section
        role="dialog"
        aria-modal="true"
        aria-labelledby="titulo-modal-confirmacion-apuesta"
        className="ap-superficie flex max-h-[90dvh] w-full max-w-lg flex-col overflow-hidden rounded-2xl shadow-2xl"
      >
        <header className="ap-divisor flex shrink-0 items-center justify-between gap-3 border-b px-5 py-4">
          <h3
            id="titulo-modal-confirmacion-apuesta"
            className="text-base font-black sm:text-lg"
          >
            {titulo}
          </h3>
          <button
            type="button"
            onClick={alCerrar}
            disabled={procesando}
            aria-label="Cerrar ventana"
            className="ap-btn-secundario flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg disabled:opacity-50"
          >
            <IconoCruz className="h-4 w-4" />
          </button>
        </header>

        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 text-sm">
          {(solicitud.tipo === "anular" || solicitud.tipo === "anularPacto") && (
            <>
              <div className="flex items-start gap-3 rounded-xl border border-red-500/35 bg-red-950/30 p-3.5 text-xs text-red-200">
                <IconoAlerta className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
                <p>
                  {solicitud.tipo === "anular" ? (
                    <>
                      Se anulará el aporte de{" "}
                      <strong>{solicitud.nombreApostador}</strong> por{" "}
                      <strong>{formatearSoles(solicitud.montoSoles)}</strong>.
                      Esta acción deja constancia en auditoría y no puede
                      revertirse.
                    </>
                  ) : (
                    <>
                      Se anulará el pacto completo{" "}
                      <strong>{solicitud.codigoPacto}</strong> (
                      {solicitud.descripcionParticipantes}) por un pozo de{" "}
                      <strong>{formatearSoles(solicitud.pozoTotalSoles)}</strong>
                      . Se cancelarán ambos bandos para devolución íntegra antes
                      de iniciar la pelea.
                    </>
                  )}
                </p>
              </div>
              <div>
                <label
                  htmlFor="motivo-anulacion-apuesta"
                  className="ap-texto-sec mb-2 block text-xs font-bold uppercase tracking-wider"
                >
                  Motivo de anulación
                </label>
                <div className="mb-2 flex flex-wrap gap-1.5">
                  {MOTIVOS_ANULACION_RAPIDOS.map((motivo) => (
                    <button
                      key={motivo}
                      type="button"
                      onClick={() => setMotivoAnulacion(motivo)}
                      className={`ap-opcion-pago cursor-pointer rounded-lg px-2.5 py-1 text-xs font-semibold ${
                        motivoAnulacion === motivo
                          ? "ap-opcion-pago-activa"
                          : ""
                      }`}
                    >
                      {motivo}
                    </button>
                  ))}
                </div>
                <input
                  id="motivo-anulacion-apuesta"
                  type="text"
                  maxLength={300}
                  value={motivoAnulacion}
                  onChange={(e) => setMotivoAnulacion(e.target.value)}
                  placeholder="Especifique el motivo de anulación..."
                  className="ap-campo h-10 w-full rounded-xl px-3.5 text-xs sm:text-sm"
                />
              </div>
            </>
          )}

          {solicitud.tipo === "reembolsoAnticipado" && (
            <div className="space-y-3">
              <p className="ap-texto-sec text-xs sm:text-sm">
                La pelea ya inició y el saldo sin contraparte de{" "}
                <strong>{solicitud.nombreApostador}</strong> no podrá casarse.
              </p>
              <div className="ap-suave rounded-xl p-4 text-center">
                <span className="ap-texto-sec text-xs font-bold uppercase tracking-wider">
                  Monto exacto a devolver ahora
                </span>
                <p className="mt-1 font-mono text-2xl font-black text-amber-400">
                  {formatearSoles(solicitud.montoDevolverSoles)}
                </p>
              </div>
            </div>
          )}

          {solicitud.tipo === "liquidar" && (
            <div className="space-y-3">
              <p className="ap-texto-sec text-xs">
                Se liquidarán todas las apuestas vigentes de la{" "}
                <strong>Pelea #{solicitud.numeroPelea}</strong> aplicando el
                fallo oficial: <strong>{solicitud.resultadoEtiqueta}</strong>.
              </p>
              <div className="ap-grilla-fija grid grid-cols-2 gap-2.5 text-xs">
                <div className="ap-suave rounded-xl p-3">
                  <span className="ap-texto-sec">Pozo casado</span>
                  <p className="mt-1 font-mono text-base font-black text-emerald-400">
                    {formatearSoles(solicitud.pozoCasado)}
                  </p>
                </div>
                <div className="ap-suave rounded-xl p-3">
                  <span className="ap-texto-sec">Comisión retenida</span>
                  <p className="mt-1 font-mono text-base font-black text-amber-400">
                    {formatearSoles(solicitud.comisionEstimada)}
                  </p>
                </div>
                <div className="ap-suave rounded-xl p-3">
                  <span className="ap-texto-sec">Premios a ganadores</span>
                  <p className="mt-1 font-mono text-base font-black text-emerald-400">
                    {formatearSoles(solicitud.totalPremios)}
                  </p>
                </div>
                <div className="ap-suave rounded-xl p-3">
                  <span className="ap-texto-sec">Devoluciones</span>
                  <p className="mt-1 font-mono text-base font-black text-sky-400">
                    {formatearSoles(solicitud.totalDevoluciones)}
                  </p>
                </div>
              </div>
            </div>
          )}

          {(solicitud.tipo === "entregar" ||
            solicitud.tipo === "entregarLote") && (
            <div className="space-y-3">
              <p className="ap-texto-sec text-xs">
                {solicitud.tipo === "entregar"
                  ? `Confirmar entrega física al apostador ${solicitud.nombreApostador}.`
                  : solicitud.descripcion}
              </p>
              <div className="ap-suave rounded-xl p-4 text-center">
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-400">
                  Total neto a entregar
                </span>
                <p className="mt-1 font-mono text-2xl font-black text-emerald-400">
                  {formatearSoles(
                    solicitud.tipo === "entregar"
                      ? solicitud.montoEntregarSoles
                      : solicitud.montoTotalEntregarSoles
                  )}
                </p>
              </div>
              <div>
                <label
                  htmlFor="verificador-billete-entrega"
                  className="ap-texto-sec mb-1.5 block text-xs font-bold uppercase tracking-wider"
                >
                  Calculadora rápida de vuelto (opcional)
                </label>
                <div className="flex items-center gap-2">
                  <input
                    id="verificador-billete-entrega"
                    type="number"
                    min="0"
                    step="0.01"
                    value={billeteEntregado}
                    onChange={(e) => setBilleteEntregado(e.target.value)}
                    placeholder="Si paga con sencillo o billete mayor..."
                    className="ap-campo h-10 flex-1 rounded-xl px-3 text-xs"
                  />
                  {Number(billeteEntregado) > 0 && (
                    <span className="font-mono text-xs font-bold text-amber-400">
                      Dif:{" "}
                      {formatearSoles(
                        Number(billeteEntregado) -
                          (solicitud.tipo === "entregar"
                            ? solicitud.montoEntregarSoles
                            : solicitud.montoTotalEntregarSoles)
                      )}
                    </span>
                  )}
                </div>
              </div>
            </div>
          )}

          {solicitud.tipo === "conciliar" && (
            <div className="space-y-3">
              <div className="ap-suave rounded-xl p-4 text-center">
                <span className="text-xs font-bold uppercase tracking-wider text-amber-400">
                  {solicitud.peleaId
                    ? `Comisión de la Pelea #${solicitud.numeroPelea}`
                    : `Total de ${solicitud.cantidadPeleas} peleas pendientes`}
                </span>
                <p className="mt-1 font-mono text-2xl font-black text-amber-400">
                  {formatearSoles(solicitud.montoComisionSoles)}
                </p>
              </div>

              <div>
                <label
                  htmlFor="conciliacion-metodo-pago"
                  className="ap-texto-sec mb-1 block text-xs font-bold uppercase tracking-wider"
                >
                  Medio de entrega a Tesorería *
                </label>
                <select
                  id="conciliacion-metodo-pago"
                  value={metodoPagoConciliacion}
                  onChange={(e) => setMetodoPagoConciliacion(e.target.value)}
                  className="ap-campo h-10 w-full rounded-xl px-3 text-xs sm:text-sm"
                >
                  {METODOS_PAGO_APUESTAS.map((m) => (
                    <option key={m} value={m}>
                      {m}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label
                  htmlFor="conciliacion-comprobante"
                  className="ap-texto-sec mb-1 block text-xs font-bold uppercase tracking-wider"
                >
                  N.º de comprobante / operación (opcional)
                </label>
                <input
                  id="conciliacion-comprobante"
                  type="text"
                  maxLength={80}
                  value={comprobanteConciliacion}
                  onChange={(e) => setComprobanteConciliacion(e.target.value)}
                  placeholder="Ej. OP-48219"
                  className="ap-campo h-10 w-full rounded-xl px-3 text-xs sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="conciliacion-observaciones"
                  className="ap-texto-sec mb-1 block text-xs font-bold uppercase tracking-wider"
                >
                  Observaciones
                </label>
                <input
                  id="conciliacion-observaciones"
                  type="text"
                  maxLength={200}
                  value={observacionesConciliacion}
                  onChange={(e) => setObservacionesConciliacion(e.target.value)}
                  className="ap-campo h-10 w-full rounded-xl px-3 text-xs sm:text-sm"
                />
              </div>
            </div>
          )}
        </div>

        <footer className="ap-divisor flex shrink-0 items-center justify-end gap-2.5 border-t px-5 py-3.5">
          <button
            ref={botonCancelarRef}
            type="button"
            onClick={alCerrar}
            disabled={procesando}
            className="ap-btn-secundario h-10 cursor-pointer rounded-xl px-4 text-xs font-bold disabled:opacity-50"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => void ejecutarConfirmacion()}
            disabled={procesando}
            className={`h-10 cursor-pointer rounded-xl px-5 text-xs font-black transition disabled:opacity-50 ${
              solicitud.tipo === "anular" || solicitud.tipo === "anularPacto"
                ? "bg-red-600 text-white hover:bg-red-500"
                : "ap-btn-primario"
            }`}
          >
            {procesando ? "Procesando..." : "Confirmar operación"}
          </button>
        </footer>
      </section>
    </div>
  );
}

export function ModalConfirmacionApuesta(
  propiedades: PropiedadesModalConfirmacion
) {
  if (!propiedades.solicitud) return null;

  return (
    <ContenidoModalConfirmacion
      key={obtenerClaveSolicitud(propiedades.solicitud)}
      solicitud={propiedades.solicitud}
      procesando={propiedades.procesando}
      alCerrar={propiedades.alCerrar}
      alConfirmarAnular={propiedades.alConfirmarAnular}
      alConfirmarAnularPacto={propiedades.alConfirmarAnularPacto}
      alConfirmarReembolsoAnticipado={propiedades.alConfirmarReembolsoAnticipado}
      alConfirmarLiquidar={propiedades.alConfirmarLiquidar}
      alConfirmarEntregar={propiedades.alConfirmarEntregar}
      alConfirmarEntregarLote={propiedades.alConfirmarEntregarLote}
      alConfirmarConciliar={propiedades.alConfirmarConciliar}
    />
  );
}
