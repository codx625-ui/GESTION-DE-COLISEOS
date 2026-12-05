"use client";

import React, { useCallback, useEffect, useState } from "react";
import { useEvento } from "@/contexto/EventoContexto";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import { apiGallera } from "@/servicios/apiServicio";
import { useTorneoEnVivo } from "@/servicios/useTorneoEnVivo";
import { obtenerMensajeError } from "@/servicios/utilidadesTorneo";
import type {
  GalloCombate,
  PeleaCombate,
} from "@/types/gallera";
import { CotejoInteligente } from "@/componentes/etapa1/CotejoInteligente";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";

export default function PaginaCotejo() {
  return (
    <ProtectorRuta
      rolesPermitidos={["Administrador", "OperadorEmparejamientosPactos"]}
      tituloModulo="Emparejamientos y Pactos"
      requiereEventoActivo
    >
      <ContenidoPaginaCotejo />
    </ProtectorRuta>
  );
}

function ContenidoPaginaCotejo() {
  const { eventoActual } = useEvento();
  const [gallos, setGallos] = useState<GalloCombate[]>([]);
  const [peleas, setPeleas] = useState<PeleaCombate[]>([]);
  const [cargando, setCargando] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refrescarDatosCotejo = useCallback(async (evId: number) => {
    try {
      const [listaGallos, listaPeleas] = await Promise.all([
        apiGallera.obtenerGallos(evId, undefined, { respuestaLigera: true }),
        apiGallera.obtenerPeleas(evId, undefined, { respuestaLigera: true }),
      ]);
      setGallos(listaGallos);
      setPeleas(listaPeleas);
      setError(null);
    } catch (err: unknown) {
      setError(
        obtenerMensajeError(
          err,
          "Error al cargar datos del cotejo inteligente."
        )
      );
    }
  }, []);

  const manejarActualizacionSse = useCallback(
    (ev: { eventoId: number }) => {
      if (eventoActual && ev.eventoId === eventoActual.id) {
        void refrescarDatosCotejo(eventoActual.id);
      }
    },
    [eventoActual, refrescarDatosCotejo]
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
        const [listaGallos, listaPeleas] = await Promise.all([
          apiGallera.obtenerGallos(eventoActual.id, undefined, {
            respuestaLigera: true,
          }),
          apiGallera.obtenerPeleas(eventoActual.id, undefined, {
            respuestaLigera: true,
          }),
        ]);
        if (!cancelado) {
          setGallos(listaGallos);
          setPeleas(listaPeleas);
          setError(null);
        }
      } catch (err: unknown) {
        if (!cancelado) {
          setError(
            obtenerMensajeError(
              err,
              "No se pudieron obtener los datos para el cotejo."
            )
          );
        }
      } finally {
        if (!cancelado) setCargando(false);
      }
    };
    void cargar();
    return () => {
      cancelado = true;
    };
  }, [eventoActual]);

  const manejarRegistrarPactoManual = async (datos: {
    eventoId: number;
    galloRojoId: number;
    galloAzulId: number;
    observacionPacto?: string;
  }) => {
    if (!eventoActual) return;
    await apiGallera.registrarPactoManual(datos);
    await refrescarDatosCotejo(eventoActual.id);
  };

  const gallosAptos = gallos.filter(
    (g) => g.estadoSanitario === "Aprobado" && !g.galpon?.suspendida
  );

  useSincronizarMensajeCabecera(
    "cotejo-error",
    error && eventoActual
      ? {
          tipo: "error",
          texto: error,
          acciones: [
            {
              etiqueta: "Reintentar",
              alEjecutar: () => void refrescarDatosCotejo(eventoActual.id),
            },
          ],
          alCerrar: () => setError(null),
        }
      : null
  );

  return (
    <>
      {!eventoActual ? (
        <div className="rol-emparejamientos">
          <div className="rol-vacio">
            <p className="m-0 text-base font-bold">
              No hay ningún torneo activo seleccionado.
            </p>
            <p className="m-0 text-sm opacity-75">
              Selecciona un torneo para acceder al módulo de emparejamientos.
            </p>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {cargando ? (
            <EsqueletoCarga
              variante="operativo"
              mensaje="Cargando ejemplares para emparejamientos y pactos..."
            />
          ) : (
            <CotejoInteligente
              eventoId={eventoActual.id}
              nombreEvento={eventoActual.nombre}
              estadoEvento={eventoActual.estado}
              toleranciaGramos={eventoActual.toleranciaPesoGramos}
              gallosAptos={gallosAptos}
              peleasExistentes={peleas}
              estadoConexion={estadoConexion}
              ultimaActualizacion={ultimaActualizacion}
              alRegistrarPactoManual={manejarRegistrarPactoManual}
            />
          )}
        </div>
      )}
    </>
  );
}
