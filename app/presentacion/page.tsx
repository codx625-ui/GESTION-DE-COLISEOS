"use client";

import React, { Suspense, useCallback, useEffect, useState } from "react";
import { useSearchParams } from "next/navigation";
import { useEvento } from "@/contexto/EventoContexto";
import { apiGallera } from "@/servicios/apiServicio";
import { useTorneoEnVivo } from "@/servicios/useTorneoEnVivo";
import { obtenerMensajeError } from "@/servicios/utilidadesTorneo";
import type { PeleaCombate } from "@/types/gallera";
import { TaleOfTheTape } from "@/componentes/etapa2/TaleOfTheTape";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { IconoAlerta } from "@/componentes/comunes/Iconos";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";

function ContenidoPresentacion() {
  const searchParams = useSearchParams();
  const idPeleaParam = searchParams.get("peleaId");
  const { eventoActual } = useEvento();
  const [peleas, setPeleas] = useState<PeleaCombate[]>([]);
  const [peleaIdManual, setPeleaIdManual] = useState<number | null>(null);
  const [cargando, setCargando] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refrescarPeleas = useCallback(async (evId: number) => {
    try {
      const lista = await apiGallera.obtenerPeleas(evId, undefined, {
        fotosComoUrl: true,
      });
      setPeleas(lista);
      setError(null);
    } catch (err: unknown) {
      setError(
        obtenerMensajeError(
          err,
          "Error al cargar combates para la presentación."
        )
      );
    }
  }, []);

  const manejarActualizacionSse = useCallback(
    (ev: { eventoId: number }) => {
      if (eventoActual && ev.eventoId === eventoActual.id) {
        void refrescarPeleas(eventoActual.id);
      }
    },
    [eventoActual, refrescarPeleas]
  );

  const { estadoConexion } = useTorneoEnVivo({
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
        const lista = await apiGallera.obtenerPeleas(
          eventoActual.id,
          undefined,
          { fotosComoUrl: true }
        );
        if (!cancelado) {
          setPeleas(lista);
          setError(null);
          setCargando(false);
        }
      } catch (err: unknown) {
        if (!cancelado) {
          setError(
            obtenerMensajeError(
              err,
              "Error al cargar combates para la presentación."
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

  const idPeleaUrl = idPeleaParam ? Number(idPeleaParam) : null;
  const peleaSeleccionada = (() => {
    if (peleas.length === 0) return null;
    if (peleaIdManual !== null) {
      const manual = peleas.find((p) => p.id === peleaIdManual);
      if (manual) return manual;
    }
    if (idPeleaUrl) {
      const deUrl = peleas.find((p) => p.id === idPeleaUrl);
      if (deUrl) return deUrl;
    }
    return (
      peleas.find((p) => p.estado === "EnRuedo" || p.estado === "Pausada") ||
      peleas.find((p) => p.estado === "Programada") ||
      peleas[0] ||
      null
    );
  })();

  const alternarPantallaCompleta = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  useSincronizarMensajeCabecera(
    "presentacion-error",
    error && eventoActual
      ? {
          tipo: "error",
          texto: error,
          acciones: [
            {
              etiqueta: "Reintentar",
              alEjecutar: () => void refrescarPeleas(eventoActual.id),
            },
          ],
          alCerrar: () => setError(null),
        }
      : null
  );

  if (!eventoActual) {
    return (
      <div className="rol-emparejamientos">
        <div className="rol-vacio">
          <IconoAlerta className="h-10 w-10 opacity-55" />
          <p className="m-0 text-base font-bold">
            No hay ningún torneo activo seleccionado.
          </p>
          <p className="m-0 text-xs opacity-75">
            Selecciona un torneo para abrir la presentación cara a cara.
          </p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-4">
      {cargando ? (
        <EsqueletoCarga
          variante="tarjetas"
          mensaje="Cargando presentación cara a cara..."
        />
      ) : (
        <TaleOfTheTape
          pelea={peleaSeleccionada}
          todasLasPeleas={peleas}
          nombreEvento={eventoActual.nombre}
          estadoConexion={estadoConexion}
          alCambiarPelea={(nueva) => setPeleaIdManual(nueva.id)}
          alAlternarPantallaCompleta={alternarPantallaCompleta}
        />
      )}
    </div>
  );
}

export default function PaginaPresentacion() {
  return (
    <ProtectorRuta
      rolesPermitidos={["Administrador", "OperadorEmparejamientosPactos"]}
      tituloModulo="la Presentación Cara a Cara"
      requiereEventoActivo
    >
      <Suspense
        fallback={
          <EsqueletoCarga
            variante="tarjetas"
            mensaje="Cargando presentación cara a cara..."
          />
        }
      >
        <ContenidoPresentacion />
      </Suspense>
    </ProtectorRuta>
  );
}
