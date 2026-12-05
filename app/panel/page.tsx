"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEvento } from "@/contexto/EventoContexto";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import {
  useAutenticacion,
  obtenerRutaPorRol,
} from "@/contexto/AutenticacionContexto";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { apiGallera } from "@/servicios/apiServicio";
import { useTorneoEnVivo } from "@/servicios/useTorneoEnVivo";
import {
  formatearHoraLima,
  formatearSoles,
  obtenerMensajeError,
} from "@/servicios/utilidadesTorneo";
import {
  esRolDirectivo,
  type AuditoriaEvento,
  type EstadoEvento,
  type EventoGallera,
  type ResumenLiquidacionFinanciera,
  type RolUsuario,
} from "@/types/gallera";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";

type VistaTabla = "auditoria" | "eventos";

const ETIQUETAS_ROLES: readonly { valor: RolUsuario; etiqueta: string }[] = [
  { valor: "Duenio", etiqueta: "Dueño" },
  { valor: "Administrador", etiqueta: "Administrador" },
  { valor: "Tesorero", etiqueta: "Tesorería" },
  { valor: "JuezPelea", etiqueta: "Juez de ruedo" },
  { valor: "OperadorEmparejamientosPactos", etiqueta: "Emparejamientos" },
  { valor: "MesaInscripcionBalanza", etiqueta: "Inscripción y balanza" },
  { valor: "OperadorApuestas", etiqueta: "Apuestas" },
  { valor: "Taquilla", etiqueta: "Taquilla" },
];

const ETIQUETAS_ESTADO_EVENTO: Record<EstadoEvento, string> = {
  Configuracion: "Configuración",
  InscripcionAbierta: "Inscripción abierta",
  InscripcionCerrada: "Inscripción cerrada",
  EnProgreso: "En progreso",
  Finalizado: "Finalizado",
};

const PASOS_PRIMER_EVENTO: readonly { titulo: string; detalle: string }[] = [
  { titulo: "Crea el evento", detalle: "Fecha, sede y reglamento" },
  { titulo: "Define tarifas", detalle: "Inscripción, taquilla y comisiones" },
  { titulo: "Habilita puestos", detalle: "Asigna los roles del equipo" },
];

function obtenerTonoEstadoEvento(
  estado: EstadoEvento
): "exito" | "alerta" | "neutro" {
  if (estado === "EnProgreso" || estado === "InscripcionAbierta") {
    return "exito";
  }
  if (estado === "Configuracion" || estado === "InscripcionCerrada") {
    return "alerta";
  }
  return "neutro";
}

function obtenerTonoCodigo(
  codigo: number | string
): "exito" | "alerta" | "error" {
  const num = Number(codigo);
  if (Number.isNaN(num) || num < 400) return "exito";
  if (num < 500) return "alerta";
  return "error";
}

function formatearFechaEventoLima(iso?: string): string {
  if (!iso) return "Sin fecha";
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return iso;
  return new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    day: "2-digit",
    month: "short",
    year: "numeric",
  }).format(d);
}

function obtenerMarcaCreacion(ev: EventoGallera): number {
  const registro = ev as unknown as Record<string, unknown>;
  const candidato =
    registro.fechaCreacion ?? registro.creadoEn ?? registro.createdAt;
  if (typeof candidato === "string" || typeof candidato === "number") {
    const t = new Date(candidato).getTime();
    if (!Number.isNaN(t)) return t;
  }
  return 0;
}

function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function extraerTerminos(consulta: string): string[] {
  const limpio = normalizarTexto(consulta.trim());
  if (!limpio) return [];
  return Array.from(new Set(limpio.split(/\s+/).filter(Boolean)));
}

function resaltarCoincidencia(
  texto: string,
  consulta: string
): React.ReactNode {
  const terminos = extraerTerminos(consulta);
  if (terminos.length === 0 || !texto) return texto;

  const caracteres = Array.from(texto.normalize("NFC"));
  const mapaOriginal: number[] = [];
  let normalizado = "";

  caracteres.forEach((car, idx) => {
    const norm = normalizarTexto(car);
    for (let i = 0; i < norm.length; i++) {
      mapaOriginal.push(idx);
    }
    normalizado += norm;
  });

  const marcado = new Array<boolean>(caracteres.length).fill(false);
  let huboCoincidencia = false;

  for (const termino of terminos) {
    let cursor = 0;
    let indice = normalizado.indexOf(termino, cursor);
    while (indice !== -1) {
      huboCoincidencia = true;
      for (let k = indice; k < indice + termino.length; k++) {
        const origIdx = mapaOriginal[k];
        if (origIdx !== undefined) marcado[origIdx] = true;
      }
      cursor = indice + 1;
      indice = normalizado.indexOf(termino, cursor);
    }
  }

  if (!huboCoincidencia) return texto;

  const partes: React.ReactNode[] = [];
  let i = 0;
  while (i < caracteres.length) {
    const activo = marcado[i];
    let j = i + 1;
    while (j < caracteres.length && marcado[j] === activo) {
      j++;
    }
    const fragmento = caracteres.slice(i, j).join("");
    partes.push(
      activo ? (
        <mark key={`${i}-${j}`} className="pg-coincidencia">
          {fragmento}
        </mark>
      ) : (
        <React.Fragment key={`${i}-${j}`}>{fragmento}</React.Fragment>
      )
    );
    i = j;
  }

  return partes;
}

function extraerListaEventos(valor: unknown): EventoGallera[] {
  if (Array.isArray(valor)) {
    return valor.filter(
      (item): item is EventoGallera =>
        Boolean(item) &&
        typeof item === "object" &&
        "id" in item &&
        "nombre" in item
    );
  }
  if (valor && typeof valor === "object") {
    const obj = valor as Record<string, unknown>;
    const posible = obj.items ?? obj.eventos ?? obj.data ?? obj.registros;
    if (Array.isArray(posible)) {
      return extraerListaEventos(posible);
    }
  }
  return [];
}

