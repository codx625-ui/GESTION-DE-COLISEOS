"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEvento } from "@/contexto/EventoContexto";
import { apiGallera } from "@/servicios/apiServicio";
import { useTorneoEnVivo } from "@/servicios/useTorneoEnVivo";
import {
  ETIQUETAS_ESTADO_PELEA,
  ETIQUETAS_ESTADO_SANITARIO,
  ETIQUETAS_MOTIVO_FIN,
  ETIQUETAS_RESULTADO_PELEA,
  ETIQUETAS_TIPO_PELEA,
  formatearDuracion,
  formatearFechaLima,
  formatearHoraLima,
  formatearSoles,
  normalizarTextoBusqueda,
  obtenerMensajeError,
} from "@/servicios/utilidadesTorneo";
import type {
  AuditoriaEvento,
  CorteCajaTesoreria,
  GalloCombate,
  PeleaCombate,
  RegistroAuditoria,
  ResumenApuestasEvento,
  ResumenCajaApuestas,
  ResumenLiquidacionFinanciera,
  ResumenTaquilla,
  ResumenTesoreria,
  RolUsuario,
  Galpon,
} from "@/types/gallera";
import {
  IconoBalanza,
  IconoBillete,
  IconoBuscar,
  IconoDados,
  IconoDolar,
  IconoEscudo,
  IconoEspadas,
  IconoIntercambio,
  IconoMazo,
  IconoRecibo,
  IconoTicket,
  IconoUsuarios,
} from "@/componentes/comunes/Iconos";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";

export type RolAuditoriaOperativa =
  | "Taquilla"
  | "MesaInscripcionBalanza"
  | "OperadorEmparejamientosPactos"
  | "JuezPelea"
  | "OperadorApuestas"
  | "Tesorero";

interface MetadatosRol {
  area: string;
  titulo: string;
  subtitulo: string;
}

const METADATOS_ROL: Record<RolAuditoriaOperativa, MetadatosRol> = {
  Taquilla: {
    area: "Taquilla",
    titulo: "Reporte financiero en tiempo real",
    subtitulo: "Control de boletos vendidos, métodos de pago y compradores registrados.",
  },
  MesaInscripcionBalanza: {
    area: "Inscripción y Balanza",
    titulo: "Reporte de registro en tiempo real",
    subtitulo: "Personas inscritas, galpones, pesaje oficial y filtro veterinario.",
  },
  OperadorEmparejamientosPactos: {
    area: "Emparejamientos y programa de combates",
    titulo: "Reporte de programación en tiempo real",
    subtitulo: "Combates pactados, diferencias de peso y desafíos registrados.",
  },
  JuezPelea: {
    area: "Juez de Ruedo",
    titulo: "Auditoría de combates y dictámenes en tiempo real",
    subtitulo: "Estado de peleas, duraciones, fallos y juez responsable.",
  },
  OperadorApuestas: {
    area: "Apuestas P2P",
    titulo: "Reporte financiero y libro en tiempo real",
    subtitulo: "Aportes por pelea, calces, premios, comisiones y flujo de caja.",
  },
  Tesorero: {
    area: "Tesorería",
    titulo: "Estado financiero consolidado y cortes en tiempo real",
    subtitulo: "Ingresos, egresos, balance general del torneo y arqueos de caja.",
  },
};

interface EstadoDatosRol {
  clave: string;
  taquilla: ResumenTaquilla | null;
  galpones: Galpon[];
  gallos: GalloCombate[];
  peleas: PeleaCombate[];
  apuestas: ResumenApuestasEvento | null;
  cajaApuestas: ResumenCajaApuestas | null;
  liquidacion: ResumenLiquidacionFinanciera | null;
  tesoreria: ResumenTesoreria | null;
  cortes: CorteCajaTesoreria[];
  auditoria: AuditoriaEvento | null;
}

function esRegistroDeDuenio(registro: RegistroAuditoria): boolean {
  return (
    Boolean(registro.hechoPorDuenio) ||
    registro.nombreCompleto.toLowerCase().includes("hecho por el dueño")
  );
}

function esRegistroDeAdmin(registro: RegistroAuditoria): boolean {
  return (
    Boolean(registro.hechoPorAdministrador) ||
    registro.nombreCompleto.toLowerCase().includes("hecho por el admin")
  );
}

function obtenerTonoEstadoPelea(
  estado: PeleaCombate["estado"]
): "activo" | "ok" | "alerta" | "error" | "neutro" {
  if (estado === "EnRuedo") return "activo";
  if (estado === "Finalizada") return "ok";
  if (estado === "Pausada") return "alerta";
  if (estado === "Descalificada") return "error";
  return "neutro";
}

function ResaltarTexto({
  texto,
  consulta,
}: {
  texto: string;
  consulta: string;
}) {
  const consultaNorm = consulta
    .trim()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();

  if (!consultaNorm || !texto) return <>{texto}</>;

  const mapaIndices: number[] = [];
  let textoNorm = "";

  for (let i = 0; i < texto.length; i++) {
    const base = texto[i]
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();
    for (let j = 0; j < base.length; j++) {
      textoNorm += base[j];
      mapaIndices.push(i);
    }
  }

  const partes: React.ReactNode[] = [];
  let cursorOrig = 0;
  let buscarDesde = 0;

  while (buscarDesde <= textoNorm.length - consultaNorm.length) {
    const idx = textoNorm.indexOf(consultaNorm, buscarDesde);
    if (idx === -1) break;

    const inicioOrig = mapaIndices[idx];
    const finOrig = mapaIndices[idx + consultaNorm.length - 1] + 1;

    if (inicioOrig > cursorOrig) {
      partes.push(texto.slice(cursorOrig, inicioOrig));
    }
    partes.push(
      <mark key={`${inicioOrig}-${finOrig}`} className="atr-resaltado">
        {texto.slice(inicioOrig, finOrig)}
      </mark>
    );
    cursorOrig = finOrig;
    buscarDesde = idx + consultaNorm.length;
  }

  if (partes.length === 0) return <>{texto}</>;
  if (cursorOrig < texto.length) {
    partes.push(texto.slice(cursorOrig));
  }

  return <>{partes}</>;
}

function CampoBusqueda({
  valor,
  alCambiar,
  placeholder,
  ariaLabel,
  coincidencias,
}: {
  valor: string;
  alCambiar: (nuevoValor: string) => void;
  placeholder: string;
  ariaLabel: string;
  coincidencias?: number;
}) {
  const tieneTexto = valor.trim().length > 0;
  return (
    <div className="atr-buscar-grupo">
      {tieneTexto && typeof coincidencias === "number" && (
        <span className="atr-coincidencias-badge">
          {coincidencias} {coincidencias === 1 ? "resultado" : "resultados"}
        </span>
      )}
      <div className="atr-buscar-wrap">
        <IconoBuscar className="atr-buscar-icono" />
        <input
          type="search"
          value={valor}
          onChange={(e) => alCambiar(e.target.value)}
          placeholder={placeholder}
          aria-label={ariaLabel}
          className={`atr-buscar ${tieneTexto ? "atr-buscar-con-limpiar" : ""}`}
        />
        {tieneTexto && (
          <button
            type="button"
            className="atr-buscar-limpiar"
            onClick={() => alCambiar("")}
            aria-label="Limpiar búsqueda"
            title="Limpiar búsqueda"
          >
            ×
          </button>
        )}
      </div>
    </div>
  );
}

function BloqueBitacoraRol({
  registros,
  etiquetaRol,
}: {
  registros: RegistroAuditoria[];
  etiquetaRol: string;
}) {
  return (
    <div className="atr-tabla-caja">
      <table className="atr-tabla">
        <thead>
          <tr>
            <th>Hora (Lima)</th>
            <th>Responsable</th>
            <th>Módulo / Operación</th>
            <th>Registro</th>
            <th className="atr-der">Monto</th>
            <th className="atr-centro">Estado</th>
          </tr>
        </thead>
        <tbody>
          {registros.length === 0 ? (
            <tr>
              <td colSpan={6} className="atr-vacio-fila">
                Sin operaciones auditadas aún para {etiquetaRol}.
              </td>
            </tr>
          ) : (
            registros.slice(0, 25).map((r) => {
              const esErrorHttp = Number(r.codigoRespuesta) >= 400;
              return (
                <tr key={r.id}>
                  <td className="atr-nowrap atr-suave">
                    {formatearHoraLima(r.fechaRegistro)}
                  </td>
                  <td>
                    <div className="atr-actor">
                      <span className="atr-usuario-pill">
                        @{r.nombreUsuario}
                      </span>
                      {esRegistroDeDuenio(r) ? (
                        <span className="atr-pill-admin">Hecho por Dueño</span>
                      ) : (
                        esRegistroDeAdmin(r) && (
                          <span className="atr-pill-admin">Hecho por Admin</span>
                        )
                      )}
                    </div>
                  </td>
                  <td>
                    <strong className="atr-celda-principal">{r.modulo}</strong>
                    <small className="atr-sub">{r.accion}</small>
                  </td>
                  <td className="atr-suave atr-nowrap">
                    {r.registroId ? `N.° ${r.registroId}` : "—"}
                  </td>
                  <td className="atr-der atr-num atr-monto">
                    {formatearSoles(r.montoRegistradoSoles)}
                  </td>
                  <td className="atr-centro">
                    <span
                      className={`atr-pill-ok ${
                        esErrorHttp ? "atr-pill-error" : ""
                      }`}
                    >
                      {r.codigoRespuesta}
                    </span>
                  </td>
                </tr>
              );
            })
          )}
        </tbody>
      </table>
    </div>
  );
}

