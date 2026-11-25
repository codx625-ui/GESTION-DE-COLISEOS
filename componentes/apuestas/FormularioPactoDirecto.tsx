"use client";

import React, { useEffect, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  IconoBillete,
  IconoCheck,
  IconoIntercambio,
  IconoRecibo,
  IconoTarjeta,
  IconoTelefono,
} from "@/componentes/comunes/Iconos";
import type {
  ApostadorFrecuente,
  AporteApuesta,
  PactoApuesta,
  PeticionRegistrarPactoDirecto,
  ResumenApuestasPelea,
} from "@/types/gallera";
import { CampoApostadorAutocompletado } from "./CampoApostadorAutocompletado";
import {
  type EstadoAccionFormularioPacto,
  type MensajeContextualApuesta,
  METODOS_PAGO_APUESTAS,
  MONTOS_RAPIDOS_APUESTAS,
  esMismaPersonaCliente,
  formatearSoles,
  generarClaveIdempotencia,
} from "./utilidadesApuestas";

interface EstadoParticipante {
  nombreApostador: string;
  documentoIdentidad: string;
  telefono: string;
  galponId?: number | null;
  ventaTaquillaId?: number | null;
  metodoPago: string;
  numeroComprobante: string;
}

const PARTICIPANTE_VACIO: EstadoParticipante = {
  nombreApostador: "",
  documentoIdentidad: "",
  telefono: "",
  galponId: null,
  ventaTaquillaId: null,
  metodoPago: "Efectivo",
  numeroComprobante: "",
};

const ICONOS_METODO: Record<
  string,
  React.ComponentType<{ className?: string }>
> = {
  Efectivo: IconoBillete,
  "Yape o Plin": IconoTelefono,
  Transferencia: IconoIntercambio,
  Tarjeta: IconoTarjeta,
};

interface PropiedadesFormularioPactoDirecto {
  idFormulario?: string;
  pelea: ResumenApuestasPelea;
  peleaAbierta?: boolean;
  apostadoresFrecuentes: ApostadorFrecuente[];
  registrando: boolean;
  notas?: string;
  alLimpiarNotas?: () => void;
  alRegistrarPactoDirecto: (
    datos: PeticionRegistrarPactoDirecto
  ) => Promise<PactoApuesta | null>;
  alAbrirTicket: (aporte: AporteApuesta) => void;
  alReportarErrorValidacion: (mensaje: string) => void;
  alCambiarEstadoAccion?: (estado: EstadoAccionFormularioPacto) => void;
  alCambiarMensajeContextual?: (
    mensaje: MensajeContextualApuesta | null
  ) => void;
}

