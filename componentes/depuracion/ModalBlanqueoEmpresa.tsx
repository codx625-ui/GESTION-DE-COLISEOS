"use client";

import React, { useCallback, useEffect, useState } from "react";
import { apiGallera } from "@/servicios/apiServicio";
import {
  formatearFechaLima,
  formatearHoraLima,
  formatearSoles,
  obtenerMensajeError,
} from "@/servicios/utilidadesTorneo";
import {
  IconoAlerta,
  IconoBasura,
  IconoCheck,
  IconoEscudo,
  IconoFlechaIzquierda,
  IconoImprimir,
  IconoRecibo,
} from "@/componentes/comunes/Iconos";
import type {
  ActaDepuracionDatos,
  PreviaDepuracionEmpresa,
} from "@/types/gallera";

interface ModalBlanqueoEmpresaPropiedades {
  abierto: boolean;
  alCerrar: () => void;
  alCompletarDepuracion: (acta: ActaDepuracionDatos) => void;
  alVerActa: (acta: ActaDepuracionDatos) => void;
  comoPagina?: boolean;
  etiquetaCerrar?: string;
}

type PestanaModalLimpieza = "limpiar" | "historial";
type ModoLimpiezaEmpresa = "ConservarUltimosDos" | "BlanqueoEventosCerrados";

