"use client";

import React from "react";
import Link from "next/link";
import {
  ElementoLeaderboard,
  EstadoEvento,
  PremioEspecial,
} from "@/types/gallera";
import type { EstadoConexionTorneo } from "@/servicios/useTorneoEnVivo";
import {
  formatearFechaLima,
  formatearHoraLima,
} from "@/servicios/utilidadesTorneo";
import { AvatarGalpon } from "@/componentes/comunes/AvatarGalpon";
import {
  IconoCorona,
  IconoFlechaDerecha,
  IconoFuego,
  IconoImprimir,
  IconoReloj,
  IconoTrofeo,
  IconoUbicacion,
} from "../comunes/Iconos";

interface PropiedadesCampeones {
  cuadroHonor: ElementoLeaderboard[];
  peleaMasRapida: PremioEspecial | null;
  nombreEvento?: string;
  fechaEvento?: string;
  estadoEvento?: EstadoEvento;
  estadoConexion?: EstadoConexionTorneo;
  ultimaActualizacion?: Date | null;
}

function TarjetaPodio({
  puesto,
  etiqueta,
  item,
  destacado = false,
}: {
  puesto: 1 | 2 | 3;
  etiqueta: string;
  item: ElementoLeaderboard;
  destacado?: boolean;
}) {
  return (
    <article
      className={`rol-panel flex flex-col items-center justify-between gap-3 text-center ${
        destacado ? "border-[var(--rol-acento)] ring-1 ring-[var(--rol-acento)]/50" : ""
      }`}
    >
      <div className="flex w-full items-center justify-between gap-2">
        <span
          className={`rol-badge ${destacado ? "rol-badge-alerta" : ""}`}
        >
          {destacado && <IconoCorona className="h-3.5 w-3.5" />}
          {etiqueta}
        </span>
        {item.empateTecnico && (
          <span className="rol-badge rol-badge-alerta">Empate técnico</span>
        )}
      </div>

      <AvatarGalpon
        fotoUrl={item.fotoUrl}
        nombreGalpon={item.nombreGalpon}
        claseContenedor={`${
          destacado ? "h-24 w-24" : "h-20 w-20"
        } rounded-2xl border-2 ${
          destacado
            ? "border-[var(--rol-acento)]"
            : "border-[var(--rol-borde-fuerte)]"
        } bg-[var(--rol-superficie)]`}
        claseTextoFallback={destacado ? "text-3xl font-black" : "text-2xl font-bold"}
      />

      <div className="space-y-1">
        <span className="block text-[11px] font-bold uppercase tracking-wider opacity-70">
          Puesto #{item.posicion} ({puesto}° en podio)
        </span>
        <h3 className="m-0 text-lg font-extrabold">{item.nombreGalpon}</h3>
        <p className="m-0 text-xs font-semibold opacity-80">
          {item.nombreDuenio}
        </p>
        <p className="m-0 inline-flex items-center justify-center gap-1 text-[11px] opacity-70">
          <IconoUbicacion className="h-3 w-3" />
          {item.ciudad}, {item.pais}
        </p>
      </div>

      <div className="grid w-full grid-cols-2 gap-2 border-t border-[var(--rol-borde-sutil)] pt-3 text-xs">
        <div className="rounded-xl border border-[var(--rol-borde)] bg-[var(--rol-superficie)] p-2">
          <span className="block text-[10px] uppercase opacity-70">Puntaje</span>
          <strong className="font-mono text-base font-black text-[var(--rol-acento)]">
            {item.puntosTotales} pts
          </strong>
        </div>
        <div className="rounded-xl border border-[var(--rol-borde)] bg-[var(--rol-superficie)] p-2">
          <span className="block text-[10px] uppercase opacity-70">
            Factor Tiempo
          </span>
          <strong className="font-mono text-sm font-bold">
            {item.peleasGanadas > 0
              ? item.tiempoTotalVictoriaFormateado
              : "Sin vict."}
          </strong>
        </div>
      </div>

      <p className="m-0 text-[11px] opacity-75">
        {item.peleasDisputadas} peleas · {item.peleasGanadas}G /{" "}
        {item.peleasEmpatadas}E / {item.peleasPerdidas}P
      </p>
    </article>
  );
}

