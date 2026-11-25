"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ElementoLeaderboard } from "@/types/gallera";
import type { EstadoConexionTorneo } from "@/servicios/useTorneoEnVivo";
import {
  formatearHoraLima,
  normalizarTextoBusqueda,
} from "@/servicios/utilidadesTorneo";
import { AvatarGalpon } from "@/componentes/comunes/AvatarGalpon";
import {
  IconoBuscar,
  IconoCorona,
  IconoFlechaDerecha,
  IconoMinPantalla,
  IconoPantalla,
  IconoReloj,
  IconoRotar,
  IconoTrofeo,
  IconoUbicacion,
} from "../comunes/Iconos";

interface PropiedadesLeaderboard {
  leaderboard: ElementoLeaderboard[];
  nombreEvento?: string;
  estadoConexion?: EstadoConexionTorneo;
  ultimaActualizacion?: Date | null;
  alActualizar?: () => Promise<void>;
  alAlternarPantallaCompleta?: () => void;
  esModoPantallaCompleta?: boolean;
}

export function LeaderboardEnVivo({
  leaderboard,
  nombreEvento,
  estadoConexion = "enVivo",
  ultimaActualizacion = null,
  alActualizar,
  alAlternarPantallaCompleta,
  esModoPantallaCompleta = false,
}: PropiedadesLeaderboard) {
  const [busqueda, setBusqueda] = useState("");
  const [modoProyeccionLocal, setModoProyeccionLocal] = useState(false);
  const [actualizando, setActualizando] = useState(false);

  const enProyeccion = esModoPantallaCompleta || modoProyeccionLocal;
  const lider = leaderboard[0] ?? null;

  useEffect(() => {
    const manejarTecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && modoProyeccionLocal) {
        setModoProyeccionLocal(false);
      }
    };
    document.addEventListener("keydown", manejarTecla);
    return () => document.removeEventListener("keydown", manejarTecla);
  }, [modoProyeccionLocal]);

  const filasFiltradas = useMemo(() => {
    const termino = normalizarTextoBusqueda(busqueda);
    if (!termino) return leaderboard;
    return leaderboard.filter((item) => {
      const texto = normalizarTextoBusqueda(
        `${item.nombreGalpon} ${item.nombreDuenio} ${item.ciudad} ${item.pais}`
      );
      return texto.includes(termino);
    });
  }, [leaderboard, busqueda]);

  const metricas = useMemo(() => {
    let victorias = 0;
    let empatesTecnicos = 0;
    for (const fila of leaderboard) {
      victorias += fila.peleasGanadas;
      if (fila.empateTecnico) empatesTecnicos += 1;
    }
    return {
      totalGalpones: leaderboard.length,
      victorias,
      empatesTecnicos,
    };
  }, [leaderboard]);

  const alternarProyeccion = () => {
    const siguiente = !enProyeccion;
    setModoProyeccionLocal(siguiente);
    if (alAlternarPantallaCompleta) {
      alAlternarPantallaCompleta();
    } else if (siguiente && !document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => {});
    } else if (!siguiente && document.fullscreenElement) {
      void document.exitFullscreen().catch(() => {});
    }
  };

  const ejecutarRefresco = async () => {
    if (!alActualizar || actualizando) return;
    setActualizando(true);
    try {
      await alActualizar();
    } finally {
      setActualizando(false);
    }
  };

  return (
    <div
      className={`rol-emparejamientos ${enProyeccion ? "rol-proyeccion" : ""}`}
    >
      {/* Cabecera */}
      <header className="rol-cabecera">
        <div className="rol-cabecera-info">
          <div className="rol-cabecera-etiquetas">
            <span className="rol-chip">
              <IconoTrofeo className="h-3.5 w-3.5" />
              Clasificación oficial en vivo
            </span>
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
            {ultimaActualizacion && (
              <span className="text-xs opacity-75">
                Actualizado: {formatearHoraLima(ultimaActualizacion)}
              </span>
            )}
          </div>
          <h1 className="rol-titulo">Posiciones del Torneo</h1>
          <p className="rol-subtitulo">
            {nombreEvento ? `${nombreEvento} · ` : ""}
            Desempate oficial por <strong>Factor Tiempo</strong> acumulado en
            victorias del campeonato.
          </p>
        </div>

        <div className="rol-cabecera-acciones">
          {alActualizar && (
            <button
              type="button"
              onClick={ejecutarRefresco}
              disabled={actualizando}
              className="rol-btn rol-btn-secundario"
            >
              <IconoRotar
                className={`h-4 w-4 ${actualizando ? "animate-spin" : ""}`}
              />
              <span>{actualizando ? "Actualizando..." : "Actualizar"}</span>
            </button>
          )}
          <Link href="/campeones" className="rol-btn rol-btn-secundario">
            <span>Cuadro de Honor</span>
            <IconoFlechaDerecha className="h-4 w-4" />
          </Link>
          <button
            type="button"
            onClick={alternarProyeccion}
            className="rol-btn rol-btn-primario"
          >
            {enProyeccion ? (
              <IconoMinPantalla className="h-4 w-4" />
            ) : (
              <IconoPantalla className="h-4 w-4" />
            )}
            <span>{enProyeccion ? "Salir de proyección" : "Proyectar"}</span>
          </button>
        </div>
      </header>

      {/* KPIs */}
      <section className="rol-kpi-grid" aria-label="Indicadores de posiciones">
        <article className="rol-kpi">
          <span className="rol-kpi-etiqueta">Galpones participantes</span>
          <strong className="rol-kpi-valor">{metricas.totalGalpones}</strong>
          <span className="rol-kpi-detalle">Registradas en el torneo</span>
        </article>
        <article className="rol-kpi">
          <span className="rol-kpi-etiqueta">Puntero actual</span>
          <strong className="rol-kpi-valor truncate text-lg sm:text-xl">
            {lider && lider.puntosTotales > 0 ? lider.nombreGalpon : "Sin definir"}
          </strong>
          <span className="rol-kpi-detalle">
            {lider && lider.puntosTotales > 0
              ? `${lider.puntosTotales} pts · ${lider.tiempoTotalVictoriaFormateado}`
              : "En espera de combates oficiales"}
          </span>
        </article>
        <article className="rol-kpi">
          <span className="rol-kpi-etiqueta">Victorias oficiales</span>
          <strong className="rol-kpi-valor">{metricas.victorias}</strong>
          <span className="rol-kpi-detalle">Incluye fallos reglamentarios</span>
        </article>
        <article className="rol-kpi">
          <span className="rol-kpi-etiqueta">Empates técnicos</span>
          <strong className="rol-kpi-valor">{metricas.empatesTecnicos}</strong>
          <span className="rol-kpi-detalle">
            Igualdad en puntos y cronómetro
          </span>
        </article>
      </section>

      {/* Criterio transparente + Búsqueda */}
      <div className="rol-panel flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <p className="m-0 text-xs opacity-80">
          <strong>Orden oficial:</strong> 1° Puntos totales · 2° Victorias
          ganadas · 3° Menor tiempo acumulado en victorias (solo con al menos 1
          triunfo) · 4° Empate técnico.
        </p>
        <div className="relative w-full sm:w-64">
          <IconoBuscar className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 opacity-55" />
          <input
            type="search"
            value={busqueda}
            onChange={(e) => setBusqueda(e.target.value)}
            placeholder="Filtrar galpon, dueño o ciudad..."
            aria-label="Filtrar tabla de posiciones"
            className="rol-input rol-input-con-icono"
          />
        </div>
      </div>

      {/* Destacado del puntero */}
      {lider && lider.puntosTotales > 0 && (
        <section className="rol-panel border-[var(--rol-acento)]">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-4">
              <div className="relative">
                <AvatarGalpon
                  fotoUrl={lider.fotoUrl}
                  nombreGalpon={lider.nombreGalpon}
                  claseContenedor="h-16 w-16 rounded-2xl border-2 border-[var(--rol-acento)] bg-[var(--rol-superficie)]"
                  claseTextoFallback="text-xl font-black"
                />
                <span className="absolute -bottom-1 -right-1 flex h-6 w-6 items-center justify-center rounded-full bg-[var(--rol-acento)] text-black shadow">
                  <IconoCorona className="h-3.5 w-3.5" />
                </span>
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rol-badge rol-badge-alerta">
                    1° Puesto Provisional
                  </span>
                  {lider.empateTecnico && (
                    <span className="rol-badge">Empate técnico en cima</span>
                  )}
                </div>
                <h2 className="m-0 mt-1 text-xl font-extrabold">
                  {lider.nombreGalpon}
                </h2>
                <p className="m-0 flex flex-wrap items-center gap-2 text-xs opacity-80">
                  <span>{lider.nombreDuenio}</span>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1">
                    <IconoUbicacion className="h-3.5 w-3.5" />
                    {lider.ciudad}, {lider.pais}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-4 border-t border-[var(--rol-borde-sutil)] pt-3 sm:border-t-0 sm:pt-0">
              <div className="text-left sm:text-right">
                <span className="block text-[10px] font-bold uppercase tracking-wider opacity-70">
                  Factor Tiempo
                </span>
                <strong className="font-mono text-xl font-extrabold">
                  {lider.peleasGanadas > 0
                    ? lider.tiempoTotalVictoriaFormateado
                    : "Sin victorias"}
                </strong>
              </div>
              <div className="text-left sm:text-right">
                <span className="block text-[10px] font-bold uppercase tracking-wider opacity-70">
                  Puntaje
                </span>
                <strong className="text-3xl font-black text-[var(--rol-acento)]">
                  {lider.puntosTotales} pts
                </strong>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Tabla general */}
      {filasFiltradas.length === 0 ? (
        <div className="rol-vacio">
          <IconoTrofeo className="h-10 w-10 opacity-45" />
          <p className="m-0 text-sm font-bold">
            {leaderboard.length === 0
              ? "Aún no hay galpones registrados en la clasificación."
              : "Ningún galpón coincide con el filtro ingresado."}
          </p>
        </div>
      ) : (
        <div className="rol-tabla-contenedor">
          <table className="rol-tabla">
            <thead>
              <tr>
                <th>Pos.</th>
                <th>Galpón y propietario</th>
                <th className="hidden md:table-cell">Procedencia</th>
                <th className="text-center">PJ</th>
                <th className="text-center">PG</th>
                <th className="text-center">PE</th>
                <th className="text-center">PP</th>
                <th className="text-right">
                  <span className="inline-flex items-center gap-1">
                    <IconoReloj className="h-3.5 w-3.5" />
                    Tiempo Vict.
                  </span>
                </th>
                <th className="text-right">Puntos</th>
              </tr>
            </thead>
            <tbody>
              {filasFiltradas.map((item) => (
                <tr key={item.galponId}>
                  <td>
                    <div className="flex items-center gap-1.5">
                      <span
                        className={`inline-flex h-7 w-7 items-center justify-center rounded-full text-xs font-extrabold ${
                          item.posicion === 1 && item.puntosTotales > 0
                            ? "bg-[var(--rol-acento)] text-black"
                            : "border border-[var(--rol-borde)] bg-[var(--rol-panel)]"
                        }`}
                      >
                        {item.posicion}
                      </span>
                      {item.empateTecnico && (
                        <span
                          title="Posición compartida en empate técnico"
                          className="rol-badge rol-badge-alerta"
                        >
                          Empate
                        </span>
                      )}
                    </div>
                  </td>
                  <td>
                    <div className="flex items-center gap-3">
                      <AvatarGalpon
                        fotoUrl={item.fotoUrl}
                        nombreGalpon={item.nombreGalpon}
                        claseContenedor="h-9 w-9 bg-[var(--rol-panel)]"
                        claseTextoFallback="text-xs font-bold"
                      />
                      <div className="min-w-0">
                        <p className="m-0 font-bold leading-tight">
                          {item.nombreGalpon}
                        </p>
                        <p className="m-0 text-xs opacity-75">
                          {item.nombreDuenio}
                        </p>
                      </div>
                    </div>
                  </td>
                  <td className="hidden text-xs opacity-80 md:table-cell">
                    {item.ciudad}, {item.pais}
                  </td>
                  <td className="text-center font-mono">
                    {item.peleasDisputadas}
                  </td>
                  <td className="text-center font-mono font-bold text-[var(--rol-exito-texto)]">
                    {item.peleasGanadas}
                  </td>
                  <td className="text-center font-mono text-[var(--rol-alerta-texto)]">
                    {item.peleasEmpatadas}
                  </td>
                  <td className="text-center font-mono text-[var(--rol-peligro-texto)]">
                    {item.peleasPerdidas}
                  </td>
                  <td className="text-right font-mono text-xs">
                    {item.peleasGanadas > 0
                      ? item.tiempoTotalVictoriaFormateado
                      : "Sin vict."}
                  </td>
                  <td className="text-right font-mono text-base font-black text-[var(--rol-acento)]">
                    {item.puntosTotales}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
