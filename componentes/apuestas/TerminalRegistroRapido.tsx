"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  IconoEspadas,
  IconoUsuarios,
} from "@/componentes/comunes/Iconos";
import type {
  ApostadorFrecuente,
  AporteApuesta,
  PactoApuesta,
  PeticionRegistrarPactoDirecto,
  PeticionRegistrarPactoGrupal,
  ResumenApuestasPelea,
} from "@/types/gallera";
import { FormularioPactoDirecto } from "./FormularioPactoDirecto";
import { FormularioPactoGrupal } from "./FormularioPactoGrupal";
import {
  type EstadoAccionFormularioPacto,
  type MensajeContextualApuesta,
  formatearSoles,
} from "./utilidadesApuestas";

type ModoVentanilla = "pactoDirecto" | "pactoGrupal";

interface PropiedadesTerminalRegistroRapido {
  pelea: ResumenApuestasPelea;
  apostadoresFrecuentes: ApostadorFrecuente[];
  registrando: boolean;
  mensajeError?: string | null;
  mensajeExito?: string | null;
  alLimpiarError?: () => void;
  alLimpiarExito?: () => void;
  alRegistrarPactoDirecto: (
    datos: PeticionRegistrarPactoDirecto
  ) => Promise<PactoApuesta | null>;
  alRegistrarPactoGrupal: (
    datos: PeticionRegistrarPactoGrupal
  ) => Promise<PactoApuesta | null>;
  alAbrirTicket: (aporte: AporteApuesta) => void;
  alReportarErrorValidacion: (mensaje: string) => void;
  alCancelarRegistro?: () => void;
}