export function CampeonesYPremios({
  cuadroHonor,
  peleaMasRapida,
  nombreEvento,
  fechaEvento,
  estadoEvento,
  estadoConexion = "enVivo",
  ultimaActualizacion = null,
}: PropiedadesCampeones) {
  const esFinalizado = estadoEvento === "Finalizado";

  const galponesConMerito = cuadroHonor.filter(
    (item) => item.peleasDisputadas > 0 || item.puntosTotales > 0
  );
  const primero = galponesConMerito[0] ?? null;
  const segundo = galponesConMerito[1] ?? null;
  const tercero = galponesConMerito[2] ?? null;

  return (
    <div id="cuadro-honor-imprimible" className="rol-emparejamientos">
      {/* Encabezado */}
      <header className="rol-cabecera">
        <div className="rol-cabecera-info">
          <div className="rol-cabecera-etiquetas">
            <span
              className={`rol-chip ${
                esFinalizado ? "rol-chip-en-vivo" : "rol-chip-respaldo"
              }`}
            >
              <IconoTrofeo className="h-3.5 w-3.5" />
              {esFinalizado
                ? "Cuadro de Honor Oficial"
                : "Podio Provisional del Torneo"}
            </span>
            <span
              className={`rol-chip rol-no-imprimir ${
                estadoConexion === "enVivo"
                  ? "rol-chip-en-vivo"
                  : "rol-chip-respaldo"
              }`}
            >
              <span className="rol-punto-pulso" aria-hidden="true" />
              {estadoConexion === "enVivo" ? "En vivo" : "Respaldo"}
            </span>
            {fechaEvento && (
              <span className="text-xs opacity-75">
                Fecha: {formatearFechaLima(fechaEvento)}
              </span>
            )}
            {ultimaActualizacion && (
              <span className="rol-no-imprimir text-xs opacity-75">
                Actualizado: {formatearHoraLima(ultimaActualizacion)}
              </span>
            )}
          </div>
          <h1 className="rol-titulo">Campeones y Premios Especiales</h1>
          <p className="rol-subtitulo">
            {nombreEvento ? `${nombreEvento} · ` : ""}
            Podio oficial del campeonato y reconocimiento cronometrado a la
            victoria más rápida.
          </p>
        </div>

        <div className="rol-cabecera-acciones rol-no-imprimir">
          <Link href="/ranking" className="rol-btn rol-btn-secundario">
            <span>Tabla de posiciones</span>
            <IconoFlechaDerecha className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="rol-btn rol-btn-primario"
          >
            <IconoImprimir className="h-4 w-4" />
            <span>Imprimir Cuadro de Honor</span>
          </button>
        </div>
      </header>

      {!esFinalizado && (
        <div role="status" className="rol-alerta rol-alerta-aviso">
          <span>
            Este torneo continúa abierto o en progreso. Los puestos mostrados
            son <strong>provisionales</strong> hasta el cierre oficial.
          </span>
        </div>
      )}

      {/* Podio principal */}
      {galponesConMerito.length === 0 ? (
        <div className="rol-vacio">
          <IconoTrofeo className="h-12 w-12 opacity-40" />
          <p className="m-0 text-base font-bold">
            Aún no hay combates oficiales resueltos para definir campeones.
          </p>
          <p className="m-0 text-xs opacity-75">
            El podio se completará automáticamente conforme se dictaminen las
            peleas del campeonato oficial.
          </p>
          <Link
            href="/cotejo"
            className="rol-btn rol-btn-primario rol-btn-sm rol-no-imprimir"
          >
            Ir a Emparejamientos y pactos
          </Link>
        </div>
      ) : (
        <section
          aria-label="Podio del torneo"
          className="grid grid-cols-1 gap-4 md:grid-cols-3 md:items-end"
        >
          <div className="order-2 md:order-1">
            {segundo ? (
              <TarjetaPodio
                puesto={2}
                etiqueta={esFinalizado ? "Subcampeón" : "2° Provisional"}
                item={segundo}
              />
            ) : (
              <div className="rol-vacio text-xs">
                Sin 2° puesto definido aún.
              </div>
            )}
          </div>

          <div className="order-1 md:order-2">
            {primero && (
              <TarjetaPodio
                puesto={1}
                etiqueta={esFinalizado ? "Campeón Oficial" : "Líder Actual"}
                item={primero}
                destacado
              />
            )}
          </div>

          <div className="order-3">
            {tercero ? (
              <TarjetaPodio
                puesto={3}
                etiqueta={esFinalizado ? "Tercer Puesto" : "3° Provisional"}
                item={tercero}
              />
            ) : (
              <div className="rol-vacio text-xs">
                Sin 3° puesto definido aún.
              </div>
            )}
          </div>
        </section>
      )}

      {/* Premio especial: Pelea más rápida */}
      <section className="rol-panel">
        <div className="rol-panel-cabecera">
          <div className="flex items-center gap-2.5">
            <IconoFuego className="h-5 w-5 text-[var(--rol-acento)]" />
            <div>
              <h2 className="rol-panel-titulo">
                {peleaMasRapida?.titulo || "Premio Especial: Pelea Más Rápida"}
              </h2>
              <p className="m-0 mt-0.5 text-xs opacity-75">
                {peleaMasRapida?.descripcion ||
                  "Reconocimiento de honor a la victoria cronometrada en el menor tiempo del campeonato oficial."}
              </p>
            </div>
          </div>

          {peleaMasRapida && (
            <span className="rol-badge rol-badge-alerta">
              <IconoReloj className="h-3.5 w-3.5" />
              Tiempo récord: {peleaMasRapida.duracionFormateada}
            </span>
          )}
        </div>

        {peleaMasRapida ? (
          <div className="flex flex-col gap-4 rounded-xl border border-[var(--rol-borde)] bg-[var(--rol-superficie)] p-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-3.5">
              <AvatarGalpon
                fotoUrl={peleaMasRapida.fotoUrl}
                nombreGalpon={peleaMasRapida.nombreGalponGanadora}
                claseContenedor="h-14 w-14 rounded-2xl border border-[var(--rol-acento)] bg-[var(--rol-panel)]"
                claseTextoFallback="text-lg font-black"
              />
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rol-badge">
                    Pelea #{peleaMasRapida.numeroPelea}
                  </span>
                  <span className="rol-badge rol-badge-exito">
                    {peleaMasRapida.motivoFinEtiqueta ||
                      peleaMasRapida.motivoFin}
                  </span>
                </div>
                <h3 className="m-0 mt-1.5 text-lg font-extrabold">
                  {peleaMasRapida.nombreGalponGanadora}
                </h3>
                <p className="m-0 text-xs opacity-80">
                  Representante: {peleaMasRapida.nombreDuenio}
                </p>
              </div>
            </div>

            <div className="text-left sm:text-right">
              <span className="block text-[10px] font-bold uppercase tracking-wider opacity-70">
                Duración oficial
              </span>
              <strong className="font-mono text-3xl font-black text-[var(--rol-acento)]">
                {peleaMasRapida.duracionFormateada}
              </strong>
            </div>
          </div>
        ) : (
          <div className="rol-vacio">
            <IconoReloj className="h-8 w-8 opacity-45" />
            <p className="m-0 text-sm font-semibold">
              Sin mención asignada todavía.
            </p>
            <p className="m-0 text-xs opacity-75">
              Aplica únicamente a victorias oficiales cronometradas por nocaut
              o abandono con duración mayor a cero segundos.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