export function AuditoriaTiempoRealRol({
  rol,
}: {
  rol: RolAuditoriaOperativa;
}) {
  const { eventoActual, cargando: cargandoEvento } = useEvento();
  const eventoId = eventoActual?.id ?? null;
  const claveActual = eventoId !== null ? `${eventoId}:${rol}` : null;

  const [estado, setEstado] = useState<EstadoDatosRol | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [uiPorClave, setUiPorClave] = useState<{
    clave: string | null;
    busqueda: string;
    pestana: string;
    peleaId: number | null;
  }>({
    clave: null,
    busqueda: "",
    pestana: "principal",
    peleaId: null,
  });

  const uiActual =
    uiPorClave.clave === claveActual
      ? uiPorClave
      : { clave: claveActual, busqueda: "", pestana: "principal", peleaId: null };
  const busqueda = uiActual.busqueda;
  const pestana = uiActual.pestana;
  const peleaApuestaSeleccionada = uiActual.peleaId;

  const setBusqueda = (valor: string) =>
    setUiPorClave({ ...uiActual, clave: claveActual, busqueda: valor });
  const setPestana = (valor: string) =>
    setUiPorClave({ ...uiActual, clave: claveActual, pestana: valor });
  const setPeleaApuestaSeleccionada = (valor: number | null) =>
    setUiPorClave({ ...uiActual, clave: claveActual, peleaId: valor });

  const cargandoRef = useRef(false);
  const claveRef = useRef(claveActual);

  useEffect(() => {
    claveRef.current = claveActual;
  }, [claveActual]);

  const consultarDatosRol = useCallback(
    async (idEvento: number, rolObjetivo: RolAuditoriaOperativa) => {
      if (cargandoRef.current) return;
      cargandoRef.current = true;
      const claveSolicitud = `${idEvento}:${rolObjetivo}`;

      try {
        let taquilla: ResumenTaquilla | null = null;
        let galpones: Galpon[] = [];
        let gallos: GalloCombate[] = [];
        let peleas: PeleaCombate[] = [];
        let apuestas: ResumenApuestasEvento | null = null;
        let cajaApuestas: ResumenCajaApuestas | null = null;
        let liquidacion: ResumenLiquidacionFinanciera | null = null;
        let tesoreria: ResumenTesoreria | null = null;
        let cortes: CorteCajaTesoreria[] = [];
        let auditoria: AuditoriaEvento | null = null;

        const audPromise = apiGallera.obtenerAuditoriaEvento(
          idEvento,
          rolObjetivo as RolUsuario,
          1
        );

        if (rolObjetivo === "Taquilla") {
          const [resTaq, resAud] = await Promise.allSettled([
            apiGallera.obtenerResumenTaquilla(idEvento),
            audPromise,
          ]);
          if (resTaq.status === "fulfilled") taquilla = resTaq.value;
          else if (resTaq.status === "rejected") throw resTaq.reason;
          if (resAud.status === "fulfilled") auditoria = resAud.value;
        } else if (rolObjetivo === "MesaInscripcionBalanza") {
          const [resGalpones, resGallos, resAud] = await Promise.allSettled([
            apiGallera.obtenerGalpones(idEvento),
            apiGallera.obtenerGallos(idEvento, undefined, {
              incluirFotos: false,
            }),
            audPromise,
          ]);
          if (resGalpones.status === "fulfilled") galpones = resGalpones.value;
          if (resGallos.status === "fulfilled") gallos = resGallos.value;
          if (resAud.status === "fulfilled") auditoria = resAud.value;
        } else if (rolObjetivo === "OperadorEmparejamientosPactos") {
          const [resPeleas, resGallos, resAud] = await Promise.allSettled([
            apiGallera.obtenerPeleas(idEvento, undefined, {
              incluirFotos: false,
            }),
            apiGallera.obtenerGallos(idEvento, undefined, {
              incluirFotos: false,
            }),
            audPromise,
          ]);
          if (resPeleas.status === "fulfilled") peleas = resPeleas.value;
          if (resGallos.status === "fulfilled") gallos = resGallos.value;
          if (resAud.status === "fulfilled") auditoria = resAud.value;
        } else if (rolObjetivo === "JuezPelea") {
          const [resPeleas, resAud] = await Promise.allSettled([
            apiGallera.obtenerPeleas(idEvento, undefined, {
              incluirFotos: false,
            }),
            audPromise,
          ]);
          if (resPeleas.status === "fulfilled") peleas = resPeleas.value;
          if (resAud.status === "fulfilled") auditoria = resAud.value;
        } else if (rolObjetivo === "OperadorApuestas") {
          const [resAp, resCaja, resAud] = await Promise.allSettled([
            apiGallera.obtenerResumenApuestas(idEvento),
            apiGallera.obtenerCajaApuestas(idEvento),
            audPromise,
          ]);
          if (resAp.status === "fulfilled") apuestas = resAp.value;
          if (resCaja.status === "fulfilled") cajaApuestas = resCaja.value;
          if (resAud.status === "fulfilled") auditoria = resAud.value;
        } else if (rolObjetivo === "Tesorero") {
          const [resLiq, resTes, resCortes, resAud] = await Promise.allSettled([
            apiGallera.obtenerLiquidacion(idEvento),
            apiGallera.obtenerResumenTesoreria(idEvento),
            apiGallera.obtenerCortesCaja(idEvento),
            audPromise,
          ]);
          if (resLiq.status === "fulfilled") liquidacion = resLiq.value;
          if (resTes.status === "fulfilled") tesoreria = resTes.value;
          if (resCortes.status === "fulfilled") cortes = resCortes.value;
          if (resAud.status === "fulfilled") auditoria = resAud.value;
        }

        if (claveRef.current !== claveSolicitud) return;
        setEstado({
          clave: claveSolicitud,
          taquilla,
          galpones,
          gallos,
          peleas,
          apuestas,
          cajaApuestas,
          liquidacion,
          tesoreria,
          cortes,
          auditoria,
        });
        setError(null);
      } catch (err: unknown) {
        if (claveRef.current !== claveSolicitud) return;
        setError(
          obtenerMensajeError(
            err,
            "No se pudo actualizar el reporte en tiempo real."
          )
        );
      } finally {
        cargandoRef.current = false;
      }
    },
    []
  );

  // Carga inicial y respaldo cada 15 segundos mientras la pestaña esté visible (SSE cubre cambios en tiempo real)
  useEffect(() => {
    if (eventoId === null) return;
    let cancelado = false;

    const ejecutar = () => {
      if (cancelado || document.visibilityState !== "visible") return;
      void consultarDatosRol(eventoId, rol);
    };

    void Promise.resolve().then(() => {
      if (!cancelado) void consultarDatosRol(eventoId, rol);
    });

    const intervalo = window.setInterval(ejecutar, 15000);
    return () => {
      cancelado = true;
      window.clearInterval(intervalo);
    };
  }, [eventoId, rol, consultarDatosRol]);

  const alEventoSse = useCallback(() => {
    if (eventoId !== null) void consultarDatosRol(eventoId, rol);
  }, [eventoId, rol, consultarDatosRol]);

  const { estadoConexion } = useTorneoEnVivo({
    eventoId,
    habilitado: Boolean(eventoId),
    alRecibirActualizacion: alEventoSse,
    alFallbackPeriodico: alEventoSse,
  });

  const datos = estado && estado.clave === claveActual ? estado : null;
  const cargandoInicial = Boolean(claveActual && !datos && !error);
  const meta = METADATOS_ROL[rol];
  const termino = normalizarTextoBusqueda(busqueda);

  const huellasDirectivasEnAuditoria = useMemo(() => {
    const mapa = new Map<string, "duenio" | "admin">();
    for (const reg of datos?.auditoria?.registros ?? []) {
      const clave = `${reg.modulo}:${reg.registroId ?? reg.accion}`;
      if (esRegistroDeDuenio(reg)) {
        mapa.set(clave, "duenio");
      } else if (esRegistroDeAdmin(reg) && !mapa.has(clave)) {
        mapa.set(clave, "admin");
      }
    }
    return mapa;
  }, [datos?.auditoria?.registros]);

  useSincronizarMensajeCabecera(
    `supervision-auditoria-${rol}`,
    error
      ? {
          tipo: "error",
          texto: error,
          alCerrar: () => setError(null),
        }
      : null
  );

  if (!eventoActual) {
    if (cargandoEvento) {
      return (
        <EsqueletoCarga
          variante="tablero"
          mensaje="Cargando torneo y auditoría en tiempo real..."
        />
      );
    }
    return (
      <div className="atr-vacio">
        Selecciona o crea un torneo para visualizar la auditoría en tiempo real.
      </div>
    );
  }

  return (
    <section
      className="atr-contenedor"
      aria-label={`${meta.area} · ${meta.titulo}`}
    >
      {/* Formulario unificado: una sola superficie limpia y ordenada */}
      <div className="atr-hoja">
        {/* Cabecera integrada */}
        <header className="atr-cabecera">
          <div className="atr-cabecera-texto">
            <div className="atr-titulo-linea">
              <span className="atr-area-etiqueta">{meta.area}</span>
              <span className="atr-sep-titulo" aria-hidden="true">
                ·
              </span>
              <h2>{meta.titulo}</h2>
            </div>
            <p>{meta.subtitulo}</p>
          </div>
          <div
            className="atr-estado-vivo"
            title="Actualización automática en vivo"
          >
            <span
              className="atr-punto"
              data-conexion={estadoConexion}
              aria-hidden="true"
            />
            <span>En vivo · 1 s</span>
          </div>
        </header>

        {cargandoInicial ? (
          <div className="p-4">
            <EsqueletoCarga
              variante="tablero"
              mensaje="Cargando reporte financiero y operativo..."
            />
          </div>
        ) : datos ? (
          <>
            {/* 1. TAQUILLA */}
            {rol === "Taquilla" &&
              datos.taquilla &&
              (() => {
                const ventasOrigen =
                  datos.taquilla.ventas ?? datos.taquilla.ultimasVentas ?? [];
                const ventasFiltradas = ventasOrigen.filter((v) => {
                  if (!termino) return true;
                  return (
                    normalizarTextoBusqueda(v.nombreComprador).includes(
                      termino
                    ) ||
                    normalizarTextoBusqueda(v.numeroComprobante).includes(
                      termino
                    ) ||
                    normalizarTextoBusqueda(v.nombreUsuarioTaquillero).includes(
                      termino
                    )
                  );
                });

                return (
                  <div className="atr-bloque">
                    <div
                      className="atr-resumen-barra"
                      aria-label="Indicadores de taquilla"
                    >
                      <div className="atr-resumen-item">
                        <span className="atr-resumen-label">
                          Recaudación total
                        </span>
                        <strong className="atr-resumen-valor atr-monto">
                          {formatearSoles(datos.taquilla.totalRecaudadoSoles)}
                        </strong>
                        <small className="atr-resumen-meta">
                          Ingresos de boletería
                        </small>
                      </div>
                      <div className="atr-resumen-item">
                        <span className="atr-resumen-label">
                          Aforo ingresado
                        </span>
                        <strong className="atr-resumen-valor">
                          {datos.taquilla.totalBoletosVendidos}
                        </strong>
                        <small className="atr-resumen-meta">
                          Boletos emitidos
                        </small>
                      </div>
                      <div className="atr-resumen-item">
                        <span className="atr-resumen-label">
                          Por método de pago
                        </span>
                        <div className="atr-lista-compacta">
                          {Object.entries(datos.taquilla.recaudacionPorMetodo)
                            .length === 0 ? (
                            <small className="atr-resumen-meta">
                              Sin ventas
                            </small>
                          ) : (
                            Object.entries(
                              datos.taquilla.recaudacionPorMetodo
                            ).map(([metodo, monto]) => (
                              <div key={metodo} className="atr-par">
                                <span>{metodo}</span>
                                <strong className="atr-monto">
                                  {formatearSoles(monto)}
                                </strong>
                              </div>
                            ))
                          )}
                        </div>
                      </div>
                      <div className="atr-resumen-item">
                        <span className="atr-resumen-label">
                          Distribución por zona
                        </span>
                        <div className="atr-lista-compacta">
                          {Object.entries(datos.taquilla.boletosPorTipo)
                            .length === 0 ? (
                            <small className="atr-resumen-meta">
                              Sin boletos
                            </small>
                          ) : (
                            Object.entries(datos.taquilla.boletosPorTipo).map(
                              ([tipo, cantidad]) => (
                                <div key={tipo} className="atr-par">
                                  <span>{tipo}</span>
                                  <strong>{cantidad}</strong>
                                </div>
                              )
                            )
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="atr-herramientas">
                      <div className="atr-tabs" role="tablist">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={pestana === "principal"}
                          title="Registro de compradores y ventas"
                          onClick={() => setPestana("principal")}
                        >
                          <IconoTicket className="atr-tab-icono" />
                          <span>Ventas</span>
                          <span className="atr-tab-count">
                            {ventasOrigen.length}
                          </span>
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={pestana === "bitacora"}
                          title="Auditoría del rol"
                          onClick={() => setPestana("bitacora")}
                        >
                          <IconoEscudo className="atr-tab-icono" />
                          <span>Auditoría</span>
                          <span className="atr-tab-count">
                            {datos.auditoria?.cantidadTotalRegistros ?? 0}
                          </span>
                        </button>
                      </div>

                      {pestana === "principal" && (
                        <CampoBusqueda
                          valor={busqueda}
                          alCambiar={setBusqueda}
                          placeholder="Buscar comprador o comprobante..."
                          ariaLabel="Buscar ventas en taquilla"
                          coincidencias={ventasFiltradas.length}
                        />
                      )}
                    </div>

                    <div className="atr-panel-cuerpo">
                      {pestana === "principal" ? (
                        <div className="atr-tabla-caja">
                          <table className="atr-tabla">
                            <thead>
                              <tr>
                                <th>Hora (Lima)</th>
                                <th>Comprobante</th>
                                <th>Comprador</th>
                                <th>Zona y cantidad</th>
                                <th>Método</th>
                                <th>Cajero</th>
                                <th className="atr-der">Total</th>
                              </tr>
                            </thead>
                            <tbody>
                              {ventasFiltradas.length === 0 ? (
                                <tr>
                                  <td colSpan={7} className="atr-vacio-fila">
                                    Sin ventas registradas con el criterio actual.
                                  </td>
                                </tr>
                              ) : (
                                ventasFiltradas.map((v) => {
                                  const marcaHuella =
                                    huellasDirectivasEnAuditoria.get(
                                      `Taquilla:${v.id}`
                                    );
                                  const nombreTaq =
                                    v.nombreUsuarioTaquillero.toLowerCase();
                                  const etiquetaHuella =
                                    marcaHuella === "duenio" ||
                                    nombreTaq.includes("dueño")
                                      ? "Hecho por Dueño"
                                      : marcaHuella === "admin" ||
                                          nombreTaq === "admin"
                                        ? "Hecho por Admin"
                                        : null;
                                  const comprobanteTexto =
                                    v.numeroComprobante || `#${v.id}`;
                                  const compradorTexto =
                                    v.nombreComprador?.trim() ||
                                    "Público general";
                                  return (
                                    <tr key={v.id}>
                                      <td className="atr-nowrap atr-suave">
                                        {formatearHoraLima(v.fechaVenta)}
                                      </td>
                                      <td className="atr-nowrap atr-mono">
                                        <ResaltarTexto
                                          texto={comprobanteTexto}
                                          consulta={busqueda}
                                        />
                                      </td>
                                      <td>
                                        <strong className="atr-celda-principal">
                                          <ResaltarTexto
                                            texto={compradorTexto}
                                            consulta={busqueda}
                                          />
                                        </strong>
                                      </td>
                                      <td>
                                        <strong className="atr-celda-principal">
                                          {v.tipoEntrada}
                                        </strong>
                                        <small className="atr-sub">
                                          {v.cantidadBoletos} adulto(s)
                                          {v.cantidadNinos > 0
                                            ? ` · ${v.cantidadNinos} niño(s)`
                                            : ""}
                                        </small>
                                      </td>
                                      <td>
                                        <span className="atr-pill-neutro">
                                          {v.metodoPago}
                                        </span>
                                      </td>
                                      <td>
                                        <div className="atr-actor">
                                          <span className="atr-usuario-pill">
                                            @
                                            <ResaltarTexto
                                              texto={v.nombreUsuarioTaquillero}
                                              consulta={busqueda}
                                            />
                                          </span>
                                          {etiquetaHuella && (
                                            <span className="atr-pill-admin">
                                              {etiquetaHuella}
                                            </span>
                                          )}
                                        </div>
                                      </td>
                                      <td className="atr-der atr-num atr-monto">
                                        {formatearSoles(v.totalSoles)}
                                      </td>
                                    </tr>
                                  );
                                })
                              )}
                            </tbody>
                          </table>
                        </div>
                      ) : (
                        <BloqueBitacoraRol
                          registros={datos.auditoria?.registros ?? []}
                          etiquetaRol="Taquilla"
                        />
                      )}
                    </div>
                  </div>
                );
              })()}

            {/* 2. INSCRIPCIÓN Y BALANZA */}
            {rol === "MesaInscripcionBalanza" &&
              (() => {
                const galponesFiltradas = datos.galpones.filter((t) => {
                  if (!termino) return true;
                  return (
                    normalizarTextoBusqueda(t.nombreGalpon).includes(termino) ||
                    normalizarTextoBusqueda(t.nombreDuenio).includes(termino) ||
                    normalizarTextoBusqueda(t.documentoIdentidad).includes(
                      termino
                    )
                  );
                });

                const gallosFiltrados = datos.gallos.filter((g) => {
                  if (!termino) return true;
                  return (
                    normalizarTextoBusqueda(g.numeroAnillo).includes(termino) ||
                    normalizarTextoBusqueda(g.galpon?.nombreGalpon).includes(
                      termino
                    ) ||
                    normalizarTextoBusqueda(g.galpon?.nombreDuenio).includes(
                      termino
                    )
                  );
                });

                return (
                  <div className="atr-bloque">
                    <div
                      className="atr-resumen-barra"
                      aria-label="Indicadores de inscripción y balanza"
                    >
                      <div className="atr-resumen-item">
                        <span className="atr-resumen-label">
                          Galpones inscritas
                        </span>
                        <strong className="atr-resumen-valor">
                          {datos.galpones.length}
                        </strong>
                        <small className="atr-resumen-meta">
                          Dueños y delegaciones
                        </small>
                      </div>
                      <div className="atr-resumen-item">
                        <span className="atr-resumen-label">
                          Ejemplares registrados
                        </span>
                        <strong className="atr-resumen-valor">
                          {datos.gallos.length}
                        </strong>
                        <small className="atr-resumen-meta">
                          Total en balanza
                        </small>
                      </div>
                      <div className="atr-resumen-item">
                        <span className="atr-resumen-label">
                          Aptos para combate
                        </span>
                        <strong className="atr-resumen-valor">
                          {
                            datos.gallos.filter(
                              (g) => g.estadoSanitario === "Aprobado"
                            ).length
                          }
                        </strong>
                        <small className="atr-resumen-meta">
                          Obs.:{" "}
                          {
                            datos.gallos.filter(
                              (g) => g.estadoSanitario === "Observado"
                            ).length
                          }{" "}
                          · Rech.:{" "}
                          {
                            datos.gallos.filter(
                              (g) => g.estadoSanitario === "Rechazado"
                            ).length
                          }
                        </small>
                      </div>
                      <div className="atr-resumen-item">
                        <span className="atr-resumen-label">
                          Inscripciones proyectadas
                        </span>
                        <strong className="atr-resumen-valor atr-monto">
                          {formatearSoles(
                            datos.gallos.length *
                              eventoActual.tarifaInscripcionSoles
                          )}
                        </strong>
                        <small className="atr-resumen-meta">
                          Tarifa:{" "}
                          {formatearSoles(eventoActual.tarifaInscripcionSoles)}
                        </small>
                      </div>
                    </div>

                    <div className="atr-herramientas">
                      <div className="atr-tabs" role="tablist">
                        <button
                          type="button"
                          role="tab"
                          aria-selected={pestana === "principal"}
                          title="Personas y galpones"
                          onClick={() => setPestana("principal")}
                        >
                          <IconoUsuarios className="atr-tab-icono" />
                          <span>Galpones</span>
                          <span className="atr-tab-count">
                            {datos.galpones.length}
                          </span>
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={pestana === "balanza"}
                          title="Pesaje y sanidad"
                          onClick={() => setPestana("balanza")}
                        >
                          <IconoBalanza className="atr-tab-icono" />
                          <span>Pesaje</span>
                          <span className="atr-tab-count">
                            {datos.gallos.length}
                          </span>
                        </button>
                        <button
                          type="button"
                          role="tab"
                          aria-selected={pestana === "bitacora"}
                          title="Auditoría del rol"
                          onClick={() => setPestana("bitacora")}
                        >
                          <IconoEscudo className="atr-tab-icono" />
                          <span>Auditoría</span>
                          <span className="atr-tab-count">
                            {datos.auditoria?.cantidadTotalRegistros ?? 0}
                          </span>
                        </button>
                      </div>

                      {pestana !== "bitacora" && (
                        <CampoBusqueda
                          valor={busqueda}
                          alCambiar={setBusqueda}
                          placeholder="Buscar galpon, dueño, DNI o anillo..."
                          ariaLabel="Buscar galpones o ejemplares"
                          coincidencias={
                            pestana === "principal"
                              ? galponesFiltradas.length
                              : gallosFiltrados.length
                          }
                        />
                      )}
                    </div>

                    <div className="atr-panel-cuerpo">
                      {pestana === "principal" && (
                        <div className="atr-tabla-caja">
                          <table className="atr-tabla">
                            <thead>
                              <tr>
                                <th>Hora registro</th>
                                <th>Galpon</th>
                                <th>Dueño / Titular</th>
                                <th>DNI / Documento</th>
                                <th>Teléfono</th>
                                <th>Procedencia</th>
                                <th className="atr-der">Gallos</th>
                              </tr>
                            </thead>
                            <tbody>
                              {galponesFiltradas.length === 0 ? (
                                <tr>
                                  <td colSpan={7} className="atr-vacio-fila">
                                    Sin galpones registradas con el criterio
                                    actual.
                                  </td>
                                </tr>
                              ) : (
                                galponesFiltradas.map((t) => (
                                  <tr key={t.id}>
                                    <td className="atr-nowrap atr-suave">
                                      {formatearHoraLima(t.fechaRegistro)}
                                    </td>
                                    <td>
                                      <strong className="atr-celda-principal">
                                        <ResaltarTexto
                                          texto={t.nombreGalpon}
                                          consulta={busqueda}
                                        />
                                      </strong>
                                    </td>
                                    <td>
                                      <ResaltarTexto
                                        texto={t.nombreDuenio}
                                        consulta={busqueda}
                                      />
                                    </td>
                                    <td className="atr-mono atr-nowrap">
                                      {t.documentoIdentidad ? (
                                        <ResaltarTexto
                                          texto={t.documentoIdentidad}
                                          consulta={busqueda}
                                        />
                                      ) : (
                                        "—"
                                      )}
                                    </td>
                                    <td className="atr-nowrap atr-suave">
                                      {t.telefono || "—"}
                                    </td>
                                    <td>
                                      {t.ciudad}, {t.pais}
                                    </td>
                                    <td className="atr-der atr-num">
                                      {
                                        datos.gallos.filter(
                                          (g) => g.galponId === t.id
                                        ).length
                                      }
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {pestana === "balanza" && (
                        <div className="atr-tabla-caja">
                          <table className="atr-tabla">
                            <thead>
                              <tr>
                                <th>Hora pesaje</th>
                                <th>Anillo</th>
                                <th>Galpon</th>
                                <th className="atr-der">Peso</th>
                                <th>Pluma / Arma</th>
                                <th>Jaula</th>
                                <th>Estado sanitario</th>
                                <th>Observación</th>
                              </tr>
                            </thead>
                            <tbody>
                              {gallosFiltrados.length === 0 ? (
                                <tr>
                                  <td colSpan={8} className="atr-vacio-fila">
                                    Sin ejemplares registrados con el criterio
                                    actual.
                                  </td>
                                </tr>
                              ) : (
                                gallosFiltrados.map((g) => (
                                  <tr key={g.id}>
                                    <td className="atr-nowrap atr-suave">
                                      {formatearHoraLima(g.fechaPesaje)}
                                    </td>
                                    <td className="atr-mono atr-nowrap">
                                      <strong className="atr-celda-principal">
                                        #
                                        <ResaltarTexto
                                          texto={g.numeroAnillo}
                                          consulta={busqueda}
                                        />
                                      </strong>
                                    </td>
                                    <td>
                                      <ResaltarTexto
                                        texto={
                                          g.galpon?.nombreGalpon ||
                                          `Galpon #${g.galponId}`
                                        }
                                        consulta={busqueda}
                                      />
                                    </td>
                                    <td className="atr-der atr-num">
                                      {g.pesoGramos} g
                                    </td>
                                    <td>
                                      {g.colorPluma} · {g.tipoArma}
                                    </td>
                                    <td className="atr-nowrap atr-suave">
                                      {g.casillaJaula || "—"}
                                    </td>
                                    <td>
                                      <span
                                        className="atr-pill-sanidad"
                                        data-sanidad={g.estadoSanitario}
                                      >
                                        {
                                          ETIQUETAS_ESTADO_SANITARIO[
                                            g.estadoSanitario
                                          ]
                                        }
                                      </span>
                                    </td>
                                    <td className="atr-suave">
                                      {g.motivoObservacion || "—"}
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      )}

                      {pestana === "bitacora" && (
                        <BloqueBitacoraRol
                          registros={datos.auditoria?.registros ?? []}
                          etiquetaRol="Inscripción y balanza"
                        />
                      )}
                    </div>
                  </div>
                );
              })()}

            {/* 3. EMPAREJAMIENTOS Y PROGRAMA DE COMBATES */}
            {rol === "OperadorEmparejamientosPactos" && (
              <div className="atr-bloque">
                <div
                  className="atr-resumen-barra"
                  aria-label="Indicadores de emparejamientos"
                >
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">
                      Peleas programadas
                    </span>
                    <strong className="atr-resumen-valor">
                      {datos.peleas.length}
                    </strong>
                    <small className="atr-resumen-meta">
                      Combates totales
                    </small>
                  </div>
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">
                      Campeonato oficial
                    </span>
                    <strong className="atr-resumen-valor">
                      {
                        datos.peleas.filter(
                          (p) =>
                            (p.tipoPelea ?? "TorneoOficial") === "TorneoOficial"
                        ).length
                      }
                    </strong>
                    <small className="atr-resumen-meta">
                      Manuales:{" "}
                      {datos.peleas.filter((p) => p.esPactoManual).length}
                    </small>
                  </div>
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">Desafíos libres</span>
                    <strong className="atr-resumen-valor">
                      {
                        datos.peleas.filter(
                          (p) => p.tipoPelea === "PactadaLibre"
                        ).length
                      }
                    </strong>
                    <small className="atr-resumen-meta">
                      Apuestas pactadas:{" "}
                      {formatearSoles(
                        datos.peleas.reduce(
                          (acc, p) => acc + (p.montoApuestaPactadaSoles ?? 0),
                          0
                        )
                      )}
                    </small>
                  </div>
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">
                      Tolerancia oficial
                    </span>
                    <strong className="atr-resumen-valor">
                      ±{eventoActual.toleranciaPesoGramos} g
                    </strong>
                    <small className="atr-resumen-meta">
                      Aptos registrados:{" "}
                      {
                        datos.gallos.filter(
                          (g) => g.estadoSanitario === "Aprobado"
                        ).length
                      }
                    </small>
                  </div>
                </div>

                <div className="atr-herramientas">
                  <div className="atr-tabs" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={pestana === "principal"}
                      title="Programa de peleas"
                      onClick={() => setPestana("principal")}
                    >
                      <IconoEspadas className="atr-tab-icono" />
                      <span>Peleas</span>
                      <span className="atr-tab-count">
                        {datos.peleas.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={pestana === "bitacora"}
                      title="Auditoría del rol"
                      onClick={() => setPestana("bitacora")}
                    >
                      <IconoEscudo className="atr-tab-icono" />
                      <span>Auditoría</span>
                      <span className="atr-tab-count">
                        {datos.auditoria?.cantidadTotalRegistros ?? 0}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="atr-panel-cuerpo">
                  {pestana === "principal" ? (
                    <div className="atr-tabla-caja">
                      <table className="atr-tabla">
                        <thead>
                          <tr>
                            <th>Pelea</th>
                            <th>Esquina Roja</th>
                            <th>Esquina Azul</th>
                            <th className="atr-der">Dif. peso</th>
                            <th>Modalidad</th>
                            <th className="atr-der">Pacto (S/)</th>
                            <th>Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {datos.peleas.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="atr-vacio-fila">
                                No hay combates generados todavía.
                              </td>
                            </tr>
                          ) : (
                            datos.peleas.map((p) => (
                              <tr key={p.id}>
                                <td className="atr-nowrap">
                                  <span className="atr-num-pelea">
                                    #{p.numeroPelea}
                                  </span>
                                </td>
                                <td>
                                  <div className="atr-esquina">
                                    <span
                                      className="atr-dot-esquina atr-dot-roja"
                                      aria-hidden="true"
                                    />
                                    <div>
                                      <strong className="atr-celda-principal">
                                        {p.galloRojo?.galpon?.nombreGalpon || "—"}
                                      </strong>
                                      <small className="atr-sub">
                                        Anillo #{p.galloRojo?.numeroAnillo} ·{" "}
                                        {p.galloRojo?.pesoGramos} g
                                      </small>
                                    </div>
                                  </div>
                                </td>
                                <td>
                                  <div className="atr-esquina">
                                    <span
                                      className="atr-dot-esquina atr-dot-azul"
                                      aria-hidden="true"
                                    />
                                    <div>
                                      <strong className="atr-celda-principal">
                                        {p.galloAzul?.galpon?.nombreGalpon || "—"}
                                      </strong>
                                      <small className="atr-sub">
                                        Anillo #{p.galloAzul?.numeroAnillo} ·{" "}
                                        {p.galloAzul?.pesoGramos} g
                                      </small>
                                    </div>
                                  </div>
                                </td>
                                <td className="atr-der atr-num">
                                  {p.diferenciaPesoGramos} g
                                </td>
                                <td>
                                  <span>
                                    {
                                      ETIQUETAS_TIPO_PELEA[
                                        p.tipoPelea ?? "TorneoOficial"
                                      ]
                                    }
                                  </span>
                                  {p.esPactoManual && (
                                    <small className="atr-sub">
                                      Pacto manual
                                    </small>
                                  )}
                                </td>
                                <td className="atr-der atr-num atr-monto">
                                  {p.montoApuestaPactadaSoles
                                    ? formatearSoles(p.montoApuestaPactadaSoles)
                                    : "—"}
                                </td>
                                <td>
                                  <span
                                    className="atr-pill-estado"
                                    data-tono={obtenerTonoEstadoPelea(p.estado)}
                                  >
                                    {ETIQUETAS_ESTADO_PELEA[p.estado]}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <BloqueBitacoraRol
                      registros={datos.auditoria?.registros ?? []}
                      etiquetaRol="Emparejamientos"
                    />
                  )}
                </div>
              </div>
            )}

            {/* 4. JUEZ DE RUEDO */}
            {rol === "JuezPelea" && (
              <div className="atr-bloque">
                <div
                  className="atr-resumen-barra"
                  aria-label="Indicadores de juez de ruedo"
                >
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">
                      En ruedo / pausadas
                    </span>
                    <strong className="atr-resumen-valor">
                      {
                        datos.peleas.filter(
                          (p) =>
                            p.estado === "EnRuedo" || p.estado === "Pausada"
                        ).length
                      }
                    </strong>
                    <small className="atr-resumen-meta">
                      Actividad activa en arena
                    </small>
                  </div>
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">Finalizadas</span>
                    <strong className="atr-resumen-valor atr-monto">
                      {
                        datos.peleas.filter((p) => p.estado === "Finalizada")
                          .length
                      }
                    </strong>
                    <small className="atr-resumen-meta">
                      Con dictamen oficial
                    </small>
                  </div>
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">Descalificadas</span>
                    <strong className="atr-resumen-valor">
                      {
                        datos.peleas.filter((p) => p.estado === "Descalificada")
                          .length
                      }
                    </strong>
                    <small className="atr-resumen-meta">
                      Incumplimiento reglamentario
                    </small>
                  </div>
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">Pendientes</span>
                    <strong className="atr-resumen-valor">
                      {
                        datos.peleas.filter((p) => p.estado === "Programada")
                          .length
                      }
                    </strong>
                    <small className="atr-resumen-meta">
                      Límite:{" "}
                      {formatearDuracion(eventoActual.tiempoLimiteSegundos)}
                    </small>
                  </div>
                </div>

                <div className="atr-herramientas">
                  <div className="atr-tabs" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={pestana === "principal"}
                      title="Dictámenes y tiempos"
                      onClick={() => setPestana("principal")}
                    >
                      <IconoMazo className="atr-tab-icono" />
                      <span>Dictámenes</span>
                      <span className="atr-tab-count">
                        {datos.peleas.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={pestana === "bitacora"}
                      title="Auditoría del rol"
                      onClick={() => setPestana("bitacora")}
                    >
                      <IconoEscudo className="atr-tab-icono" />
                      <span>Auditoría</span>
                      <span className="atr-tab-count">
                        {datos.auditoria?.cantidadTotalRegistros ?? 0}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="atr-panel-cuerpo">
                  {pestana === "principal" ? (
                    <div className="atr-tabla-caja">
                      <table className="atr-tabla">
                        <thead>
                          <tr>
                            <th>Pelea</th>
                            <th>Enfrentamiento</th>
                            <th>Estado</th>
                            <th>Resultado</th>
                            <th>Motivo</th>
                            <th className="atr-der">Duración</th>
                            <th>Juez dictaminador</th>
                          </tr>
                        </thead>
                        <tbody>
                          {datos.peleas.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="atr-vacio-fila">
                                Sin combates registrados todavía.
                              </td>
                            </tr>
                          ) : (
                            datos.peleas.map((p) => {
                              const marcaPelea =
                                huellasDirectivasEnAuditoria.get(
                                  `Peleas:${p.id}`
                                );
                              const juezTexto = (
                                p.nombreJuezDictamen ?? ""
                              ).toLowerCase();
                              const etiquetaPelea =
                                marcaPelea === "duenio" ||
                                juezTexto.includes("dueño")
                                  ? "Hecho por Dueño"
                                  : marcaPelea === "admin" ||
                                      juezTexto.includes("administrador")
                                    ? "Hecho por Admin"
                                    : null;
                              return (
                                <tr key={p.id}>
                                  <td className="atr-nowrap">
                                    <span className="atr-num-pelea">
                                      #{p.numeroPelea}
                                    </span>
                                  </td>
                                  <td>
                                    <strong className="atr-celda-principal">
                                      <span
                                        className="atr-dot-inline atr-dot-roja"
                                        aria-hidden="true"
                                      />
                                      {p.galloRojo?.galpon?.nombreGalpon ||
                                        "Roja"}{" "}
                                      <span className="atr-vs">vs</span>{" "}
                                      <span
                                        className="atr-dot-inline atr-dot-azul"
                                        aria-hidden="true"
                                      />
                                      {p.galloAzul?.galpon?.nombreGalpon ||
                                        "Azul"}
                                    </strong>
                                  </td>
                                  <td>
                                    <span
                                      className="atr-pill-estado"
                                      data-tono={obtenerTonoEstadoPelea(
                                        p.estado
                                      )}
                                    >
                                      {ETIQUETAS_ESTADO_PELEA[p.estado]}
                                    </span>
                                  </td>
                                  <td>
                                    {ETIQUETAS_RESULTADO_PELEA[p.resultado]}
                                  </td>
                                  <td className="atr-suave">
                                    {ETIQUETAS_MOTIVO_FIN[p.motivoFin]}
                                  </td>
                                  <td className="atr-der atr-num">
                                    {formatearDuracion(p.duracionSegundos)}
                                  </td>
                                  <td>
                                    <div className="atr-actor">
                                      <span>{p.nombreJuezDictamen || "—"}</span>
                                      {p.nombreJuezDictamen &&
                                        etiquetaPelea && (
                                          <span className="atr-pill-admin">
                                            {etiquetaPelea}
                                          </span>
                                        )}
                                    </div>
                                    {p.fechaDictamen && (
                                      <small className="atr-sub">
                                        {formatearHoraLima(p.fechaDictamen)}
                                      </small>
                                    )}
                                  </td>
                                </tr>
                              );
                            })
                          )}
                        </tbody>
                      </table>
                    </div>
                  ) : (
                    <BloqueBitacoraRol
                      registros={datos.auditoria?.registros ?? []}
                      etiquetaRol="Juez de ruedo"
                    />
                  )}
                </div>
              </div>
            )}

            {/* 5. APUESTAS */}
            {rol === "OperadorApuestas" && datos.apuestas && (
              <div className="atr-bloque">
                <div
                  className="atr-resumen-barra"
                  aria-label="Indicadores de apuestas"
                >
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">Total aportado</span>
                    <strong className="atr-resumen-valor atr-monto">
                      {formatearSoles(datos.apuestas.totalAportadoSoles)}
                    </strong>
                    <small className="atr-resumen-meta">
                      {datos.apuestas.totalAportesCount} aporte(s)
                    </small>
                  </div>
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">
                      Capital emparejado
                    </span>
                    <strong className="atr-resumen-valor atr-monto">
                      {formatearSoles(datos.apuestas.totalEmparejadoSoles)}
                    </strong>
                    <small className="atr-resumen-meta">
                      Premios pagados:{" "}
                      {formatearSoles(datos.apuestas.totalPremiosPagadosSoles)}
                    </small>
                  </div>
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">Comisión retenida</span>
                    <strong className="atr-resumen-valor atr-monto">
                      {formatearSoles(datos.apuestas.totalComisionRetenidaSoles)}
                    </strong>
                    <small className="atr-resumen-meta">
                      Pendiente conciliar:{" "}
                      {formatearSoles(
                        datos.apuestas.totalComisionPendienteConciliarSoles
                      )}
                    </small>
                  </div>
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">
                      Saldo neto caja apuestas
                    </span>
                    <strong className="atr-resumen-valor atr-monto">
                      {formatearSoles(
                        datos.cajaApuestas?.saldoNetoEnCajaApuestasSoles ?? 0
                      )}
                    </strong>
                    <small className="atr-resumen-meta">
                      Pendiente entrega:{" "}
                      {formatearSoles(datos.apuestas.totalPendienteEntregaSoles)}
                    </small>
                  </div>
                </div>

                <div className="atr-herramientas">
                  <div className="atr-tabs" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={pestana === "principal"}
                      title="Resumen por pelea"
                      onClick={() => setPestana("principal")}
                    >
                      <IconoDados className="atr-tab-icono" />
                      <span>Peleas</span>
                      <span className="atr-tab-count">
                        {datos.apuestas.peleas.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={pestana === "apostadores"}
                      title="Libro de apostadores"
                      onClick={() => setPestana("apostadores")}
                    >
                      <IconoUsuarios className="atr-tab-icono" />
                      <span>Apostadores</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={pestana === "caja"}
                      title="Desglose de caja"
                      onClick={() => setPestana("caja")}
                    >
                      <IconoBillete className="atr-tab-icono" />
                      <span>Caja</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={pestana === "bitacora"}
                      title="Auditoría del rol"
                      onClick={() => setPestana("bitacora")}
                    >
                      <IconoEscudo className="atr-tab-icono" />
                      <span>Auditoría</span>
                      <span className="atr-tab-count">
                        {datos.auditoria?.cantidadTotalRegistros ?? 0}
                      </span>
                    </button>
                  </div>

                  {pestana === "apostadores" &&
                    datos.apuestas.peleas.length > 0 && (
                      <select
                        aria-label="Seleccionar pelea para inspeccionar aportes"
                        value={
                          peleaApuestaSeleccionada ??
                          datos.apuestas.peleas[0].peleaId
                        }
                        onChange={(e) =>
                          setPeleaApuestaSeleccionada(Number(e.target.value))
                        }
                        className="atr-select"
                      >
                        {datos.apuestas.peleas.map((p) => (
                          <option key={p.peleaId} value={p.peleaId}>
                            Pelea #{p.numeroPelea}: {p.nombreGalponRoja} vs{" "}
                            {p.nombreGalponAzul}
                          </option>
                        ))}
                      </select>
                    )}
                </div>

                <div className="atr-panel-cuerpo">
                  {pestana === "principal" && (
                    <div className="atr-tabla-caja">
                      <table className="atr-tabla">
                        <thead>
                          <tr>
                            <th>Pelea</th>
                            <th>Enfrentamiento</th>
                            <th className="atr-der">Rojo</th>
                            <th className="atr-der">Azul</th>
                            <th className="atr-der">Emparejado</th>
                            <th className="atr-der">Comisión</th>
                            <th>Conciliada</th>
                          </tr>
                        </thead>
                        <tbody>
                          {datos.apuestas.peleas.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="atr-vacio-fila">
                                Sin movimientos de apuestas todavía.
                              </td>
                            </tr>
                          ) : (
                            datos.apuestas.peleas.map((p) => (
                              <tr key={p.peleaId}>
                                <td>
                                  <span className="atr-num-pelea">
                                    #{p.numeroPelea}
                                  </span>
                                  <small className="atr-sub">
                                    {p.estadoPeleaEtiqueta}
                                  </small>
                                </td>
                                <td>
                                  <strong className="atr-celda-principal">
                                    <span
                                      className="atr-dot-inline atr-dot-roja"
                                      aria-hidden="true"
                                    />
                                    {p.nombreGalponRoja}{" "}
                                    <span className="atr-vs">vs</span>{" "}
                                    <span
                                      className="atr-dot-inline atr-dot-azul"
                                      aria-hidden="true"
                                    />
                                    {p.nombreGalponAzul}
                                  </strong>
                                  <small className="atr-sub">
                                    {p.resultadoOficialEtiqueta}
                                  </small>
                                </td>
                                <td className="atr-der atr-num">
                                  {formatearSoles(p.totalAportadoRojoSoles)}
                                </td>
                                <td className="atr-der atr-num">
                                  {formatearSoles(p.totalAportadoAzulSoles)}
                                </td>
                                <td className="atr-der atr-num atr-monto">
                                  {formatearSoles(p.totalEmparejadoSoles)}
                                </td>
                                <td className="atr-der atr-num atr-monto">
                                  {formatearSoles(p.comisionRetenidaSoles)}
                                </td>
                                <td>
                                  <span
                                    className="atr-pill-estado"
                                    data-tono={
                                      p.conciliadaConTesoreria ? "ok" : "alerta"
                                    }
                                  >
                                    {p.conciliadaConTesoreria
                                      ? "Sí"
                                      : "Pendiente"}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {pestana === "apostadores" &&
                    (() => {
                      const peleaActiva =
                        datos.apuestas.peleas.find(
                          (p) => p.peleaId === peleaApuestaSeleccionada
                        ) ?? datos.apuestas.peleas[0];
                      const aportes = peleaActiva
                        ? [
                            ...peleaActiva.aportesRojos,
                            ...peleaActiva.aportesAzules,
                          ]
                        : [];
                      return (
                        <div className="atr-tabla-caja">
                          <table className="atr-tabla">
                            <thead>
                              <tr>
                                <th>Hora</th>
                                <th>Apostador</th>
                                <th>Esquina</th>
                                <th className="atr-der">Aportado</th>
                                <th className="atr-der">Calzado</th>
                                <th className="atr-der">Neto entrega</th>
                                <th>Operador</th>
                                <th>Estado</th>
                              </tr>
                            </thead>
                            <tbody>
                              {aportes.length === 0 ? (
                                <tr>
                                  <td colSpan={8} className="atr-vacio-fila">
                                    No hay apostadores registrados en esta pelea.
                                  </td>
                                </tr>
                              ) : (
                                aportes.map((a) => (
                                  <tr key={a.id}>
                                    <td className="atr-nowrap atr-suave">
                                      {formatearHoraLima(a.fechaRegistro)}
                                    </td>
                                    <td>
                                      <strong className="atr-celda-principal">
                                        {a.nombreApostador}
                                      </strong>
                                      <small className="atr-sub">
                                        {a.metodoPago}
                                        {a.numeroComprobante
                                          ? ` · ${a.numeroComprobante}`
                                          : ""}
                                      </small>
                                    </td>
                                    <td>{a.ladoEtiqueta}</td>
                                    <td className="atr-der atr-num">
                                      {formatearSoles(a.montoAportadoSoles)}
                                    </td>
                                    <td className="atr-der atr-num">
                                      {formatearSoles(a.montoEmparejadoSoles)}
                                    </td>
                                    <td className="atr-der atr-num atr-monto">
                                      {formatearSoles(
                                        a.montoNetoEntregableSoles
                                      )}
                                    </td>
                                    <td>
                                      <div className="atr-actor">
                                        <span className="atr-usuario-pill">
                                          @{a.nombreUsuarioOperador}
                                        </span>
                                        {(huellasDirectivasEnAuditoria.get(
                                          `Apuestas:${a.id}`
                                        ) === "duenio" ||
                                          a.nombreUsuarioOperador.toLowerCase() ===
                                            "duenio") && (
                                          <span className="atr-pill-admin">
                                            Hecho por Dueño
                                          </span>
                                        )}
                                        {(huellasDirectivasEnAuditoria.get(
                                          `Apuestas:${a.id}`
                                        ) === "admin" ||
                                          a.nombreUsuarioOperador.toLowerCase() ===
                                            "admin") && (
                                          <span className="atr-pill-admin">
                                            Hecho por Admin
                                          </span>
                                        )}
                                      </div>
                                    </td>
                                    <td>
                                      <span
                                        className="atr-pill-estado"
                                        data-tono={
                                          a.entregado ? "ok" : "neutro"
                                        }
                                      >
                                        {a.estadoEtiqueta}
                                        {a.entregado ? " · Entregado" : ""}
                                      </span>
                                    </td>
                                  </tr>
                                ))
                              )}
                            </tbody>
                          </table>
                        </div>
                      );
                    })()}

                  {pestana === "caja" && datos.cajaApuestas && (
                    <div className="atr-form-scroll">
                      <div className="atr-form-dos-col">
                        <div className="atr-form-seccion">
                          <h3 className="atr-form-titulo">
                            Flujo de movimientos de caja
                          </h3>
                          <dl className="atr-form-lista">
                            <div className="atr-form-fila">
                              <dt>
                                <span>Recaudado bruto</span>
                                <small>Total recibido de apostadores</small>
                              </dt>
                              <dd className="atr-monto">
                                {formatearSoles(
                                  datos.cajaApuestas.totalRecaudadoSoles
                                )}
                              </dd>
                            </div>
                            <div className="atr-form-fila">
                              <dt>
                                <span>Reembolsos anticipados</span>
                                <small>Devoluciones previas al cierre</small>
                              </dt>
                              <dd>
                                {formatearSoles(
                                  datos.cajaApuestas
                                    .totalReembolsosAnticipadosSoles
                                )}
                              </dd>
                            </div>
                            <div className="atr-form-fila">
                              <dt>
                                <span>Entregas finales pagadas</span>
                                <small>Premios liquidados a ganadores</small>
                              </dt>
                              <dd>
                                {formatearSoles(
                                  datos.cajaApuestas
                                    .totalEntregasFinalesPagadasSoles
                                )}
                              </dd>
                            </div>
                            <div className="atr-form-fila">
                              <dt>
                                <span>Custodia en juego</span>
                                <small>Capital retenido en peleas activas</small>
                              </dt>
                              <dd>
                                {formatearSoles(
                                  datos.cajaApuestas.saldoCustodiaEnJuegoSoles
                                )}
                              </dd>
                            </div>
                          </dl>
                        </div>

                        <div className="atr-form-seccion">
                          <h3 className="atr-form-titulo">
                            Conciliación y saldo en caja
                          </h3>
                          <dl className="atr-form-lista">
                            <div className="atr-form-fila">
                              <dt>
                                <span>Comisiones conciliadas</span>
                                <small>Transferidas a tesorería</small>
                              </dt>
                              <dd className="atr-monto">
                                {formatearSoles(
                                  datos.cajaApuestas
                                    .totalComisionesConciliadasSoles
                                )}
                              </dd>
                            </div>
                            <div className="atr-form-fila atr-form-fila-total">
                              <dt>
                                <span>Saldo neto caja</span>
                                <small>Disponible actual en mesa de apuestas</small>
                              </dt>
                              <dd className="atr-monto">
                                {formatearSoles(
                                  datos.cajaApuestas
                                    .saldoNetoEnCajaApuestasSoles
                                )}
                              </dd>
                            </div>
                          </dl>
                        </div>
                      </div>
                    </div>
                  )}

                  {pestana === "bitacora" && (
                    <BloqueBitacoraRol
                      registros={datos.auditoria?.registros ?? []}
                      etiquetaRol="Apuestas"
                    />
                  )}
                </div>
              </div>
            )}

            {/* 6. TESORERÍA */}
            {rol === "Tesorero" && (
              <div className="atr-bloque">
                <div
                  className="atr-resumen-barra"
                  aria-label="Indicadores de tesorería"
                >
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">
                      Recaudación general
                    </span>
                    <strong className="atr-resumen-valor atr-monto">
                      {formatearSoles(
                        datos.liquidacion?.totalGeneralRecaudadoSoles
                      )}
                    </strong>
                    <small className="atr-resumen-meta">
                      Inscripciones y taquilla
                    </small>
                  </div>
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">
                      Ingresos tesorería
                    </span>
                    <strong className="atr-resumen-valor atr-monto">
                      {formatearSoles(datos.tesoreria?.totalIngresosSoles)}
                    </strong>
                    <small className="atr-resumen-meta">
                      Comisiones conciliadas:{" "}
                      {formatearSoles(
                        datos.tesoreria?.totalComisionApuestasConciliadaSoles
                      )}
                    </small>
                  </div>
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">Egresos tesorería</span>
                    <strong className="atr-resumen-valor">
                      {formatearSoles(datos.tesoreria?.totalEgresosSoles)}
                    </strong>
                    <small className="atr-resumen-meta">
                      Anulados:{" "}
                      {formatearSoles(datos.tesoreria?.totalAnuladoSoles)}
                    </small>
                  </div>
                  <div className="atr-resumen-item">
                    <span className="atr-resumen-label">Saldo disponible</span>
                    <strong className="atr-resumen-valor atr-monto">
                      {formatearSoles(datos.tesoreria?.saldoDisponibleSoles)}
                    </strong>
                    <small className="atr-resumen-meta">
                      Neto final:{" "}
                      {formatearSoles(
                        datos.liquidacion?.resultadoNetoTesoreriaSoles
                      )}
                    </small>
                  </div>
                </div>

                <div className="atr-herramientas">
                  <div className="atr-tabs" role="tablist">
                    <button
                      type="button"
                      role="tab"
                      aria-selected={pestana === "principal"}
                      title="Estado financiero"
                      onClick={() => setPestana("principal")}
                    >
                      <IconoDolar className="atr-tab-icono" />
                      <span>Balance</span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={pestana === "movimientos"}
                      title="Movimientos de caja"
                      onClick={() => setPestana("movimientos")}
                    >
                      <IconoIntercambio className="atr-tab-icono" />
                      <span>Movimientos</span>
                      <span className="atr-tab-count">
                        {datos.tesoreria?.movimientos.length ?? 0}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={pestana === "cortes"}
                      title="Cortes de caja"
                      onClick={() => setPestana("cortes")}
                    >
                      <IconoRecibo className="atr-tab-icono" />
                      <span>Cortes</span>
                      <span className="atr-tab-count">
                        {datos.cortes.length}
                      </span>
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={pestana === "bitacora"}
                      title="Auditoría del rol"
                      onClick={() => setPestana("bitacora")}
                    >
                      <IconoEscudo className="atr-tab-icono" />
                      <span>Auditoría</span>
                      <span className="atr-tab-count">
                        {datos.auditoria?.cantidadTotalRegistros ?? 0}
                      </span>
                    </button>
                  </div>
                </div>

                <div className="atr-panel-cuerpo">
                  {pestana === "principal" && datos.liquidacion && (
                    <div className="atr-form-scroll">
                      <div className="atr-form-dos-col">
                        <div className="atr-form-seccion">
                          <h3 className="atr-form-titulo">
                            Desglose de ingresos y pozo
                          </h3>
                          <dl className="atr-form-lista">
                            <div className="atr-form-fila">
                              <dt>
                                <span>Inscripciones</span>
                                <small>
                                  {datos.liquidacion.totalGallosRegistrados}{" "}
                                  gallos registrados
                                </small>
                              </dt>
                              <dd className="atr-monto">
                                {formatearSoles(
                                  datos.liquidacion
                                    .totalRecaudadoInscripcionesSoles
                                )}
                              </dd>
                            </div>
                            <div className="atr-form-fila">
                              <dt>
                                <span>Taquilla</span>
                                <small>
                                  {
                                    datos.liquidacion
                                      .totalEntradasTaquillaVendidas
                                  }{" "}
                                  boletos emitidos
                                </small>
                              </dt>
                              <dd className="atr-monto">
                                {formatearSoles(
                                  datos.liquidacion.totalRecaudadoTaquillaSoles
                                )}
                              </dd>
                            </div>
                            <div className="atr-form-fila">
                              <dt>
                                <span>Comisión de apuestas</span>
                                <small>Retenciones conciliadas P2P</small>
                              </dt>
                              <dd className="atr-monto">
                                {formatearSoles(
                                  datos.liquidacion.totalComisionApuestasSoles
                                )}
                              </dd>
                            </div>
                            <div className="atr-form-fila">
                              <dt>
                                <span>Pozo de premios</span>
                                <small>
                                  {datos.liquidacion.porcentajePozoPremios}%
                                  destinado a premiación
                                </small>
                              </dt>
                              <dd>
                                {formatearSoles(
                                  datos.liquidacion.pozoPremiosSoles
                                )}
                              </dd>
                            </div>
                          </dl>
                        </div>

                        <div className="atr-form-seccion">
                          <h3 className="atr-form-titulo">
                            Resultados consolidados
                          </h3>
                          <dl className="atr-form-lista">
                            <div className="atr-form-fila atr-form-fila-total">
                              <dt>
                                <span>Balance neto organización</span>
                                <small>
                                  Recaudación descontando el pozo de premios
                                </small>
                              </dt>
                              <dd className="atr-monto">
                                {formatearSoles(
                                  datos.liquidacion.balanceNetoOrganizacionSoles
                                )}
                              </dd>
                            </div>
                            <div className="atr-form-fila atr-form-fila-total">
                              <dt>
                                <span>Resultado neto tesorería</span>
                                <small>
                                  Consolidado final con comisiones y movimientos
                                </small>
                              </dt>
                              <dd className="atr-monto">
                                {formatearSoles(
                                  datos.liquidacion.resultadoNetoTesoreriaSoles
                                )}
                              </dd>
                            </div>
                          </dl>
                        </div>
                      </div>
                    </div>
                  )}

                  {pestana === "movimientos" && (
                    <div className="atr-tabla-caja">
                      <table className="atr-tabla">
                        <thead>
                          <tr>
                            <th>Hora (Lima)</th>
                            <th>Tipo</th>
                            <th>Categoría y concepto</th>
                            <th>Método</th>
                            <th>Responsable</th>
                            <th className="atr-der">Monto</th>
                            <th>Estado</th>
                          </tr>
                        </thead>
                        <tbody>
                          {(datos.tesoreria?.movimientos ?? []).length === 0 ? (
                            <tr>
                              <td colSpan={7} className="atr-vacio-fila">
                                Sin movimientos registrados en caja.
                              </td>
                            </tr>
                          ) : (
                            (datos.tesoreria?.movimientos ?? []).map((m) => (
                              <tr key={m.id}>
                                <td className="atr-nowrap atr-suave">
                                  {formatearHoraLima(m.fechaRegistro)}
                                </td>
                                <td>
                                  <span className="atr-pill-neutro">
                                    {m.tipo}
                                  </span>
                                </td>
                                <td>
                                  <strong className="atr-celda-principal">
                                    {m.categoria}
                                  </strong>
                                  <small className="atr-sub">
                                    {m.concepto}
                                  </small>
                                </td>
                                <td>
                                  {m.metodoPago}
                                  {m.numeroComprobante
                                    ? ` · ${m.numeroComprobante}`
                                    : ""}
                                </td>
                                <td>
                                  <div className="atr-actor">
                                    <span className="atr-usuario-pill">
                                      @{m.nombreUsuarioResponsable}
                                    </span>
                                    {m.nombreUsuarioResponsable.toLowerCase() ===
                                      "duenio" && (
                                      <span className="atr-pill-admin">
                                        Hecho por Dueño
                                      </span>
                                    )}
                                    {m.nombreUsuarioResponsable.toLowerCase() ===
                                      "admin" && (
                                      <span className="atr-pill-admin">
                                        Hecho por Admin
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="atr-der atr-num atr-monto">
                                  {formatearSoles(m.montoSoles)}
                                </td>
                                <td>
                                  <span
                                    className="atr-pill-estado"
                                    data-tono={m.anulado ? "error" : "ok"}
                                  >
                                    {m.anulado ? "Anulado" : "Vigente"}
                                  </span>
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {pestana === "cortes" && (
                    <div className="atr-tabla-caja">
                      <table className="atr-tabla">
                        <thead>
                          <tr>
                            <th>Fecha y hora</th>
                            <th>Responsable</th>
                            <th className="atr-der">Saldo inicial</th>
                            <th className="atr-der">Saldo sistema</th>
                            <th className="atr-der">Efectivo contado</th>
                            <th className="atr-der">Diferencia</th>
                            <th>Observaciones</th>
                          </tr>
                        </thead>
                        <tbody>
                          {datos.cortes.length === 0 ? (
                            <tr>
                              <td colSpan={7} className="atr-vacio-fila">
                                No se han realizado cortes de caja.
                              </td>
                            </tr>
                          ) : (
                            datos.cortes.map((c) => (
                              <tr key={c.id}>
                                <td className="atr-nowrap atr-suave">
                                  {formatearFechaLima(c.fechaCorte)}{" "}
                                  {formatearHoraLima(c.fechaCorte)}
                                </td>
                                <td>
                                  <div className="atr-actor">
                                    <span className="atr-usuario-pill">
                                      @{c.nombreUsuarioResponsable}
                                    </span>
                                    {c.nombreUsuarioResponsable.toLowerCase() ===
                                      "duenio" && (
                                      <span className="atr-pill-admin">
                                        Hecho por Dueño
                                      </span>
                                    )}
                                    {c.nombreUsuarioResponsable.toLowerCase() ===
                                      "admin" && (
                                      <span className="atr-pill-admin">
                                        Hecho por Admin
                                      </span>
                                    )}
                                  </div>
                                </td>
                                <td className="atr-der atr-num">
                                  {formatearSoles(c.saldoInicialSoles)}
                                </td>
                                <td className="atr-der atr-num">
                                  {formatearSoles(c.saldoSistemaSoles)}
                                </td>
                                <td className="atr-der atr-num">
                                  {formatearSoles(c.efectivoContadoSoles)}
                                </td>
                                <td className="atr-der atr-num atr-monto">
                                  {formatearSoles(c.diferenciaSoles)}
                                </td>
                                <td className="atr-suave">
                                  {c.observaciones || "—"}
                                </td>
                              </tr>
                            ))
                          )}
                        </tbody>
                      </table>
                    </div>
                  )}

                  {pestana === "bitacora" && (
                    <BloqueBitacoraRol
                      registros={datos.auditoria?.registros ?? []}
                      etiquetaRol="Tesorería"
                    />
                  )}
                </div>
              </div>
            )}
          </>
        ) : null}
      </div>

      <style>{`
        .atr-contenedor {
          /* Altura máxima de 6 filas visibles por formulario y opción */
          --atr-alto-cabecera: 36px;
          --atr-alto-fila: 50px;
          --atr-max-cuerpo: calc(
            var(--atr-alto-cabecera) + 6 * var(--atr-alto-fila)
          );

          --atr-bg: #ffffff;
          --atr-bg-alt: #f8fafc;
          --atr-row-hover: rgba(15, 23, 42, 0.025);
          --atr-border: rgba(15, 23, 42, 0.09);
          --atr-border-strong: rgba(15, 23, 42, 0.16);
          --atr-text: #0f172a;
          --atr-muted: #64748b;
          --atr-accent: #1d5b8c;
          --atr-accent-soft: rgba(29, 91, 140, 0.09);
          --atr-tab-bg: #ffffff;
          --atr-tab-hover-bg: #edf4fa;
          --atr-tab-active-text: #ffffff;
          --atr-tab-active-count-bg: rgba(255, 255, 255, 0.22);
          --atr-monto: #059669;
          --atr-live: #10b981;
          --atr-badge-bg: #f0fdf4;
          --atr-badge-border: #bbf7d0;
          --atr-badge-text: #15803d;
          --atr-warn-bg: #fefce8;
          --atr-warn-border: #fde047;
          --atr-warn-text: #854d0e;
          --atr-err-bg: #fef2f2;
          --atr-err-border: #fecaca;
          --atr-err-text: #b91c1c;
          --atr-mark-bg: rgba(234, 179, 8, 0.28);
          --atr-mark-text: #854d0e;
          --atr-scroll-thumb: rgba(15, 23, 42, 0.18);
          --atr-scroll-thumb-hover: rgba(15, 23, 42, 0.3);

          display: flex;
          flex-direction: column;
          width: 100%;
          min-width: 0;
          height: auto;
          overflow: visible;
          color: var(--atr-text);
        }

        body[data-tema="oscuro"] .atr-contenedor {
          --atr-bg: #12161e;
          --atr-bg-alt: #161b24;
          --atr-row-hover: rgba(255, 255, 255, 0.03);
          --atr-border: rgba(255, 255, 255, 0.08);
          --atr-border-strong: rgba(255, 255, 255, 0.14);
          --atr-text: #eef1f6;
          --atr-muted: #8b95a5;
          --atr-accent: #6aa9dc;
          --atr-accent-soft: rgba(106, 169, 220, 0.13);
          --atr-tab-bg: rgba(255, 255, 255, 0.045);
          --atr-tab-hover-bg: rgba(106, 169, 220, 0.14);
          --atr-tab-active-text: #0b1320;
          --atr-tab-active-count-bg: rgba(11, 19, 32, 0.2);
          --atr-monto: #22c55e;
          --atr-live: #34d399;
          --atr-badge-bg: #10241b;
          --atr-badge-border: rgba(116, 179, 145, 0.22);
          --atr-badge-text: #86b89e;
          --atr-warn-bg: rgba(234, 179, 8, 0.12);
          --atr-warn-border: rgba(234, 179, 8, 0.3);
          --atr-warn-text: #facc15;
          --atr-err-bg: rgba(239, 68, 68, 0.12);
          --atr-err-border: rgba(239, 68, 68, 0.3);
          --atr-err-text: #fca5a5;
          --atr-mark-bg: rgba(217, 170, 82, 0.22);
          --atr-mark-text: #f3c969;
          --atr-scroll-thumb: #363e4f;
          --atr-scroll-thumb-hover: #4f5b72;
        }

        .atr-contenedor * {
          box-sizing: border-box;
        }

        /* Superficie única de formulario (sin tarjetas anidadas ni fondos de color) */
        .atr-hoja {
          display: flex;
          flex-direction: column;
          border: 1px solid var(--atr-border);
          border-radius: 12px;
          background: var(--atr-bg);
          overflow: hidden;
        }

        /* 1. Cabecera integrada */
        .atr-cabecera {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          flex-wrap: wrap;
          padding: 12px 22px;
          border-bottom: 1px solid var(--atr-border);
          background: var(--atr-bg-alt);
        }
        .atr-cabecera-texto {
          min-width: 0;
        }
        .atr-titulo-linea {
          display: flex;
          align-items: baseline;
          flex-wrap: wrap;
          gap: 6px;
        }
        .atr-area-etiqueta {
          font-size: 13px;
          font-weight: 700;
          color: var(--atr-accent);
          white-space: nowrap;
        }
        .atr-sep-titulo {
          color: var(--atr-muted);
          font-size: 13px;
        }
        .atr-cabecera h2 {
          margin: 0;
          font-size: 15px;
          font-weight: 600;
          letter-spacing: -0.01em;
          line-height: 1.3;
          color: var(--atr-text);
        }
        .atr-cabecera p {
          margin: 2px 0 0;
          font-size: 12px;
          line-height: 1.35;
          color: var(--atr-muted);
        }
        .atr-estado-vivo {
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          padding: 4px 10px;
          border: 1px solid var(--atr-border);
          border-radius: 9999px;
          background: var(--atr-bg);
          font-size: 11px;
          font-weight: 600;
          color: var(--atr-muted);
        }
        .atr-punto {
          width: 6px;
          height: 6px;
          border-radius: 9999px;
          background: var(--atr-live);
          box-shadow: 0 0 0 3px rgba(52, 211, 153, 0.14);
        }

        .atr-alerta {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          gap: 8px;
          margin: 12px 22px 0;
          padding: 10px 14px;
          border: 1px solid var(--atr-err-border);
          border-radius: 8px;
          background: var(--atr-err-bg);
          color: var(--atr-err-text);
          font-size: 12.5px;
        }
        .atr-icono {
          width: 15px;
          height: 15px;
          flex-shrink: 0;
        }

        .atr-vacio {
          padding: 32px 20px;
          border: 1px dashed var(--atr-border-strong);
          border-radius: 12px;
          background: var(--atr-bg-alt);
          text-align: center;
          font-size: 13px;
          color: var(--atr-muted);
        }
        .atr-vacio-interno {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 32px 20px;
          font-size: 13px;
          color: var(--atr-muted);
        }

        .atr-bloque {
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        /* 2. Franja de resumen compacto (sin tarjetas sueltas) */
        .atr-resumen-barra {
          flex-shrink: 0;
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          border-bottom: 1px solid var(--atr-border);
          background: var(--atr-bg);
        }
        .atr-resumen-item {
          padding: 10px 22px;
          display: flex;
          flex-direction: column;
          justify-content: center;
          gap: 2px;
          min-width: 0;
        }
        .atr-resumen-item + .atr-resumen-item {
          border-left: 1px solid var(--atr-border);
        }
        .atr-resumen-label {
          font-size: 11px;
          font-weight: 500;
          color: var(--atr-muted);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .atr-resumen-valor {
          font-size: 18px;
          font-weight: 700;
          line-height: 1.25;
          font-variant-numeric: tabular-nums;
          color: var(--atr-text);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .atr-resumen-meta {
          font-size: 11px;
          line-height: 1.3;
          color: var(--atr-muted);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .atr-lista-compacta {
          display: flex;
          flex-direction: column;
          gap: 2px;
          margin-top: 2px;
          max-height: 44px;
          overflow-y: auto;
          padding-right: 2px;
          scrollbar-width: thin;
          scrollbar-color: var(--atr-scroll-thumb) transparent;
        }
        .atr-par {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 8px;
          font-size: 12px;
          line-height: 1.35;
        }
        .atr-par span {
          color: var(--atr-muted);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .atr-par strong {
          font-weight: 600;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }

        /* 3. Barra de botones de vista y buscador */
        .atr-herramientas {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 8px 22px;
          min-height: 50px;
          border-bottom: 1px solid var(--atr-border);
          background: var(--atr-bg-alt);
        }
        .atr-tabs {
          display: flex;
          align-items: center;
          gap: 8px;
          padding: 2px 0;
          overflow-x: auto;
          scrollbar-width: none;
          min-width: 0;
        }
        .atr-tabs::-webkit-scrollbar {
          display: none;
        }
        .atr-tabs button {
          position: relative;
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 34px;
          padding: 0 12px;
          border: 1px solid var(--atr-border-strong);
          border-radius: 8px;
          outline: none;
          background: var(--atr-tab-bg);
          color: var(--atr-text);
          font-size: 12.5px;
          font-weight: 600;
          line-height: 1;
          white-space: nowrap;
          flex-shrink: 0;
          cursor: pointer;
          transition:
            background-color 150ms ease,
            border-color 150ms ease,
            color 150ms ease,
            box-shadow 150ms ease;
        }
        .atr-tabs button:hover {
          border-color: var(--atr-accent);
          background: var(--atr-tab-hover-bg);
          color: var(--atr-text);
        }
        .atr-tabs button:focus {
          outline: none;
        }
        .atr-tabs button:focus-visible {
          outline: none;
          box-shadow: 0 0 0 2px var(--atr-bg-alt), 0 0 0 3.5px var(--atr-accent);
        }
        .atr-tabs button[aria-selected="true"],
        .atr-tabs button[aria-selected="true"]:hover {
          border-color: var(--atr-accent);
          background: var(--atr-accent);
          color: var(--atr-tab-active-text);
          box-shadow: 0 2px 8px rgba(0, 0, 0, 0.16);
        }
        .atr-tab-icono {
          width: 14px;
          height: 14px;
          flex-shrink: 0;
          opacity: 0.82;
        }
        .atr-tabs button[aria-selected="true"] .atr-tab-icono {
          opacity: 1;
        }
        .atr-tab-count {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 19px;
          height: 18px;
          padding: 0 6px;
          border-radius: 9999px;
          background: var(--atr-border);
          color: var(--atr-muted);
          font-size: 11px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          transition: background-color 150ms ease, color 150ms ease;
        }
        .atr-tabs button[aria-selected="true"] .atr-tab-count {
          background: var(--atr-tab-active-count-bg);
          color: var(--atr-tab-active-text);
        }

        /* Buscador */
        .atr-buscar-grupo {
          display: flex;
          align-items: center;
          gap: 10px;
          padding: 0;
          flex-shrink: 0;
        }
        .atr-coincidencias-badge {
          font-size: 11.5px;
          font-weight: 600;
          color: var(--atr-muted);
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .atr-buscar-wrap {
          position: relative;
          display: inline-flex;
          align-items: center;
          width: 256px;
        }
        .atr-buscar-icono {
          position: absolute;
          left: 11px;
          width: 14px;
          height: 14px;
          color: var(--atr-muted);
          pointer-events: none;
          flex-shrink: 0;
        }
        .atr-buscar {
          width: 100%;
          height: 34px;
          padding: 0 12px 0 32px;
          border: 1px solid var(--atr-border-strong);
          border-radius: 8px;
          background: var(--atr-bg);
          color: var(--atr-text);
          font-size: 12.5px;
          outline: none;
          transition: border-color 150ms ease;
        }
        .atr-buscar-con-limpiar {
          padding-right: 30px;
        }
        .atr-buscar::-webkit-search-cancel-button {
          -webkit-appearance: none;
          appearance: none;
        }
        .atr-buscar::placeholder {
          color: var(--atr-muted);
        }
        .atr-buscar:focus {
          border-color: var(--atr-accent);
        }
        .atr-buscar-limpiar {
          position: absolute;
          right: 6px;
          width: 22px;
          height: 22px;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          border: 0;
          border-radius: 6px;
          background: transparent;
          color: var(--atr-muted);
          font-size: 16px;
          line-height: 1;
          cursor: pointer;
          transition: background-color 150ms ease, color 150ms ease;
        }
        .atr-buscar-limpiar:hover {
          background: var(--atr-border);
          color: var(--atr-text);
        }

        .atr-select {
          height: 34px;
          margin: 0;
          padding: 0 12px;
          border: 1px solid var(--atr-border-strong);
          border-radius: 8px;
          background: var(--atr-bg);
          color: var(--atr-text);
          font-size: 12.5px;
          min-width: 240px;
          max-width: 320px;
          outline: none;
          transition: border-color 150ms ease;
        }
        .atr-select:focus {
          border-color: var(--atr-accent);
        }

        /* 4. Cuerpo scrollable aislado: caja fija de 6 filas visibles */
        .atr-panel-cuerpo {
          position: relative;
          display: flex;
          flex-direction: column;
          overflow: hidden;
        }

        .atr-tabla-caja,
        .atr-form-scroll {
          width: 100%;
          height: var(--atr-max-cuerpo);
          max-height: var(--atr-max-cuerpo);
          overflow: auto;
          scrollbar-width: thin;
          scrollbar-color: var(--atr-scroll-thumb) transparent;
        }
        .atr-tabla-caja {
          padding-bottom: 0;
        }
        .atr-form-scroll {
          padding: 16px 22px 20px;
        }

        .atr-tabla-caja::-webkit-scrollbar,
        .atr-form-scroll::-webkit-scrollbar,
        .atr-lista-compacta::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .atr-tabla-caja::-webkit-scrollbar-button,
        .atr-form-scroll::-webkit-scrollbar-button,
        .atr-lista-compacta::-webkit-scrollbar-button {
          display: none;
          width: 0;
          height: 0;
        }
        .atr-tabla-caja::-webkit-scrollbar-track,
        .atr-form-scroll::-webkit-scrollbar-track,
        .atr-lista-compacta::-webkit-scrollbar-track {
          background: transparent;
        }
        .atr-tabla-caja::-webkit-scrollbar-thumb,
        .atr-form-scroll::-webkit-scrollbar-thumb,
        .atr-lista-compacta::-webkit-scrollbar-thumb {
          background: var(--atr-scroll-thumb);
          border-radius: 9999px;
        }
        .atr-tabla-caja::-webkit-scrollbar-thumb:hover,
        .atr-form-scroll::-webkit-scrollbar-thumb:hover {
          background: var(--atr-scroll-thumb-hover);
        }
        .atr-tabla-caja::-webkit-scrollbar-corner {
          background: transparent;
        }

        /* 5. Formulario financiero limpio y ordenado (sin tarjetas de colores) */
        .atr-form-dos-col {
          display: grid;
          grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
          gap: 32px;
          align-items: start;
        }
        .atr-form-seccion {
          min-width: 0;
        }
        .atr-form-titulo {
          margin: 0 0 10px;
          padding-bottom: 8px;
          border-bottom: 1px solid var(--atr-border);
          font-size: 11px;
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.06em;
          color: var(--atr-muted);
        }
        .atr-form-lista {
          margin: 0;
          display: flex;
          flex-direction: column;
        }
        .atr-form-fila {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 16px;
          padding: 11px 4px;
          border-bottom: 1px solid var(--atr-border);
          transition: background-color 150ms ease;
        }
        .atr-form-fila:last-child {
          border-bottom: 0;
        }
        .atr-form-fila:hover {
          background: var(--atr-row-hover);
        }
        .atr-form-fila dt {
          margin: 0;
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
        }
        .atr-form-fila dt span {
          font-size: 13.5px;
          font-weight: 500;
          color: var(--atr-text);
        }
        .atr-form-fila dt small {
          font-size: 11.5px;
          color: var(--atr-muted);
        }
        .atr-form-fila dd {
          margin: 0;
          font-size: 15px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
          color: var(--atr-text);
          white-space: nowrap;
        }
        .atr-form-fila-total dt span {
          font-weight: 600;
        }
        .atr-form-fila-total dd {
          font-size: 18px;
          font-weight: 700;
        }

        /* 6. Tabla ordenada con cabecera fija y altura de fila uniforme */
        .atr-tabla {
          width: 100%;
          min-width: 720px;
          border-collapse: separate;
          border-spacing: 0;
          font-size: 12.5px;
        }
        .atr-tabla thead th {
          position: sticky;
          top: 0;
          z-index: 2;
          height: var(--atr-alto-cabecera);
          padding: 0 14px;
          text-align: left;
          font-size: 11px;
          font-weight: 600;
          line-height: 1.2;
          text-transform: uppercase;
          letter-spacing: 0.05em;
          color: var(--atr-muted);
          background: var(--atr-bg);
          border-bottom: 1px solid var(--atr-border);
          white-space: nowrap;
        }
        .atr-tabla thead th:first-child,
        .atr-tabla tbody td:first-child {
          padding-left: 22px;
        }
        .atr-tabla thead th:last-child,
        .atr-tabla tbody td:last-child {
          padding-right: 22px;
        }
        .atr-tabla tbody tr {
          transition: background-color 150ms ease;
        }
        .atr-tabla tbody tr:hover {
          background: var(--atr-row-hover);
        }
        .atr-tabla td {
          height: var(--atr-alto-fila);
          padding: 5px 14px;
          text-align: left;
          line-height: 1.25;
          border-bottom: 1px solid var(--atr-border);
          vertical-align: middle;
          color: var(--atr-text);
        }

        .atr-celda-principal {
          font-weight: 600;
          color: var(--atr-text);
        }
        .atr-der {
          text-align: right !important;
        }
        .atr-centro {
          text-align: center !important;
        }
        .atr-num {
          font-variant-numeric: tabular-nums;
          font-weight: 600;
          white-space: nowrap;
        }
        .atr-mono {
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 12px;
        }
        .atr-monto {
          color: var(--atr-monto) !important;
        }
        .atr-nowrap {
          white-space: nowrap;
          font-variant-numeric: tabular-nums;
        }
        .atr-suave {
          color: var(--atr-muted);
        }
        .atr-sub {
          display: block;
          margin-top: 1px;
          font-size: 11px;
          line-height: 1.25;
          color: var(--atr-muted);
        }
        .atr-vacio-fila {
          height: auto !important;
          text-align: center !important;
          padding: 48px 16px !important;
          border-bottom: 0 !important;
          color: var(--atr-muted);
        }

        /* Resaltado y etiquetas sobrias */
        .atr-resaltado {
          display: inline;
          padding: 0 3px;
          margin: 0 0.5px;
          border-radius: 4px;
          background: var(--atr-mark-bg);
          color: var(--atr-mark-text);
          font-weight: inherit;
        }
        .atr-usuario-pill {
          display: inline-flex;
          align-items: center;
          padding: 2px 8px;
          border: 1px solid var(--atr-border);
          border-radius: 6px;
          background: var(--atr-bg-alt);
          font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
          font-size: 12px;
          white-space: nowrap;
          color: var(--atr-text);
        }
        .atr-num-pelea {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 34px;
          padding: 2px 8px;
          border-radius: 6px;
          background: var(--atr-bg-alt);
          border: 1px solid var(--atr-border);
          font-weight: 700;
          font-size: 12px;
          font-variant-numeric: tabular-nums;
          color: var(--atr-text);
        }
        .atr-esquina {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .atr-dot-esquina {
          width: 8px;
          height: 8px;
          border-radius: 9999px;
          flex-shrink: 0;
        }
        .atr-dot-inline {
          display: inline-block;
          width: 7px;
          height: 7px;
          border-radius: 9999px;
          margin-right: 6px;
          vertical-align: middle;
        }
        .atr-dot-roja {
          background: #ef4444;
        }
        .atr-dot-azul {
          background: #3b82f6;
        }
        .atr-vs {
          font-weight: 400;
          font-size: 12px;
          color: var(--atr-muted);
          margin: 0 3px;
        }
        .atr-actor {
          display: flex;
          align-items: center;
          flex-wrap: nowrap;
          gap: 6px;
        }
        .atr-pill-admin {
          padding: 2px 8px;
          border: 1px solid var(--atr-warn-border);
          border-radius: 9999px;
          background: var(--atr-warn-bg);
          color: var(--atr-warn-text);
          font-size: 10.5px;
          font-weight: 600;
          white-space: nowrap;
        }
        .atr-pill-neutro {
          display: inline-flex;
          align-items: center;
          padding: 2px 8px;
          border-radius: 6px;
          background: var(--atr-bg-alt);
          border: 1px solid var(--atr-border);
          font-size: 11.5px;
          font-weight: 500;
          color: var(--atr-text);
          white-space: nowrap;
        }
        .atr-pill-ok,
        .atr-pill-estado,
        .atr-pill-sanidad {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          padding: 3px 10px;
          border-radius: 9999px;
          font-size: 11px;
          font-weight: 600;
          white-space: nowrap;
        }
        .atr-pill-ok {
          border: 1px solid var(--atr-badge-border);
          background: var(--atr-badge-bg);
          color: var(--atr-badge-text);
          font-variant-numeric: tabular-nums;
        }
        .atr-pill-error {
          border-color: var(--atr-err-border);
          background: var(--atr-err-bg);
          color: var(--atr-err-text);
        }
        .atr-pill-estado {
          border: 1px solid var(--atr-border-strong);
          background: var(--atr-bg-alt);
          color: var(--atr-text);
        }
        .atr-pill-estado[data-tono="ok"] {
          border-color: var(--atr-badge-border);
          background: var(--atr-badge-bg);
          color: var(--atr-badge-text);
        }
        .atr-pill-estado[data-tono="activo"] {
          border-color: var(--atr-accent);
          background: var(--atr-accent-soft);
          color: var(--atr-accent);
        }
        .atr-pill-estado[data-tono="alerta"] {
          border-color: var(--atr-warn-border);
          background: var(--atr-warn-bg);
          color: var(--atr-warn-text);
        }
        .atr-pill-estado[data-tono="error"] {
          border-color: var(--atr-err-border);
          background: var(--atr-err-bg);
          color: var(--atr-err-text);
        }
        .atr-pill-sanidad {
          border: 1px solid var(--atr-warn-border);
          background: var(--atr-warn-bg);
          color: var(--atr-warn-text);
        }
        .atr-pill-sanidad[data-sanidad="Aprobado"] {
          border-color: var(--atr-badge-border);
          background: var(--atr-badge-bg);
          color: var(--atr-badge-text);
        }
        .atr-pill-sanidad[data-sanidad="Rechazado"] {
          border-color: var(--atr-err-border);
          background: var(--atr-err-bg);
          color: var(--atr-err-text);
        }

        /* Responsive Tablet (< 1024px) */
        @media (max-width: 1023px) {
          .atr-resumen-barra {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .atr-resumen-item:nth-child(3) {
            border-left: 0;
          }
          .atr-resumen-item:nth-child(n + 3) {
            border-top: 1px solid var(--atr-border);
          }
          .atr-form-dos-col {
            grid-template-columns: minmax(0, 1fr);
            gap: 24px;
          }
          .atr-herramientas {
            flex-wrap: wrap;
            padding: 8px 16px;
            gap: 8px;
          }
          .atr-buscar-grupo {
            width: 100%;
            justify-content: space-between;
            padding: 0;
          }
          .atr-buscar-wrap {
            flex: 1;
            width: auto;
          }
          .atr-select {
            width: 100%;
            max-width: none;
            margin: 0;
          }
        }

        /* Responsive Móvil (< 768px) */
        @media (max-width: 767px) {
          .atr-contenedor {
            height: auto;
            min-height: 0;
            overflow: visible;
          }
          .atr-cabecera,
          .atr-resumen-item {
            padding: 12px 16px;
          }
          .atr-form-scroll {
            padding: 16px;
          }
          .atr-tabs button {
            height: 32px;
            padding: 0 10px;
            font-size: 12px;
          }
        }

        @media (max-width: 520px) {
          .atr-resumen-barra {
            grid-template-columns: minmax(0, 1fr);
          }
          .atr-resumen-item + .atr-resumen-item {
            border-left: 0;
            border-top: 1px solid var(--atr-border);
          }
          .atr-buscar-grupo {
            flex-direction: column-reverse;
            align-items: flex-start;
            gap: 6px;
          }
          .atr-buscar-wrap {
            width: 100%;
          }
        }
      `}</style>
    </section>
  );
}