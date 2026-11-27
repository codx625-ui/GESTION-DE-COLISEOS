"use client";

import React, { useState } from "react";
import { useEvento } from "@/contexto/EventoContexto";
import { apiGallera } from "@/servicios/apiServicio";
import { ConfiguracionEvento } from "@/componentes/etapa1/ConfiguracionEvento";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import { EstadoEvento } from "@/types/gallera";

export default function PaginaConfiguracion() {
  const {
    eventoActual,
    eventos,
    seleccionarEvento,
    recargarEventos,
    actualizarEventoActual,
  } = useEvento();

  const [modo, setModo] = useState<"actual" | "nuevo">("actual");
  const [mensaje, setMensaje] = useState<{
    tipo: "exito" | "error";
    texto: string;
  } | null>(null);

  const mostrarCreacion = !eventoActual || modo === "nuevo";

  useSincronizarMensajeCabecera(
    "configuracion-mensaje",
    mensaje
      ? {
          tipo: mensaje.tipo,
          texto: mensaje.texto,
          alCerrar: () => setMensaje(null),
        }
      : null
  );

  const manejarGuardarEvento = async (datos: {
    nombre: string;
    fecha: string;
    ubicacion?: string;
    puntosVictoria: number;
    puntosEmpate: number;
    puntosDerrota: number;
    tiempoLimiteSegundos: number;
    toleranciaPesoGramos: number;
    tarifaInscripcionSoles: number;
    precioEntradaTaquillaSoles: number;
    precioEntradaNinoSoles: number;
    precioEntradaEstandarSoles: number;
    precioEntradaBalconSoles: number;
    porcentajeComisionApuesta: number;
    porcentajeComisionEmpate: number;
    porcentajePozoPremios: number;
    duracionVentanaApuestasSegundos?: number;
    abrirVentanaApuestasAlIniciar?: boolean;
  }) => {
    const nuevo = await apiGallera.crearEvento(datos);
    await recargarEventos();
    await seleccionarEvento(nuevo.id);
    setModo("actual");
    setMensaje({
      tipo: "exito",
      texto: `Torneo "${nuevo.nombre}" creado y seleccionado como evento activo.`,
    });
  };

  const manejarActualizarTarifas = async (datos: {
    precioEntradaTaquillaSoles: number;
    precioEntradaNinoSoles: number;
    precioEntradaEstandarSoles: number;
    precioEntradaBalconSoles: number;
  }) => {
    if (!eventoActual) {
      throw new Error("No hay un evento activo seleccionado.");
    }
    await apiGallera.actualizarTarifasTaquilla(eventoActual.id, datos);
    actualizarEventoActual({ ...eventoActual, ...datos });
  };

  const manejarCambiarEstado = async (estado: EstadoEvento) => {
    if (!eventoActual) return;
    const actualizado = await apiGallera.cambiarEstadoEvento(
      eventoActual.id,
      estado
    );
    actualizarEventoActual(actualizado);
  };

  return (
    <ProtectorRuta
      rolesPermitidos={["Administrador"]}
      tituloModulo="la Configuración General del Derbi"
      permitirOperacionAdministrador
    >
      <div className="cfg-pagina">
        {/* Barra superior de gestión de torneos */}
        <div className="cfg-barra">
          <div className="cfg-pestanas" role="tablist" aria-label="Modo de configuración">
            {eventoActual && (
              <button
                type="button"
                role="tab"
                aria-selected={!mostrarCreacion}
                onClick={() => {
                  setMensaje(null);
                  setModo("actual");
                }}
                className={!mostrarCreacion ? "cfg-tab-activa" : ""}
              >
                Evento actual
              </button>
            )}
            <button
              type="button"
              role="tab"
              aria-selected={mostrarCreacion}
              onClick={() => {
                setMensaje(null);
                setModo("nuevo");
              }}
              className={mostrarCreacion ? "cfg-tab-activa" : ""}
            >
              Crear nuevo torneo
            </button>
          </div>

          {eventos.length > 1 && !mostrarCreacion && (
            <label className="cfg-selector">
              <span>Torneo:</span>
              <select
                value={eventoActual?.id ?? ""}
                onChange={(e) => {
                  const id = Number(e.target.value);
                  if (id > 0) void seleccionarEvento(id);
                }}
              >
                {eventos.map((ev) => (
                  <option key={ev.id} value={ev.id}>
                    Evento N.° {ev.numeroEvento ?? ev.id} · {ev.nombre}
                  </option>
                ))}
              </select>
            </label>
          )}
        </div>

        <ConfiguracionEvento
          key={mostrarCreacion ? "crear-nuevo" : `ev-${eventoActual?.id}`}
          evento={mostrarCreacion ? null : eventoActual}
          alGuardarEvento={manejarGuardarEvento}
          alActualizarTarifas={manejarActualizarTarifas}
          alCambiarEstado={manejarCambiarEstado}
        />

        <style>{`
          .cfg-pagina {
            --cfgp-bg: #17191f;
            --cfgp-border: #2c303a;
            --cfgp-text: #eef0f4;
            --cfgp-muted: #9ca3af;
            --cfgp-accent: #d2b47c;
            --cfgp-accent-text: #111317;
            display: flex;
            flex-direction: column;
            gap: 16px;
          }
          body[data-tema="claro"] .cfg-pagina {
            --cfgp-bg: #f6f9fc;
            --cfgp-border: #d3dee8;
            --cfgp-text: #0f1e2b;
            --cfgp-muted: #536b7d;
            --cfgp-accent: #1b5a87;
            --cfgp-accent-text: #ffffff;
          }
          .cfg-barra {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
          }
          .cfg-pestanas {
            display: inline-flex;
            gap: 6px;
            padding: 4px;
            border: 1px solid var(--cfgp-border);
            border-radius: 12px;
            background: var(--cfgp-bg);
          }
          .cfg-pestanas button {
            min-height: 38px;
            padding: 0 14px;
            border: 0;
            border-radius: 9px;
            background: transparent;
            color: var(--cfgp-muted);
            font-size: 13px;
            font-weight: 600;
            cursor: pointer;
          }
          .cfg-pestanas button.cfg-tab-activa {
            background: var(--cfgp-accent);
            color: var(--cfgp-accent-text);
          }
          .cfg-selector {
            display: flex;
            align-items: center;
            gap: 8px;
            font-size: 13px;
            color: var(--cfgp-muted);
          }
          .cfg-selector select {
            min-height: 38px;
            max-width: 300px;
            padding: 0 10px;
            border: 1px solid var(--cfgp-border);
            border-radius: 10px;
            background: var(--cfgp-bg);
            color: var(--cfgp-text);
            font-weight: 600;
          }
          .cfg-banner {
            display: flex;
            align-items: center;
            gap: 10px;
            padding: 12px 16px;
            border-radius: 12px;
            font-size: 13px;
            font-weight: 600;
          }
          .cfg-banner-exito {
            background: #142f24;
            border: 1px solid #065f46;
            color: #a7f3d0;
          }
          .cfg-banner-error {
            background: #3b171b;
            border: 1px solid #7f1d1d;
            color: #fecaca;
          }
          body[data-tema="claro"] .cfg-banner-exito {
            background: #ecfdf5;
            border-color: #a7f3d0;
            color: #065f46;
          }
          body[data-tema="claro"] .cfg-banner-error {
            background: #fde8ea;
            border-color: #f2b5bd;
            color: #9c0c24;
          }
          @media (max-width: 639px) {
            .cfg-pestanas { width: 100%; }
            .cfg-pestanas button { flex: 1; }
            .cfg-selector { width: 100%; }
            .cfg-selector select { flex: 1; max-width: none; }
          }
        `}</style>
      </div>
    </ProtectorRuta>
  );
}
