"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useEvento } from "@/contexto/EventoContexto";
import { apiGallera } from "@/servicios/apiServicio";
import { useTorneoEnVivo } from "@/servicios/useTorneoEnVivo";
import { obtenerMensajeError } from "@/servicios/utilidadesTorneo";
import type { ElementoLeaderboard } from "@/types/gallera";
import { LeaderboardEnVivo } from "@/componentes/etapa2/LeaderboardEnVivo";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import { IconoAlerta } from "@/componentes/comunes/Iconos";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";

export default function PaginaRanking() {
  const { eventoActual } = useEvento();
  const [leaderboard, setLeaderboard] = useState<ElementoLeaderboard[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);
  const [esModoPantalla, setEsModoPantalla] = useState<boolean>(false);

  const refrescarLeaderboard = useCallback(async (evId: number) => {
    try {
      const datos = await apiGallera.obtenerLeaderboard(evId);
      setLeaderboard(datos);
      setError(null);
    } catch (err: unknown) {
      setError(
        obtenerMensajeError(
          err,
          "Error al cargar la tabla de posiciones del torneo."
        )
      );
    }
  }, []);

  const manejarActualizacionSse = useCallback(
    (ev: { eventoId: number }) => {
      if (eventoActual && ev.eventoId === eventoActual.id) {
        void refrescarLeaderboard(eventoActual.id);
      }
    },
    [eventoActual, refrescarLeaderboard]
  );

  const { estadoConexion, ultimaActualizacion } = useTorneoEnVivo({
    eventoId: eventoActual?.id,
    habilitado: Boolean(eventoActual),
    alRecibirActualizacion: manejarActualizacionSse,
  });

  useEffect(() => {
    let cancelado = false;
    const cargar = async () => {
      if (!eventoActual) {
        Promise.resolve().then(() => {
          if (!cancelado) setCargando(false);
        });
        return;
      }
      try {
        const datos = await apiGallera.obtenerLeaderboard(eventoActual.id);
        if (!cancelado) {
          setLeaderboard(datos);
          setError(null);
          setCargando(false);
        }
      } catch (err: unknown) {
        if (!cancelado) {
          setError(
            obtenerMensajeError(
              err,
              "Error al cargar la tabla de posiciones del torneo."
            )
          );
          setCargando(false);
        }
      }
    };
    void cargar();
    return () => {
      cancelado = true;
    };
  }, [eventoActual]);

  useEffect(() => {
    const manejarFullscreen = () => {
      setEsModoPantalla(Boolean(document.fullscreenElement));
    };
    document.addEventListener("fullscreenchange", manejarFullscreen);
    return () =>
      document.removeEventListener("fullscreenchange", manejarFullscreen);
  }, []);

  const alternarPantallaCompleta = () => {
    if (!document.fullscreenElement) {
      void document.documentElement.requestFullscreen().catch(() => {});
      setEsModoPantalla(true);
    } else {
      void document.exitFullscreen().catch(() => {});
      setEsModoPantalla(false);
    }
  };

  useSincronizarMensajeCabecera(
    "ranking-error",
    error && eventoActual
      ? {
          tipo: "error",
          texto: error,
          acciones: [
            {
              etiqueta: "Reintentar",
              alEjecutar: () => void refrescarLeaderboard(eventoActual.id),
            },
          ],
          alCerrar: () => setError(null),
        }
      : null
  );

  return (
    <ProtectorRuta
      rolesPermitidos={["Administrador", "OperadorEmparejamientosPactos"]}
      tituloModulo="las Posiciones del Torneo"
      requiereEventoActivo
      permitirEventoFinalizado
    >
      {!eventoActual ? (
        <div className="rol-emparejamientos">
          <div className="rol-vacio">
            <IconoAlerta className="h-10 w-10 opacity-55" />
            <p className="m-0 text-base font-bold">
              No hay ningún torneo activo seleccionado.
            </p>
            <p className="m-0 text-xs opacity-75">
              Selecciona un torneo para consultar la tabla de posiciones oficial.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {cargando ? (
            <EsqueletoCarga
              variante="tabla"
              mensaje="Cargando posiciones oficiales del torneo..."
            />
          ) : (
            <LeaderboardEnVivo
              leaderboard={leaderboard}
              nombreEvento={eventoActual.nombre}
              estadoConexion={estadoConexion}
              ultimaActualizacion={ultimaActualizacion}
              alActualizar={() => refrescarLeaderboard(eventoActual.id)}
              alAlternarPantallaCompleta={alternarPantallaCompleta}
              esModoPantallaCompleta={esModoPantalla}
            />
          )}
        </div>
      )}
    </ProtectorRuta>
  );
}
