"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useEvento } from "@/contexto/EventoContexto";
import { PeleaCombate } from "@/types/gallera";
import type { EstadoConexionTorneo } from "@/servicios/useTorneoEnVivo";
import {
  ETIQUETAS_ESTADO_PELEA,
  ETIQUETAS_MOTIVO_FIN,
  ETIQUETAS_RESULTADO_PELEA,
  ETIQUETAS_TIPO_PELEA,
  formatearDuracion,
  formatearSoles,
  obtenerGanadorVisual,
} from "@/servicios/utilidadesTorneo";
import { AvatarGalpon } from "@/componentes/comunes/AvatarGalpon";
import {
  IconoFlechaDerecha,
  IconoFlechaIzquierda,
  IconoFuego,
  IconoMinPantalla,
  IconoPantalla,
  IconoTv,
  IconoUbicacion,
} from "../comunes/Iconos";

interface PropiedadesTaleOfTheTape {
  pelea: PeleaCombate | null;
  todasLasPeleas: PeleaCombate[];
  nombreEvento?: string;
  estadoConexion?: EstadoConexionTorneo;
  alCambiarPelea: (pelea: PeleaCombate) => void;
  alAlternarPantallaCompleta?: () => void;
}

export function TaleOfTheTape({
  pelea,
  todasLasPeleas,
  nombreEvento,
  estadoConexion = "enVivo",
  alCambiarPelea,
  alAlternarPantallaCompleta,
}: PropiedadesTaleOfTheTape) {
  const [modoProyeccion, setModoProyeccion] = useState(false);
  const { eventoActual } = useEvento();
  const rutaPantallaTv = eventoActual?.codigoPublico
    ? `/tv/${eventoActual.codigoPublico}`
    : "/tv";

  const peleasOrdenadas = useMemo(
    () =>
      todasLasPeleas
        .slice()
        .sort((a, b) => a.numeroPelea - b.numeroPelea || a.id - b.id),
    [todasLasPeleas]
  );

  const indiceActual = useMemo(() => {
    if (!pelea) return -1;
    return peleasOrdenadas.findIndex((p) => p.id === pelea.id);
  }, [peleasOrdenadas, pelea]);

  const peleaAnterior =
    indiceActual > 0 ? peleasOrdenadas[indiceActual - 1] : null;
  const peleaSiguiente =
    indiceActual >= 0 && indiceActual < peleasOrdenadas.length - 1
      ? peleasOrdenadas[indiceActual + 1]
      : null;

  useEffect(() => {
    const manejarTecla = (evento: KeyboardEvent) => {
      const etiquetaActiva = document.activeElement?.tagName;
      if (
        etiquetaActiva === "INPUT" ||
        etiquetaActiva === "SELECT" ||
        etiquetaActiva === "TEXTAREA"
      ) {
        return;
      }

      if (evento.key === "Escape" && modoProyeccion) {
        setModoProyeccion(false);
        return;
      }
      if (evento.key === "ArrowLeft" && peleaAnterior) {
        alCambiarPelea(peleaAnterior);
        return;
      }
      if (evento.key === "ArrowRight" && peleaSiguiente) {
        alCambiarPelea(peleaSiguiente);
        return;
      }
      if (evento.key.toLowerCase() === "f") {
        setModoProyeccion((actual) => !actual);
      }
    };

    document.addEventListener("keydown", manejarTecla);
    return () => document.removeEventListener("keydown", manejarTecla);
  }, [modoProyeccion, peleaAnterior, peleaSiguiente, alCambiarPelea]);

  const alternarProyeccion = () => {
    if (modoProyeccion) {
      setModoProyeccion(false);
      if (document.fullscreenElement) {
        void document.exitFullscreen().catch(() => {});
      }
      return;
    }
    setModoProyeccion(true);
    if (alAlternarPantallaCompleta) {
      alAlternarPantallaCompleta();
    } else if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => {});
    }
  };

  if (!pelea) {
    return (
      <div className="rol-emparejamientos">
        <div className="rol-vacio">
          <IconoFuego className="h-12 w-12 opacity-40" />
          <p className="m-0 text-base font-bold">
            No hay peleas programadas para presentar.
          </p>
          <p className="m-0 text-xs opacity-75">
            Genera el cotejo o registra un pacto para proyectar la comparativa
            cara a cara.
          </p>
          <Link href="/cotejo" className="rol-btn rol-btn-primario rol-btn-sm">
            Ir a Emparejamientos y pactos
          </Link>
        </div>
      </div>
    );
  }

  const rojo = pelea.galloRojo;
  const azul = pelea.galloAzul;
  const galponRoja = rojo?.galpon;
  const galponAzul = azul?.galpon;
  const esLibre = pelea.tipoPelea === "PactadaLibre";
  const ganador = obtenerGanadorVisual(pelea);

  return (
    <div
      className={`rol-emparejamientos ${
        modoProyeccion ? "rol-proyeccion" : ""
      }`}
    >
      {/* Cabecera de control */}
      <header className="rol-cabecera">
        <div className="rol-cabecera-info">
          <div className="rol-cabecera-etiquetas">
            <span className="rol-chip">Presentación Cara a Cara</span>
            <span
              className={`rol-chip ${
                estadoConexion === "enVivo"
                  ? "rol-chip-en-vivo"
                  : "rol-chip-respaldo"
              }`}
            >
              <span className="rol-punto-pulso" aria-hidden="true" />
              {estadoConexion === "enVivo" ? "En vivo" : "Respaldo"}
            </span>
            <span
              className={`rol-badge ${esLibre ? "rol-badge-libre" : ""}`}
            >
              {esLibre
                ? ETIQUETAS_TIPO_PELEA.PactadaLibre
                : ETIQUETAS_TIPO_PELEA.TorneoOficial}
            </span>
            <span className="rol-badge rol-badge-alerta">
              {ETIQUETAS_ESTADO_PELEA[pelea.estado]}
            </span>
          </div>

          <h1 className="rol-titulo">
            Pelea #{pelea.numeroPelea} · Comparativa Oficial
          </h1>
          <p className="rol-subtitulo">
            {nombreEvento ? `${nombreEvento} · ` : ""}
            Atajos: flechas izquierda y derecha para cambiar de combate, tecla F
            para proyectar.
          </p>
        </div>

        <div className="rol-cabecera-acciones">
          <button
            type="button"
            onClick={() => peleaAnterior && alCambiarPelea(peleaAnterior)}
            disabled={!peleaAnterior}
            aria-label="Combate anterior"
            className="rol-btn rol-btn-secundario"
          >
            <IconoFlechaIzquierda className="h-4 w-4" />
            <span>Anterior</span>
          </button>

          <select
            aria-label="Seleccionar pelea para presentar"
            value={pelea.id}
            onChange={(e) => {
              const seleccionada = peleasOrdenadas.find(
                (p) => p.id === Number(e.target.value)
              );
              if (seleccionada) alCambiarPelea(seleccionada);
            }}
            style={{ maxWidth: "220px" }}
            className="rol-select rol-select-compacto"
          >
            {peleasOrdenadas.map((p) => (
              <option key={p.id} value={p.id}>
                #{p.numeroPelea} · {p.galloRojo?.galpon?.nombreGalpon || "Roja"} vs{" "}
                {p.galloAzul?.galpon?.nombreGalpon || "Azul"} (
                {ETIQUETAS_ESTADO_PELEA[p.estado]})
              </option>
            ))}
          </select>

          <button
            type="button"
            onClick={() => peleaSiguiente && alCambiarPelea(peleaSiguiente)}
            disabled={!peleaSiguiente}
            aria-label="Combate siguiente"
            className="rol-btn rol-btn-secundario"
          >
            <span>Siguiente</span>
            <IconoFlechaDerecha className="h-4 w-4" />
          </button>

          {!modoProyeccion && (
            <Link
              href={rutaPantallaTv}
              target="_blank"
              rel="noopener noreferrer"
              className="rol-btn rol-btn-secundario"
            >
              <IconoTv className="h-4 w-4" />
              <span>Pantalla TV</span>
            </Link>
          )}

          <button
            type="button"
            onClick={alternarProyeccion}
            className="rol-btn rol-btn-primario"
          >
            {modoProyeccion ? (
              <IconoMinPantalla className="h-4 w-4" />
            ) : (
              <IconoPantalla className="h-4 w-4" />
            )}
            <span>{modoProyeccion ? "Salir de proyección" : "Proyectar"}</span>
          </button>
        </div>
      </header>

      {/* Banner de resultado si la pelea ya finalizó o está en ruedo */}
      {(pelea.estado === "EnRuedo" ||
        pelea.estado === "Pausada" ||
        pelea.resultado !== "Pendiente" ||
        (pelea.montoApuestaPactadaSoles !== undefined &&
          pelea.montoApuestaPactadaSoles > 0)) && (
        <div className="rol-alerta rol-alerta-aviso">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-bold">
              {pelea.estado === "EnRuedo"
                ? "Combate en ruedo actualmente"
                : pelea.estado === "Pausada"
                  ? "Combate en pausa"
                  : pelea.resultado !== "Pendiente"
                    ? `Dictamen oficial: ${
                        ETIQUETAS_RESULTADO_PELEA[pelea.resultado]
                      }`
                    : "Combate pactado"}
            </span>
            {pelea.motivoFin !== "Pendiente" && (
              <span className="text-xs opacity-90">
                · {ETIQUETAS_MOTIVO_FIN[pelea.motivoFin]}
              </span>
            )}
            {pelea.duracionSegundos > 0 && (
              <span className="font-mono text-xs font-bold">
                · {formatearDuracion(pelea.duracionSegundos)}
              </span>
            )}
          </div>
          {pelea.montoApuestaPactadaSoles !== undefined &&
            pelea.montoApuestaPactadaSoles > 0 && (
              <span className="rol-badge rol-badge-alerta">
                Apuesta pactada:{" "}
                {formatearSoles(pelea.montoApuestaPactadaSoles)}
              </span>
            )}
        </div>
      )}

      {/* Enfrentamiento Cara a Cara */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-11 lg:items-stretch">
        {/* Esquina Roja */}
        <article
          className={`rol-esquina-roja flex flex-col items-center justify-between gap-4 p-5 text-center lg:col-span-4 ${
            ganador === "roja" ? "ring-2 ring-[var(--rol-acento)]" : ""
          }`}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="rol-badge rol-badge-roja">Esquina Roja</span>
            <span className="font-mono text-xs font-bold opacity-85">
              Jaula #{rojo?.casillaJaula || "-"}
            </span>
          </div>

          <AvatarGalpon
            fotoUrl={galponRoja?.fotoUrl}
            nombreGalpon={galponRoja?.nombreGalpon}
            inicialAlternativa="R"
            claseContenedor="h-28 w-28 sm:h-32 sm:w-32 rounded-2xl border-2 border-[var(--rol-roja-acento)] bg-[var(--rol-superficie)] text-[var(--rol-roja-texto)] shadow-lg"
            claseTextoFallback="text-4xl font-black"
          />

          <div className="space-y-1">
            {ganador === "roja" && (
              <span className="rol-badge rol-badge-alerta mb-1">
                Vencedor oficial
              </span>
            )}
            <h2 className="m-0 text-xl font-black sm:text-2xl">
              {galponRoja?.nombreGalpon || `Gallo #${pelea.galloRojoId}`}
            </h2>
            <p className="m-0 text-sm font-semibold opacity-85">
              {galponRoja?.nombreDuenio || "Titular registrado"}
            </p>
            <p className="m-0 flex items-center justify-center gap-1.5 text-xs opacity-75">
              <IconoUbicacion className="h-3.5 w-3.5" />
              <span>
                {galponRoja?.ciudad || "Lima"}, {galponRoja?.pais || "Perú"}
              </span>
            </p>
          </div>

          <div className="w-full rounded-xl border border-[var(--rol-roja-borde)]/60 bg-[var(--rol-superficie)] p-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider opacity-70">
              Peso oficial de balanza
            </span>
            <strong className="font-mono text-2xl font-black text-[var(--rol-roja-texto)]">
              {rojo?.pesoGramos ?? "-"} g
            </strong>
          </div>
        </article>

        {/* Centro: Tabla comparativa móvil-segura */}
        <section
          className="rol-panel flex flex-col justify-between gap-4 lg:col-span-3"
          aria-label="Comparativa técnica de ejemplares"
        >
          <div className="text-center">
            <span className="rol-badge">VS · Frente a frente</span>
            <p className="m-0 mt-2 text-xs font-bold uppercase tracking-wider opacity-70">
              Diferencia de peso
            </p>
            <strong className="font-mono text-2xl font-black text-[var(--rol-acento)]">
              ±{pelea.diferenciaPesoGramos} g
            </strong>
          </div>

          <div className="space-y-2">
            {[
              {
                etiqueta: "Anillo",
                rojoValor: `#${rojo?.numeroAnillo || "-"}`,
                azulValor: `#${azul?.numeroAnillo || "-"}`,
              },
              {
                etiqueta: "Jaula",
                rojoValor: `#${rojo?.casillaJaula || "-"}`,
                azulValor: `#${azul?.casillaJaula || "-"}`,
              },
              {
                etiqueta: "Pluma",
                rojoValor: rojo?.colorPluma || "-",
                azulValor: azul?.colorPluma || "-",
              },
              {
                etiqueta: "Arma",
                rojoValor: rojo?.tipoArma || "-",
                azulValor: azul?.tipoArma || "-",
              },
            ].map((fila) => (
              <div
                key={fila.etiqueta}
                className="rol-grilla-fija-3 rounded-xl border border-[var(--rol-borde)] bg-[var(--rol-superficie)] px-3 py-2 text-xs"
              >
                <span className="truncate font-bold text-[var(--rol-roja-texto)]">
                  {fila.rojoValor}
                </span>
                <span className="px-1 text-center text-[10px] font-extrabold uppercase tracking-wider opacity-65">
                  {fila.etiqueta}
                </span>
                <span className="truncate text-right font-bold text-[var(--rol-azul-texto)]">
                  {fila.azulValor}
                </span>
              </div>
            ))}
          </div>

          {pelea.motivoPactoLibre && (
            <p className="m-0 rounded-xl border border-[var(--rol-libre-borde)] bg-[var(--rol-libre-fondo)] p-2.5 text-center text-xs text-[var(--rol-libre-texto)]">
              {pelea.motivoPactoLibre}
            </p>
          )}
        </section>

        {/* Esquina Azul */}
        <article
          className={`rol-esquina-azul flex flex-col items-center justify-between gap-4 p-5 text-center lg:col-span-4 ${
            ganador === "azul" ? "ring-2 ring-[var(--rol-acento)]" : ""
          }`}
        >
          <div className="flex w-full items-center justify-between gap-2">
            <span className="rol-badge rol-badge-azul">Esquina Azul</span>
            <span className="font-mono text-xs font-bold opacity-85">
              Jaula #{azul?.casillaJaula || "-"}
            </span>
          </div>

          <AvatarGalpon
            fotoUrl={galponAzul?.fotoUrl}
            nombreGalpon={galponAzul?.nombreGalpon}
            inicialAlternativa="A"
            claseContenedor="h-28 w-28 sm:h-32 sm:w-32 rounded-2xl border-2 border-[var(--rol-azul-acento)] bg-[var(--rol-superficie)] text-[var(--rol-azul-texto)] shadow-lg"
            claseTextoFallback="text-4xl font-black"
          />

          <div className="space-y-1">
            {ganador === "azul" && (
              <span className="rol-badge rol-badge-alerta mb-1">
                Vencedor oficial
              </span>
            )}
            <h2 className="m-0 text-xl font-black sm:text-2xl">
              {galponAzul?.nombreGalpon || `Gallo #${pelea.galloAzulId}`}
            </h2>
            <p className="m-0 text-sm font-semibold opacity-85">
              {galponAzul?.nombreDuenio || "Titular registrado"}
            </p>
            <p className="m-0 flex items-center justify-center gap-1.5 text-xs opacity-75">
              <IconoUbicacion className="h-3.5 w-3.5" />
              <span>
                {galponAzul?.ciudad || "Lima"}, {galponAzul?.pais || "Perú"}
              </span>
            </p>
          </div>

          <div className="w-full rounded-xl border border-[var(--rol-azul-borde)]/60 bg-[var(--rol-superficie)] p-3">
            <span className="block text-[10px] font-bold uppercase tracking-wider opacity-70">
              Peso oficial de balanza
            </span>
            <strong className="font-mono text-2xl font-black text-[var(--rol-azul-texto)]">
              {azul?.pesoGramos ?? "-"} g
            </strong>
          </div>
        </article>
      </div>
    </div>
  );
}
