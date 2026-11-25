"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useEvento } from "@/contexto/EventoContexto";
import { apiGallera } from "@/servicios/apiServicio";
import { useTorneoEnVivo } from "@/servicios/useTorneoEnVivo";
import { obtenerMensajeError } from "@/servicios/utilidadesTorneo";
import type { ElementoLeaderboard, PremioEspecial } from "@/types/gallera";
import { CampeonesYPremios } from "@/componentes/etapa3/CampeonesYPremios";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import { IconoAlerta } from "@/componentes/comunes/Iconos";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";

export default function PaginaCampeones() {
  const { eventoActual } = useEvento();
  const [cuadroHonor, setCuadroHonor] = useState<ElementoLeaderboard[]>([]);
  const [peleaMasRapida, setPeleaMasRapida] = useState<PremioEspecial | null>(
    null
  );
  const [cargando, setCargando] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refrescarDatos = useCallback(async (evId: number) => {
    try {
      const [leaderboardData, rapidaData] = await Promise.all([
        apiGallera.obtenerLeaderboard(evId),
        apiGallera.obtenerPeleaMasRapida(evId),
      ]);
      setCuadroHonor(leaderboardData);
      setPeleaMasRapida(rapidaData);
      setError(null);
    } catch (err: unknown) {
      setError(
        obtenerMensajeError(err, "Error al calcular el cuadro de campeones.")
      );
    }
  }, []);

  const manejarActualizacionSse = useCallback(
    (ev: { eventoId: number }) => {
      if (eventoActual && ev.eventoId === eventoActual.id) {
        void refrescarDatos(eventoActual.id);
      }
    },
    [eventoActual, refrescarDatos]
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
        const [leaderboardData, rapidaData] = await Promise.all([
          apiGallera.obtenerLeaderboard(eventoActual.id),
          apiGallera.obtenerPeleaMasRapida(eventoActual.id),
        ]);
        if (!cancelado) {
          setCuadroHonor(leaderboardData);
          setPeleaMasRapida(rapidaData);
          setError(null);
          setCargando(false);
        }
      } catch (err: unknown) {
        if (!cancelado) {
          setError(
            obtenerMensajeError(
              err,
              "Error al calcular el cuadro de campeones."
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

  useSincronizarMensajeCabecera(
    "campeones-error",
    error && eventoActual
      ? {
          tipo: "error",
          texto: error,
          acciones: [
            {
              etiqueta: "Reintentar",
              alEjecutar: () => void refrescarDatos(eventoActual.id),
            },
          ],
          alCerrar: () => setError(null),
        }
      : null
  );

  return (
    <ProtectorRuta
      rolesPermitidos={["Administrador", "OperadorEmparejamientosPactos"]}
      tituloModulo="Campeones y Premios Especiales"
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
              Selecciona un torneo para consultar el cuadro de honor oficial.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {cargando ? (
            <EsqueletoCarga
              variante="tarjetas"
              mensaje="Auditando tiempos y calculando cuadro de honor..."
            />
          ) : (
            <CampeonesYPremios
              cuadroHonor={cuadroHonor}
              peleaMasRapida={peleaMasRapida}
              nombreEvento={eventoActual.nombre}
              fechaEvento={eventoActual.fecha}
              estadoEvento={eventoActual.estado}
              estadoConexion={estadoConexion}
              ultimaActualizacion={ultimaActualizacion}
            />
          )}
        </div>
      )}
    </ProtectorRuta>
  );
}