function TarjetaParticipanteDirecto({
  esquina,
  nombreGalpon,
  participante,
  alCambiar,
  apostadoresFrecuentes,
  participanteOpuesto,
  inputRef,
}: {
  esquina: "Roja" | "Azul";
  nombreGalpon: string;
  participante: EstadoParticipante;
  alCambiar: (nuevo: EstadoParticipante) => void;
  apostadoresFrecuentes: ApostadorFrecuente[];
  participanteOpuesto: EstadoParticipante;
  inputRef?: React.RefObject<HTMLInputElement | null>;
}) {
  const esRoja = esquina === "Roja";
  const idBase = esRoja ? "pacto-rojo" : "pacto-azul";

  return (
    <div
      className={`rounded-2xl p-4 space-y-3.5 ${
        esRoja ? "ap-esquina-roja" : "ap-esquina-azul"
      }`}
    >
      <div className="flex items-center justify-between gap-2">
        <span className="inline-flex items-center gap-1.5 text-xs font-extrabold uppercase tracking-wider">
          <span
            className={`h-2.5 w-2.5 rounded-full ${
              esRoja ? "bg-red-500" : "bg-sky-500"
            }`}
          />
          <span className={esRoja ? "text-red-400" : "text-sky-400"}>
            Esquina {esquina}
          </span>
        </span>
        <span
          className="truncate text-xs font-bold"
          title={nombreGalpon}
        >
          {nombreGalpon}
        </span>
      </div>

      {/* Nombre del apostador */}
      <div>
        <label
          htmlFor={`${idBase}-nombre`}
          className="ap-texto-sec mb-1.5 block text-[11px] font-bold uppercase tracking-wider"
        >
          Apostador *
        </label>

        <CampoApostadorAutocompletado
          id={`${idBase}-nombre`}
          inputRef={inputRef}
          valor={participante.nombreApostador}
          alCambiarTexto={(texto) =>
            alCambiar({
              ...participante,
              nombreApostador: texto,
              documentoIdentidad: texto.trim() ? participante.documentoIdentidad : "",
              telefono: texto.trim() ? participante.telefono : "",
              galponId: null,
              ventaTaquillaId: null,
            })
          }
          alSeleccionarSugerencia={(item) =>
            alCambiar({
              ...participante,
              nombreApostador: item.nombreApostador,
              documentoIdentidad: item.documentoIdentidad ?? "",
              telefono: item.telefono ?? "",
              galponId: item.galponId ?? null,
              ventaTaquillaId: item.ventaTaquillaId ?? null,
            })
          }
          padronApostadores={apostadoresFrecuentes}
          personasBloqueadas={
            participanteOpuesto.nombreApostador.trim()
              ? [
                  {
                    nombreApostador: participanteOpuesto.nombreApostador,
                    documentoIdentidad: participanteOpuesto.documentoIdentidad,
                  },
                ]
              : []
          }
          placeholder="Escribir o elegir persona"
          etiquetaLista={`Personas registradas esquina ${esquina}`}
        />
      </div>

      {/* DNI y Celular siempre visibles (se autocompletan si la persona ya trae datos) */}
      <div className="ap-grilla-fija grid grid-cols-2 gap-2">
        <div>
          <label
            htmlFor={`${idBase}-dni`}
            className="ap-texto-sec mb-1 block text-[11px] font-semibold"
          >
            DNI
          </label>
          <input
            id={`${idBase}-dni`}
            type="text"
            inputMode="numeric"
            maxLength={8}
            placeholder="8 dígitos"
            value={participante.documentoIdentidad}
            onChange={(e) =>
              alCambiar({
                ...participante,
                documentoIdentidad: e.target.value.replace(/\D/g, ""),
              })
            }
            className="ap-campo h-9 w-full rounded-xl px-3 font-mono text-xs"
          />
        </div>
        <div>
          <label
            htmlFor={`${idBase}-cel`}
            className="ap-texto-sec mb-1 block text-[11px] font-semibold"
          >
            Celular
          </label>
          <input
            id={`${idBase}-cel`}
            type="tel"
            inputMode="numeric"
            maxLength={9}
            placeholder="9 dígitos"
            value={participante.telefono}
            onChange={(e) =>
              alCambiar({
                ...participante,
                telefono: e.target.value.replace(/\D/g, ""),
              })
            }
            className="ap-campo h-9 w-full rounded-xl px-3 font-mono text-xs"
          />
        </div>
      </div>

      {/* Medio de pago */}
      <div>
        <span className="ap-texto-sec mb-1.5 block text-[11px] font-bold uppercase tracking-wider">
          Medio de pago
        </span>
        <div className="ap-grilla-fija grid grid-cols-2 gap-1.5">
          {METODOS_PAGO_APUESTAS.map((metodo) => {
            const Icono = ICONOS_METODO[metodo] ?? IconoBillete;
            const activo = participante.metodoPago === metodo;
            return (
              <button
                key={metodo}
                type="button"
                onClick={() =>
                  alCambiar({ ...participante, metodoPago: metodo })
                }
                aria-pressed={activo}
                className={`ap-opcion-pago inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2.5 text-xs font-semibold ${
                  activo ? "ap-opcion-pago-activa font-bold" : ""
                }`}
              >
                <Icono className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{metodo}</span>
              </button>
            );
          })}
        </div>

        {participante.metodoPago !== "Efectivo" && (
          <input
            type="text"
            maxLength={80}
            aria-label={`Número de operación esquina ${esquina}`}
            placeholder="N.º de operación (opcional)"
            value={participante.numeroComprobante}
            onChange={(e) =>
              alCambiar({ ...participante, numeroComprobante: e.target.value })
            }
            className="ap-campo mt-2 h-9 w-full rounded-xl px-3 font-mono text-xs"
          />
        )}
      </div>
    </div>
  );
}