export default function PaginaPanelDirectivo() {
  const router = useRouter();
  const { sesion, estaListo } = useAutenticacion();
  const contextoEvento = useEvento();
  const { eventoActual } = contextoEvento;

  const [vistaTabla, setVistaTabla] = useState<VistaTabla>("auditoria");
  const [rolFiltro, setRolFiltro] = useState<RolUsuario | "">("");
  const [busqueda, setBusqueda] = useState("");
  const [modalRolesAbierto, setModalRolesAbierto] = useState(false);

  const [eventoVisualizadoId, setEventoVisualizadoId] = useState<number | null>(
    null
  );
  const [eventosRemotos, setEventosRemotos] = useState<EventoGallera[]>([]);
  const [cargandoEventos, setCargandoEventos] = useState(false);

  const [auditoria, setAuditoria] = useState<AuditoriaEvento | null>(null);
  const [liquidacionEstado, setLiquidacionEstado] = useState<{
    eventoId: number;
    datos: ResumenLiquidacionFinanciera;
  } | null>(null);
  const [claveCargaCompleta, setClaveCargaCompleta] = useState<string | null>(
    null
  );
  const [errorConexion, setErrorConexion] = useState<string | null>(null);

  const inputBusquedaRef = useRef<HTMLInputElement | null>(null);
  const modalRolesRef = useRef<HTMLDivElement | null>(null);
  const enCursoRef = useRef(false);

  // Lista consolidada de eventos ordenada de MÁS NUEVO a MÁS ANTIGUO
  const eventosContexto = useMemo(() => {
    const ctx = contextoEvento as unknown as Record<string, unknown>;
    return extraerListaEventos(
      ctx.eventos ?? ctx.listaEventos ?? ctx.historialEventos
    );
  }, [contextoEvento]);

  const todosLosEventos = useMemo(() => {
    const mapa = new Map<number, EventoGallera>();
    for (const ev of eventosRemotos) mapa.set(ev.id, ev);
    for (const ev of eventosContexto) mapa.set(ev.id, ev);
    if (eventoActual) mapa.set(eventoActual.id, eventoActual);

    return Array.from(mapa.values()).sort((a, b) => {
      const creacionA = obtenerMarcaCreacion(a);
      const creacionB = obtenerMarcaCreacion(b);
      if (creacionA !== creacionB) return creacionB - creacionA;
      if (a.id !== b.id) return b.id - a.id;
      const fa = new Date(a.fecha).getTime();
      const fb = new Date(b.fecha).getTime();
      if (!Number.isNaN(fa) && !Number.isNaN(fb)) return fb - fa;
      return 0;
    });
  }, [eventosRemotos, eventosContexto, eventoActual]);

  const eventoEnVista = useMemo(() => {
    if (eventoVisualizadoId !== null) {
      const encontrado = todosLosEventos.find(
        (ev) => ev.id === eventoVisualizadoId
      );
      if (encontrado) return encontrado;
    }
    return eventoActual;
  }, [eventoVisualizadoId, todosLosEventos, eventoActual]);

  const eventoId = eventoEnVista?.id ?? null;
  const claveActual = eventoId !== null ? `${eventoId}:${rolFiltro}` : null;
  const claveRef = useRef(claveActual);

  useEffect(() => {
    claveRef.current = claveActual;
  }, [claveActual]);

  const cargarCatalogoEventos = useCallback(async () => {
    const api = apiGallera as unknown as Record<
      string,
      (() => Promise<unknown>) | undefined
    >;
    const fnListar =
      api.obtenerEventos ??
      api.listarEventos ??
      api.obtenerTodosEventos ??
      api.obtenerTodosLosEventos ??
      api.obtenerHistorialEventos ??
      api.obtenerEventosGallera ??
      api.getEventos;

    if (typeof fnListar !== "function") return;

    setCargandoEventos(true);
    try {
      const respuesta = await fnListar.call(apiGallera);
      const lista = extraerListaEventos(respuesta);
      if (lista.length > 0) {
        setEventosRemotos(lista);
      }
    } catch {
      // Conserva los eventos ya cargados sin interrumpir el panel
    } finally {
      setCargandoEventos(false);
    }
  }, []);

  useEffect(() => {
    if (!sesion || !esRolDirectivo(sesion.rol)) return;
    let cancelado = false;
    void Promise.resolve().then(() => {
      if (!cancelado) {
        void cargarCatalogoEventos();
      }
    });
    return () => {
      cancelado = true;
    };
  }, [sesion, eventoActual?.id, cargarCatalogoEventos]);

  useEffect(() => {
    const alHacerClicFuera = (e: MouseEvent) => {
      if (
        modalRolesAbierto &&
        modalRolesRef.current &&
        !modalRolesRef.current.contains(e.target as Node)
      ) {
        setModalRolesAbierto(false);
      }
    };

    const alPresionarTecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setModalRolesAbierto(false);
        inputBusquedaRef.current?.focus();
        return;
      }

      if (e.key === "Escape" && modalRolesAbierto) {
        setModalRolesAbierto(false);
      }
    };

    document.addEventListener("mousedown", alHacerClicFuera);
    document.addEventListener("keydown", alPresionarTecla);
    return () => {
      document.removeEventListener("mousedown", alHacerClicFuera);
      document.removeEventListener("keydown", alPresionarTecla);
    };
  }, [modalRolesAbierto]);

  const cargarAuditoria = useCallback(
    async (idEvento: number, rol: RolUsuario | "") => {
      if (enCursoRef.current) return;
      enCursoRef.current = true;
      const claveSolicitud = `${idEvento}:${rol}`;

      try {
        const [resAud, resLiq] = await Promise.allSettled([
          apiGallera.obtenerAuditoriaEvento(idEvento, rol || undefined, 1),
          apiGallera.obtenerLiquidacion(idEvento),
        ]);

        if (claveRef.current !== claveSolicitud) return;

        if (resAud.status === "fulfilled") {
          setAuditoria(resAud.value);
          setErrorConexion(null);
        } else {
          setErrorConexion(
            obtenerMensajeError(
              resAud.reason,
              "No se pudo obtener la auditoría en tiempo real."
            )
          );
        }

        if (resLiq.status === "fulfilled") {
          setLiquidacionEstado({ eventoId: idEvento, datos: resLiq.value });
        }
      } catch (err: unknown) {
        if (claveRef.current === claveSolicitud) {
          setErrorConexion(
            obtenerMensajeError(
              err,
              "No se pudo obtener la auditoría en tiempo real."
            )
          );
        }
      } finally {
        if (claveRef.current === claveSolicitud) {
          setClaveCargaCompleta(claveSolicitud);
        }
        enCursoRef.current = false;
      }
    },
    []
  );

  useEffect(() => {
    if (!estaListo) return;
    if (!sesion) {
      router.replace("/login");
      return;
    }
    if (!esRolDirectivo(sesion.rol)) {
      router.replace(obtenerRutaPorRol(sesion.rol));
    }
  }, [estaListo, sesion, router]);

  useEffect(() => {
    if (!sesion || !esRolDirectivo(sesion.rol) || eventoId === null) {
      return;
    }
    let cancelado = false;

    void Promise.resolve().then(() => {
      if (!cancelado) void cargarAuditoria(eventoId, rolFiltro);
    });

    const intervalo = window.setInterval(() => {
      if (!cancelado && document.visibilityState === "visible") {
        void cargarAuditoria(eventoId, rolFiltro);
      }
    }, 15000);

    return () => {
      cancelado = true;
      window.clearInterval(intervalo);
    };
  }, [eventoId, rolFiltro, sesion, cargarAuditoria]);

  const alEventoEnVivo = useCallback(() => {
    if (!eventoId || !esRolDirectivo(sesion?.rol)) return;
    void cargarAuditoria(eventoId, rolFiltro);
  }, [eventoId, rolFiltro, sesion?.rol, cargarAuditoria]);

  const esDirectivoEnVivo = esRolDirectivo(sesion?.rol);
  const { estadoConexion } = useTorneoEnVivo({
    eventoId: esDirectivoEnVivo ? eventoId : null,
    habilitado: Boolean(esDirectivoEnVivo && eventoId),
    alRecibirActualizacion: alEventoEnVivo,
    alFallbackPeriodico: alEventoEnVivo,
  });

  const etiquetaRol = useCallback(
    (rol: RolUsuario) =>
      ETIQUETAS_ROLES.find((item) => item.valor === rol)?.etiqueta ?? rol,
    []
  );

  const auditoriaActual =
    auditoria && auditoria.eventoId === eventoId ? auditoria : null;

  const liquidacion =
    liquidacionEstado && liquidacionEstado.eventoId === eventoId
      ? liquidacionEstado.datos
      : null;

  const consultaLimpia = busqueda.trim();
  const terminosBusqueda = useMemo(
    () => extraerTerminos(consultaLimpia),
    [consultaLimpia]
  );

  // Filtrado en vivo de AUDITORÍA directamente en la tabla
  const registrosFiltrados = useMemo(() => {
    const base = auditoriaActual?.registros ?? [];
    if (terminosBusqueda.length === 0) return base;

    return base.filter((registro) => {
      const esHuellaDuenio =
        Boolean(registro.hechoPorDuenio) ||
        registro.nombreCompleto.toLowerCase().includes("hecho por el dueño");
      const esHuellaAdmin =
        !esHuellaDuenio &&
        (Boolean(registro.hechoPorAdministrador) ||
          registro.nombreCompleto.toLowerCase().includes("hecho por el admin"));

      const textoTotal = normalizarTexto(
        [
          formatearHoraLima(registro.fechaRegistro),
          etiquetaRol(registro.rol),
          registro.rol,
          `@${registro.nombreUsuario}`,
          registro.nombreCompleto,
          esHuellaDuenio ? "Dueño" : "",
          esHuellaAdmin ? "Admin" : "",
          registro.modulo,
          registro.accion,
          registro.registroId ? `#${registro.registroId}` : "",
          formatearSoles(registro.montoRegistradoSoles),
          String(registro.montoRegistradoSoles),
          String(registro.codigoRespuesta),
        ].join(" ")
      );

      return terminosBusqueda.every((termino) => textoTotal.includes(termino));
    });
  }, [auditoriaActual, terminosBusqueda, etiquetaRol]);

  // Filtrado en vivo de EVENTOS directamente en la tabla (orden nuevo -> antiguo)
  const eventosFiltrados = useMemo(() => {
    if (terminosBusqueda.length === 0) return todosLosEventos;

    return todosLosEventos.filter((ev) => {
      const estadoEtiqueta = ETIQUETAS_ESTADO_EVENTO[ev.estado] ?? ev.estado;
      const minutos = Math.round((ev.tiempoLimiteSegundos ?? 0) / 60);

      const textoTotal = normalizarTexto(
        [
          `#${ev.id}`,
          formatearFechaEventoLima(ev.fecha),
          ev.fecha,
          ev.nombre,
          ev.ubicacion ?? "",
          `${ev.puntosVictoria}/${ev.puntosEmpate}/${ev.puntosDerrota}`,
          `${minutos} min`,
          `${ev.toleranciaPesoGramos}g`,
          formatearSoles(ev.tarifaInscripcionSoles),
          String(ev.tarifaInscripcionSoles),
          formatearSoles(ev.precioEntradaTaquillaSoles),
          formatearSoles(ev.precioEntradaNinoSoles),
          `${ev.porcentajePozoPremios}%`,
          `${ev.porcentajeComisionApuesta}%`,
          estadoEtiqueta,
          ev.estado,
        ].join(" ")
      );

      return terminosBusqueda.every((termino) => textoTotal.includes(termino));
    });
  }, [todosLosEventos, terminosBusqueda]);

  const totalCoincidenciasActuales =
    vistaTabla === "eventos"
      ? eventosFiltrados.length
      : registrosFiltrados.length;

  const cargandoAuditoria = Boolean(
    claveActual !== null && claveCargaCompleta !== claveActual
  );

  useSincronizarMensajeCabecera(
    "inicio-auditoria-error",
    estaListo && sesion && esRolDirectivo(sesion.rol) && errorConexion
      ? {
          tipo: "error",
          titulo: "No se pudo actualizar la auditoría",
          texto: errorConexion,
          acciones: eventoId
            ? [
                {
                  etiqueta: "Reintentar",
                  cargando: cargandoAuditoria,
                  alEjecutar: () => {
                    if (eventoId) void cargarAuditoria(eventoId, rolFiltro);
                  },
                },
              ]
            : undefined,
          alCerrar: () => setErrorConexion(null),
        }
      : null
  );

  if (!estaListo) {
    return (
      <div className="pg-estado-pantalla">
        <div className="pg-spinner" aria-hidden="true" />
        <p>Iniciando sistema de seguridad...</p>
      </div>
    );
  }

  if (!sesion) {
    return (
      <div className="pg-estado-pantalla">
        <div className="pg-spinner" aria-hidden="true" />
        <p>Redirigiendo al inicio de sesión...</p>
      </div>
    );
  }

  if (!esRolDirectivo(sesion.rol)) {
    const rutaDestino = obtenerRutaPorRol(sesion.rol);
    return (
      <div className="pg-redireccion">
        <div className="pg-spinner" aria-hidden="true" />
        <h2>Redirigiendo a su puesto de trabajo...</h2>
        <p>
          Puesto asignado: <strong>{sesion.rolEtiqueta}</strong>
        </p>
        <button
          type="button"
          className="pg-btn-secundario"
          onClick={() => router.replace(rutaDestino)}
        >
          Abrir mi puesto
        </button>
      </div>
    );
  }

  const totalOperaciones = (auditoriaActual?.resumenPorRol ?? []).reduce(
    (acc, item) => acc + item.cantidadAcciones,
    0
  );
  const totalPorAdmin = (auditoriaActual?.resumenPorRol ?? []).reduce(
    (acc, item) => acc + (item.cantidadPorAdministrador ?? 0),
    0
  );
  const totalPorDuenio = (auditoriaActual?.resumenPorRol ?? []).reduce(
    (acc, item) => acc + (item.cantidadPorDuenio ?? 0),
    0
  );
  const totalDirectivos = totalPorDuenio + totalPorAdmin;

  const etiquetaFiltroActual = rolFiltro
    ? etiquetaRol(rolFiltro)
    : "Todos los roles";

  const alternarVistaEventos = () => {
    setModalRolesAbierto(false);
    setBusqueda("");
    setVistaTabla((prev) => {
      const proxima = prev === "eventos" ? "auditoria" : "eventos";
      if (proxima === "eventos") {
        void cargarCatalogoEventos();
      }
      return proxima;
    });
  };

  const seleccionarRol = (valor: RolUsuario | "") => {
    setRolFiltro(valor);
    setVistaTabla("auditoria");
    setModalRolesAbierto(false);
  };

  const abrirAuditoriaDeEvento = (ev: EventoGallera) => {
    setEventoVisualizadoId(
      eventoActual && ev.id === eventoActual.id ? null : ev.id
    );
    setBusqueda("");
    setVistaTabla("auditoria");
  };

  return (
    <ProtectorRuta
      rolesPermitidos={["Duenio"]}
      tituloModulo="la Auditoría Operativa y Financiera"
      permitirOperacionAdministrador
    >
      <section
        className="pg-dashboard"
        aria-label="Auditoría financiera y operativa en tiempo real"
      >
      {!eventoEnVista ? (
        <div className="pg-vacio" aria-labelledby="pg-vacio-titulo">
          <div className="pg-vacio-contenido">
            <h2 id="pg-vacio-titulo" className="pg-vacio-titulo">
              Aún no hay eventos registrados
            </h2>

            <div className="pg-vacio-acciones">
              <Link
                href="/configuracion"
                className="pg-vacio-btn pg-vacio-btn-primario"
              >
                <svg
                  className="pg-control-icono"
                  viewBox="0 0 16 16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  aria-hidden="true"
                >
                  <path d="M8 3.25v9.5M3.25 8h9.5" strokeLinecap="round" />
                </svg>
                <span>Crear primer evento</span>
              </Link>
              {sesion.rol === "Duenio" && (
                <Link
                  href="/equipo"
                  className="pg-vacio-btn pg-vacio-btn-secundario"
                >
                  <span>Ver roles disponibles</span>
                </Link>
              )}
            </div>

            <ol className="pg-vacio-pasos" aria-label="Pasos para empezar">
              {PASOS_PRIMER_EVENTO.map((paso, idx) => (
                <li key={paso.titulo} className="pg-vacio-paso">
                  <span className="pg-vacio-paso-num" aria-hidden="true">
                    {String(idx + 1).padStart(2, "0")}
                  </span>
                  <span className="pg-vacio-paso-cuerpo">
                    <strong>{paso.titulo}</strong>
                    <small>{paso.detalle}</small>
                  </span>
                </li>
              ))}
            </ol>
          </div>
        </div>
      ) : (
        <>
          {/* Resumen financiero consolidado */}
          <section
            className="pg-resumen-kpi"
            aria-label="Indicadores financieros consolidados"
          >
            <article className="pg-kpi-destacada">
              <span>Recaudación general</span>
              <strong>
                {formatearSoles(liquidacion?.totalGeneralRecaudadoSoles)}
              </strong>
              <small className="pg-kpi-pill-clara">Inscripciones y taquilla</small>
            </article>
            <article>
              <span>Taquilla</span>
              <strong>
                {formatearSoles(liquidacion?.totalRecaudadoTaquillaSoles)}
              </strong>
              <small>
                {liquidacion?.totalEntradasTaquillaVendidas ?? 0} entrada(s)
              </small>
            </article>
            <article>
              <span>Saldo neto tesorería</span>
              <strong>
                {formatearSoles(liquidacion?.resultadoNetoTesoreriaSoles)}
              </strong>
              <small>
                Comisión apuestas:{" "}
                {formatearSoles(liquidacion?.totalComisionApuestasSoles)}
              </small>
            </article>
            <article>
              <span>Operaciones auditadas</span>
              <div className="pg-kpi-valor-barra">
                <strong>{totalOperaciones}</strong>
                <div className="pg-kpi-barra-pista" aria-hidden="true">
                  <div
                    className="pg-kpi-barra-relleno"
                    style={{
                      width: `${
                        totalOperaciones > 0
                          ? Math.min(100, Math.max(24, Math.round((totalOperaciones / Math.max(totalOperaciones, 20)) * 100)))
                          : 0
                      }%`,
                    }}
                  />
                </div>
              </div>
              <small>
                {totalDirectivos > 0
                  ? [
                      totalPorDuenio > 0 ? `${totalPorDuenio} por Dueño` : "",
                      totalPorAdmin > 0 ? `${totalPorAdmin} por Admin` : "",
                    ]
                      .filter(Boolean)
                      .join(" · ")
                  : "Registro en vivo"}
              </small>
            </article>
          </section>

          {/* Panel principal: alterna en sitio entre Auditoría y Todos los Eventos */}
          <section
            className="pg-aud-panel"
            aria-label={
              vistaTabla === "eventos"
                ? "Listado de todos los eventos creados"
                : "Registro de auditoría por rol"
            }
            aria-busy={
              vistaTabla === "eventos" ? cargandoEventos : cargandoAuditoria
            }
            data-conexion={estadoConexion}
          >
            <header className="pg-aud-cabecera">
              {/* Buscador directo sobre la tabla (sin modal de coincidencias) */}
              <div className="pg-buscador-wrap">
                <svg
                  className="pg-buscador-icono"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <circle cx="9" cy="9" r="6" />
                  <path d="M13.5 13.5L17.5 17.5" strokeLinecap="round" />
                </svg>

                <input
                  ref={inputBusquedaRef}
                  type="search"
                  value={busqueda}
                  onKeyDown={(e) => {
                    if (e.key === "Escape" && busqueda) {
                      setBusqueda("");
                    }
                  }}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder={
                    vistaTabla === "eventos"
                      ? "Buscar evento por nombre, sede, fecha, #id, tarifa o estado..."
                      : "Buscar por rol, @usuario, módulo, acción, #registro o monto..."
                  }
                  aria-label={
                    vistaTabla === "eventos"
                      ? "Buscar coincidencias en los eventos"
                      : "Buscar coincidencias en la auditoría"
                  }
                  className="pg-buscador-input"
                />

                {consultaLimpia ? (
                  <div className="pg-buscador-meta">
                    <span className="pg-buscador-conteo">
                      {totalCoincidenciasActuales}{" "}
                      {totalCoincidenciasActuales === 1
                        ? "coincidencia"
                        : "coincidencias"}
                    </span>
                    <button
                      type="button"
                      className="pg-buscador-limpiar"
                      aria-label="Limpiar búsqueda"
                      onClick={() => {
                        setBusqueda("");
                        inputBusquedaRef.current?.focus();
                      }}
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <kbd className="pg-buscador-atajo" aria-hidden="true">
                    Ctrl K
                  </kbd>
                )}
              </div>

              {/* Controles derecha: [+ Nuevo evento] [Eventos] [Todos los roles v] */}
              <div className="pg-aud-controles">
                <Link
                  href="/configuracion"
                  className="pg-btn-nuevo-evento"
                  title="Crear o configurar un nuevo evento"
                >
                  <svg
                    className="pg-control-icono"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="2"
                    aria-hidden="true"
                  >
                    <path d="M8 3.25v9.5M3.25 8h9.5" strokeLinecap="round" />
                  </svg>
                  <span>Nuevo evento</span>
                </Link>

                {/* Botón directo: muestra todos los eventos en la tabla principal */}
                <button
                  type="button"
                  className={`pg-rol-trigger ${
                    vistaTabla === "eventos" ? "filtrado" : ""
                  }`}
                  aria-pressed={vistaTabla === "eventos"}
                  aria-label="Ver todos los eventos en la tabla principal"
                  onClick={alternarVistaEventos}
                >
                  <svg
                    className="pg-control-icono"
                    viewBox="0 0 16 16"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    aria-hidden="true"
                  >
                    <rect x="2.2" y="3" width="11.6" height="10.8" rx="2" />
                    <path
                      d="M5.2 1.8v2.4M10.8 1.8v2.4M2.2 6.4h11.6"
                      strokeLinecap="round"
                    />
                  </svg>
                  <span className="pg-rol-trigger-valor">Eventos</span>
                  {todosLosEventos.length > 0 && (
                    <span className="pg-contador-pill">
                      {todosLosEventos.length}
                    </span>
                  )}
                </button>

                {/* Filtro rápido de roles */}
                <div className="pg-rol-modal-wrap" ref={modalRolesRef}>
                  <button
                    type="button"
                    className={`pg-rol-trigger ${
                      vistaTabla === "auditoria" && rolFiltro ? "filtrado" : ""
                    }`}
                    aria-haspopup="dialog"
                    aria-expanded={modalRolesAbierto}
                    aria-label="Seleccionar rol para filtrar auditoría"
                    onClick={() => setModalRolesAbierto((prev) => !prev)}
                  >
                    <span className="pg-rol-trigger-valor">
                      {etiquetaFiltroActual}
                    </span>
                    <svg
                      className={`pg-chevron ${
                        modalRolesAbierto ? "abierto" : ""
                      }`}
                      viewBox="0 0 16 16"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.8"
                      aria-hidden="true"
                    >
                      <path
                        d="M4 6l4 4 4-4"
                        strokeLinecap="round"
                        strokeLinejoin="round"
                      />
                    </svg>
                  </button>

                  {modalRolesAbierto && (
                    <div
                      className="pg-rol-modal"
                      role="dialog"
                      aria-label="Filtrar auditoría por rol"
                    >
                      <div className="pg-rol-modal-header">
                        <span>Filtrar por rol</span>
                        {rolFiltro && (
                          <button
                            type="button"
                            className="pg-rol-limpiar"
                            onClick={() => seleccionarRol("")}
                          >
                            Limpiar
                          </button>
                        )}
                      </div>

                      <div className="pg-rol-modal-grid">
                        <button
                          type="button"
                          className={`pg-rol-opcion pg-rol-opcion-todos ${
                            rolFiltro === "" && vistaTabla === "auditoria"
                              ? "activo"
                              : ""
                          }`}
                          onClick={() => seleccionarRol("")}
                        >
                          <span>Todos los roles</span>
                          {rolFiltro === "" && vistaTabla === "auditoria" && (
                            <span className="pg-rol-check" aria-hidden="true">
                              ✓
                            </span>
                          )}
                        </button>

                        {ETIQUETAS_ROLES.map((r) => {
                          const activo =
                            rolFiltro === r.valor && vistaTabla === "auditoria";
                          return (
                            <button
                              key={r.valor}
                              type="button"
                              className={`pg-rol-opcion ${
                                activo ? "activo" : ""
                              }`}
                              onClick={() => seleccionarRol(r.valor)}
                            >
                              <span>{r.etiqueta}</span>
                              {activo && (
                                <span
                                  className="pg-rol-check"
                                  aria-hidden="true"
                                >
                                  ✓
                                </span>
                              )}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </header>

            {/* VISTA 1: TABLA DE TODOS LOS EVENTOS (NUEVOS ARRIBA -> ANTIGUOS ABAJO) */}
            {vistaTabla === "eventos" ? (
              cargandoEventos && todosLosEventos.length === 0 ? (
                <div className="p-4">
                  <EsqueletoCarga
                    variante="tabla"
                    mensaje="Cargando listado de eventos..."
                  />
                </div>
              ) : eventosFiltrados.length === 0 ? (
                <div className="pg-aud-vacio">
                  <div className="pg-aud-vacio-contenido">
                    <span>
                      {consultaLimpia
                        ? `No se encontraron eventos para "${consultaLimpia}".`
                        : "Todavía no hay eventos registrados."}
                    </span>
                    {consultaLimpia && (
                      <button
                        type="button"
                        className="pg-btn-secundario"
                        onClick={() => setBusqueda("")}
                      >
                        Limpiar búsqueda
                      </button>
                    )}
                  </div>
                </div>
              ) : (
                <>
                  <div className="pg-tabla-envoltura">
                    <table className="pg-tabla">
                      <thead>
                        <tr>
                          <th>Fecha / ID</th>
                          <th>Evento y sede</th>
                          <th>Reglamento</th>
                          <th className="pg-derecha">Inscripción</th>
                          <th className="pg-derecha">Taquilla</th>
                          <th className="pg-derecha">Pozo / Comis.</th>
                          <th className="pg-centro">Estado</th>
                        </tr>
                      </thead>
                      <tbody>
                        {eventosFiltrados.map((ev, idx) => {
                          const esActivo = eventoActual?.id === ev.id;
                          const estaEnVista = eventoEnVista?.id === ev.id;
                          const esMasReciente = idx === 0 && !consultaLimpia;
                          const tonoEstado = obtenerTonoEstadoEvento(ev.estado);
                          const fechaTexto = formatearFechaEventoLima(ev.fecha);
                          const sedeTexto =
                            ev.ubicacion?.trim() || "Sede sin especificar";
                          const minutos = Math.round(
                            (ev.tiempoLimiteSegundos ?? 0) / 60
                          );
                          const estadoTexto =
                            ETIQUETAS_ESTADO_EVENTO[ev.estado] ?? ev.estado;

                          return (
                            <tr
                              key={ev.id}
                              className={`pg-fila-clicable ${
                                estaEnVista ? "pg-fila-actual" : ""
                              }`}
                              onClick={() => abrirAuditoriaDeEvento(ev)}
                              title="Clic para abrir la auditoría de este evento"
                            >
                              <td>
                                <div className="pg-operacion">
                                  <strong className="pg-tabular">
                                    {resaltarCoincidencia(
                                      fechaTexto,
                                      consultaLimpia
                                    )}
                                  </strong>
                                  <small className="pg-tabular">
                                    {resaltarCoincidencia(
                                      `#${ev.id}`,
                                      consultaLimpia
                                    )}
                                  </small>
                                </div>
                              </td>
                              <td>
                                <div className="pg-operacion">
                                  <div className="pg-actor">
                                    <strong>
                                      {resaltarCoincidencia(
                                        ev.nombre,
                                        consultaLimpia
                                      )}
                                    </strong>
                                    {esMasReciente && (
                                      <span className="pg-tag-reciente">
                                        Nuevo
                                      </span>
                                    )}
                                    {esActivo && (
                                      <span className="pg-tag-activo">
                                        Activo
                                      </span>
                                    )}
                                    {estaEnVista && !esActivo && (
                                      <span className="pg-etiqueta-directivo">
                                        En vista
                                      </span>
                                    )}
                                  </div>
                                  <small>
                                    {resaltarCoincidencia(
                                      sedeTexto,
                                      consultaLimpia
                                    )}
                                  </small>
                                </div>
                              </td>
                              <td>
                                <div className="pg-operacion">
                                  <strong className="pg-tabular">
                                    {resaltarCoincidencia(
                                      `${ev.puntosVictoria}/${ev.puntosEmpate}/${ev.puntosDerrota} pts`,
                                      consultaLimpia
                                    )}
                                  </strong>
                                  <small className="pg-tabular">
                                    {resaltarCoincidencia(
                                      `${minutos} min · ±${ev.toleranciaPesoGramos} g`,
                                      consultaLimpia
                                    )}
                                  </small>
                                </div>
                              </td>
                              <td className="pg-derecha pg-monto">
                                {resaltarCoincidencia(
                                  formatearSoles(ev.tarifaInscripcionSoles),
                                  consultaLimpia
                                )}
                              </td>
                              <td className="pg-derecha">
                                <div className="pg-operacion pg-operacion-der">
                                  <strong className="pg-monto">
                                    {resaltarCoincidencia(
                                      formatearSoles(
                                        ev.precioEntradaTaquillaSoles
                                      ),
                                      consultaLimpia
                                    )}
                                  </strong>
                                  <small className="pg-tabular">
                                    Niño:{" "}
                                    {resaltarCoincidencia(
                                      formatearSoles(ev.precioEntradaNinoSoles),
                                      consultaLimpia
                                    )}
                                  </small>
                                </div>
                              </td>
                              <td className="pg-derecha">
                                <div className="pg-operacion pg-operacion-der">
                                  <strong className="pg-tabular">
                                    {resaltarCoincidencia(
                                      `${ev.porcentajePozoPremios}%`,
                                      consultaLimpia
                                    )}
                                  </strong>
                                  <small className="pg-tabular">
                                    G: {ev.porcentajeComisionApuesta}% · E:{" "}
                                    {ev.porcentajeComisionEmpate}%
                                  </small>
                                </div>
                              </td>
                              <td className="pg-centro">
                                <span
                                  className="pg-evento-estado"
                                  data-tono={tonoEstado}
                                >
                                  {resaltarCoincidencia(
                                    estadoTexto,
                                    consultaLimpia
                                  )}
                                </span>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>

                  {/* Lista compacta móvil de eventos */}
                  <ul className="pg-aud-movil">
                    {eventosFiltrados.map((ev, idx) => {
                      const esActivo = eventoActual?.id === ev.id;
                      const esMasReciente = idx === 0 && !consultaLimpia;
                      const tonoEstado = obtenerTonoEstadoEvento(ev.estado);

                      return (
                        <li
                          key={ev.id}
                          className="pg-aud-movil-item pg-fila-clicable"
                          onClick={() => abrirAuditoriaDeEvento(ev)}
                        >
                          <div className="pg-aud-movil-top">
                            <div className="pg-actor">
                              <strong>
                                {resaltarCoincidencia(
                                  ev.nombre,
                                  consultaLimpia
                                )}
                              </strong>
                              {esMasReciente && (
                                <span className="pg-tag-reciente">Nuevo</span>
                              )}
                              {esActivo && (
                                <span className="pg-tag-activo">Activo</span>
                              )}
                            </div>
                            <span
                              className="pg-evento-estado"
                              data-tono={tonoEstado}
                            >
                              {resaltarCoincidencia(
                                ETIQUETAS_ESTADO_EVENTO[ev.estado] ?? ev.estado,
                                consultaLimpia
                              )}
                            </span>
                          </div>
                          <div className="pg-aud-movil-mid">
                            <span className="pg-tabular">
                              {resaltarCoincidencia(
                                formatearFechaEventoLima(ev.fecha),
                                consultaLimpia
                              )}
                            </span>
                            <span>·</span>
                            <span>
                              {resaltarCoincidencia(
                                ev.ubicacion?.trim() || "Sede sin especificar",
                                consultaLimpia
                              )}
                            </span>
                          </div>
                          <div className="pg-aud-movil-pie">
                            <span className="pg-hora">
                              #{ev.id} · Pozo {ev.porcentajePozoPremios}%
                            </span>
                            <strong className="pg-monto">
                              Insc. {formatearSoles(ev.tarifaInscripcionSoles)}{" "}
                              · Ent.{" "}
                              {formatearSoles(ev.precioEntradaTaquillaSoles)}
                            </strong>
                          </div>
                        </li>
                      );
                    })}
                  </ul>
                </>
              )
            ) : /* VISTA 2: TABLA DE AUDITORÍA */
            cargandoAuditoria && !auditoriaActual ? (
              <div className="pg-aud-vacio" role="status">
                Cargando auditoría en tiempo real...
              </div>
            ) : registrosFiltrados.length === 0 ? (
              <div className="pg-aud-vacio">
                <div className="pg-aud-vacio-contenido">
                  <span>
                    {consultaLimpia
                      ? `No se encontraron coincidencias para "${consultaLimpia}".`
                      : "Aún no hay operaciones registradas con este filtro."}
                  </span>
                  {consultaLimpia && (
                    <button
                      type="button"
                      className="pg-btn-secundario"
                      onClick={() => setBusqueda("")}
                    >
                      Limpiar búsqueda
                    </button>
                  )}
                </div>
              </div>
            ) : (
              <>
                <div className="pg-tabla-envoltura">
                  <table className="pg-tabla">
                    <thead>
                      <tr>
                        <th>Hora (Lima)</th>
                        <th>Rol</th>
                        <th>Responsable</th>
                        <th>Módulo y operación</th>
                        <th>Registro</th>
                        <th className="pg-derecha">Monto</th>
                        <th className="pg-centro">Estado</th>
                      </tr>
                    </thead>
                    <tbody>
                      {registrosFiltrados.map((registro) => {
                        const esHuellaDuenio =
                          Boolean(registro.hechoPorDuenio) ||
                          registro.nombreCompleto
                            .toLowerCase()
                            .includes("hecho por el dueño");
                        const esHuellaAdmin =
                          !esHuellaDuenio &&
                          (Boolean(registro.hechoPorAdministrador) ||
                            registro.nombreCompleto
                              .toLowerCase()
                              .includes("hecho por el admin"));
                        const tonoCodigo = obtenerTonoCodigo(
                          registro.codigoRespuesta
                        );
                        const horaTexto = formatearHoraLima(
                          registro.fechaRegistro
                        );
                        const rolTexto = etiquetaRol(registro.rol);
                        const registroTexto = registro.registroId
                          ? `#${registro.registroId}`
                          : "—";
                        const montoTexto = formatearSoles(
                          registro.montoRegistradoSoles
                        );

                        return (
                          <tr key={registro.id}>
                            <td className="pg-hora">
                              {resaltarCoincidencia(horaTexto, consultaLimpia)}
                            </td>
                            <td className="pg-rol-celda">
                              {resaltarCoincidencia(rolTexto, consultaLimpia)}
                            </td>
                            <td>
                              <div className="pg-actor">
                                <span className="pg-usuario">
                                  {resaltarCoincidencia(
                                    `@${registro.nombreUsuario}`,
                                    consultaLimpia
                                  )}
                                </span>
                                {esHuellaDuenio && (
                                  <span className="pg-etiqueta-directivo">
                                    {resaltarCoincidencia(
                                      "Dueño",
                                      consultaLimpia
                                    )}
                                  </span>
                                )}
                                {esHuellaAdmin && (
                                  <span className="pg-etiqueta-directivo">
                                    {resaltarCoincidencia(
                                      "Admin",
                                      consultaLimpia
                                    )}
                                  </span>
                                )}
                              </div>
                            </td>
                            <td>
                              <div className="pg-operacion">
                                <strong>
                                  {resaltarCoincidencia(
                                    registro.modulo,
                                    consultaLimpia
                                  )}
                                </strong>
                                <small>
                                  {resaltarCoincidencia(
                                    registro.accion,
                                    consultaLimpia
                                  )}
                                </small>
                              </div>
                            </td>
                            <td className="pg-suave pg-tabular">
                              {resaltarCoincidencia(
                                registroTexto,
                                consultaLimpia
                              )}
                            </td>
                            <td className="pg-derecha pg-monto">
                              {resaltarCoincidencia(montoTexto, consultaLimpia)}
                            </td>
                            <td className="pg-centro">
                              <span
                                className="pg-codigo"
                                data-tono={tonoCodigo}
                              >
                                {resaltarCoincidencia(
                                  String(registro.codigoRespuesta),
                                  consultaLimpia
                                )}
                              </span>
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Lista compacta móvil de auditoría */}
                <ul className="pg-aud-movil">
                  {registrosFiltrados.map((registro) => {
                    const esHuellaDuenio =
                      Boolean(registro.hechoPorDuenio) ||
                      registro.nombreCompleto
                        .toLowerCase()
                        .includes("hecho por el dueño");
                    const esHuellaAdmin =
                      !esHuellaDuenio &&
                      (Boolean(registro.hechoPorAdministrador) ||
                        registro.nombreCompleto
                          .toLowerCase()
                          .includes("hecho por el admin"));
                    const tonoCodigo = obtenerTonoCodigo(
                      registro.codigoRespuesta
                    );

                    return (
                      <li key={registro.id} className="pg-aud-movil-item">
                        <div className="pg-aud-movil-top">
                          <strong>
                            {resaltarCoincidencia(
                              `${etiquetaRol(registro.rol)} · ${registro.modulo}`,
                              consultaLimpia
                            )}
                          </strong>
                          <span className="pg-codigo" data-tono={tonoCodigo}>
                            {resaltarCoincidencia(
                              String(registro.codigoRespuesta),
                              consultaLimpia
                            )}
                          </span>
                        </div>
                        <div className="pg-aud-movil-mid">
                          <span>
                            {resaltarCoincidencia(
                              `@${registro.nombreUsuario}`,
                              consultaLimpia
                            )}
                          </span>
                          <span>·</span>
                          <span>
                            {resaltarCoincidencia(
                              registro.accion,
                              consultaLimpia
                            )}
                          </span>
                          {esHuellaDuenio && (
                            <span className="pg-etiqueta-directivo">
                              {resaltarCoincidencia("Dueño", consultaLimpia)}
                            </span>
                          )}
                          {esHuellaAdmin && (
                            <span className="pg-etiqueta-directivo">
                              {resaltarCoincidencia("Admin", consultaLimpia)}
                            </span>
                          )}
                        </div>
                        <div className="pg-aud-movil-pie">
                          <span className="pg-hora">
                            {resaltarCoincidencia(
                              formatearHoraLima(registro.fechaRegistro),
                              consultaLimpia
                            )}
                            {registro.registroId ? (
                              <>
                                {" · "}
                                {resaltarCoincidencia(
                                  `#${registro.registroId}`,
                                  consultaLimpia
                                )}
                              </>
                            ) : (
                              ""
                            )}
                          </span>
                          <strong className="pg-monto">
                            {resaltarCoincidencia(
                              formatearSoles(registro.montoRegistradoSoles),
                              consultaLimpia
                            )}
                          </strong>
                        </div>
                      </li>
                    );
                  })}
                </ul>
              </>
            )}
          </section>
        </>
      )}

      <style>{`
        .pg-dashboard {
          --pg-alto-cabecera: 38px;
          --pg-alto-fila: 52px;
          --pg-max-tabla: calc(
            var(--pg-alto-cabecera) + 6 * var(--pg-alto-fila) + 2px
          );
          --pg-superficie: #ffffff;
          --pg-superficie-suave: #f8fafc;
          --pg-superficie-hover: #f8fafc;
          --pg-borde: #e2e8f0;
          --pg-borde-fuerte: #d0dae7;
          --pg-texto: #111827;
          --pg-suave: #64748b;
          --pg-acento: #172042;
          --pg-acento-suave: rgba(23, 32, 66, 0.08);
          --pg-acento-texto: #ffffff;
          --pg-naranja: #c2560f;
          --pg-coincidencia-bg: rgba(29, 53, 107, 0.18);
          --pg-exito: #047857;
          --pg-exito-bg: #dcfce7;
          --pg-error: #c81e1e;
          --pg-error-bg: #fef2f2;
          --pg-alerta-bg: #fffbeb;
          --pg-alerta-borde: #f59e0b;
          --pg-alerta-texto: #92400e;
          --pg-scroll-thumb: #cbd5e1;
          --pg-modal-sombra: 0 12px 32px rgba(15, 23, 42, 0.14);

          display: flex;
          flex-direction: column;
          gap: 14px;
          width: 100%;
          min-width: 0;
          height: auto;
          overflow: visible;
          color: var(--pg-texto);
          color-scheme: light;
        }

        .pg-dashboard *,
        .pg-dashboard *::before,
        .pg-dashboard *::after {
          box-sizing: border-box;
        }
        .pg-dashboard a {
          text-decoration: none;
        }
        .pg-icono {
          width: 16px;
          height: 16px;
          flex-shrink: 0;
        }
        .pg-control-icono {
          width: 14px;
          height: 14px;
          flex-shrink: 0;
        }

        /* KPI uniforme con primera tarjeta naranja destacada */
        .pg-resumen-kpi {
          flex-shrink: 0;
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 14px;
        }
        .pg-resumen-kpi article {
          padding: 18px 20px;
          display: flex;
          flex-direction: column;
          gap: 6px;
          min-width: 0;
          border: 1px solid var(--pg-borde);
          border-radius: 14px;
          background: var(--pg-superficie);
          box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
        }
        .pg-resumen-kpi article.pg-kpi-destacada {
          border: none;
          background: linear-gradient(135deg, #f96715 0%, #f96715 47%, #fb851d 47.4%, #ff9b30 100%);
          color: #ffffff;
          box-shadow: 0 10px 24px -4px rgba(249, 103, 21, 0.38);
        }
        .pg-resumen-kpi span {
          font-size: 11px;
          color: var(--pg-suave);
          font-weight: 700;
          text-transform: uppercase;
          letter-spacing: 0.04em;
        }
        .pg-resumen-kpi article.pg-kpi-destacada span {
          color: rgba(255, 255, 255, 0.92);
        }
        .pg-resumen-kpi strong {
          font-size: 27px;
          font-weight: 800;
          font-variant-numeric: tabular-nums;
          line-height: 1.1;
          color: #172042;
        }
        .pg-resumen-kpi article.pg-kpi-destacada strong {
          color: #ffffff;
        }
        .pg-resumen-kpi small {
          font-size: 12px;
          color: var(--pg-suave);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .pg-resumen-kpi small.pg-kpi-pill-clara {
          display: inline-flex;
          align-items: center;
          width: fit-content;
          padding: 3px 11px;
          border-radius: 999px;
          background: rgba(255, 255, 255, 0.22);
          border: 1px solid rgba(255, 255, 255, 0.28);
          color: #ffffff;
          font-size: 11.5px;
          font-weight: 600;
        }
        .pg-kpi-valor-barra {
          display: flex;
          align-items: center;
          gap: 12px;
        }
        .pg-kpi-barra-pista {
          flex: 1;
          height: 5px;
          border-radius: 999px;
          background: #e2e8f0;
          overflow: hidden;
        }
        .pg-kpi-barra-relleno {
          height: 100%;
          border-radius: 999px;
          background: #232c5c;
          transition: width 0.25s ease;
        }

        /* Panel principal */
        .pg-aud-panel {
          flex: 0 0 auto;
          min-height: 0;
          display: flex;
          flex-direction: column;
          gap: 12px;
          padding: 14px 16px;
          border: 1px solid var(--pg-borde);
          border-radius: 14px;
          background: var(--pg-superficie);
          box-shadow: 0 4px 16px rgba(15, 23, 42, 0.04);
        }
        .pg-aud-cabecera {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 10px;
        }

        /* Buscador limpio en línea */
        .pg-buscador-wrap {
          flex: 1;
          min-width: 240px;
          max-width: 470px;
          display: flex;
          align-items: center;
          height: 36px;
          padding: 0 12px;
          border: 1px solid var(--pg-borde-fuerte);
          border-radius: 9px;
          background: var(--pg-superficie);
          transition: border-color 0.14s ease, background 0.14s ease,
            box-shadow 0.14s ease;
        }
        .pg-buscador-wrap:focus-within {
          border-color: var(--pg-acento);
          background: var(--pg-superficie);
          box-shadow: 0 0 0 2px var(--pg-acento-suave);
        }
        .pg-buscador-icono {
          width: 15px;
          height: 15px;
          color: var(--pg-suave);
          flex-shrink: 0;
          margin-right: 8px;
        }
        .pg-buscador-input {
          flex: 1;
          min-width: 0;
          height: 100%;
          border: 0;
          background: transparent;
          color: var(--pg-texto);
          font-size: 12.5px;
          outline: none;
        }
        .pg-buscador-input::placeholder {
          color: var(--pg-suave);
        }
        .pg-buscador-input::-webkit-search-cancel-button {
          -webkit-appearance: none;
        }
        .pg-buscador-atajo {
          margin-left: 8px;
          padding: 2px 6px;
          border: 1px solid var(--pg-borde-fuerte);
          border-radius: 5px;
          background: var(--pg-superficie);
          color: var(--pg-suave);
          font-family: inherit;
          font-size: 10px;
          font-weight: 600;
          line-height: 1.2;
          flex-shrink: 0;
        }
        .pg-buscador-meta {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          margin-left: 8px;
          flex-shrink: 0;
        }
        .pg-buscador-conteo {
          font-size: 11px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
          color: var(--pg-acento);
          white-space: nowrap;
        }
        .pg-buscador-limpiar {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 18px;
          height: 18px;
          border: 0;
          border-radius: 50%;
          background: var(--pg-borde);
          color: var(--pg-texto);
          font-size: 13px;
          line-height: 1;
          cursor: pointer;
          padding: 0;
          flex-shrink: 0;
        }
        .pg-buscador-limpiar:hover {
          background: var(--pg-borde-fuerte);
        }

        .pg-coincidencia {
          background: var(--pg-coincidencia-bg);
          color: inherit;
          padding: 0 2px;
          border-radius: 3px;
          font-weight: 700;
        }

        /* Controles derecha */
        .pg-aud-controles {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-wrap: wrap;
        }
        .pg-btn-nuevo-evento {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 36px;
          padding: 0 14px;
          border: none;
          border-radius: 9px;
          background: linear-gradient(135deg, #1b244a 0%, #131a38 100%);
          color: #ffffff;
          font-size: 12.5px;
          font-weight: 700;
          white-space: nowrap;
          box-shadow: 0 2px 6px rgba(19, 26, 56, 0.2);
          transition: opacity 0.14s ease;
        }
        .pg-btn-nuevo-evento:hover {
          opacity: 0.92;
        }

        .pg-rol-modal-wrap {
          position: relative;
          display: inline-flex;
          align-items: center;
        }
        .pg-rol-trigger {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 36px;
          padding: 0 12px;
          border: 1px solid var(--pg-borde-fuerte);
          border-radius: 9px;
          background: var(--pg-superficie);
          color: var(--pg-texto);
          font-size: 12.5px;
          font-weight: 600;
          cursor: pointer;
          transition: border-color 0.14s ease, background 0.14s ease;
        }
        .pg-rol-trigger:hover {
          border-color: var(--pg-acento);
          background: var(--pg-superficie-suave);
        }
        .pg-rol-trigger.filtrado {
          border-color: #172042;
          background: #172042;
          color: #ffffff;
        }
        .pg-rol-trigger-valor {
          font-weight: 600;
          color: inherit;
        }
        .pg-rol-trigger.filtrado .pg-rol-trigger-valor {
          color: #ffffff;
        }
        .pg-contador-pill {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 18px;
          height: 18px;
          padding: 0 6px;
          border-radius: 999px;
          background: var(--pg-acento-suave);
          color: var(--pg-acento);
          font-size: 10.5px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
        }
        .pg-rol-trigger.filtrado .pg-contador-pill {
          background: rgba(255, 255, 255, 0.2);
          color: #ffffff;
        }
        .pg-chevron {
          width: 13px;
          height: 13px;
          color: var(--pg-suave);
          transition: transform 0.14s ease;
        }
        .pg-chevron.abierto {
          transform: rotate(180deg);
        }

        /* Filtro de roles */
        .pg-rol-modal {
          position: absolute;
          top: calc(100% + 6px);
          right: 0;
          z-index: 40;
          width: 310px;
          max-width: calc(100vw - 32px);
          padding: 10px;
          border: 1px solid var(--pg-borde-fuerte);
          border-radius: 10px;
          background: var(--pg-superficie);
          box-shadow: var(--pg-modal-sombra);
          animation: pg-modal-in 0.12s ease-out;
        }
        @keyframes pg-modal-in {
          from {
            opacity: 0;
            transform: translateY(-4px);
          }
          to {
            opacity: 1;
            transform: translateY(0);
          }
        }
        .pg-rol-modal-header {
          display: flex;
          align-items: center;
          justify-content: space-between;
          padding: 0 2px 8px;
          margin-bottom: 8px;
          border-bottom: 1px solid var(--pg-borde);
          font-size: 11px;
          font-weight: 600;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: var(--pg-suave);
        }
        .pg-rol-limpiar {
          border: 0;
          background: transparent;
          padding: 0;
          font-size: 11px;
          font-weight: 600;
          color: var(--pg-acento);
          cursor: pointer;
        }
        .pg-rol-limpiar:hover {
          text-decoration: underline;
        }
        .pg-rol-modal-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 5px;
        }
        .pg-rol-opcion {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
          width: 100%;
          padding: 7px 9px;
          border: 1px solid transparent;
          border-radius: 7px;
          background: var(--pg-superficie-suave);
          color: var(--pg-texto);
          font-size: 12px;
          font-weight: 500;
          text-align: left;
          cursor: pointer;
          transition: background 0.12s ease, border-color 0.12s ease;
        }
        .pg-rol-opcion span:first-child {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .pg-rol-opcion:hover {
          background: var(--pg-superficie-hover);
          border-color: var(--pg-borde-fuerte);
        }
        .pg-rol-opcion.activo {
          background: var(--pg-acento-suave);
          border-color: var(--pg-acento);
          color: var(--pg-acento);
          font-weight: 600;
        }
        .pg-rol-opcion-todos {
          grid-column: 1 / -1;
        }
        .pg-rol-check {
          font-size: 11px;
          font-weight: 700;
          flex-shrink: 0;
        }

        /* Tabla principal (compartida entre Auditoría y Eventos): caja fija de 6 filas con scroll */
        .pg-tabla-envoltura {
          width: 100%;
          height: var(--pg-max-tabla);
          max-height: var(--pg-max-tabla);
          overflow-y: auto;
          overflow-x: auto;
          border: 1px solid var(--pg-borde);
          border-radius: 8px;
          background: var(--pg-superficie);
          scrollbar-width: thin;
          scrollbar-color: var(--pg-scroll-thumb) transparent;
        }
        .pg-tabla-envoltura::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .pg-tabla-envoltura::-webkit-scrollbar-track {
          background: transparent;
        }
        .pg-tabla-envoltura::-webkit-scrollbar-thumb {
          background: var(--pg-scroll-thumb);
          border-radius: 999px;
        }

        .pg-tabla {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          font-size: 12.5px;
        }
        .pg-tabla thead th {
          position: sticky;
          top: 0;
          z-index: 1;
          height: var(--pg-alto-cabecera);
          padding: 0 12px;
          text-align: left;
          font-size: 10.5px;
          font-weight: 600;
          line-height: 1.2;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: var(--pg-suave);
          background: var(--pg-superficie-suave);
          border-bottom: 1px solid var(--pg-borde);
          white-space: nowrap;
        }
        .pg-tabla tbody td {
          height: var(--pg-alto-fila);
          padding: 6px 12px;
          text-align: left;
          line-height: 1.25;
          border-bottom: 1px solid var(--pg-borde);
          vertical-align: middle;
        }
        .pg-tabla tbody tr:hover {
          background: var(--pg-superficie-hover);
        }
        .pg-fila-clicable {
          cursor: pointer;
        }
        .pg-tabla tbody tr.pg-fila-actual {
          background: var(--pg-superficie-suave);
        }

        .pg-hora {
          white-space: nowrap;
          font-variant-numeric: tabular-nums;
          font-size: 12px;
          color: var(--pg-suave);
        }
        .pg-rol-celda {
          font-weight: 500;
          color: var(--pg-texto);
          white-space: nowrap;
        }
        .pg-actor {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 6px;
        }
        .pg-usuario {
          font-weight: 500;
          color: var(--pg-texto);
        }
        .pg-etiqueta-directivo {
          padding: 1px 6px;
          border: 1px solid var(--pg-borde-fuerte);
          border-radius: 4px;
          background: var(--pg-superficie-suave);
          color: var(--pg-suave);
          font-size: 10px;
          font-weight: 600;
          white-space: nowrap;
        }
        .pg-tag-reciente {
          padding: 1px 6px;
          border-radius: 4px;
          background: var(--pg-acento-suave);
          color: var(--pg-acento);
          font-size: 10px;
          font-weight: 700;
          white-space: nowrap;
        }
        .pg-tag-activo {
          padding: 1px 6px;
          border-radius: 4px;
          background: var(--pg-exito-bg);
          color: var(--pg-exito);
          font-size: 10px;
          font-weight: 700;
          white-space: nowrap;
        }
        .pg-operacion {
          display: flex;
          flex-direction: column;
          gap: 1px;
          line-height: 1.25;
        }
        .pg-operacion-der {
          align-items: flex-end;
        }
        .pg-operacion strong {
          font-weight: 600;
          color: var(--pg-texto);
        }
        .pg-operacion small {
          font-size: 11px;
          color: var(--pg-suave);
        }
        .pg-suave {
          color: var(--pg-suave);
        }
        .pg-tabular {
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .pg-derecha {
          text-align: right !important;
        }
        .pg-centro {
          text-align: center !important;
        }
        .pg-monto {
          white-space: nowrap;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
          color: var(--pg-texto);
        }
        .pg-codigo {
          display: inline-block;
          min-width: 40px;
          padding: 2px 7px;
          border-radius: 5px;
          font-size: 11px;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
          background: var(--pg-exito-bg);
          color: var(--pg-exito);
        }
        .pg-codigo[data-tono="alerta"] {
          background: var(--pg-alerta-bg);
          color: var(--pg-alerta-texto);
        }
        .pg-codigo[data-tono="error"] {
          background: var(--pg-error-bg);
          color: var(--pg-error);
        }
        .pg-evento-estado {
          display: inline-block;
          padding: 2px 8px;
          border-radius: 5px;
          font-size: 11px;
          font-weight: 600;
          white-space: nowrap;
          background: var(--pg-superficie-suave);
          color: var(--pg-suave);
          border: 1px solid var(--pg-borde);
        }
        .pg-evento-estado[data-tono="exito"] {
          background: var(--pg-exito-bg);
          color: var(--pg-exito);
          border-color: transparent;
        }
        .pg-evento-estado[data-tono="alerta"] {
          background: var(--pg-alerta-bg);
          color: var(--pg-alerta-texto);
          border-color: transparent;
        }

        .pg-aud-vacio {
          height: var(--pg-max-tabla);
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 24px;
          border: 1px dashed var(--pg-borde-fuerte);
          border-radius: 8px;
          background: var(--pg-superficie-suave);
          font-size: 12.5px;
          color: var(--pg-suave);
          text-align: center;
        }
        .pg-aud-vacio-contenido {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
        }

        /* Vista móvil */
        .pg-aud-movil {
          display: none;
          flex: 1;
          min-height: 0;
          overflow-y: auto;
          margin: 0;
          padding: 0;
          list-style: none;
          flex-direction: column;
          gap: 8px;
        }
        .pg-aud-movil-item {
          padding: 10px 12px;
          border: 1px solid var(--pg-borde);
          border-radius: 8px;
          background: var(--pg-superficie-suave);
          display: flex;
          flex-direction: column;
          gap: 5px;
          font-size: 12px;
        }
        .pg-aud-movil-top,
        .pg-aud-movil-pie {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .pg-aud-movil-mid {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 5px;
          color: var(--pg-suave);
          font-size: 11.5px;
        }
        .pg-aud-movil-pie {
          padding-top: 5px;
          border-top: 1px solid var(--pg-borde);
        }

        /* Alerta */
        .pg-alerta {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 10px 14px;
          border: 1px solid var(--pg-alerta-borde);
          border-radius: 8px;
          background: var(--pg-alerta-bg);
          color: var(--pg-alerta-texto);
          font-size: 12px;
        }
        .pg-alerta-cuerpo {
          flex: 1;
          min-width: 0;
        }
        .pg-alerta-cuerpo p {
          margin: 2px 0 0;
        }

        /* Estado vacío sin evento: editorial, sin caja de fondo */
        .pg-vacio {
          container-type: inline-size;
          container-name: pg-vacio;
          flex: 1;
          width: 100%;
          min-width: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: clamp(28px, 7vh, 72px) 16px;
          border: 0;
          background: transparent;
        }
        .pg-vacio-contenido {
          width: 100%;
          max-width: 560px;
          display: flex;
          flex-direction: column;
          align-items: center;
          text-align: center;
          overflow-wrap: anywhere;
        }
        .pg-vacio-titulo {
          margin: 0;
          font-size: clamp(1.25rem, 1rem + 1.8cqi, 1.625rem);
          font-weight: 700;
          line-height: 1.2;
          letter-spacing: -0.02em;
          color: var(--pg-acento);
          text-wrap: balance;
        }
        .pg-vacio-acciones {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          justify-content: center;
          gap: 10px;
          margin-top: 20px;
        }
        .pg-vacio-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          height: 40px;
          padding: 0 18px;
          border-radius: 9px;
          font-size: 13px;
          font-weight: 600;
          white-space: nowrap;
          transition: opacity 0.14s ease, border-color 0.14s ease,
            color 0.14s ease, background 0.14s ease, transform 0.14s ease;
        }
        .pg-vacio-btn:focus-visible {
          outline: 2px solid var(--pg-acento);
          outline-offset: 3px;
        }
        .pg-vacio-btn-primario {
          background: linear-gradient(135deg, #1b244a 0%, #131a38 100%);
          color: #ffffff;
          box-shadow: 0 6px 16px -6px rgba(19, 26, 56, 0.45);
        }
        .pg-vacio-btn-primario:hover {
          opacity: 0.93;
          transform: translateY(-1px);
        }
        .pg-vacio-btn-secundario {
          border: 1px solid var(--pg-borde-fuerte);
          background: transparent;
          color: var(--pg-acento);
        }
        .pg-vacio-btn-secundario:hover {
          border-color: var(--pg-acento);
          background: var(--pg-acento-suave);
        }
        .pg-vacio-pasos {
          width: 100%;
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 16px;
          margin: 32px 0 0;
          padding: 20px 0 0;
          border-top: 1px solid var(--pg-borde);
          list-style: none;
          text-align: left;
        }
        .pg-vacio-paso {
          display: flex;
          align-items: flex-start;
          gap: 10px;
          min-width: 0;
        }
        .pg-vacio-paso-num {
          flex-shrink: 0;
          padding-top: 1px;
          font-size: 11px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          letter-spacing: 0.04em;
          color: var(--pg-naranja);
        }
        .pg-vacio-paso-cuerpo {
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
        }
        .pg-vacio-paso-cuerpo strong {
          font-size: 12.5px;
          font-weight: 600;
          color: var(--pg-texto);
        }
        .pg-vacio-paso-cuerpo small {
          font-size: 11.5px;
          line-height: 1.4;
          color: var(--pg-suave);
        }

        @container pg-vacio (max-width: 520px) {
          .pg-vacio-pasos {
            grid-template-columns: 1fr;
            gap: 12px;
            max-width: 300px;
            margin-top: 26px;
            padding-top: 18px;
          }
        }
        @container pg-vacio (max-width: 400px) {
          .pg-vacio-acciones {
            flex-direction: column;
            align-items: stretch;
            width: 100%;
            max-width: 300px;
          }
          .pg-vacio-btn {
            width: 100%;
          }
        }
        @media (max-height: 600px) {
          .pg-vacio {
            padding-block: 16px;
          }
          .pg-vacio-pasos {
            display: none;
          }
          .pg-vacio-acciones {
            margin-top: 16px;
          }
        }
        @media (prefers-reduced-motion: reduce) {
          .pg-vacio-btn {
            transition: none;
          }
          .pg-vacio-btn-primario:hover {
            transform: none;
          }
        }

        /* Botones */
        .pg-btn-primario,
        .pg-btn-secundario {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-height: 34px;
          padding: 0 14px;
          border-radius: 7px;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }
        .pg-btn-primario {
          border: 1px solid var(--pg-acento);
          background: var(--pg-acento);
          color: var(--pg-acento-texto);
        }
        .pg-btn-secundario {
          border: 1px solid var(--pg-borde-fuerte);
          background: var(--pg-superficie);
          color: var(--pg-texto);
        }
        .pg-btn-secundario:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        /* Pantallas de carga y login */
        .pg-estado-pantalla,
        .pg-redireccion {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          text-align: center;
          gap: 12px;
          min-height: 55vh;
          padding: 24px;
        }
        .pg-login-envoltura {
          display: flex;
          align-items: center;
          justify-content: center;
          min-height: 75vh;
          padding: 16px 0;
        }
        .pg-spinner {
          width: 34px;
          height: 34px;
          border: 3px solid var(--marco-borde, #dce5ed);
          border-top-color: var(--cabecera-azul, #1b5a87);
          border-radius: 999px;
          animation: pg-girar 0.8s linear infinite;
        }
        @keyframes pg-girar {
          to {
            transform: rotate(360deg);
          }
        }

        /* Responsivo */
        @media (max-width: 1023px) {
          .pg-resumen-kpi {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .pg-resumen-kpi article:nth-child(3) {
            border-left: 0;
          }
          .pg-resumen-kpi article:nth-child(n + 3) {
            border-top: 1px solid var(--pg-borde);
          }
        }
        @media (max-width: 639px) {
          .pg-dashboard {
            height: auto;
            overflow: visible;
          }
          .pg-buscador-wrap {
            max-width: none;
            width: 100%;
          }
          .pg-buscador-atajo {
            display: none;
          }
          .pg-aud-controles {
            width: 100%;
            justify-content: space-between;
          }
          .pg-tabla-envoltura {
            display: none;
          }
          .pg-aud-movil {
            display: flex;
            max-height: min(60dvh, 560px);
          }
          .pg-rol-modal {
            left: 0;
            right: auto;
            width: 280px;
          }
          .pg-rol-modal-grid {
            grid-template-columns: 1fr;
          }
        }
      `}</style>
      </section>
    </ProtectorRuta>
  );
}