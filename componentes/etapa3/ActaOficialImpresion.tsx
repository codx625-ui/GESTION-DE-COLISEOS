"use client";

import React, { useState } from "react";
import { ActaFinalEvento, EventoGallera } from "@/types/gallera";
import {
  IconoImprimir,
  IconoEscudo,
  IconoCheck,
  IconoAlerta,
} from "../comunes/Iconos";

interface PropiedadesActa {
  acta: ActaFinalEvento | null;
  evento: EventoGallera | null;
  alFinalizarYBloquear: () => Promise<void>;
}

export function ActaOficialImpresion({
  acta,
  evento,
  alFinalizarYBloquear,
}: PropiedadesActa) {
  const [bloqueando, setBloqueando] = useState(false);
  const [confirmandoCierre, setConfirmandoCierre] = useState(false);
  const [mensajeEstado, setMensajeEstado] = useState<{
    tipo: "exito" | "error";
    texto: string;
  } | null>(null);

  const estaBloqueado = evento?.estado === "Finalizado";

  const manejarImprimir = () => {
    window.print();
  };

  const manejarCierreEvento = async () => {
    setBloqueando(true);
    setMensajeEstado(null);
    try {
      await alFinalizarYBloquear();
      setConfirmandoCierre(false);
      setMensajeEstado({
        tipo: "exito",
        texto:
          "Evento finalizado con éxito. Base de datos bloqueada contra alteraciones.",
      });
    } catch (err: unknown) {
      setConfirmandoCierre(false);
      setMensajeEstado({
        tipo: "error",
        texto:
          err instanceof Error
            ? err.message
            : "No se pudo finalizar el evento.",
      });
    } finally {
      setBloqueando(false);
    }
  };

  if (!acta) {
    return (
      <div className="acta-pagina-panel bg-white border border-slate-200 rounded-2xl p-12 text-center text-slate-500 shadow-sm">
        <p>Cargando información del acta oficial...</p>
      </div>
    );
  }

  const { cuadroHonor, peleaMasRapida, historialPeleas, liquidacion } = acta;

  const formatearFechaHora = (iso: string) => {
    const d = new Date(iso);
    if (Number.isNaN(d.getTime())) return "--/--/----";
    const fecha = new Intl.DateTimeFormat("es-PE", {
      timeZone: "America/Lima",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
    }).format(d);
    const hora = new Intl.DateTimeFormat("es-PE", {
      timeZone: "America/Lima",
      hour: "2-digit",
      minute: "2-digit",
      hour12: false,
    }).format(d);
    return `${fecha} - ${hora} (Hora de Lima)`;
  };

  const formatearSoles = (monto: number) =>
    `S/ ${monto.toLocaleString("es-PE", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  return (
    <div className="acta-pagina-panel space-y-6">
      {/* Barra de Acciones de Mesa (Oculta al imprimir) */}
      <div className="print:hidden bg-white border border-slate-200 rounded-2xl p-5 sm:p-6 flex flex-col xl:flex-row items-stretch xl:items-center justify-between gap-4 shadow-sm">
        <div className="min-w-0 flex-1">
          <span className="text-xs uppercase font-extrabold tracking-widest text-[#c58b2b]">
            Cierre Oficial del Torneo
          </span>
          <h2 className="text-xl font-black text-[#111827] mt-1">
            Generación de Acta Oficial y Bloqueo Definitivo
          </h2>
          <p className="text-xs text-slate-500 mt-1">
            Emite el acta legal con cuadro de honor, historial de peleas y
            firmas de autoridades.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-3 w-full xl:w-auto">
          {!estaBloqueado ? (
            <button
              type="button"
              onClick={() => {
                setMensajeEstado(null);
                setConfirmandoCierre(true);
              }}
              disabled={bloqueando}
              className="py-2.5 px-5 rounded-xl bg-red-600 hover:bg-red-700 text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
            >
              <IconoEscudo className="w-4 h-4" />
              <span>
                {bloqueando ? "Bloqueando..." : "Finalizar y Bloquear Torneo"}
              </span>
            </button>
          ) : (
            <span className="py-2 px-3 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 font-bold text-xs flex items-center justify-center gap-1.5">
              <IconoCheck className="w-4 h-4" />
              <span>Torneo Bloqueado Oficialmente</span>
            </span>
          )}

          <button
            type="button"
            onClick={manejarImprimir}
            className="py-2.5 px-5 rounded-xl bg-[#172042] hover:bg-[#101733] text-white font-bold text-xs uppercase tracking-wider flex items-center justify-center gap-2 transition shadow-sm cursor-pointer"
          >
            <IconoImprimir className="w-4 h-4" />
            <span>Imprimir Acta Oficial (PDF)</span>
          </button>
        </div>
      </div>

      {/* Confirmación inline de cierre definitivo */}
      {confirmandoCierre && !estaBloqueado && (
        <div
          role="alertdialog"
          aria-labelledby="titulo-confirmar-cierre"
          className="print:hidden rounded-2xl border border-red-200 bg-red-50 p-5 text-red-900 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div>
            <h3 id="titulo-confirmar-cierre" className="text-sm font-bold">
              Confirmar cierre definitivo del torneo
            </h3>
            <p className="text-xs text-red-700 mt-1">
              Una vez finalizado, el torneo quedará bloqueado contra ediciones
              de peleas, tarifas y resultados.
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => setConfirmandoCierre(false)}
              disabled={bloqueando}
              className="px-4 py-2 rounded-xl border border-red-300 bg-white text-red-700 text-xs font-bold hover:bg-red-50 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void manejarCierreEvento()}
              disabled={bloqueando}
              className="px-4 py-2 rounded-xl bg-red-600 hover:bg-red-700 text-white text-xs font-bold cursor-pointer"
            >
              {bloqueando ? "Cerrando..." : "Sí, finalizar y bloquear"}
            </button>
          </div>
        </div>
      )}

      {mensajeEstado && (
        <div
          role={mensajeEstado.tipo === "error" ? "alert" : "status"}
          className={`print:hidden rounded-2xl border p-4 flex items-center gap-3 text-sm font-semibold ${
            mensajeEstado.tipo === "exito"
              ? "bg-emerald-50 border-emerald-200 text-emerald-800"
              : "bg-red-50 border-red-200 text-red-800"
          }`}
        >
          {mensajeEstado.tipo === "exito" ? (
            <IconoCheck className="w-5 h-5 shrink-0 text-emerald-600" />
          ) : (
            <IconoAlerta className="w-5 h-5 shrink-0 text-red-600" />
          )}
          <span>{mensajeEstado.texto}</span>
        </div>
      )}

      {/* DOCUMENTO FORMAL: ACTA OFICIAL (Apto para Impresión y PDF) */}
      <div className="bg-white text-zinc-950 p-6 sm:p-8 md:p-12 rounded-3xl shadow-2xl print:shadow-none print:p-0 print:rounded-none font-serif max-w-4xl mx-auto border border-zinc-200">
        {/* Membrete Oficial */}
        <div className="text-center pb-6 border-b-2 border-zinc-900 mb-6">
          <span className="text-xs uppercase font-sans font-black tracking-widest text-zinc-600 block">
            FEDERACIÓN / COLISEO OFICIAL DE GALLOS
          </span>
          <h1 className="text-xl sm:text-2xl md:text-3xl font-black uppercase tracking-tight text-zinc-950 mt-1">
            ACTA OFICIAL DE RESULTADOS Y LEGALIDAD DEL TORNEO
          </h1>
          <p className="text-sm font-sans font-bold text-zinc-800 mt-1">
            {evento?.nombre}
          </p>
          <p className="text-xs font-sans text-zinc-600 mt-0.5">
            Ubicación: {evento?.ubicacion || "Coliseo Principal"} • Emisión:{" "}
            {formatearFechaHora(acta.fechaEmision)}
          </p>
        </div>

        {/* Cuadro de Honor */}
        <div className="mb-8">
          <h2 className="text-sm font-sans font-black uppercase tracking-widest bg-zinc-900 text-white px-3 py-1.5 rounded mb-3">
            I. CUADRO DE HONOR Y PROCLAMACIÓN DE CAMPEONES
          </h2>
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[640px] print:min-w-0 text-left text-xs font-sans border-collapse">
              <thead>
                <tr className="border-b border-zinc-900 text-zinc-700 uppercase font-black text-[10px]">
                  <th className="py-2">Puesto</th>
                  <th className="py-2">Galpón</th>
                  <th className="py-2">Dueño Propietario</th>
                  <th className="py-2">Ciudad</th>
                  <th className="py-2 text-center">G - E - P</th>
                  <th className="py-2 text-right">Factor Tiempo</th>
                  <th className="py-2 text-right">Puntaje</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {cuadroHonor.map((puesto) => (
                  <tr key={puesto.galponId} className="font-medium">
                    <td className="py-2 font-bold">{puesto.posicion}° Lugar</td>
                    <td className="py-2 font-black">{puesto.nombreGalpon}</td>
                    <td className="py-2">{puesto.nombreDuenio}</td>
                    <td className="py-2">{puesto.ciudad}</td>
                    <td className="py-2 text-center">
                      {puesto.peleasGanadas}-{puesto.peleasEmpatadas}-
                      {puesto.peleasPerdidas}
                    </td>
                    <td className="py-2 text-right font-mono font-bold">
                      {puesto.tiempoTotalVictoriaFormateado}
                    </td>
                    <td className="py-2 text-right font-black text-sm">
                      {puesto.puntosTotales} pts
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <p className="text-[10px] text-zinc-500 font-sans italic mt-2">
            * Criterio de desempate aplicado según reglamento oficial: Factor
            Tiempo (menor tiempo acumulado en victorias).
          </p>
        </div>

        {/* Premio Especial */}
        {peleaMasRapida && (
          <div className="mb-8 bg-zinc-50 border border-zinc-300 p-4 rounded-xl">
            <h2 className="text-xs font-sans font-black uppercase tracking-wider text-zinc-900 mb-1">
              II. PREMIO ESPECIAL A LA PELEA MÁS RÁPIDA
            </h2>
            <p className="text-xs font-sans text-zinc-700">
              Galardonado:{" "}
              <strong>{peleaMasRapida.nombreGalponGanadora}</strong> (
              {peleaMasRapida.nombreDuenio}) en la Pelea #
              {peleaMasRapida.numeroPelea} por victoria en un tiempo récord
              oficial de <strong>{peleaMasRapida.duracionFormateada}</strong> (
              {peleaMasRapida.duracionSegundos} segundos).
            </p>
          </div>
        )}

        {/* Historial Oficial de Combates */}
        <div className="mb-8">
          <h2 className="text-sm font-sans font-black uppercase tracking-widest bg-zinc-900 text-white px-3 py-1.5 rounded mb-3">
            III. HISTORIAL OFICIAL DE COMBATES DISPUTADOS
          </h2>
          <div className="overflow-x-auto print:overflow-visible">
            <table className="w-full min-w-[640px] print:min-w-0 text-left text-[11px] font-sans border-collapse">
              <thead>
                <tr className="border-b border-zinc-900 text-zinc-700 uppercase font-black text-[9px]">
                  <th className="py-1.5">#</th>
                  <th className="py-1.5">Esquina Roja</th>
                  <th className="py-1.5">Esquina Azul</th>
                  <th className="py-1.5 text-right">Dif. Peso</th>
                  <th className="py-1.5 text-center">Duración</th>
                  <th className="py-1.5 text-right">Fallo / Ganador</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-zinc-200">
                {historialPeleas.map((p) => {
                  const minutos = Math.floor(p.duracionSegundos / 60);
                  const seg = p.duracionSegundos % 60;
                  const tiempo = `${String(minutos).padStart(2, "0")}:${String(
                    seg
                  ).padStart(2, "0")}`;

                  return (
                    <tr key={p.id}>
                      <td className="py-1.5 font-bold">
                        Pelea {p.numeroPelea}
                      </td>
                      <td className="py-1.5">
                        {p.galloRojo?.galpon?.nombreGalpon} (
                        {p.galloRojo?.pesoGramos}g)
                      </td>
                      <td className="py-1.5">
                        {p.galloAzul?.galpon?.nombreGalpon} (
                        {p.galloAzul?.pesoGramos}g)
                      </td>
                      <td className="py-1.5 text-right font-mono">
                        {p.diferenciaPesoGramos.toFixed(1)}g
                      </td>
                      <td className="py-1.5 text-center font-mono font-bold">
                        {tiempo}
                      </td>
                      <td className="py-1.5 text-right font-bold">
                        {p.resultado === "VictoriaRoja"
                          ? "Ganó Esquina Roja"
                          : p.resultado === "VictoriaAzul"
                            ? "Ganó Esquina Azul"
                            : p.resultado === "Tablas"
                              ? "Tablas (Empate)"
                              : p.resultado}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>

        {/* Resumen Financiero Oficial */}
        <div className="mb-12 bg-zinc-50 border border-zinc-300 p-4 rounded-xl text-xs font-sans">
          <h2 className="text-xs font-black uppercase tracking-wider text-zinc-900 mb-2">
            IV. AUDITORÍA FINANCIERA CONSOLIDADA
          </h2>
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
            <div>
              <span className="text-[10px] text-zinc-500 uppercase block">
                Gallos Inscritos
              </span>
              <span className="font-bold">
                {liquidacion.totalGallosRegistrados} ejemplares
              </span>
            </div>
            <div>
              <span className="text-[10px] text-zinc-500 uppercase block">
                Total Inscripciones
              </span>
              <span className="font-bold">
                {formatearSoles(liquidacion.totalRecaudadoInscripcionesSoles)}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-zinc-500 uppercase block">
                Total Taquilla
              </span>
              <span className="font-bold">
                {formatearSoles(liquidacion.totalRecaudadoTaquillaSoles)}
              </span>
            </div>
            <div>
              <span className="text-[10px] text-zinc-500 uppercase block">
                Total Recaudado
              </span>
              <span className="font-black text-zinc-950">
                {formatearSoles(liquidacion.totalGeneralRecaudadoSoles)}
              </span>
            </div>
          </div>
        </div>

        {/* Líneas de Firma de Legalidad */}
        <div className="pt-8 border-t-2 border-zinc-900 mt-8">
          <div className="text-center text-xs font-sans text-zinc-600 mb-8 italic">
            Dando fe de la transparencia en el pesaje, cotejo inteligente,
            cronometraje en ruedo y resultados oficiales, firman:
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 print:grid-cols-2 gap-8 sm:gap-12 text-center font-sans">
            <div>
              <div className="border-b border-zinc-900 w-3/4 mx-auto mb-2 h-16" />
              <p className="text-xs font-black uppercase text-zinc-950">
                Juez Principal de Ruedo
              </p>
              <p className="text-[10px] text-zinc-600">Firma, Sello y DNI</p>
            </div>

            <div>
              <div className="border-b border-zinc-900 w-3/4 mx-auto mb-2 h-16" />
              <p className="text-xs font-black uppercase text-zinc-950">
                Presidente de Mesa / Organizador
              </p>
              <p className="text-[10px] text-zinc-600">Firma, Sello y DNI</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
