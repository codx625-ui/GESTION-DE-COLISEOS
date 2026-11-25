"use client";

import React, { useEffect, useRef, useState } from "react";
import { useEvento } from "@/contexto/EventoContexto";
import { apiGallera } from "@/servicios/apiServicio";
import { AuditoriaEvento, RolUsuario } from "@/types/gallera";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import {
  IconoBajar,
  IconoRecibo,
  IconoRotar,
} from "@/componentes/comunes/Iconos";

const ROLES: { valor: RolUsuario; etiqueta: string }[] = [
  { valor: "Duenio", etiqueta: "Dueño" },
  { valor: "Administrador", etiqueta: "Administrador" },
  { valor: "Tesorero", etiqueta: "Tesorería" },
  { valor: "JuezPelea", etiqueta: "Juez de ruedo" },
  { valor: "OperadorEmparejamientosPactos", etiqueta: "Emparejamientos y pactos" },
  { valor: "MesaInscripcionBalanza", etiqueta: "Inscripción y balanza" },
  { valor: "OperadorApuestas", etiqueta: "Apuestas" },
  { valor: "Taquilla", etiqueta: "Taquilla" },
];

const formatearSoles = (monto: number) =>
  `S/ ${monto.toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatearFecha = (fecha: string) =>
  new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    dateStyle: "short",
    timeStyle: "medium",
  }).format(new Date(fecha));

const formatearSoloFecha = (fecha: string) =>
  new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    dateStyle: "short",
  }).format(new Date(fecha));

const formatearSoloHora = (fecha: string) =>
  new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    timeStyle: "medium",
  }).format(new Date(fecha));

const detectarOrigenRegistro = (
  registro: AuditoriaEvento["registros"][number]
) => {
  const esPorDuenio =
    Boolean(registro.hechoPorDuenio) ||
    registro.nombreCompleto.toLowerCase().includes("hecho por el dueño");
  const esPorAdmin =
    !esPorDuenio &&
    (Boolean(registro.hechoPorAdministrador) ||
      registro.nombreCompleto.toLowerCase().includes("hecho por el admin"));

  return { esPorDuenio, esPorAdmin };
};

export default function PaginaAuditoria() {
  const { eventoActual, eventos, seleccionarEvento } = useEvento();
  const [auditoria, setAuditoria] = useState<AuditoriaEvento | null>(null);
  const [rolSeleccionado, setRolSeleccionado] = useState<RolUsuario | "">("");
  const [pagina, setPagina] = useState(1);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recarga, setRecarga] = useState(0);
  const [menuRolAbierto, setMenuRolAbierto] = useState(false);

  const dropdownRolRef = useRef<HTMLDivElement | null>(null);
  const eventoId = eventoActual?.id;

  useEffect(() => {
    if (!menuRolAbierto) return;

    const manejarClickFuera = (event: MouseEvent) => {
      if (
        dropdownRolRef.current &&
        !dropdownRolRef.current.contains(event.target as Node)
      ) {
        setMenuRolAbierto(false);
      }
    };

    const manejarTecla = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuRolAbierto(false);
    };

    document.addEventListener("mousedown", manejarClickFuera);
    document.addEventListener("keydown", manejarTecla);
    return () => {
      document.removeEventListener("mousedown", manejarClickFuera);
      document.removeEventListener("keydown", manejarTecla);
    };
  }, [menuRolAbierto]);

  useEffect(() => {
    if (!eventoId) {
      const t = window.setTimeout(() => setCargando(false), 0);
      return () => window.clearTimeout(t);
    }
    let cancelado = false;

    const cargar = async () => {
      try {
        const resultado = await apiGallera.obtenerAuditoriaEvento(
          eventoId,
          rolSeleccionado || undefined,
          pagina
        );
        if (cancelado) return;
        setAuditoria(resultado);
        setPagina(resultado.pagina);
        setError(null);
      } catch (err: unknown) {
        if (cancelado) return;
        setError(
          err instanceof Error
            ? err.message
            : "No se pudo cargar la auditoría."
        );
      } finally {
        if (!cancelado) setCargando(false);
      }
    };

    void cargar();
    return () => {
      cancelado = true;
    };
  }, [eventoId, pagina, recarga, rolSeleccionado]);

  const etiquetaRol = (rol: RolUsuario) =>
    ROLES.find((opcion) => opcion.valor === rol)?.etiqueta ?? rol;

  const cambiarFiltroRol = (nuevoRol: RolUsuario | "") => {
    setCargando(true);
    setPagina(1);
    setRolSeleccionado(nuevoRol);
  };

  const totalAccionesEvento = auditoria
    ? auditoria.resumenPorRol.reduce(
        (acum, item) => acum + item.cantidadAcciones,
        0
      )
    : 0;

  const totalMontoEvento = auditoria
    ? auditoria.resumenPorRol.reduce(
        (acum, item) => acum + item.montoTotalOperacionesSoles,
        0
      )
    : 0;

  const textoFiltroRol = rolSeleccionado
    ? etiquetaRol(rolSeleccionado)
    : "Todos los roles";

  useSincronizarMensajeCabecera(
    "auditoria-error",
    error
      ? {
          tipo: "error",
          texto: error,
          alCerrar: () => setError(null),
        }
      : null
  );

  return (
    <ProtectorRuta
      rolesPermitidos={["Administrador"]}
      soloLecturaAdministrador
      requiereEventoActivo={false}
    >
      <section className="aud-pantalla" aria-label="Auditoría de operaciones">
        {!eventoActual && (
          <div className="aud-estado-centrado">
            <div className="aud-vacio">
              Seleccione o cree un evento para consultar su historial de
              operaciones.
            </div>
          </div>
        )}

        {eventoActual && cargando && auditoria?.eventoId !== eventoActual.id && (
          <div className="p-4">
            <EsqueletoCarga
              variante="tabla"
              mensaje="Cargando auditoría del evento..."
            />
          </div>
        )}

        {eventoActual && auditoria?.eventoId === eventoActual.id && (
          <div className="aud-workspace">
            {/* Panel izquierdo: Resumen por rol */}
            <aside className="aud-col-resumen" aria-label="Resumen por rol">
              <div className="aud-col-cabecera aud-resumen-cabecera">
                <div>
                  <h2>Resumen por rol</h2>
                  <p>Totales globales del evento</p>
                </div>
                {rolSeleccionado && (
                  <button
                    type="button"
                    className="aud-link-limpiar"
                    onClick={() => cambiarFiltroRol("")}
                  >
                    Ver todos
                  </button>
                )}
              </div>

              <div className="aud-kpi-strip">
                <div className="aud-kpi-item">
                  <span>Operaciones</span>
                  <strong>{totalAccionesEvento}</strong>
                </div>
                <div className="aud-kpi-divisor" aria-hidden="true" />
                <div className="aud-kpi-item">
                  <span>Monto asociado</span>
                  <strong className="aud-monto-texto">
                    {formatearSoles(totalMontoEvento)}
                  </strong>
                </div>
              </div>

              <div className="aud-scroll-margen aud-resumen-scroll-wrap">
                <div className="aud-scroll-area aud-resumen-lista">
                  {auditoria.resumenPorRol.length === 0 ? (
                    <div className="aud-vacio-compacto">
                      Todavía no hay operaciones registradas para este evento.
                    </div>
                  ) : (
                    auditoria.resumenPorRol.map((resumen) => {
                      const activo = rolSeleccionado === resumen.rol;
                      return (
                        <article
                          key={resumen.rol}
                          onClick={() =>
                            cambiarFiltroRol(activo ? "" : resumen.rol)
                          }
                          role="button"
                          tabIndex={0}
                          onKeyDown={(e) => {
                            if (e.key === "Enter" || e.key === " ") {
                              e.preventDefault();
                              cambiarFiltroRol(activo ? "" : resumen.rol);
                            }
                          }}
                          aria-pressed={activo}
                          className={`aud-rol-card ${
                            activo ? "aud-rol-card-activa" : ""
                          }`}
                        >
                          <div className="aud-rol-top">
                            <p className="aud-rol-nombre">
                              {etiquetaRol(resumen.rol)}
                            </p>
                            <div className="aud-rol-top-der">
                              {(resumen.cantidadPorDuenio ?? 0) > 0 && (
                                <span className="aud-rol-admin-nota">
                                  {resumen.cantidadPorDuenio} Dueño
                                </span>
                              )}
                              {(resumen.cantidadPorAdministrador ?? 0) > 0 && (
                                <span className="aud-rol-admin-nota">
                                  {resumen.cantidadPorAdministrador} Admin
                                </span>
                              )}
                              <span className="aud-rol-contador">
                                {resumen.cantidadAcciones}
                              </span>
                            </div>
                          </div>

                          <div className="aud-rol-metrica">
                            <span className="aud-rol-monto">
                              {formatearSoles(resumen.montoTotalOperacionesSoles)}
                            </span>
                            {resumen.ultimaActividad && (
                              <span className="aud-rol-fecha">
                                {formatearFecha(resumen.ultimaActividad)}
                              </span>
                            )}
                          </div>
                        </article>
                      );
                    })
                  )}
                </div>
              </div>
            </aside>

            {/* Panel derecho: Historial de operaciones */}
            <section
              className="aud-col-historial"
              aria-label="Historial de operaciones"
            >
              <div className="aud-col-cabecera aud-historial-cabecera">
                <div className="aud-historial-titulo">
                  <h2>Historial de operaciones</h2>
                </div>

                <div className="aud-controles">
                  {eventos.length > 1 && (
                    <select
                      aria-label="Seleccionar evento a auditar"
                      value={eventoActual?.id ?? ""}
                      onChange={(e) => {
                        const id = Number(e.target.value);
                        if (id > 0) {
                          setCargando(true);
                          setPagina(1);
                          void seleccionarEvento(id);
                        }
                      }}
                      className="aud-select-evento"
                    >
                      {eventos.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          Evento N.° {ev.numeroEvento ?? ev.id} · {ev.nombre}
                        </option>
                      ))}
                    </select>
                  )}

                  {/* Control personalizado para filtro de Rol */}
                  <div className="aud-filtro-rol" ref={dropdownRolRef}>
                    <span id="aud-filtro-rol-etiqueta" className="aud-filtro-label">
                      Rol
                    </span>
                    <div className="aud-dropdown">
                      <button
                        type="button"
                        aria-labelledby="aud-filtro-rol-etiqueta"
                        aria-haspopup="listbox"
                        aria-expanded={menuRolAbierto}
                        onClick={() => setMenuRolAbierto((abierto) => !abierto)}
                        className="aud-dropdown-btn"
                      >
                        <span className="aud-dropdown-valor">
                          {textoFiltroRol}
                        </span>
                        <IconoBajar
                          className={`aud-dropdown-chevron ${
                            menuRolAbierto ? "aud-dropdown-chevron-abierto" : ""
                          }`}
                          aria-hidden="true"
                        />
                      </button>

                      {menuRolAbierto && (
                        <ul
                          role="listbox"
                          aria-label="Filtrar por rol"
                          className="aud-dropdown-menu"
                        >
                          <li role="option" aria-selected={rolSeleccionado === ""}>
                            <button
                              type="button"
                              className={`aud-dropdown-opcion ${
                                rolSeleccionado === ""
                                  ? "aud-dropdown-opcion-activa"
                                  : ""
                              }`}
                              onClick={() => {
                                setMenuRolAbierto(false);
                                if (rolSeleccionado !== "") cambiarFiltroRol("");
                              }}
                            >
                              Todos los roles
                            </button>
                          </li>
                          {ROLES.map((rol) => {
                            const seleccionada = rolSeleccionado === rol.valor;
                            return (
                              <li
                                key={rol.valor}
                                role="option"
                                aria-selected={seleccionada}
                              >
                                <button
                                  type="button"
                                  className={`aud-dropdown-opcion ${
                                    seleccionada
                                      ? "aud-dropdown-opcion-activa"
                                      : ""
                                  }`}
                                  onClick={() => {
                                    setMenuRolAbierto(false);
                                    if (!seleccionada) {
                                      cambiarFiltroRol(rol.valor);
                                    }
                                  }}
                                >
                                  {rol.etiqueta}
                                </button>
                              </li>
                            );
                          })}
                        </ul>
                      )}
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => {
                      setCargando(true);
                      setRecarga((anterior) => anterior + 1);
                    }}
                    disabled={cargando || !eventoActual}
                    className="aud-boton"
                    title="Actualizar auditoría"
                  >
                    <IconoRotar
                      className={`w-3.5 h-3.5 ${cargando ? "animate-spin" : ""}`}
                    />
                    <span>Actualizar</span>
                  </button>
                </div>
              </div>

              {/* Contenedor con scroll vertical interno sin scroll horizontal */}
              <div className="aud-historial-wrap">
                <div className="aud-scroll-margen aud-historial-scroll-wrap">
                  <div className="aud-scroll-area aud-historial-cuerpo">
                    {cargando ? (
                      <div role="status" className="aud-vacio-interno">
                        Cargando historial...
                      </div>
                    ) : auditoria.registros.length === 0 ? (
                      <div className="aud-vacio-interno">
                        <IconoRecibo className="w-8 h-8 opacity-50" />
                        <p>No hay operaciones para mostrar con este filtro.</p>
                      </div>
                    ) : (
                      <table className="aud-tabla">
                        <colgroup>
                          <col style={{ width: "16%" }} />
                          <col style={{ width: "26%" }} />
                          <col style={{ width: "30%" }} />
                          <col style={{ width: "9%" }} />
                          <col style={{ width: "11%" }} />
                          <col style={{ width: "8%" }} />
                        </colgroup>
                        <thead>
                          <tr>
                            <th className="aud-col-fecha">Fecha (Lima)</th>
                            <th className="aud-col-usuario">Usuario / rol</th>
                            <th className="aud-col-modulo">Módulo y operación</th>
                            <th className="aud-col-registro">Reg.</th>
                            <th className="aud-col-monto">Monto</th>
                            <th className="aud-col-estado">Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {auditoria.registros.map((registro) => {
                            const { esPorDuenio, esPorAdmin } =
                              detectarOrigenRegistro(registro);
                            const esErrorHttp =
                              Number(registro.codigoRespuesta) >= 400;
                            const usuarioSubtitulo = `@${registro.nombreUsuario} · ${etiquetaRol(registro.rol)}`;
                            const tituloOperacion = `${registro.modulo} · ${registro.accion}`;

                            return (
                              <tr key={registro.id}>
                                <td className="aud-col-fecha">
                                  <span className="aud-fecha-dia">
                                    {formatearSoloFecha(registro.fechaRegistro)}
                                  </span>
                                  <span className="aud-fecha-hora">
                                    {formatearSoloHora(registro.fechaRegistro)}
                                  </span>
                                </td>

                                <td className="aud-col-usuario">
                                  <div className="aud-celda-stack">
                                    <strong
                                      className="aud-celda-titulo aud-truncar"
                                      title={registro.nombreCompleto}
                                    >
                                      {registro.nombreCompleto}
                                    </strong>
                                    <div className="aud-usuario-meta">
                                      <span
                                        className="aud-usuario-handle"
                                        title={usuarioSubtitulo}
                                      >
                                        {usuarioSubtitulo}
                                      </span>
                                      {esPorDuenio && (
                                        <span className="aud-huella-admin">
                                          Dueño
                                        </span>
                                      )}
                                      {esPorAdmin && (
                                        <span className="aud-huella-admin">
                                          Admin
                                        </span>
                                      )}
                                    </div>
                                  </div>
                                </td>

                                <td className="aud-col-modulo">
                                  <div className="aud-celda-stack">
                                    <strong
                                      className="aud-celda-titulo aud-truncar"
                                      title={tituloOperacion}
                                    >
                                      {tituloOperacion}
                                    </strong>
                                    <div className="aud-ruta-fila">
                                      <span className="aud-metodo-tag">
                                        {registro.metodoHttp}
                                      </span>
                                      <span
                                        className="aud-ruta-texto"
                                        title={registro.ruta}
                                      >
                                        {registro.ruta}
                                      </span>
                                    </div>
                                  </div>
                                </td>

                                <td className="aud-col-registro aud-registro-id">
                                  {registro.registroId
                                    ? `#${registro.registroId}`
                                    : "—"}
                                </td>

                                <td className="aud-col-monto aud-monto">
                                  {formatearSoles(registro.montoRegistradoSoles)}
                                </td>

                                <td className="aud-col-estado">
                                  <span
                                    className={`aud-codigo ${
                                      esErrorHttp ? "aud-codigo-error" : ""
                                    }`}
                                  >
                                    {registro.codigoRespuesta}
                                  </span>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    )}
                  </div>
                </div>
              </div>

              {/* Paginación fija debajo */}
              {!cargando && auditoria.cantidadTotalRegistros > 0 && (
                <footer className="aud-paginacion">
                  <p>
                    Mostrando{" "}
                    <strong>
                      {(pagina - 1) * auditoria.tamanoPagina + 1}–
                      {Math.min(
                        pagina * auditoria.tamanoPagina,
                        auditoria.cantidadTotalRegistros
                      )}
                    </strong>{" "}
                    de <strong>{auditoria.cantidadTotalRegistros}</strong>{" "}
                    operaciones
                  </p>
                  <div className="aud-paginacion-botones">
                    <button
                      type="button"
                      disabled={pagina <= 1}
                      onClick={() => {
                        setCargando(true);
                        setPagina((actual) => actual - 1);
                      }}
                      className="aud-boton aud-boton-pag"
                    >
                      Anterior
                    </button>
                    <button
                      type="button"
                      disabled={
                        pagina * auditoria.tamanoPagina >=
                        auditoria.cantidadTotalRegistros
                      }
                      onClick={() => {
                        setCargando(true);
                        setPagina((actual) => actual + 1);
                      }}
                      className="aud-boton aud-boton-pag"
                    >
                      Siguiente
                    </button>
                  </div>
                </footer>
              )}
            </section>
          </div>
        )}

        <style>{`
          .aud-pantalla {
            --aud-viewport-offset: 84px;

            --aud-surface: #12161e;
            --aud-surface-panel: #161b24;
            --aud-card-bg: #1c222e;
            --aud-card-hover: #222938;
            --aud-card-border: rgba(255, 255, 255, 0.08);
            --aud-row-hover: rgba(255, 255, 255, 0.035);
            --aud-divider: rgba(255, 255, 255, 0.08);
            --aud-control-bg: #1a202c;
            --aud-control-hover: #222938;
            --aud-control-border: rgba(255, 255, 255, 0.13);
            --aud-text: #eef1f6;
            --aud-muted: #8b95a5;
            --aud-accent: #6aa9dc;
            --aud-accent-soft: rgba(106, 169, 220, 0.12);
            --aud-pill-bg: rgba(255, 255, 255, 0.08);

            --aud-monto: #22c55e;

            --aud-badge-bg: #10241b;
            --aud-badge-border: rgba(116, 179, 145, 0.22);
            --aud-badge-text: #86b89e;

            --aud-err-bg: rgba(239, 68, 68, 0.12);
            --aud-err-border: rgba(239, 68, 68, 0.3);
            --aud-err-text: #fca5a5;

            --aud-warn-bg: rgba(234, 179, 8, 0.12);
            --aud-warn-border: rgba(234, 179, 8, 0.3);
            --aud-warn-text: #facc15;

            --aud-scroll-thumb: #363e4f;
            --aud-scroll-thumb-hover: #4f5b72;

            font-family: inherit;
            display: flex;
            flex-direction: column;
            gap: 12px;
            height: calc(100dvh - var(--aud-viewport-offset));
            min-height: 520px;
            overflow: hidden;
            color: var(--aud-text);
          }

          body[data-tema="claro"] .aud-pantalla {
            --aud-surface: #ffffff;
            --aud-surface-panel: #f8fafc;
            --aud-card-bg: #ffffff;
            --aud-card-hover: #f1f5f9;
            --aud-card-border: rgba(15, 23, 42, 0.09);
            --aud-row-hover: rgba(15, 23, 42, 0.03);
            --aud-divider: rgba(15, 23, 42, 0.08);
            --aud-control-bg: #ffffff;
            --aud-control-hover: #f1f5f9;
            --aud-control-border: rgba(15, 23, 42, 0.15);
            --aud-text: #0f172a;
            --aud-muted: #64748b;
            --aud-accent: #1d5b8c;
            --aud-accent-soft: rgba(29, 91, 140, 0.08);
            --aud-pill-bg: rgba(15, 23, 42, 0.06);
            --aud-monto: #059669;
            --aud-badge-bg: #f0fdf4;
            --aud-badge-border: #bbf7d0;
            --aud-badge-text: #15803d;
            --aud-err-bg: #fef2f2;
            --aud-err-border: #fecaca;
            --aud-err-text: #b91c1c;
            --aud-warn-bg: #fefce8;
            --aud-warn-border: #fde047;
            --aud-warn-text: #854d0e;
            --aud-scroll-thumb: #cbd5e1;
            --aud-scroll-thumb-hover: #94a3b8;
          }

          /* Alertas y estados */
          .aud-alerta-error {
            flex-shrink: 0;
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 10px 14px;
            border: 1px solid var(--aud-err-border);
            border-radius: 10px;
            background: var(--aud-err-bg);
            color: var(--aud-err-text);
            font-size: 12.5px;
          }
          .aud-alerta-error p { margin: 0; }

          .aud-estado-centrado {
            flex: 1;
            min-height: 0;
            display: flex;
            align-items: center;
            justify-content: center;
          }
          .aud-vacio {
            padding: 28px;
            border-radius: 12px;
            background: var(--aud-surface-panel);
            text-align: center;
            font-size: 13.5px;
            color: var(--aud-muted);
          }

          /* Layout principal en dos paneles: barra izquierda más delgada para liberar espacio a la tabla */
          .aud-workspace {
            flex: 1;
            min-height: 0;
            display: grid;
            grid-template-columns: 272px minmax(0, 1fr);
            border-radius: 12px;
            background: var(--aud-surface);
            border: 1px solid var(--aud-divider);
            overflow: hidden;
          }

          .aud-col-resumen,
          .aud-col-historial {
            display: flex;
            flex-direction: column;
            min-height: 0;
            min-width: 0;
            overflow: hidden;
          }
          .aud-col-resumen {
            background: var(--aud-surface-panel);
            border-right: 1px solid var(--aud-divider);
          }

          .aud-col-cabecera {
            flex-shrink: 0;
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            padding: 12px 16px;
            border-bottom: 1px solid var(--aud-divider);
          }
          .aud-resumen-cabecera {
            padding: 12px 14px;
          }
          .aud-col-cabecera h2 {
            margin: 0;
            font-size: 15px;
            font-weight: 600;
            letter-spacing: -0.01em;
            line-height: 1.25;
            color: var(--aud-text);
          }
          .aud-col-cabecera p {
            margin: 2px 0 0;
            font-size: 11px;
            line-height: 1.3;
            color: var(--aud-muted);
          }

          /* Bloque de totales más pequeño y sobrio */
          .aud-kpi-strip {
            flex-shrink: 0;
            display: grid;
            grid-template-columns: auto 1px 1fr;
            align-items: center;
            gap: 14px;
            padding: 10px 14px;
            border-bottom: 1px solid var(--aud-divider);
          }
          .aud-kpi-item {
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            text-align: left;
            gap: 2px;
            min-width: 0;
          }
          .aud-kpi-item span {
            font-size: 10.5px;
            line-height: 1.2;
            color: var(--aud-muted);
          }
          .aud-kpi-item strong {
            font-size: 17px;
            font-weight: 600;
            line-height: 1.15;
            font-variant-numeric: tabular-nums;
            color: var(--aud-text);
            white-space: nowrap;
          }
          .aud-monto-texto {
            color: var(--aud-monto) !important;
          }
          .aud-kpi-divisor {
            width: 1px;
            height: 28px;
            background: var(--aud-divider);
          }

          /* Scroll vertical limpio */
          .aud-scroll-margen {
            flex: 1;
            min-height: 0;
            display: flex;
            flex-direction: column;
            padding-right: 3px;
            overflow: hidden;
          }

          .aud-scroll-area {
            flex: 1;
            min-height: 0;
            overflow-y: auto;
            overflow-x: hidden;
            scrollbar-width: thin;
            scrollbar-color: var(--aud-scroll-thumb) transparent;
          }
          .aud-scroll-area::-webkit-scrollbar {
            width: 5px;
            height: 5px;
          }
          .aud-scroll-area::-webkit-scrollbar-button {
            display: none;
            width: 0;
            height: 0;
          }
          .aud-scroll-area::-webkit-scrollbar-track {
            background: transparent;
          }
          .aud-scroll-area::-webkit-scrollbar-thumb {
            background: var(--aud-scroll-thumb);
            border-radius: 9999px;
          }
          .aud-scroll-area::-webkit-scrollbar-thumb:hover {
            background: var(--aud-scroll-thumb-hover);
          }
          .aud-scroll-area::-webkit-scrollbar-corner {
            background: transparent;
          }

          /* Lista de tarjetas de rol delgadas y compactas */
          .aud-link-limpiar {
            border: none;
            background: transparent;
            padding: 2px 6px;
            font-size: 11px;
            font-weight: 600;
            color: var(--aud-accent);
            cursor: pointer;
            transition: opacity 150ms ease;
          }
          .aud-link-limpiar:hover {
            opacity: 0.85;
            text-decoration: underline;
          }

          .aud-resumen-lista {
            display: flex;
            flex-direction: column;
            gap: 6px;
            padding: 10px 8px 10px 12px;
          }
          .aud-vacio-compacto {
            padding: 20px 12px;
            text-align: center;
            font-size: 12px;
            color: var(--aud-muted);
          }

          .aud-rol-card {
            display: flex;
            flex-direction: column;
            gap: 4px;
            padding: 8px 10px;
            border: 1px solid var(--aud-card-border);
            border-radius: 8px;
            background: var(--aud-card-bg);
            cursor: pointer;
            transition: background-color 150ms ease, border-color 150ms ease;
          }
          .aud-rol-card:hover {
            background: var(--aud-card-hover);
            border-color: var(--aud-control-border);
          }
          .aud-rol-card-activa {
            background: var(--aud-accent-soft);
            border-color: var(--aud-accent);
          }
          .aud-rol-top {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 6px;
            min-width: 0;
          }
          .aud-rol-top-der {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            flex-shrink: 0;
          }
          .aud-rol-nombre {
            margin: 0;
            font-size: 12.5px;
            font-weight: 600;
            line-height: 1.2;
            color: var(--aud-text);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .aud-rol-contador {
            flex-shrink: 0;
            min-width: 20px;
            height: 20px;
            padding: 0 5px;
            border-radius: 9999px;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            background: var(--aud-pill-bg);
            font-size: 11px;
            font-weight: 600;
            font-variant-numeric: tabular-nums;
            color: var(--aud-text);
          }
          .aud-rol-metrica {
            display: flex;
            align-items: baseline;
            justify-content: space-between;
            gap: 6px;
          }
          .aud-rol-monto {
            font-size: 12px;
            font-weight: 600;
            font-variant-numeric: tabular-nums;
            color: var(--aud-monto);
            white-space: nowrap;
          }
          .aud-rol-fecha {
            font-size: 10.5px;
            color: var(--aud-muted);
            white-space: nowrap;
            font-variant-numeric: tabular-nums;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .aud-rol-admin-nota,
          .aud-huella-admin {
            display: inline-flex;
            align-items: center;
            padding: 1px 5px;
            border-radius: 9999px;
            font-size: 9.5px;
            font-weight: 600;
            line-height: 1.3;
            background: var(--aud-warn-bg);
            border: 1px solid var(--aud-warn-border);
            color: var(--aud-warn-text);
            white-space: nowrap;
          }

          /* Controles superiores compactos */
          .aud-controles {
            display: flex;
            align-items: center;
            gap: 8px;
            flex-shrink: 0;
          }
          .aud-filtro-rol {
            display: flex;
            align-items: center;
            gap: 6px;
          }
          .aud-filtro-label {
            font-size: 11.5px;
            font-weight: 600;
            color: var(--aud-muted);
          }
          .aud-dropdown {
            position: relative;
          }
          .aud-dropdown-btn {
            display: inline-flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            height: 32px;
            min-width: 158px;
            padding: 0 10px;
            border: 1px solid var(--aud-control-border);
            border-radius: 8px;
            background: var(--aud-control-bg);
            color: var(--aud-text);
            font-family: inherit;
            font-size: 12px;
            font-weight: 500;
            cursor: pointer;
            transition: background-color 150ms ease, border-color 150ms ease;
          }
          .aud-dropdown-btn:hover {
            background: var(--aud-control-hover);
            border-color: var(--aud-accent);
          }
          .aud-dropdown-valor {
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .aud-dropdown-chevron {
            flex-shrink: 0;
            color: var(--aud-muted);
            transition: transform 150ms ease;
          }
          .aud-dropdown-chevron-abierto {
            transform: rotate(180deg);
          }
          .aud-dropdown-menu {
            position: absolute;
            top: calc(100% + 4px);
            right: 0;
            z-index: 30;
            min-width: 204px;
            max-height: 260px;
            overflow-y: auto;
            margin: 0;
            padding: 4px;
            list-style: none;
            border: 1px solid var(--aud-control-border);
            border-radius: 8px;
            background: var(--aud-control-bg);
            box-shadow: 0 12px 28px rgba(0, 0, 0, 0.38);
          }
          .aud-dropdown-opcion {
            width: 100%;
            display: block;
            text-align: left;
            padding: 6px 10px;
            border: none;
            border-radius: 6px;
            background: transparent;
            color: var(--aud-text);
            font-family: inherit;
            font-size: 12px;
            cursor: pointer;
            transition: background-color 150ms ease;
          }
          .aud-dropdown-opcion:hover {
            background: var(--aud-control-hover);
          }
          .aud-dropdown-opcion-activa {
            background: var(--aud-accent-soft);
            color: var(--aud-accent);
            font-weight: 600;
          }

          .aud-select-evento {
            height: 32px;
            max-width: 185px;
            padding: 0 10px;
            border: 1px solid var(--aud-control-border);
            border-radius: 8px;
            background: var(--aud-control-bg);
            color: var(--aud-text);
            font-family: inherit;
            font-size: 12px;
            font-weight: 500;
            outline: none;
            transition: border-color 150ms ease;
          }
          .aud-select-evento:focus {
            border-color: var(--aud-accent);
          }

          .aud-boton {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            height: 32px;
            padding: 0 12px;
            border: 1px solid var(--aud-control-border);
            border-radius: 8px;
            background: var(--aud-control-bg);
            color: var(--aud-text);
            font-family: inherit;
            font-size: 12px;
            font-weight: 600;
            cursor: pointer;
            transition: background-color 150ms ease, border-color 150ms ease;
          }
          .aud-boton:hover:not(:disabled) {
            background: var(--aud-control-hover);
            border-color: var(--aud-accent);
          }
          .aud-boton:disabled {
            opacity: 0.5;
            color: #ffffff;
            cursor: not-allowed;
          }
          body[data-tema="claro"] .aud-boton:disabled {
            color: #0f172a;
          }

          /* Contenedor de tabla */
          .aud-historial-wrap {
            position: relative;
            flex: 1;
            min-height: 0;
            display: flex;
            flex-direction: column;
            overflow: hidden;
          }
          .aud-historial-wrap::after {
            content: "";
            position: absolute;
            left: 0;
            right: 10px;
            bottom: 0;
            height: 18px;
            pointer-events: none;
            z-index: 3;
            background: linear-gradient(
              to bottom,
              transparent 0%,
              var(--aud-surface) 90%
            );
          }

          .aud-historial-cuerpo {
            padding-bottom: 18px;
          }

          .aud-vacio-interno {
            height: 100%;
            min-height: 220px;
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 10px;
            padding: 24px 16px;
            text-align: center;
            font-size: 13px;
            color: var(--aud-muted);
          }

          /* Tabla 100% ajustada al ancho disponible, sin scroll horizontal */
          .aud-tabla {
            width: 100%;
            table-layout: fixed;
            border-collapse: separate;
            border-spacing: 0;
            text-align: left;
            font-size: 12px;
          }
          .aud-tabla thead th {
            position: sticky;
            top: 0;
            z-index: 4;
            padding: 9px 8px;
            font-size: 10px;
            font-weight: 600;
            text-transform: uppercase;
            letter-spacing: 0.04em;
            color: var(--aud-muted);
            background: var(--aud-surface);
            border-bottom: 1px solid var(--aud-divider);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .aud-tabla thead th:first-child {
            padding-left: 14px;
          }
          .aud-tabla thead th:last-child {
            padding-right: 12px;
          }
          .aud-tabla tbody tr {
            height: 52px;
            transition: background-color 150ms ease;
          }
          .aud-tabla tbody tr:hover {
            background: var(--aud-row-hover);
          }
          .aud-tabla td {
            padding: 8px 8px;
            vertical-align: middle;
            border-bottom: 1px solid var(--aud-divider);
            color: var(--aud-text);
            overflow: hidden;
          }
          .aud-tabla td:first-child {
            padding-left: 14px;
          }
          .aud-tabla td:last-child {
            padding-right: 12px;
          }
          .aud-tabla tbody tr:last-child td {
            border-bottom: none;
          }

          .aud-col-registro {
            text-align: left;
          }
          .aud-col-monto {
            text-align: right;
          }
          .aud-col-estado {
            text-align: center;
          }

          /* Fecha y hora compacta */
          .aud-fecha-dia {
            display: block;
            font-size: 11.5px;
            font-weight: 500;
            line-height: 1.25;
            color: var(--aud-text);
            font-variant-numeric: tabular-nums;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .aud-fecha-hora {
            display: block;
            margin-top: 2px;
            font-size: 10.5px;
            line-height: 1.25;
            color: var(--aud-muted);
            font-variant-numeric: tabular-nums;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          /* Celdas de dos líneas compactas */
          .aud-celda-stack {
            min-width: 0;
            display: flex;
            flex-direction: column;
          }
          .aud-celda-titulo {
            display: block;
            font-size: 12px;
            font-weight: 600;
            line-height: 1.25;
            color: var(--aud-text);
          }
          .aud-truncar {
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          .aud-usuario-meta {
            display: flex;
            align-items: center;
            gap: 5px;
            margin-top: 2px;
            min-width: 0;
          }
          .aud-usuario-handle {
            min-width: 0;
            font-size: 11px;
            line-height: 1.25;
            color: var(--aud-muted);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .aud-usuario-meta .aud-huella-admin {
            flex-shrink: 0;
          }

          .aud-ruta-fila {
            display: flex;
            align-items: center;
            gap: 5px;
            margin-top: 2px;
            min-width: 0;
          }
          .aud-metodo-tag {
            flex-shrink: 0;
            display: inline-flex;
            align-items: center;
            padding: 1px 4px;
            border-radius: 3px;
            background: var(--aud-control-bg);
            border: 1px solid var(--aud-divider);
            color: var(--aud-text);
            font-size: 9.5px;
            font-weight: 600;
            line-height: 1.2;
          }
          .aud-ruta-texto {
            flex: 1;
            min-width: 0;
            font-size: 10.5px;
            line-height: 1.25;
            color: var(--aud-muted);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }

          /* Registro, Monto y Estado */
          .aud-registro-id {
            font-size: 11.5px;
            color: var(--aud-muted) !important;
            font-variant-numeric: tabular-nums;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .aud-monto {
            font-size: 12px;
            font-weight: 600;
            font-variant-numeric: tabular-nums;
            color: var(--aud-monto) !important;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .aud-codigo {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 36px;
            padding: 2px 7px;
            border: 1px solid var(--aud-badge-border);
            border-radius: 9999px;
            background: var(--aud-badge-bg);
            color: var(--aud-badge-text);
            font-size: 11px;
            font-weight: 600;
            line-height: 1.2;
            font-variant-numeric: tabular-nums;
          }
          .aud-codigo-error {
            border-color: var(--aud-err-border);
            background: var(--aud-err-bg);
            color: var(--aud-err-text);
          }

          /* Paginación fija debajo */
          .aud-paginacion {
            flex-shrink: 0;
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding: 10px 16px;
            border-top: 1px solid var(--aud-divider);
            background: var(--aud-surface);
            font-size: 11.5px;
            color: var(--aud-muted);
          }
          .aud-paginacion p { margin: 0; }
          .aud-paginacion strong { color: var(--aud-text); font-weight: 600; }
          .aud-paginacion-botones {
            display: flex;
            align-items: center;
            gap: 8px;
          }
          .aud-boton-pag {
            min-width: 80px;
          }

          /* Responsive < 1024px */
          @media (max-width: 1023px) {
            .aud-workspace {
              display: flex;
              flex-direction: column;
            }
            .aud-col-resumen {
              flex-shrink: 0;
              max-height: 220px;
              border-right: none;
              border-bottom: 1px solid var(--aud-divider);
            }
            .aud-col-historial {
              flex: 1;
              min-height: 280px;
            }
            .aud-col-cabecera {
              flex-wrap: wrap;
              padding: 12px 14px;
            }
            .aud-controles {
              width: 100%;
              flex-wrap: wrap;
            }
            .aud-filtro-rol {
              flex: 1;
              min-width: 160px;
            }
            .aud-dropdown,
            .aud-dropdown-btn {
              width: 100%;
            }
            .aud-scroll-area {
              overflow-x: auto;
            }
            .aud-tabla {
              min-width: 620px;
            }
            .aud-paginacion {
              padding: 10px 14px;
            }
          }
        `}</style>
      </section>
    </ProtectorRuta>
  );
}