export function FormularioPactoDirecto({
  idFormulario = "formulario-pacto-directo",
  pelea,
  peleaAbierta: peleaAbiertaProp,
  apostadoresFrecuentes,
  registrando,
  notas = "",
  alLimpiarNotas,
  alRegistrarPactoDirecto,
  alAbrirTicket,
  alReportarErrorValidacion,
  alCambiarEstadoAccion,
  alCambiarMensajeContextual,
}: PropiedadesFormularioPactoDirecto) {
  const [rojo, setRojo] = useState<EstadoParticipante>(PARTICIPANTE_VACIO);
  const [azul, setAzul] = useState<EstadoParticipante>(PARTICIPANTE_VACIO);
  const [montoParejo, setMontoParejo] = useState("");
  const [ultimoPacto, setUltimoPacto] = useState<PactoApuesta | null>(null);

  const claveIdempotenciaRef = useRef<string>(generarClaveIdempotencia());
  const campoRojoRef = useRef<HTMLInputElement>(null);

  const peleaAbierta =
    peleaAbiertaProp ?? Boolean(pelea.registrosPublicosHabilitados);

  const montoRojoNum = Number(montoParejo);
  const montoAzulNum = Number(montoParejo);
  const montosValidos =
    Number.isFinite(montoRojoNum) &&
    montoRojoNum > 0 &&
    Number.isFinite(montoAzulNum) &&
    montoAzulNum > 0;

  const pozoTotal = montosValidos
    ? Math.round((montoRojoNum + montoAzulNum) * 100) / 100
    : 0;
  const comisionEstimada =
    Math.round(pozoTotal * (pelea.porcentajeComisionApuesta / 100) * 100) / 100;
  const premioNetoGanador = Math.max(
    0,
    Math.round((pozoTotal - comisionEstimada) * 100) / 100
  );

  const esAutocalce =
    rojo.nombreApostador.trim().length > 0 &&
    azul.nombreApostador.trim().length > 0 &&
    esMismaPersonaCliente(
      rojo.nombreApostador,
      rojo.documentoIdentidad,
      azul.nombreApostador,
      azul.documentoIdentidad
    );

  const deshabilitadoEnvio = registrando || !peleaAbierta || esAutocalce;
  const etiquetaRegistrar = registrando
    ? "Registrando..."
    : montosValidos && peleaAbierta
    ? `Registrar · ${formatearSoles(pozoTotal)}`
    : "Registrar";
  const tituloAyuda = !peleaAbierta
    ? `Inscripciones públicas cerradas (${pelea.ventanaApuestas?.estadoEtiqueta || pelea.estadoPeleaEtiqueta})`
    : esAutocalce
    ? "Un mismo apostador no puede figurar en ambas esquinas"
    : undefined;

  useEffect(() => {
    alCambiarEstadoAccion?.({
      deshabilitado: deshabilitadoEnvio,
      etiquetaRegistrar,
      tituloAyuda,
    });
  }, [
    alCambiarEstadoAccion,
    deshabilitadoEnvio,
    etiquetaRegistrar,
    tituloAyuda,
  ]);

  useEffect(() => {
    if (!alCambiarMensajeContextual) return;

    if (esAutocalce) {
      alCambiarMensajeContextual({
        tipo: "error",
        texto: "Un mismo apostador no puede figurar en ambas esquinas.",
      });
      return;
    }

    if (!peleaAbierta) {
      alCambiarMensajeContextual({
        tipo: "aviso",
        texto: `Apuestas cerradas (${
          pelea.ventanaApuestas?.estadoEtiqueta || pelea.estadoPeleaEtiqueta
        })`,
      });
      return;
    }

    alCambiarMensajeContextual(null);
  }, [
    alCambiarMensajeContextual,
    esAutocalce,
    peleaAbierta,
    pelea.ventanaApuestas?.estadoEtiqueta,
    pelea.estadoPeleaEtiqueta,
  ]);

  const validarContacto = (
    p: EstadoParticipante,
    etiqueta: string
  ): string | null => {
    if (p.nombreApostador.trim().length === 0) {
      return `El nombre del apostador de la esquina ${etiqueta} es obligatorio.`;
    }
    const dni = p.documentoIdentidad.trim();
    if (dni.length > 0 && (dni.length !== 8 || !/^\d+$/.test(dni))) {
      return `Esquina ${etiqueta}: el DNI peruano debe tener exactamente 8 dígitos.`;
    }
    const cel = p.telefono.trim();
    if (cel.length > 0 && (cel.length !== 9 || !/^9\d{8}$/.test(cel))) {
      return `Esquina ${etiqueta}: el celular peruano debe tener 9 dígitos y empezar con 9.`;
    }
    return null;
  };

  const manejarEnvio = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!peleaAbierta || registrando) return;

    const errRojo = validarContacto(rojo, "Roja");
    if (errRojo) {
      alReportarErrorValidacion(errRojo);
      return;
    }

    const errAzul = validarContacto(azul, "Azul");
    if (errAzul) {
      alReportarErrorValidacion(errAzul);
      return;
    }

    if (esAutocalce) {
      alReportarErrorValidacion(
        "Un mismo apostador no puede apostar contra sí mismo en la esquina Roja y Azul."
      );
      return;
    }

    if (!montosValidos) {
      alReportarErrorValidacion(
        "Ingrese montos válidos mayores a cero para ambas esquinas."
      );
      return;
    }

    const pactoCreado = await alRegistrarPactoDirecto({
      rojo: {
        nombreApostador: rojo.nombreApostador.trim().toUpperCase(),
        documentoIdentidad: rojo.documentoIdentidad.trim() || undefined,
        telefono: rojo.telefono.trim() || undefined,
        galponId: rojo.galponId ?? undefined,
        ventaTaquillaId: rojo.ventaTaquillaId ?? undefined,
        montoSoles: Math.round(montoRojoNum * 100) / 100,
        metodoPago: rojo.metodoPago,
        numeroComprobante:
          rojo.metodoPago === "Efectivo"
            ? undefined
            : rojo.numeroComprobante.trim() || undefined,
      },
      azul: {
        nombreApostador: azul.nombreApostador.trim().toUpperCase(),
        documentoIdentidad: azul.documentoIdentidad.trim() || undefined,
        telefono: azul.telefono.trim() || undefined,
        galponId: azul.galponId ?? undefined,
        ventaTaquillaId: azul.ventaTaquillaId ?? undefined,
        montoSoles: Math.round(montoAzulNum * 100) / 100,
        metodoPago: azul.metodoPago,
        numeroComprobante:
          azul.metodoPago === "Efectivo"
            ? undefined
            : azul.numeroComprobante.trim() || undefined,
      },
      esGabela: false,
      claveIdempotencia: claveIdempotenciaRef.current,
      notas: notas.trim() || undefined,
    });

    if (pactoCreado) {
      claveIdempotenciaRef.current = generarClaveIdempotencia();
      setUltimoPacto(pactoCreado);
      setRojo(PARTICIPANTE_VACIO);
      setAzul(PARTICIPANTE_VACIO);
      setMontoParejo("");
      alLimpiarNotas?.();
      campoRojoRef.current?.focus();
    }
  };

  return (
    <div className="space-y-4">
      {ultimoPacto && (
        <div
          role="status"
          className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-950/30 px-3.5 py-2.5 text-xs"
        >
          <div className="flex items-center gap-2">
            <IconoCheck className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>
              <strong>{ultimoPacto.codigoPacto}</strong> ·{" "}
              <strong className="text-red-400">
                {ultimoPacto.aportesRojos[0]?.nombreApostador}
              </strong>{" "}
              vs{" "}
              <strong className="text-sky-400">
                {ultimoPacto.aportesAzules[0]?.nombreApostador}
              </strong>{" "}
              ({formatearSoles(ultimoPacto.pozoTotalSoles)})
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            {ultimoPacto.aportesRojos[0] && (
              <button
                type="button"
                onClick={() => alAbrirTicket(ultimoPacto.aportesRojos[0])}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-red-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-red-500"
              >
                <IconoRecibo className="h-3 w-3" />
                <span>Ticket Rojo</span>
              </button>
            )}
            {ultimoPacto.aportesAzules[0] && (
              <button
                type="button"
                onClick={() => alAbrirTicket(ultimoPacto.aportesAzules[0])}
                className="inline-flex cursor-pointer items-center gap-1 rounded-lg bg-sky-600 px-2.5 py-1 text-[11px] font-bold text-white hover:bg-sky-500"
              >
                <IconoRecibo className="h-3 w-3" />
                <span>Ticket Azul</span>
              </button>
            )}
          </div>
        </div>
      )}

      <form id={idFormulario} onSubmit={manejarEnvio} className="space-y-4">
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          <TarjetaParticipanteDirecto
            esquina="Roja"
            nombreGalpon={pelea.nombreGalponRoja}
            participante={rojo}
            alCambiar={setRojo}
            apostadoresFrecuentes={apostadoresFrecuentes}
            participanteOpuesto={azul}
            inputRef={campoRojoRef}
          />
          <TarjetaParticipanteDirecto
            esquina="Azul"
            nombreGalpon={pelea.nombreGalponAzul}
            participante={azul}
            alCambiar={setAzul}
            apostadoresFrecuentes={apostadoresFrecuentes}
            participanteOpuesto={rojo}
          />
        </div>

        {/* Monto libre compacto + 6 montos rápidos en una sola línea armónica */}
        <div>
          <label
            htmlFor="campo-monto-pacto-directo"
            className="ap-texto-sec mb-1.5 block text-[11px] font-bold uppercase tracking-wider"
          >
            Monto por esquina *
          </label>
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
            <div className="relative w-full shrink-0 sm:w-36 md:w-40">
              <span className="ap-texto-sec pointer-events-none absolute inset-y-0 left-0 flex items-center pl-3 text-xs font-black">
                S/
              </span>
              <input
                id="campo-monto-pacto-directo"
                type="number"
                inputMode="decimal"
                step="0.01"
                min="1"
                max="1000000"
                required
                placeholder="0.00"
                value={montoParejo}
                onChange={(e) => setMontoParejo(e.target.value)}
                className="ap-campo h-10 w-full rounded-xl pl-8 pr-3 font-mono text-sm font-black"
              />
            </div>

            <div
              role="group"
              aria-label="Montos rápidos en soles"
              className="ap-grilla-fija grid flex-1 grid-cols-3 gap-1.5 sm:grid-cols-6"
            >
              {MONTOS_RAPIDOS_APUESTAS.map((valor) => {
                const seleccionado = montosValidos && montoRojoNum === valor;
                return (
                  <button
                    key={valor}
                    type="button"
                    aria-pressed={seleccionado}
                    onClick={() => setMontoParejo(String(valor))}
                    className={`ap-opcion-pago inline-flex h-10 cursor-pointer items-center justify-center rounded-xl px-1.5 font-mono text-xs font-bold tabular-nums whitespace-nowrap ${
                      seleccionado ? "ap-segmento-activo shadow-xs" : ""
                    }`}
                  >
                    S/ {valor}
                  </button>
                );
              })}
            </div>
          </div>
        </div>

        {montosValidos && (
          <div className="ap-suave ap-grilla-fija grid grid-cols-3 gap-2 rounded-xl px-3.5 py-2.5 text-xs">
            <div>
              <span className="ap-texto-sec">Pozo: </span>
              <strong className="font-mono text-emerald-400">
                {formatearSoles(pozoTotal)}
              </strong>
            </div>
            <div>
              <span className="ap-texto-sec">
                Com. ({pelea.porcentajeComisionApuesta}%):{" "}
              </span>
              <strong className="font-mono text-amber-400">
                {formatearSoles(comisionEstimada)}
              </strong>
            </div>
            <div>
              <span className="ap-texto-sec">Ganador: </span>
              <strong className="font-mono text-emerald-400">
                {formatearSoles(premioNetoGanador)}
              </strong>
            </div>
          </div>
        )}
      </form>
    </div>
  );
}