export function ModalBlanqueoEmpresa({
  abierto,
  alCerrar,
  alCompletarDepuracion,
  alVerActa,
  comoPagina = false,
  etiquetaCerrar = "Cerrar",
}: ModalBlanqueoEmpresaPropiedades) {
  const [pestana, setPestana] = useState<PestanaModalLimpieza>("limpiar");
  const [cargando, setCargando] = useState(false);
  const [ejecutando, setEjecutando] = useState(false);
  const [previa, setPrevia] = useState<PreviaDepuracionEmpresa | null>(null);
  const [actas, setActas] = useState<ActaDepuracionDatos[]>([]);
  const [modo, setModo] = useState<ModoLimpiezaEmpresa>("ConservarUltimosDos");
  const [confirmacion, setConfirmacion] = useState("");
  const [motivo, setMotivo] = useState("");
  const [error, setError] = useState<string | null>(null);

  const cargarInformacion = useCallback(async () => {
    setCargando(true);
    setError(null);
    setConfirmacion("");
    setMotivo("");
    try {
      const [resPrevia, resActas] = await Promise.all([
        apiGallera.obtenerPreviaDepuracionEmpresa(),
        apiGallera.obtenerActasDepuracionEmpresa(),
      ]);
      setPrevia(resPrevia);
      setActas(resActas);
    } catch (err: unknown) {
      setError(
        obtenerMensajeError(
          err,
          "No se pudo cargar la información de tus eventos."
        )
      );
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (!abierto) return;
    let cancelado = false;
    void Promise.resolve().then(() => {
      if (!cancelado) {
        void cargarInformacion();
      }
    });
    return () => {
      cancelado = true;
    };
  }, [abierto, cargarInformacion]);

  useEffect(() => {
    if (!abierto || comoPagina) return;
    const manejarTecla = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && !ejecutando) {
        alCerrar();
      }
    };
    document.addEventListener("keydown", manejarTecla);
    return () => document.removeEventListener("keydown", manejarTecla);
  }, [abierto, comoPagina, ejecutando, alCerrar]);

  if (!abierto) return null;

  const eliminablesAntiguos = previa?.eventosEliminarPorRetencion ?? [];
  const eliminablesFinalizados = previa?.eventosCerradosEliminables ?? [];
  const eventosObjetivo =
    modo === "BlanqueoEventosCerrados"
      ? eliminablesFinalizados
      : eliminablesAntiguos;

  const idsObjetivo = new Set(eventosObjetivo.map((ev) => ev.id));
  const eventosConservar = (previa?.eventosConservar ?? []).filter(
    (ev) => !idsObjetivo.has(ev.id)
  );

  const totalActual = previa?.totalEventosActuales ?? 0;
  const limitePermitido = Math.max(1, previa?.limiteEventosPermitidos ?? 2);
  const superaLimite = totalActual > limitePermitido;

  const montoRespaldoReporte =
    (previa?.totalTaquillaEliminableSoles ?? 0) +
    (previa?.totalComisionesEliminablesSoles ?? 0);

  const confirmacionValida =
    confirmacion.trim().toUpperCase() === "ELIMINAR" ||
    Boolean(
      previa?.codigoColiseo &&
        confirmacion.trim().toUpperCase() === previa.codigoColiseo.toUpperCase()
    );

  const manejarEjecutar = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!confirmacionValida || eventosObjetivo.length === 0) return;

    setEjecutando(true);
    setError(null);
    try {
      const actaGenerada = await apiGallera.ejecutarDepuracionEmpresa({
        modo,
        textoConfirmacion: confirmacion.trim(),
        motivo: motivo.trim() || undefined,
      });
      setConfirmacion("");
      setMotivo("");
      await cargarInformacion();
      alCompletarDepuracion(actaGenerada);
    } catch (err: unknown) {
      setError(
        obtenerMensajeError(
          err,
          "No se pudo completar la limpieza de eventos."
        )
      );
    } finally {
      setEjecutando(false);
    }
  };

  return (
    <div
      className={comoPagina ? "mbl-fondo mbl-fondo-pagina" : "mbl-fondo"}
      role={comoPagina ? undefined : "dialog"}
      aria-modal={comoPagina ? undefined : "true"}
      aria-labelledby="titulo-modal-limpieza-eventos"
      onMouseDown={(e) => {
        if (!comoPagina && e.target === e.currentTarget && !ejecutando) {
          alCerrar();
        }
      }}
    >
      <section className={comoPagina ? "mbl-caja mbl-caja-pagina" : "mbl-caja"}>
        {/* Cabecera fija */}
        <header className="mbl-cabecera">
          <div className="mbl-cab-izq">
            <span className="mbl-icono-cab" aria-hidden="true">
              <IconoBasura className="mbl-svg-md" />
            </span>
            <div className="mbl-titulos">
              <h2 id="titulo-modal-limpieza-eventos">Limpieza de eventos</h2>
              <p>Libera espacio guardando un reporte de respaldo.</p>
            </div>
          </div>
          {comoPagina ? (
            <button
              type="button"
              onClick={alCerrar}
              disabled={ejecutando}
              className="mbl-btn-secundario mbl-btn-chico"
            >
              <IconoFlechaIzquierda className="mbl-svg-sm" />
              <span>{etiquetaCerrar}</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={alCerrar}
              disabled={ejecutando}
              aria-label="Cerrar ventana de limpieza de eventos"
              className="mbl-cerrar"
            >
              ×
            </button>
          )}
        </header>

        {/* Botones de navegación e indicador compacto de espacio */}
        <div className="mbl-nav">
          <div
            className="mbl-nav-tabs"
            role="tablist"
            aria-label="Opciones de limpieza"
          >
            <button
              type="button"
              role="tab"
              aria-selected={pestana === "limpiar"}
              onClick={() => setPestana("limpiar")}
              className="mbl-tab-btn"
            >
              <IconoBasura className="mbl-svg-sm" />
              <span>Limpiar</span>
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pestana === "historial"}
              onClick={() => setPestana("historial")}
              className="mbl-tab-btn"
            >
              <IconoRecibo className="mbl-svg-sm" />
              <span>Reportes</span>
              <span className="mbl-tab-contador">{actas.length}</span>
            </button>
          </div>

          {previa && (
            <span
              className={`mbl-espacio-pill ${
                superaLimite ? "mbl-espacio-alerta" : "mbl-espacio-ok"
              }`}
              title={`Eventos guardados: ${totalActual} de ${limitePermitido} permitidos`}
            >
              <span className="mbl-espacio-punto" aria-hidden="true" />
              <span>
                {totalActual}/{limitePermitido} eventos
              </span>
            </span>
          )}
        </div>

        {/* Cuerpo desplazable */}
        <div className="mbl-cuerpo">
          {error && (
            <div role="alert" className="mbl-alerta mbl-alerta-error">
              <IconoAlerta className="mbl-svg-sm" />
              <span>{error}</span>
            </div>
          )}

          {cargando ? (
            <div className="mbl-estado-centro">
              <div className="mbl-spinner" aria-hidden="true" />
              <p>Revisando tus eventos guardados...</p>
            </div>
          ) : pestana === "limpiar" && previa ? (
            <form
              id="form-limpieza-eventos"
              onSubmit={manejarEjecutar}
              className="mbl-form"
            >
              {/* 1. Elección clara de qué limpiar */}
              <div className="mbl-bloque">
                <span className="mbl-seccion-titulo">¿Qué deseas limpiar?</span>
                <div className="mbl-opciones">
                  <button
                    type="button"
                    onClick={() => {
                      setModo("ConservarUltimosDos");
                      setConfirmacion("");
                    }}
                    className={`mbl-opcion ${
                      modo === "ConservarUltimosDos" ? "mbl-opcion-activa" : ""
                    }`}
                    aria-pressed={modo === "ConservarUltimosDos"}
                  >
                    <span className="mbl-radio" aria-hidden="true" />
                    <div className="mbl-opcion-txt">
                      <strong>Solo los antiguos</strong>
                      <small>
                        Conserva tus {limitePermitido} eventos más recientes y
                        borra los demás.
                      </small>
                    </div>
                    <span
                      className={`mbl-pill-conteo ${
                        eliminablesAntiguos.length > 0
                          ? "mbl-pill-rojo"
                          : "mbl-pill-neutro"
                      }`}
                    >
                      {eliminablesAntiguos.length}{" "}
                      {eliminablesAntiguos.length === 1 ? "evento" : "eventos"}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => {
                      setModo("BlanqueoEventosCerrados");
                      setConfirmacion("");
                    }}
                    className={`mbl-opcion ${
                      modo === "BlanqueoEventosCerrados"
                        ? "mbl-opcion-activa"
                        : ""
                    }`}
                    aria-pressed={modo === "BlanqueoEventosCerrados"}
                  >
                    <span className="mbl-radio" aria-hidden="true" />
                    <div className="mbl-opcion-txt">
                      <strong>Todos los finalizados</strong>
                      <small>
                        Borra eventos ya cerrados; los eventos activos siguen
                        intactos.
                      </small>
                    </div>
                    <span
                      className={`mbl-pill-conteo ${
                        eliminablesFinalizados.length > 0
                          ? "mbl-pill-rojo"
                          : "mbl-pill-neutro"
                      }`}
                    >
                      {eliminablesFinalizados.length}{" "}
                      {eliminablesFinalizados.length === 1
                        ? "evento"
                        : "eventos"}
                    </span>
                  </button>
                </div>
              </div>

              {/* 3. Resultado claro: o no hay nada por borrar, o lista exacta + confirmación */}
              {eventosObjetivo.length === 0 ? (
                <div className="mbl-todo-ok">
                  <span className="mbl-ok-icono" aria-hidden="true">
                    <IconoCheck className="mbl-svg-md" />
                  </span>
                  <div className="mbl-ok-txt">
                    <strong>No hay eventos para borrar</strong>
                    <p>
                      {modo === "BlanqueoEventosCerrados"
                        ? "Todavía no tienes eventos finalizados para limpiar."
                        : `Estás dentro del límite (${totalActual} de ${limitePermitido}). No necesitas hacer limpieza por ahora.`}
                    </p>
                    {eventosConservar.length > 0 && (
                      <div className="mbl-conservados">
                        <span>Guardado actualmente:</span>
                        {eventosConservar.map((ev) => (
                          <span key={ev.id} className="mbl-chip-ok">
                            #{ev.numeroEvento} · {ev.nombre}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="mbl-resumen-borrar">
                    <div className="mbl-resumen-cab">
                      <strong>
                        Se borrarán {eventosObjetivo.length}{" "}
                        {eventosObjetivo.length === 1 ? "evento" : "eventos"}
                      </strong>
                      {montoRespaldoReporte > 0 && (
                        <span className="mbl-respaldo-dato">
                          Respaldo en reporte:{" "}
                          {formatearSoles(montoRespaldoReporte)}
                        </span>
                      )}
                    </div>

                    <ul className="mbl-lista-borrar">
                      {eventosObjetivo.map((ev) => (
                        <li key={ev.id} className="mbl-item-borrar">
                          <span className="mbl-item-nombre">
                            #{ev.numeroEvento} · {ev.nombre}
                          </span>
                          <span className="mbl-item-fecha">
                            {formatearFechaLima(ev.fecha)}
                          </span>
                        </li>
                      ))}
                    </ul>

                    {eventosConservar.length > 0 && (
                      <div className="mbl-conservados">
                        <span>Se mantendrán seguros:</span>
                        {eventosConservar.map((ev) => (
                          <span key={ev.id} className="mbl-chip-ok">
                            #{ev.numeroEvento} · {ev.nombre}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Confirmación simple */}
                  <div className="mbl-confirmacion">
                    <div className="mbl-confirmacion-aviso">
                      <IconoEscudo className="mbl-svg-sm" />
                      <span>
                        Antes de borrar, se guardará automáticamente un reporte
                        imprimible en la pestaña <strong>Reportes</strong>.
                      </span>
                    </div>

                    <div className="mbl-campos">
                      <label className="mbl-campo">
                        <span>
                          Escribe <strong>ELIMINAR</strong> para confirmar *
                        </span>
                        <input
                          id="confirmar-limpieza-eventos"
                          type="text"
                          required
                          autoComplete="off"
                          value={confirmacion}
                          onChange={(e) => setConfirmacion(e.target.value)}
                          placeholder="ELIMINAR"
                          className="mbl-input mbl-input-mayus"
                        />
                      </label>

                      <label className="mbl-campo">
                        <span>Nota o motivo (opcional)</span>
                        <input
                          id="motivo-limpieza-eventos"
                          type="text"
                          maxLength={300}
                          value={motivo}
                          onChange={(e) => setMotivo(e.target.value)}
                          placeholder="Ej. Cierre del mes"
                          className="mbl-input"
                        />
                      </label>
                    </div>
                  </div>
                </>
              )}
            </form>
          ) : (
            <div className="mbl-historial">
              {actas.length === 0 ? (
                <div className="mbl-estado-centro">
                  <IconoRecibo className="mbl-svg-lg" />
                  <strong>Sin reportes todavía</strong>
                  <p>
                    Cada vez que limpies eventos, aquí quedará guardado tu
                    comprobante con los totales para consultar o imprimir.
                  </p>
                </div>
              ) : (
                <ul className="mbl-lista-actas">
                  {actas.map((acta) => (
                    <li key={acta.id} className="mbl-acta-item">
                      <div className="mbl-acta-info">
                        <strong>{acta.codigoActa}</strong>
                        <small>
                          {formatearFechaLima(acta.fechaEjecucionUtc)} ·{" "}
                          {formatearHoraLima(acta.fechaEjecucionUtc)} ·{" "}
                          {acta.totalEventosEliminados}{" "}
                          {acta.totalEventosEliminados === 1
                            ? "evento borrado"
                            : "eventos borrados"}
                        </small>
                      </div>
                      <button
                        type="button"
                        onClick={() => alVerActa(acta)}
                        className="mbl-btn-secundario mbl-btn-chico"
                      >
                        <IconoImprimir className="mbl-svg-sm" />
                        <span>Ver reporte</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          )}
        </div>

        {/* Pie fijo */}
        {(!comoPagina ||
          (pestana === "limpiar" && eventosObjetivo.length > 0)) && (
          <footer className="mbl-pie">
            <button
              type="button"
              onClick={alCerrar}
              disabled={ejecutando}
              className="mbl-btn-secundario"
            >
              {etiquetaCerrar}
            </button>
            {pestana === "limpiar" && eventosObjetivo.length > 0 && (
              <button
                type="submit"
                form="form-limpieza-eventos"
                disabled={ejecutando || !confirmacionValida}
                className="mbl-btn-peligro"
              >
                <IconoBasura className="mbl-svg-sm" />
                <span>
                  {ejecutando
                    ? "Limpiando..."
                    : `Borrar ${eventosObjetivo.length} ${
                        eventosObjetivo.length === 1 ? "evento" : "eventos"
                      }`}
                </span>
              </button>
            )}
          </footer>
        )}
      </section>

      <style>{`
        .mbl-fondo {
          --mbl-bg: #ffffff;
          --mbl-card: #f6f9fc;
          --mbl-hover: #eef4f9;
          --mbl-input: #ffffff;
          --mbl-border: #e1e8ef;
          --mbl-border-fuerte: #c5d3e0;
          --mbl-text: #0f1e2b;
          --mbl-muted: #5a7082;
          --mbl-accent: #1b5a87;
          --mbl-accent-soft: #e7f1f8;
          --mbl-accent-text: #ffffff;
          --mbl-ok: #047857;
          --mbl-ok-bg: #ecfdf5;
          --mbl-ok-border: #a7f3d0;
          --mbl-warn: #b45309;
          --mbl-warn-bg: #fffbeb;
          --mbl-warn-border: #fde68a;
          --mbl-err: #b91c1c;
          --mbl-err-bg: #fef2f2;
          --mbl-err-border: #fecaca;
          --mbl-btn-err: #dc2626;
          --mbl-btn-err-hover: #b91c1c;

          position: fixed;
          inset: 0;
          z-index: 95;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 16px;
          background: rgb(7 8 13 / 74%);
          backdrop-filter: blur(4px);
        }

        body[data-tema="oscuro"] .mbl-fondo {
          --mbl-bg: #15161b;
          --mbl-card: #1b1e26;
          --mbl-hover: #232732;
          --mbl-input: #0e1015;
          --mbl-border: #262933;
          --mbl-border-fuerte: #363b48;
          --mbl-text: #f4f4f5;
          --mbl-muted: #949ba8;
          --mbl-accent: #dfbc7a;
          --mbl-accent-soft: rgb(223 188 122 / 14%);
          --mbl-accent-text: #16140f;
          --mbl-ok: #34d399;
          --mbl-ok-bg: rgb(16 185 129 / 11%);
          --mbl-ok-border: rgb(16 185 129 / 28%);
          --mbl-warn: #fbbf24;
          --mbl-warn-bg: rgb(245 158 11 / 11%);
          --mbl-warn-border: rgb(245 158 11 / 28%);
          --mbl-err: #fca5a5;
          --mbl-err-bg: rgb(239 68 68 / 11%);
          --mbl-err-border: rgb(239 68 68 / 30%);
          --mbl-btn-err: #dc2626;
          --mbl-btn-err-hover: #ef4444;
        }

        .mbl-fondo * {
          box-sizing: border-box;
        }

        .mbl-fondo-pagina {
          position: static;
          inset: auto;
          z-index: auto;
          width: 100%;
          padding: 0;
          background: transparent;
          backdrop-filter: none;
          align-items: center;
        }

        .mbl-caja {
          width: 100%;
          max-width: 520px;
          max-height: min(88dvh, 660px);
          display: flex;
          flex-direction: column;
          overflow: hidden;
          border-radius: 16px;
          border: 1px solid var(--mbl-border-fuerte);
          background: var(--mbl-bg);
          color: var(--mbl-text);
          box-shadow: 0 24px 60px rgb(0 0 0 / 50%);
        }
        .mbl-caja-pagina {
          max-width: 580px;
          max-height: none;
          box-shadow: 0 12px 32px rgb(0 0 0 / 24%);
        }

        .mbl-svg-sm {
          width: 14px;
          height: 14px;
          flex-shrink: 0;
        }
        .mbl-svg-md {
          width: 18px;
          height: 18px;
          flex-shrink: 0;
        }
        .mbl-svg-lg {
          width: 28px;
          height: 28px;
          opacity: 0.6;
        }

        /* Cabecera */
        .mbl-cabecera {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 16px 20px;
          border-bottom: 1px solid var(--mbl-border);
        }
        .mbl-cab-izq {
          display: flex;
          align-items: center;
          gap: 12px;
          min-width: 0;
        }
        .mbl-icono-cab {
          width: 36px;
          height: 36px;
          border-radius: 10px;
          border: 1px solid var(--mbl-border-fuerte);
          background: var(--mbl-accent-soft);
          color: var(--mbl-accent);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .mbl-titulos {
          min-width: 0;
        }
        .mbl-titulos h2 {
          margin: 0;
          font-size: 15.5px;
          font-weight: 800;
          letter-spacing: -0.01em;
          color: var(--mbl-text);
        }
        .mbl-titulos p {
          margin: 2px 0 0;
          font-size: 12px;
          color: var(--mbl-muted);
        }
        .mbl-cerrar {
          width: 32px;
          height: 32px;
          border-radius: 8px;
          border: 1px solid var(--mbl-border);
          background: var(--mbl-card);
          color: var(--mbl-muted);
          font-size: 18px;
          line-height: 1;
          cursor: pointer;
          flex-shrink: 0;
          transition: color 140ms ease, background-color 140ms ease,
            border-color 140ms ease;
        }
        .mbl-cerrar:hover {
          color: var(--mbl-text);
          background: var(--mbl-hover);
          border-color: var(--mbl-border-fuerte);
        }
        .mbl-cerrar:focus {
          outline: none;
        }
        .mbl-cerrar:focus-visible {
          box-shadow: 0 0 0 2px var(--mbl-accent);
        }

        /* Navegación por botones + indicador compacto de espacio */
        .mbl-nav {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 8px;
          padding: 10px 20px;
          border-bottom: 1px solid var(--mbl-border);
          background: var(--mbl-card);
        }
        .mbl-nav-tabs {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .mbl-espacio-pill {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 26px;
          padding: 0 10px;
          border-radius: 999px;
          border: 1px solid;
          font-size: 11.5px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .mbl-espacio-ok {
          background: var(--mbl-ok-bg);
          border-color: var(--mbl-ok-border);
          color: var(--mbl-ok);
        }
        .mbl-espacio-alerta {
          background: var(--mbl-warn-bg);
          border-color: var(--mbl-warn-border);
          color: var(--mbl-warn);
        }
        .mbl-espacio-punto {
          width: 6px;
          height: 6px;
          border-radius: 999px;
          background: currentColor;
          flex-shrink: 0;
        }
        .mbl-tab-btn {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 32px;
          padding: 0 12px;
          border-radius: 8px;
          border: 1px solid var(--mbl-border-fuerte);
          background: var(--mbl-bg);
          color: var(--mbl-text);
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          transition: background-color 140ms ease, border-color 140ms ease,
            color 140ms ease;
        }
        .mbl-tab-btn:hover {
          border-color: var(--mbl-accent);
          background: var(--mbl-hover);
        }
        .mbl-tab-btn:focus {
          outline: none;
        }
        .mbl-tab-btn:focus-visible {
          box-shadow: 0 0 0 2px var(--mbl-card), 0 0 0 3.5px var(--mbl-accent);
        }
        .mbl-tab-btn[aria-selected="true"],
        .mbl-tab-btn[aria-selected="true"]:hover {
          border-color: var(--mbl-accent);
          background: var(--mbl-accent);
          color: var(--mbl-accent-text);
        }
        .mbl-tab-contador {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 18px;
          height: 18px;
          padding: 0 5px;
          border-radius: 999px;
          background: var(--mbl-border);
          color: var(--mbl-muted);
          font-size: 10.5px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
        }
        .mbl-tab-btn[aria-selected="true"] .mbl-tab-contador {
          background: rgb(0 0 0 / 18%);
          color: var(--mbl-accent-text);
        }

        /* Cuerpo */
        .mbl-cuerpo {
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          padding: 18px 20px;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        .mbl-form {
          display: flex;
          flex-direction: column;
          gap: 14px;
        }

        .mbl-alerta {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 10px 12px;
          border-radius: 10px;
          border: 1px solid;
          font-size: 12px;
          font-weight: 500;
        }
        .mbl-alerta-error {
          background: var(--mbl-err-bg);
          border-color: var(--mbl-err-border);
          color: var(--mbl-err);
        }

        /* Opciones */
        .mbl-bloque {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .mbl-seccion-titulo {
          font-size: 12px;
          font-weight: 700;
          color: var(--mbl-muted);
        }
        .mbl-opciones {
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .mbl-opcion {
          width: 100%;
          display: flex;
          align-items: center;
          gap: 11px;
          padding: 11px 13px;
          border-radius: 11px;
          border: 1px solid var(--mbl-border);
          background: var(--mbl-card);
          color: var(--mbl-text);
          text-align: left;
          cursor: pointer;
          transition: border-color 140ms ease, background-color 140ms ease;
        }
        .mbl-opcion:hover {
          border-color: var(--mbl-border-fuerte);
          background: var(--mbl-hover);
        }
        .mbl-opcion:focus {
          outline: none;
        }
        .mbl-opcion:focus-visible {
          box-shadow: 0 0 0 2px var(--mbl-accent);
        }
        .mbl-opcion-activa,
        .mbl-opcion-activa:hover {
          border-color: var(--mbl-accent);
          background: var(--mbl-accent-soft);
        }
        .mbl-radio {
          width: 16px;
          height: 16px;
          border-radius: 999px;
          border: 2px solid var(--mbl-border-fuerte);
          flex-shrink: 0;
          position: relative;
        }
        .mbl-opcion-activa .mbl-radio {
          border-color: var(--mbl-accent);
        }
        .mbl-opcion-activa .mbl-radio::after {
          content: "";
          position: absolute;
          inset: 3px;
          border-radius: 999px;
          background: var(--mbl-accent);
        }
        .mbl-opcion-txt {
          flex: 1;
          min-width: 0;
        }
        .mbl-opcion-txt strong {
          display: block;
          font-size: 13px;
          font-weight: 700;
          color: var(--mbl-text);
        }
        .mbl-opcion-txt small {
          display: block;
          margin-top: 2px;
          font-size: 11.5px;
          line-height: 1.35;
          color: var(--mbl-muted);
        }
        .mbl-pill-conteo {
          padding: 3px 9px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 700;
          white-space: nowrap;
          flex-shrink: 0;
          font-variant-numeric: tabular-nums;
        }
        .mbl-pill-neutro {
          background: var(--mbl-bg);
          border: 1px solid var(--mbl-border);
          color: var(--mbl-muted);
        }
        .mbl-pill-rojo {
          background: var(--mbl-err-bg);
          border: 1px solid var(--mbl-err-border);
          color: var(--mbl-err);
        }

        /* Estado todo en orden */
        .mbl-todo-ok {
          display: flex;
          align-items: flex-start;
          gap: 12px;
          padding: 14px;
          border-radius: 12px;
          border: 1px solid var(--mbl-ok-border);
          background: var(--mbl-ok-bg);
        }
        .mbl-ok-icono {
          width: 32px;
          height: 32px;
          border-radius: 999px;
          background: var(--mbl-bg);
          border: 1px solid var(--mbl-ok-border);
          color: var(--mbl-ok);
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
        }
        .mbl-ok-txt {
          flex: 1;
          min-width: 0;
        }
        .mbl-ok-txt strong {
          display: block;
          font-size: 13px;
          font-weight: 700;
          color: var(--mbl-text);
        }
        .mbl-ok-txt p {
          margin: 3px 0 0;
          font-size: 12px;
          line-height: 1.45;
          color: var(--mbl-muted);
        }

        /* Resumen a borrar */
        .mbl-resumen-borrar {
          padding: 13px 14px;
          border-radius: 12px;
          border: 1px solid var(--mbl-err-border);
          background: var(--mbl-card);
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .mbl-resumen-cab {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 8px;
          font-size: 12.5px;
        }
        .mbl-resumen-cab strong {
          color: var(--mbl-err);
        }
        .mbl-respaldo-dato {
          font-size: 11.5px;
          font-weight: 600;
          color: var(--mbl-muted);
          font-variant-numeric: tabular-nums;
        }
        .mbl-lista-borrar {
          margin: 0;
          padding: 0;
          list-style: none;
          max-height: 132px;
          overflow-y: auto;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .mbl-item-borrar {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 7px 10px;
          border-radius: 8px;
          background: var(--mbl-err-bg);
          border: 1px solid var(--mbl-err-border);
          font-size: 12px;
        }
        .mbl-item-nombre {
          font-weight: 600;
          color: var(--mbl-text);
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .mbl-item-fecha {
          font-size: 11px;
          color: var(--mbl-err);
          white-space: nowrap;
          flex-shrink: 0;
          font-variant-numeric: tabular-nums;
        }

        .mbl-conservados {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 6px;
          margin-top: 6px;
          font-size: 11.5px;
          color: var(--mbl-muted);
        }
        .mbl-chip-ok {
          padding: 2px 8px;
          border-radius: 6px;
          border: 1px solid var(--mbl-ok-border);
          background: var(--mbl-bg);
          color: var(--mbl-ok);
          font-size: 11px;
          font-weight: 600;
        }

        /* Confirmación */
        .mbl-confirmacion {
          padding: 13px 14px;
          border-radius: 12px;
          border: 1px solid var(--mbl-warn-border);
          background: var(--mbl-warn-bg);
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .mbl-confirmacion-aviso {
          display: flex;
          align-items: flex-start;
          gap: 8px;
          font-size: 12px;
          line-height: 1.4;
          color: var(--mbl-warn);
        }
        .mbl-campos {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }
        .mbl-campo {
          display: flex;
          flex-direction: column;
          gap: 5px;
          font-size: 11.5px;
          color: var(--mbl-text);
        }
        .mbl-input {
          width: 100%;
          height: 36px;
          padding: 0 11px;
          border-radius: 8px;
          border: 1px solid var(--mbl-border-fuerte);
          background: var(--mbl-input);
          color: var(--mbl-text);
          font-size: 12.5px;
          outline: none;
          transition: border-color 140ms ease;
        }
        .mbl-input:focus {
          border-color: var(--mbl-accent);
        }
        .mbl-input-mayus {
          text-transform: uppercase;
          font-weight: 700;
          letter-spacing: 0.04em;
        }

        /* Historial */
        .mbl-historial {
          display: flex;
          flex-direction: column;
        }
        .mbl-lista-actas {
          margin: 0;
          padding: 0;
          list-style: none;
          display: flex;
          flex-direction: column;
          gap: 8px;
        }
        .mbl-acta-item {
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
          padding: 11px 13px;
          border-radius: 11px;
          border: 1px solid var(--mbl-border);
          background: var(--mbl-card);
        }
        .mbl-acta-info {
          min-width: 0;
        }
        .mbl-acta-info strong {
          display: block;
          font-size: 12.5px;
          font-weight: 700;
          color: var(--mbl-text);
        }
        .mbl-acta-info small {
          display: block;
          margin-top: 2px;
          font-size: 11.5px;
          color: var(--mbl-muted);
        }

        .mbl-estado-centro {
          min-height: 190px;
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          gap: 8px;
          padding: 20px;
          color: var(--mbl-muted);
          font-size: 12.5px;
        }
        .mbl-estado-centro strong {
          color: var(--mbl-text);
          font-size: 13.5px;
        }
        .mbl-estado-centro p {
          margin: 0;
          max-width: 340px;
          line-height: 1.45;
        }
        .mbl-spinner {
          width: 24px;
          height: 24px;
          border-radius: 999px;
          border: 2.5px solid var(--mbl-border-fuerte);
          border-top-color: var(--mbl-accent);
          animation: mbl-girar 0.75s linear infinite;
        }
        @keyframes mbl-girar {
          to {
            transform: rotate(360deg);
          }
        }

        /* Pie fijo */
        .mbl-pie {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 8px;
          padding: 13px 20px;
          border-top: 1px solid var(--mbl-border);
          background: var(--mbl-card);
        }
        .mbl-btn-secundario,
        .mbl-btn-peligro {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          height: 36px;
          padding: 0 15px;
          border-radius: 9px;
          font-size: 12.5px;
          font-weight: 700;
          cursor: pointer;
          white-space: nowrap;
          transition: background-color 140ms ease, border-color 140ms ease,
            opacity 140ms ease;
        }
        .mbl-btn-chico {
          height: 32px;
          padding: 0 11px;
          font-size: 12px;
        }
        .mbl-btn-secundario {
          border: 1px solid var(--mbl-border-fuerte);
          background: var(--mbl-bg);
          color: var(--mbl-text);
        }
        .mbl-btn-secundario:hover:not(:disabled) {
          background: var(--mbl-hover);
        }
        .mbl-btn-peligro {
          border: 1px solid transparent;
          background: var(--mbl-btn-err);
          color: #ffffff;
        }
        .mbl-btn-peligro:hover:not(:disabled) {
          background: var(--mbl-btn-err-hover);
        }
        .mbl-btn-secundario:disabled,
        .mbl-btn-peligro:disabled {
          opacity: 0.45;
          cursor: not-allowed;
        }

        @media (max-width: 560px) {
          .mbl-campos {
            grid-template-columns: 1fr;
          }
          .mbl-opcion {
            flex-wrap: wrap;
          }
        }
      `}</style>
    </div>
  );
}