export function TerminalRegistroRapido({
  pelea,
  apostadoresFrecuentes,
  registrando,
  alRegistrarPactoDirecto,
  alRegistrarPactoGrupal,
  alAbrirTicket,
  alReportarErrorValidacion,
  alCancelarRegistro,
}: PropiedadesTerminalRegistroRapido) {
  const [modoVentanilla, setModoVentanilla] =
    useState<ModoVentanilla>("pactoDirecto");
  const [notas, setNotas] = useState("");
  const [mensajeContextual, setMensajeContextual] =
    useState<MensajeContextualApuesta | null>(null);
  const hidratadoTerminalRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const clave = `gallera:apuestas:terminal:${pelea.peleaId}`;
    if (hidratadoTerminalRef.current === clave) return;
    hidratadoTerminalRef.current = clave;
    try {
      const guardado = window.sessionStorage.getItem(clave);
      if (!guardado) return;
      const datos = JSON.parse(guardado) as {
        modoVentanilla?: ModoVentanilla;
        notas?: string;
      };
      Promise.resolve().then(() => {
        if (
          datos.modoVentanilla === "pactoDirecto" ||
          datos.modoVentanilla === "pactoGrupal"
        ) {
          setModoVentanilla(datos.modoVentanilla);
        }
        if (typeof datos.notas === "string") {
          setNotas(datos.notas);
        }
      });
    } catch {
      // Ignorar datos corruptos en sessionStorage
    }
  }, [pelea.peleaId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const clave = `gallera:apuestas:terminal:${pelea.peleaId}`;
    if (hidratadoTerminalRef.current !== clave) return;
    try {
      window.sessionStorage.setItem(
        clave,
        JSON.stringify({ modoVentanilla, notas })
      );
    } catch {
      // Ignorar errores de cuota de sessionStorage
    }
  }, [pelea.peleaId, modoVentanilla, notas]);

  const peleaAbierta =
    pelea.estadoPelea === "Programada" &&
    Boolean(pelea.registrosPublicosHabilitados ?? true);
  const montoEnResguardoPelea = pelea.totalAportadoGeneralSoles;

  const [semillaReinicio, setSemillaReinicio] = useState<number>(0);
  const [estadoAccionPacto, setEstadoAccionPacto] =
    useState<EstadoAccionFormularioPacto>(() => ({
      deshabilitado: registrando || !peleaAbierta,
      etiquetaRegistrar: registrando ? "Registrando..." : "Registrar",
    }));

  const idFormularioActivo =
    modoVentanilla === "pactoDirecto"
      ? "formulario-pacto-directo"
      : "formulario-pacto-grupal";

  const manejarEstadoAccionPacto = useCallback(
    (nuevoEstado: EstadoAccionFormularioPacto) => {
      setEstadoAccionPacto((prev) =>
        prev.deshabilitado === nuevoEstado.deshabilitado &&
        prev.etiquetaRegistrar === nuevoEstado.etiquetaRegistrar &&
        prev.tituloAyuda === nuevoEstado.tituloAyuda
          ? prev
          : nuevoEstado
      );
    },
    []
  );

  const manejarMensajeContextual = useCallback(
    (nuevoMensaje: MensajeContextualApuesta | null) => {
      setMensajeContextual(nuevoMensaje);
    },
    []
  );

  const manejarCambiarModo = (nuevoModo: ModoVentanilla) => {
    if (nuevoModo === modoVentanilla) return;
    setMensajeContextual(null);
    setModoVentanilla(nuevoModo);
  };

  const manejarCancelarFormulario = () => {
    if (registrando) return;
    try {
      if (typeof window !== "undefined") {
        window.sessionStorage.removeItem(
          `gallera:apuestas:pacto-grupal:${pelea.peleaId}`
        );
      }
    } catch {
      // Ignorar errores de acceso a sessionStorage
    }
    setNotas("");
    setMensajeContextual(null);
    setSemillaReinicio((prev) => prev + 1);
    alCancelarRegistro?.();
  };

  const cantidadCalces = pelea.emparejamientos.filter(
    (e) => e.estado !== "Anulado"
  ).length;
  const comisionACobrar = pelea.estaLiquidada
    ? pelea.comisionRetenidaSoles
    : pelea.comisionEstimadaSoles;

  return (
    <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
      {/* Bloque izquierdo: conmutador de modalidad y formulario */}
      <section
        aria-label="Registro de pacto de apuesta"
        className="ap-superficie rounded-2xl p-3.5 sm:p-4 space-y-3 lg:col-span-7"
      >
        <div
          role="tablist"
          aria-label="Modalidad de apuesta"
          className="ap-segmentos ap-grilla-fija grid grid-cols-2 gap-1"
        >
          {(
            [
              {
                id: "pactoDirecto" as const,
                titulo: "Pacto 1 vs 1",
                Icono: IconoEspadas,
              },
              {
                id: "pactoGrupal" as const,
                titulo: "Pacto grupal",
                Icono: IconoUsuarios,
              },
            ] as const
          ).map(({ id, titulo, Icono }) => {
            const activo = modoVentanilla === id;
            return (
              <button
                key={id}
                type="button"
                role="tab"
                aria-selected={activo}
                onClick={() => manejarCambiarModo(id)}
                className={`ap-segmento-btn inline-flex h-9 cursor-pointer items-center justify-center gap-1.5 rounded-lg px-3.5 text-xs font-bold whitespace-nowrap ${
                  activo ? "ap-segmento-activo shadow-xs" : ""
                }`}
              >
                <Icono className="h-3.5 w-3.5 shrink-0" />
                <span>{titulo}</span>
              </button>
            );
          })}
        </div>

        <div>
          {modoVentanilla === "pactoDirecto" ? (
            <FormularioPactoDirecto
              key={`directo-${pelea.peleaId}-${semillaReinicio}`}
              idFormulario="formulario-pacto-directo"
              pelea={pelea}
              peleaAbierta={peleaAbierta}
              apostadoresFrecuentes={apostadoresFrecuentes}
              registrando={registrando}
              notas={notas}
              alLimpiarNotas={() => setNotas("")}
              alRegistrarPactoDirecto={alRegistrarPactoDirecto}
              alAbrirTicket={alAbrirTicket}
              alReportarErrorValidacion={alReportarErrorValidacion}
              alCambiarEstadoAccion={manejarEstadoAccionPacto}
              alCambiarMensajeContextual={manejarMensajeContextual}
            />
          ) : (
            <FormularioPactoGrupal
              key={`grupal-${pelea.peleaId}-${semillaReinicio}`}
              idFormulario="formulario-pacto-grupal"
              pelea={pelea}
              peleaAbierta={peleaAbierta}
              apostadoresFrecuentes={apostadoresFrecuentes}
              registrando={registrando}
              notas={notas}
              alLimpiarNotas={() => setNotas("")}
              alRegistrarPactoGrupal={alRegistrarPactoGrupal}
              alAbrirTicket={alAbrirTicket}
              alReportarErrorValidacion={alReportarErrorValidacion}
              alCambiarEstadoAccion={manejarEstadoAccionPacto}
              alCambiarMensajeContextual={manejarMensajeContextual}
            />
          )}
        </div>
      </section>

      {/* Bloque derecho: resumen de pozo, notas con mensajes integrados y acciones */}
      <aside
        aria-label="Resumen y acciones de la apuesta"
        className="ap-superficie flex flex-col justify-between gap-3.5 rounded-2xl p-3.5 sm:p-4 lg:col-span-5"
      >
        <div className="ap-divisor ap-grilla-fija grid grid-cols-2 divide-x border-b pb-4 text-center">
          <div className="px-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-emerald-400">
              Monto en resguardo
            </p>
            <p className="mt-1 font-mono text-lg font-black text-emerald-400 sm:text-xl">
              {formatearSoles(montoEnResguardoPelea)}
            </p>
            <p className="ap-texto-tenue text-[11px]">
              Pelea #{pelea.numeroPelea} · {cantidadCalces}{" "}
              {cantidadCalces === 1 ? "calce" : "calces"}
            </p>
          </div>

          <div className="px-2">
            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
              Comisión a cobrar
            </p>
            <p className="mt-1 font-mono text-lg font-black text-amber-400 sm:text-xl">
              {formatearSoles(comisionACobrar)}
            </p>
            <p className="ap-texto-tenue text-[11px]">
              Tarifa {pelea.porcentajeComisionApuesta}%
            </p>
          </div>
        </div>

        <div className="flex flex-1 flex-col">
          <div className="mb-2 flex min-h-[28px] flex-wrap items-center justify-between gap-2">
            <label
              htmlFor="campo-notas-apuesta"
              className="ap-texto-sec shrink-0 text-[11px] font-bold uppercase tracking-wider"
            >
              Notas
            </label>

            {mensajeContextual ? (
              mensajeContextual.etiquetaAccion &&
              mensajeContextual.alEjecutarAccion ? (
                <button
                  type="button"
                  onClick={mensajeContextual.alEjecutarAccion}
                  title={mensajeContextual.texto}
                  className="inline-flex max-w-full cursor-pointer items-center gap-1.5 rounded-lg border border-amber-500/40 bg-amber-500/12 px-2.5 py-1 text-[11px] font-bold text-amber-300 transition hover:bg-amber-500/20"
                >
                  <span className="truncate">
                    {mensajeContextual.etiquetaAccion}
                  </span>
                </button>
              ) : (
                <span
                  role={mensajeContextual.tipo === "error" ? "alert" : "status"}
                  title={mensajeContextual.texto}
                  className={`inline-flex max-w-full items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold ${
                    mensajeContextual.tipo === "error"
                      ? "border border-red-500/35 bg-red-950/50 text-red-200"
                      : mensajeContextual.tipo === "exito"
                      ? "border border-emerald-500/35 bg-emerald-950/45 text-emerald-300"
                      : "border border-amber-500/35 bg-amber-500/12 text-amber-300"
                  }`}
                >
                  <span className="truncate">{mensajeContextual.texto}</span>
                </span>
              )
            ) : null}
          </div>

          <textarea
            id="campo-notas-apuesta"
            rows={4}
            maxLength={300}
            placeholder="Nota opcional..."
            value={notas}
            onChange={(e) => setNotas(e.target.value)}
            className="ap-campo min-h-[96px] w-full flex-1 resize-none rounded-xl p-3 text-xs sm:text-sm"
          />
        </div>

        <div className="ap-divisor ap-grilla-fija grid grid-cols-2 gap-3 border-t pt-4">
          <button
            type="button"
            onClick={manejarCancelarFormulario}
            disabled={registrando}
            className="ap-btn-secundario h-10 w-full cursor-pointer rounded-xl px-4 text-xs font-bold disabled:cursor-not-allowed disabled:opacity-45 sm:text-sm"
          >
            Cancelar
          </button>
          <button
            type="submit"
            form={idFormularioActivo}
            disabled={estadoAccionPacto.deshabilitado}
            title={estadoAccionPacto.tituloAyuda}
            className="ap-btn-primario h-10 w-full cursor-pointer truncate rounded-xl px-4 text-xs font-black shadow-xs disabled:cursor-not-allowed disabled:opacity-40 sm:text-sm"
          >
            {estadoAccionPacto.etiquetaRegistrar}
          </button>
        </div>
      </aside>
    </div>
  );
}
