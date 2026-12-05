"use client";

import React, { useEffect, useState, useCallback } from "react";
import { useEvento } from "@/contexto/EventoContexto";
import { apiGallera } from "@/servicios/apiServicio";
import { ActaFinalEvento } from "@/types/gallera";
import { ActaOficialImpresion } from "@/componentes/etapa3/ActaOficialImpresion";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import { useRefrescoSupervision } from "@/servicios/useRefrescoSupervision";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";

export default function PaginaActa() {
  const { eventoActual, actualizarEventoActual } = useEvento();
  const [acta, setActa] = useState<ActaFinalEvento | null>(null);
  const [cargando, setCargando] = useState<boolean>(true);
  const [error, setError] = useState<string | null>(null);

  const refrescarActa = useCallback(async (evId: number) => {
    try {
      const datos = await apiGallera.obtenerActaFinal(evId);
      setActa(datos);
      setError(null);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al generar el acta oficial del torneo."
      );
    }
  }, []);

  const actualizarDatosSupervision = useCallback(async () => {
    if (eventoActual) await refrescarActa(eventoActual.id);
  }, [eventoActual, refrescarActa]);
  useRefrescoSupervision(Boolean(eventoActual), actualizarDatosSupervision);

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
        const datos = await apiGallera.obtenerActaFinal(eventoActual.id);
        if (!cancelado) {
          setActa(datos);
          setError(null);
          setCargando(false);
        }
      } catch (err: unknown) {
        if (!cancelado) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudo generar el acta oficial."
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

  const manejarFinalizarYBloquear = async () => {
    if (!eventoActual) return;
    await apiGallera.cerrarEvento(eventoActual.id);
    actualizarEventoActual({
      ...eventoActual,
      estado: "Finalizado",
    });
    await refrescarActa(eventoActual.id);
  };

  useSincronizarMensajeCabecera(
    "acta-error",
    error && eventoActual
      ? {
          tipo: "error",
          texto: error,
          acciones: [
            {
              etiqueta: "Reintentar",
              alEjecutar: () => void refrescarActa(eventoActual.id),
            },
          ],
          alCerrar: () => setError(null),
        }
      : null
  );

  if (!eventoActual) {
    return (
      <ProtectorRuta
        rolesPermitidos={["Administrador"]}
        tituloModulo="el Acta Oficial y Cierre Legal"
        permitirOperacionAdministrador
      >
        <div className="bg-white border border-slate-200 rounded-3xl p-12 text-center text-slate-600 shadow-sm">
          <p className="text-lg font-bold text-slate-900 mb-2">
            No hay ningún evento activo seleccionado.
          </p>
          <p className="text-sm">
            Seleccione un evento para generar el acta oficial con firmas legales.
          </p>
        </div>
      </ProtectorRuta>
    );
  }

  return (
    <ProtectorRuta
      rolesPermitidos={["Administrador"]}
      tituloModulo="el Acta Oficial y Cierre Legal"
      permitirOperacionAdministrador
    >
      <div className="space-y-6">
        {cargando ? (
          <div className="print:hidden">
            <EsqueletoCarga
              variante="tarjetas"
              mensaje="Generando acta notarial de legalidad..."
            />
          </div>
        ) : (
          <ActaOficialImpresion
            acta={acta}
            evento={eventoActual}
            alFinalizarYBloquear={manejarFinalizarYBloquear}
          />
        )}
      </div>
    </ProtectorRuta>
  );
}
