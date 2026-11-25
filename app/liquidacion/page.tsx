"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";

const useEfectoLayoutSeguro =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;
import { useEvento } from "@/contexto/EventoContexto";
import { EsqueletoCarga as EsqueletoCargaComun } from "@/componentes/comunes/EsqueletoCarga";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";
import { apiGallera } from "@/servicios/apiServicio";
import { useRefrescoSupervision } from "@/servicios/useRefrescoSupervision";
import { ETIQUETAS_ESTADO_EVENTO } from "@/servicios/utilidadesTorneo";
import {
  exportarCsvHistorialTesoreria,
} from "@/servicios/utilidadesTesoreria";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import { PanelCajaTesoreria } from "@/componentes/tesoreria/PanelCajaTesoreria";
import { PanelCortesCajaTesoreria } from "@/componentes/tesoreria/PanelCortesCajaTesoreria";
import { PanelReportesTesoreria } from "@/componentes/tesoreria/PanelReportesTesoreria";
import { PanelHistorialTesoreria } from "@/componentes/tesoreria/PanelHistorialTesoreria";
import { PanelTotalesSistemaLectura } from "@/componentes/tesoreria/PanelTotalesSistemaLectura";
import type {
  BitacoraTesoreriaRegistro,
  CorteCajaTesoreria,
  EstadoCajaTesoreriaResumen,
  PeticionAbrirCajaTesoreria,
  PeticionAclararCorteCaja,
  PeticionCorregirMovimientoTesoreria,
  PeticionRegistrarCorteCaja,
  PreviaCorteCaja,
  ReporteConsolidadoTesoreria,
  ResumenTesoreria,
  TipoMovimientoTesoreria,
  TotalesSistemaLectura,
} from "@/types/gallera";

type SeccionTesoreria =
  | "ingresos"
  | "egresos"
  | "informes";
type NivelAncho = "movil" | "tablet" | "portatil" | "escritorio";
type NivelAlto = "muy-bajo" | "compacto" | "normal" | "amplio";

interface MetricasEntorno {
  ancho: number;
  alto: number;
  nivelAncho: NivelAncho;
  nivelAlto: NivelAlto;
}

const SECCIONES_TESORERIA: {
  id: SeccionTesoreria;
  etiqueta: string;
  corta: string;
}[] = [
  { id: "ingresos", etiqueta: "Ingresos", corta: "Ingresos" },
  { id: "egresos", etiqueta: "Egresos", corta: "Egresos" },
  { id: "informes", etiqueta: "Informes y descargas", corta: "Informes" },
];

function clasificarAncho(ancho: number): NivelAncho {
  if (ancho < 640) return "movil";
  if (ancho < 1024) return "tablet";
  if (ancho < 1366) return "portatil";
  return "escritorio";
}

function clasificarAlto(alto: number): NivelAlto {
  if (alto < 580) return "muy-bajo";
  if (alto < 740) return "compacto";
  if (alto < 900) return "normal";
  return "amplio";
}

function extraerMensajesError(
  resultados: PromiseSettledResult<unknown>[]
): string | null {
  const mensajes = new Set<string>();
  for (const resultado of resultados) {
    if (resultado.status === "rejected") {
      const razon = resultado.reason;
      mensajes.add(
        razon instanceof Error
          ? razon.message
          : "No se pudo conectar con los servicios de tesorería."
      );
    }
  }
  return mensajes.size > 0 ? Array.from(mensajes).join(" | ") : null;
}

function IconoActualizar({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M21 12a9 9 0 1 1-2.64-6.36" />
      <path d="M21 3v6h-6" />
    </svg>
  );
}

function IconoCalendario({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="3" y="5" width="18" height="16" rx="3" />
      <path d="M16 3v4M8 3v4M3 11h18" />
    </svg>
  );
}

function EsqueletoCarga() {
  return (
    <EsqueletoCargaComun
      variante="tablero"
      mensaje="Cargando caja, cortes y reportes de tesorería..."
    />
  );
}

function SinEventoActivo() {
  return (
    <div className="flex h-full min-h-[240px] flex-col items-center justify-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-900/60 px-6 py-12 text-center">
      <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-800 text-zinc-400">
        <IconoCalendario className="h-7 w-7" />
      </div>
      <p className="mb-1 text-base font-bold text-zinc-100">
        No hay ningún evento activo seleccionado.
      </p>
      <p className="max-w-md text-xs text-zinc-400">
        Seleccione un evento para administrar su caja, registrar movimientos y
        consultar reportes en soles.
      </p>
    </div>
  );
}

export default function PaginaLiquidacion() {
  return (
    <ProtectorRuta
      rolesPermitidos={["Administrador", "Tesorero"]}
      tituloModulo="Tesorería"
    >
      <ContenidoPaginaLiquidacion />
    </ProtectorRuta>
  );
}

function ContenidoPaginaLiquidacion() {
  const { eventoActual, eventos, seleccionarEvento } = useEvento();
  const { sesion } = useAutenticacion();

  const puedeOperar =
    sesion?.rol === "Tesorero" ||
    sesion?.rol === "Administrador" ||
    sesion?.rol === "Duenio";
  const esSoloRolTesorero = sesion?.rol === "Tesorero";

  const [estadoCaja, setEstadoCaja] =
    useState<EstadoCajaTesoreriaResumen | null>(null);
  const [resumenTesoreria, setResumenTesoreria] =
    useState<ResumenTesoreria | null>(null);
  const [totalesSistema, setTotalesSistema] =
    useState<TotalesSistemaLectura | null>(null);
  const [cortesCaja, setCortesCaja] = useState<CorteCajaTesoreria[]>([]);
  const [previaCorte, setPreviaCorte] = useState<PreviaCorteCaja | null>(null);
  const [reporte, setReporte] = useState<ReporteConsolidadoTesoreria | null>(
    null
  );
  const [historialCache, setHistorialCache] = useState<
    BitacoraTesoreriaRegistro[]
  >([]);
  const [versionRefresco, setVersionRefresco] = useState(0);

  const [cargando, setCargando] = useState<boolean>(true);
  const [actualizando, setActualizando] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [seccionActiva, setSeccionActiva] =
    useState<SeccionTesoreria>("ingresos");
  const imprimirPendienteRef = useRef(false);

  const raizRef = useRef<HTMLDivElement | null>(null);
  const [entorno, setEntorno] = useState<MetricasEntorno>({
    ancho: 1280,
    alto: 780,
    nivelAncho: "portatil",
    nivelAlto: "normal",
  });

  // Ajuste automático al viewport sin scroll global de página
  useEfectoLayoutSeguro(() => {
    const el = raizRef.current;
    if (!el || typeof window === "undefined") return;

    let rafId: number | null = null;
    let ultimoH = -1;
    let ultimoW = -1;

    if (window.scrollY > 0) {
      window.scrollTo({ top: 0, behavior: "instant" as ScrollBehavior });
    }

    const medirYAjustar = () => {
      const elRect = el.getBoundingClientRect();
      const anchoReal = Math.max(280, Math.floor(elRect.width));
      const viewportH = Math.floor(
        window.visualViewport?.height ?? window.innerHeight
      );

      let alturaEnContenedor = Number.POSITIVE_INFINITY;
      let extraBottomContenedor = 0;
      let extraBottomViewport = 0;
      let encontroContenedor = false;

      let nodo: HTMLElement | null = el.parentElement;
      while (nodo && nodo !== document.documentElement) {
        const estilo = window.getComputedStyle(nodo);
        const padBottom = parseFloat(estilo.paddingBottom) || 0;
        const borderBottom = parseFloat(estilo.borderBottomWidth) || 0;
        const marginBottom = parseFloat(estilo.marginBottom) || 0;

        if (!encontroContenedor) {
          const esScrollOClip =
            estilo.overflowY === "auto" ||
            estilo.overflowY === "scroll" ||
            estilo.overflowY === "hidden" ||
            estilo.overflowY === "clip";
          const maxH = parseFloat(estilo.maxHeight);
          const tieneAlturaFija =
            nodo.clientHeight > 220 &&
            (estilo.height !== "auto" ||
              estilo.flexGrow !== "0" ||
              !Number.isNaN(maxH));

          if (esScrollOClip && tieneAlturaFija) {
            const rectNodo = nodo.getBoundingClientRect();
            const borderTop = parseFloat(estilo.borderTopWidth) || 0;
            const altoInterior =
              !Number.isNaN(maxH) && maxH > 220 && maxH < nodo.clientHeight
                ? maxH - borderTop - borderBottom
                : nodo.clientHeight;
            const offsetTop = Math.max(
              0,
              elRect.top - (rectNodo.top + borderTop) + nodo.scrollTop
            );
            alturaEnContenedor =
              altoInterior - offsetTop - padBottom - extraBottomContenedor;
            encontroContenedor = true;
          } else {
            extraBottomContenedor += padBottom + borderBottom + marginBottom;
          }
        }

        extraBottomViewport += padBottom + borderBottom + marginBottom;
        nodo = nodo.parentElement;
      }

      const alturaEnViewport = viewportH - elRect.top - extraBottomViewport;
      const disponible = Math.floor(
        Math.min(alturaEnContenedor, alturaEnViewport) - 4
      );
      const altoEfectivo = Math.max(320, disponible);

      el.style.height = `${altoEfectivo}px`;
      el.style.maxHeight = `${altoEfectivo}px`;

      if (
        Math.abs(altoEfectivo - ultimoH) >= 2 ||
        Math.abs(anchoReal - ultimoW) >= 2
      ) {
        ultimoH = altoEfectivo;
        ultimoW = anchoReal;

        const nivelAncho = clasificarAncho(anchoReal);
        const nivelAlto = clasificarAlto(altoEfectivo);

        el.style.setProperty("--tes-h", `${altoEfectivo}px`);
        el.style.setProperty("--tes-w", `${anchoReal}px`);
        el.dataset.ancho = nivelAncho;
        el.dataset.alto = nivelAlto;

        setEntorno((prev) =>
          prev.nivelAncho === nivelAncho &&
          prev.nivelAlto === nivelAlto &&
          Math.abs(prev.alto - altoEfectivo) < 16 &&
          Math.abs(prev.ancho - anchoReal) < 16
            ? prev
            : {
                ancho: anchoReal,
                alto: altoEfectivo,
                nivelAncho,
                nivelAlto,
              }
        );
      }
    };

    const programar = () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(medirYAjustar);
    };

    medirYAjustar();
    programar();

    let observador: ResizeObserver | null = null;
    if (typeof ResizeObserver !== "undefined") {
      observador = new ResizeObserver((entradas) => {
        for (const entrada of entradas) {
          if (entrada.target !== el) {
            programar();
            break;
          }
        }
      });
      if (el.parentElement) observador.observe(el.parentElement);
      observador.observe(document.documentElement);
    }

    const vv = window.visualViewport;
    window.addEventListener("resize", programar);
    window.addEventListener("orientationchange", programar);
    vv?.addEventListener("resize", programar);

    return () => {
      if (rafId !== null) window.cancelAnimationFrame(rafId);
      observador?.disconnect();
      window.removeEventListener("resize", programar);
      window.removeEventListener("orientationchange", programar);
      vv?.removeEventListener("resize", programar);
    };
  }, [eventoActual?.id, cargando]);

  // Bloquea el scroll global mientras esta vista está activa
  useEffect(() => {
    if (typeof document === "undefined") return;
    const htmlOverflow = document.documentElement.style.overflow;
    const bodyOverflow = document.body.style.overflow;
    document.documentElement.style.overflow = "hidden";
    document.body.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = htmlOverflow;
      document.body.style.overflow = bodyOverflow;
    };
  }, []);

  const refrescarDatos = useCallback(async (evId: number) => {
    const resultados = await Promise.allSettled([
      apiGallera.obtenerEstadoCajaTesoreria(evId),
      apiGallera.obtenerResumenTesoreria(evId),
      apiGallera.obtenerCortesCaja(evId),
      apiGallera.obtenerPreviaCorteCaja(evId),
      apiGallera.obtenerReporteTesoreria(evId),
      apiGallera.obtenerTotalesSistemaTesoreria(evId),
    ]);

    const [
      resEstado,
      resResumen,
      resCortes,
      resPrevia,
      resReporte,
      resTotalesSistema,
    ] = resultados;

    if (resEstado.status === "fulfilled") setEstadoCaja(resEstado.value);
    if (resResumen.status === "fulfilled") setResumenTesoreria(resResumen.value);
    if (resCortes.status === "fulfilled") setCortesCaja(resCortes.value);
    if (resPrevia.status === "fulfilled") setPreviaCorte(resPrevia.value);
    if (resReporte.status === "fulfilled") setReporte(resReporte.value);
    if (resTotalesSistema.status === "fulfilled") setTotalesSistema(resTotalesSistema.value);

    setVersionRefresco((v) => v + 1);
    setError(extraerMensajesError(resultados));
  }, []);

  const actualizarDatosSupervision = useCallback(async () => {
    if (!eventoActual) return;
    try {
      await refrescarDatos(eventoActual.id);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al actualizar los datos de tesorería."
      );
    }
  }, [eventoActual, refrescarDatos]);

  useRefrescoSupervision(Boolean(eventoActual), actualizarDatosSupervision);

  const manejarActualizacionManual = async () => {
    setActualizando(true);
    try {
      await actualizarDatosSupervision();
    } finally {
      setActualizando(false);
    }
  };

  useEffect(() => {
    let cancelado = false;
    const cargar = async () => {
      if (!eventoActual) {
        Promise.resolve().then(() => {
          if (!cancelado) {
            setEstadoCaja(null);
            setResumenTesoreria(null);
            setTotalesSistema(null);
            setCortesCaja([]);
            setPreviaCorte(null);
            setReporte(null);
            setHistorialCache([]);
            setCargando(false);
          }
        });
        return;
      }

      setCargando(true);
      const resultados = await Promise.allSettled([
        apiGallera.obtenerEstadoCajaTesoreria(eventoActual.id),
        apiGallera.obtenerResumenTesoreria(eventoActual.id),
        apiGallera.obtenerCortesCaja(eventoActual.id),
        apiGallera.obtenerPreviaCorteCaja(eventoActual.id),
        apiGallera.obtenerReporteTesoreria(eventoActual.id),
        apiGallera.obtenerTotalesSistemaTesoreria(eventoActual.id),
      ]);

      if (cancelado) return;

      const [
        resEstado,
        resResumen,
        resCortes,
        resPrevia,
        resReporte,
        resTotalesSistema,
      ] = resultados;

      setEstadoCaja(resEstado.status === "fulfilled" ? resEstado.value : null);
      setResumenTesoreria(
        resResumen.status === "fulfilled" ? resResumen.value : null
      );
      setCortesCaja(resCortes.status === "fulfilled" ? resCortes.value : []);
      setPreviaCorte(resPrevia.status === "fulfilled" ? resPrevia.value : null);
      setReporte(resReporte.status === "fulfilled" ? resReporte.value : null);
      setTotalesSistema(
        resTotalesSistema.status === "fulfilled" ? resTotalesSistema.value : null
      );
      setHistorialCache([]);
      setVersionRefresco((v) => v + 1);
      setError(extraerMensajesError(resultados));
      setCargando(false);
    };
    void cargar();
    return () => {
      cancelado = true;
    };
  }, [eventoActual]);

  // Al solicitar imprimir, garantiza que la pestaña de Informes esté montada antes de window.print().
  useEffect(() => {
    if (!imprimirPendienteRef.current || seccionActiva !== "informes") return;
    imprimirPendienteRef.current = false;
    const temporizador = window.setTimeout(() => {
      window.print();
    }, 120);
    return () => window.clearTimeout(temporizador);
  }, [seccionActiva]);

  useSincronizarMensajeCabecera(
    "tesoreria-error",
    error
      ? {
          tipo: "error",
          titulo: "Aviso",
          texto: error,
          acciones: [
            {
              etiqueta: "Reintentar",
              alEjecutar: () => void actualizarDatosSupervision(),
            },
          ],
          alCerrar: () => setError(null),
        }
      : null
  );

  const manejarImprimirReporte = () => {
    if (seccionActiva !== "informes") {
      imprimirPendienteRef.current = true;
      setSeccionActiva("informes");
    } else {
      window.print();
    }
  };

  const manejarAbrirCaja = async (datos: PeticionAbrirCajaTesoreria) => {
    if (!eventoActual || !sesion || !puedeOperar) {
      throw new Error("Solo el Tesorero o Administrador puede abrir la caja.");
    }
    await apiGallera.abrirCajaTesoreria(eventoActual.id, datos);
    await refrescarDatos(eventoActual.id);
  };

  const manejarRegistrarMovimiento = async (datos: {
    tipo: TipoMovimientoTesoreria;
    categoria: string;
    concepto: string;
    montoSoles: number;
    metodoPago: string;
    numeroComprobante?: string;
    claveIdempotencia?: string;
  }) => {
    if (!eventoActual || !sesion || !puedeOperar) {
      throw new Error(
        "Solo el Tesorero o Administrador puede registrar movimientos de fondos."
      );
    }
    await apiGallera.registrarMovimientoTesoreria(eventoActual.id, datos);
    await refrescarDatos(eventoActual.id);
  };

  const manejarAnularMovimiento = async (
    movimientoId: number,
    motivo: string,
    claveIdempotencia?: string
  ) => {
    if (!eventoActual || !sesion || !puedeOperar) {
      throw new Error(
        "Solo el Tesorero o Administrador puede anular movimientos de fondos."
      );
    }
    await apiGallera.anularMovimientoTesoreria(
      eventoActual.id,
      movimientoId,
      motivo,
      claveIdempotencia
    );
    await refrescarDatos(eventoActual.id);
  };

  const manejarCorregirMovimiento = async (
    movimientoId: number,
    datos: PeticionCorregirMovimientoTesoreria
  ) => {
    if (!eventoActual || !sesion || !puedeOperar) {
      throw new Error(
        "Solo el Tesorero o Administrador puede corregir movimientos de fondos."
      );
    }
    await apiGallera.corregirMovimientoTesoreria(
      eventoActual.id,
      movimientoId,
      datos
    );
    await refrescarDatos(eventoActual.id);
  };

  const manejarRegistrarCorte = async (datos: PeticionRegistrarCorteCaja) => {
    if (!eventoActual || !sesion || !puedeOperar) {
      throw new Error(
        "Solo el Tesorero o Administrador puede registrar cortes de caja."
      );
    }
    await apiGallera.registrarCorteCaja(eventoActual.id, datos);
    await refrescarDatos(eventoActual.id);
  };

  const manejarAclararCorte = async (
    corteId: number,
    datos: PeticionAclararCorteCaja
  ) => {
    if (!eventoActual || !sesion || !puedeOperar) {
      throw new Error(
        "Solo el Tesorero o Administrador puede agregar aclaraciones de cortes."
      );
    }
    await apiGallera.registrarAclaracionCorteCaja(
      eventoActual.id,
      corteId,
      datos
    );
    await refrescarDatos(eventoActual.id);
  };

  const manejarDescargarHistorialCsv = async () => {
    if (!eventoActual) return;
    try {
      const acumulados: BitacoraTesoreriaRegistro[] = [];
      let paginaActual = 1;
      let totalPaginas = 1;
      do {
        const res = await apiGallera.obtenerHistorialTesoreria(
          eventoActual.id,
          { pagina: paginaActual, tamanoPagina: 100 }
        );
        acumulados.push(...res.registros);
        totalPaginas = res.totalPaginas;
        paginaActual += 1;
      } while (paginaActual <= totalPaginas && paginaActual <= 50);

      setHistorialCache(acumulados);
      exportarCsvHistorialTesoreria(eventoActual.id, acumulados);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo exportar la bitácora completa."
      );
    }
  };

  const nombreResponsable =
    sesion?.nombreCompleto || sesion?.nombreUsuario || "Tesorero";

  return (
    <div
      ref={raizRef}
        data-ancho={entorno.nivelAncho}
        data-alto={entorno.nivelAlto}
        className={`tema-operativo ${
          puedeOperar ? "tesoreria-pantalla " : ""
        }tes-shell`}
      >
        <style>{`
          .tes-shell {
            --tes-h: 780px;
            --tes-w: 1280px;
            --tes-pad-x: clamp(10px, calc(var(--tes-w) * 0.012), 16px);
            position: relative;
            display: flex;
            flex-direction: column;
            width: 100%;
            min-width: 0;
            min-height: 0;
            overflow: hidden;
            box-sizing: border-box;
            overscroll-behavior: none;
          }

          .tes-shell.tesoreria-pantalla {
            --op-fondo: #080f18;
            --op-superficie: #162332;
            --op-borde: #2a3b4d;
            --op-borde-suave: #253445;
            --op-borde-fuerte: #3a4d60;
            --op-azul: #287286;
            --op-azul-texto: #f4fbfc;
            --op-acento: #70b8c5;
            --op-rojo: #a63d55;
            --op-rojo-texto: #ffe4e9;
            --op-rojo-fondo: #2a2029;
            --op-rojo-borde: #513641;
            --op-texto: #e7eef5;
            --op-texto-suave: #8495a8;
            --op-texto-medio: #b7c5d3;
            --op-pildora: #1b2a39;
            --op-radio-tarjeta: 16px;
            --op-radio-panel: 20px;
            background:
              radial-gradient(ellipse at 18% 0%, rgba(35, 83, 105, 0.18), transparent 34%),
              #080f18;
          }

          .tes-marco-principal {
            position: relative;
            flex: 1 1 0%;
            min-height: 0;
            min-width: 0;
            display: flex;
            flex-direction: column;
            overflow: hidden;
            background: #0e1722;
          }

          .tes-barra-superior {
            position: relative;
            z-index: 20;
            flex-shrink: 0;
            display: grid;
            grid-template-columns: minmax(0, 1fr);
            gap: 14px;
            padding: 18px clamp(14px, calc(var(--tes-w) * 0.018), 24px) 14px;
            border-bottom: 1px solid #253445;
            background: #111c29;
            min-width: 0;
          }

          .tes-cabecera-modulo {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 16px;
            min-width: 0;
          }

          .tes-cabecera-modulo h1 {
            margin: 2px 0 0;
            color: #f1f5f9;
            font-size: clamp(20px, 2vw, 25px);
            font-weight: 750;
            letter-spacing: -0.035em;
            line-height: 1.15;
          }

          .tes-modulo-etiqueta {
            color: #70b8c5;
            font-size: 10px;
            font-weight: 800;
            letter-spacing: 0.13em;
            text-transform: uppercase;
          }

          .tes-modulo-descripcion {
            margin: 5px 0 0;
            color: #9aaabd;
            font-size: 12px;
            line-height: 1.45;
          }

          .tes-tabs-track {
            display: grid;
            grid-template-columns: repeat(3, minmax(0, 1fr));
            align-items: stretch;
            gap: 7px;
            padding: 0;
            border: 0;
            background: transparent;
            min-width: 0;
          }

          .tes-tab-item {
            justify-content: center;
            min-height: 42px;
            border: 1px solid #293a4c;
            background: #152231;
            color: #a9b8c8;
            font-size: 12px;
          }

          .tes-tab-item[aria-selected="true"] {
            border-color: #39798a;
            background: #1b5363;
            box-shadow: inset 0 0 0 1px rgba(112, 184, 197, 0.16);
            color: #f3fbfc;
          }

          .tes-tab-item:not([aria-selected="true"]):hover {
            border-color: #426073;
            background: #1a2a3a;
            color: #edf4fa;
          }

          .tes-tab-item:focus-visible,
          .tes-barra-superior button:focus-visible,
          .tes-barra-superior select:focus-visible {
            outline: 2px solid #70b8c5;
            outline-offset: 2px;
          }

          .tes-barra-acciones {
            display: flex;
            align-items: center;
            justify-content: flex-end;
            gap: 8px;
            flex-shrink: 0;
          }

          .tes-selector-evento {
            width: min(320px, 44vw);
            min-width: 170px;
            max-width: 320px;
            border-radius: 11px;
            border: 1px solid #34495c;
            background: #152231;
            padding: 8px 11px;
            font-size: 12px;
            font-weight: 600;
            color: #e5edf5;
          }

          .tes-shell.tesoreria-pantalla .tesoreria-panel-contenido {
            border-color: #29394a;
            background: #111c29;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.12);
          }

          .tes-shell.tesoreria-pantalla .tesoreria-tarjeta {
            border-color: #2a3b4d;
            background: #162332;
            box-shadow: 0 3px 12px rgba(0, 0, 0, 0.12);
          }

          .tes-shell.tesoreria-pantalla .tesoreria-tarjeta.op-tarjeta-azul,
          .tes-shell.tesoreria-pantalla .op-tarjeta-azul.tesoreria-tarjeta {
            border-color: #31576a;
            background: #183143;
          }

          .tes-shell.tesoreria-pantalla .tesoreria-tarjeta.op-tarjeta-rojo {
            border-color: #513641;
            background: #2a2029;
          }

          .tes-shell.tesoreria-pantalla .tesoreria-formulario-corte,
          .tes-shell.tesoreria-pantalla .tesoreria-panel-filtros {
            border-color: #2b3d4f;
            background: #101a26;
          }

          .tes-shell.tesoreria-pantalla input:not([type="checkbox"]):not([type="radio"]),
          .tes-shell.tesoreria-pantalla select,
          .tes-shell.tesoreria-pantalla textarea {
            border-color: #3a4d60;
            background-color: #172433;
            color: #edf3f8;
          }

          .tes-shell.tesoreria-pantalla input::placeholder,
          .tes-shell.tesoreria-pantalla textarea::placeholder {
            color: #8495a8;
          }

          .tes-shell.tesoreria-pantalla input:focus,
          .tes-shell.tesoreria-pantalla select:focus,
          .tes-shell.tesoreria-pantalla textarea:focus {
            border-color: #70b8c5;
            box-shadow: 0 0 0 3px rgba(112, 184, 197, 0.16);
            outline: none;
          }

          .tes-shell.tesoreria-pantalla .op-boton-primario:not([class*="bg-rose-"]) {
            border-color: #287286;
            background: #287286;
            color: #f4fbfc;
          }

          .tes-shell.tesoreria-pantalla .op-boton-primario:not([class*="bg-rose-"]):hover {
            background: #205f70;
          }

          body[data-tema="oscuro"] .tes-shell.tesoreria-pantalla .op-boton-primario:hover {
            background: #205f70 !important;
          }

          .tes-shell.tesoreria-pantalla .op-boton-secundario {
            border-color: #3a4d60;
            background: #1b2a39;
            color: #dce6ef;
          }

          .tes-shell.tesoreria-pantalla .op-boton-secundario:hover {
            border-color: #587186;
            background: #223548;
          }

          .tes-shell.tesoreria-pantalla [role="radiogroup"] [aria-checked="true"]:first-child {
            border-color: #47899a;
            background: rgba(40, 114, 134, 0.2);
            color: #d9f0f3;
            box-shadow: 0 0 0 2px rgba(112, 184, 197, 0.08);
          }

          .tes-shell.tesoreria-pantalla [role="radiogroup"] [aria-checked="true"]:nth-child(2) {
            border-color: #a75469;
            background: rgba(167, 84, 105, 0.16);
            color: #ffe4e9;
            box-shadow: 0 0 0 2px rgba(167, 84, 105, 0.08);
          }

          .tes-shell.tesoreria-pantalla .tesoreria-titulo-seccion {
            color: #dce6ef;
            font-size: 13px;
            font-weight: 750;
            letter-spacing: 0.035em;
          }

          .tes-shell.tesoreria-pantalla .tesoreria-tabla-contenedor {
            border-color: #293a4b;
            background: #101a26;
          }

          .tes-shell.tesoreria-pantalla .tesoreria-tabla-contenedor thead {
            background: #172433;
            color: #aab9c8;
          }

          .tes-shell.tesoreria-pantalla .tesoreria-tabla-contenedor tbody tr {
            background: #111c29;
          }

          .tes-shell.tesoreria-pantalla .tesoreria-tabla-contenedor tbody tr:hover {
            background: #1a2a39;
          }

          body[data-tema="claro"] .tes-shell.tesoreria-pantalla {
            --op-fondo: #e8eff5;
            --op-superficie: #ffffff;
            --op-borde: #c5d6e6;
            --op-borde-suave: #d4e0ea;
            --op-borde-fuerte: #a9bfd2;
            --op-azul: #1b5a70;
            --op-azul-texto: #ffffff;
            --op-acento: #287286;
            --op-rojo: #b4233f;
            --op-rojo-texto: #ffffff;
            --op-rojo-fondo: #fde6e9;
            --op-rojo-borde: #e8a3ad;
            --op-texto: #16344d;
            --op-texto-suave: #526a7f;
            --op-texto-medio: #35516b;
            --op-pildora: #f1f6fa;
            background: #e8eff5;
          }

          body[data-tema="claro"] .tes-shell.tesoreria-pantalla .tes-marco-principal {
            border-color: #c5d6e6;
            background: #f7fafc;
            box-shadow: 0 12px 32px rgba(26, 53, 78, 0.1);
          }

          body[data-tema="claro"] .tes-shell.tesoreria-pantalla .tes-barra-superior {
            border-color: #d4e0ea;
            background: #ffffff;
          }

          body[data-tema="claro"] .tes-shell.tesoreria-pantalla .tes-cabecera-modulo h1 {
            color: #16344d;
          }

          body[data-tema="claro"] .tes-shell.tesoreria-pantalla .tes-modulo-etiqueta {
            color: #236d7e;
          }

          body[data-tema="claro"] .tes-shell.tesoreria-pantalla .tes-modulo-descripcion {
            color: #526a7f;
          }

          body[data-tema="claro"] .tes-shell.tesoreria-pantalla .tes-tab-item {
            border-color: #d0dce7;
            background: #f1f6fa;
            color: #35516b;
          }

          body[data-tema="claro"] .tes-shell.tesoreria-pantalla .tes-tab-item[aria-selected="true"] {
            border-color: #1b5a70;
            background: #1b5a70;
            color: #ffffff;
          }

          body[data-tema="claro"] .tes-shell.tesoreria-pantalla .tes-selector-evento {
            border-color: #c5d6e6;
            background: #ffffff;
            color: #173a57;
          }

          .tes-lienzo-scroll {
            flex: 1 1 0%;
            min-height: 0;
            min-width: 0;
            overflow-y: auto;
            overflow-x: hidden;
            overscroll-behavior: contain;
            padding: clamp(8px, calc(var(--tes-h) * 0.012), 12px) var(--tes-pad-x);
            scrollbar-width: thin;
            scrollbar-color: rgba(113, 113, 122, 0.45) transparent;
          }
          .tes-lienzo-scroll::-webkit-scrollbar {
            width: 6px;
          }
          .tes-lienzo-scroll::-webkit-scrollbar-track {
            background: transparent;
          }
          .tes-lienzo-scroll::-webkit-scrollbar-thumb {
            background-color: rgba(113, 113, 122, 0.45);
            border-radius: 9999px;
          }

          .tes-toasts {
            position: absolute;
            top: 10px;
            right: 12px;
            z-index: 60;
            width: min(480px, calc(100% - 24px));
            pointer-events: none;
          }
          .tes-toast-item {
            pointer-events: auto;
            backdrop-filter: blur(10px);
            box-shadow: 0 14px 32px rgba(0, 0, 0, 0.55);
          }

          .tes-texto-largo { display: inline; }
          .tes-texto-corto { display: none; }

          .tes-shell[data-ancho="tablet"] .tes-texto-largo,
          .tes-shell[data-ancho="movil"] .tes-texto-largo {
            display: none;
          }
          .tes-shell[data-ancho="tablet"] .tes-texto-corto,
          .tes-shell[data-ancho="movil"] .tes-texto-corto {
            display: inline;
          }
          .tes-shell[data-ancho="movil"] .tes-toasts {
            left: 10px;
            right: 10px;
            width: auto;
          }

          @media (max-width: 640px) {
            .tes-cabecera-modulo {
              align-items: flex-start;
              flex-direction: column;
              gap: 10px;
            }

            .tes-barra-acciones {
              width: 100%;
              justify-content: flex-start;
            }

            .tes-selector-evento {
              width: auto;
              min-width: 0;
              flex: 1 1 0%;
            }

            .tes-tab-item {
              min-height: 40px;
              padding: 7px 5px;
              font-size: 11px;
            }
          }

          @media print {
            @page {
              size: A4 portrait;
              margin: 8mm;
            }
            html, body {
              overflow: visible !important;
              background: #ffffff !important;
              color: #000000 !important;
            }
            .tes-shell,
            .tes-marco-principal,
            .tes-lienzo-scroll {
              height: auto !important;
              max-height: none !important;
              overflow: visible !important;
              border: none !important;
              box-shadow: none !important;
              background: transparent !important;
              padding: 0 !important;
            }
            .tes-barra-superior,
            .tes-toasts,
            .tesoreria-panel-historial,
            .tesoreria-reporte-imprimible > .tesoreria-tarjeta:first-child,
            #panel-tesoreria-ingresos,
            #panel-tesoreria-egresos,
            #panel-tesoreria-cortes,
            #panel-tesoreria-informes > .tesoreria-panel-historial {
              display: none !important;
            }
            #panel-tesoreria-informes {
              display: block !important;
            }
            .tesoreria-reporte-imprimible {
              border: 0 !important;
              border-radius: 0 !important;
              background: #ffffff !important;
              padding: 0 !important;
              margin: 0 !important;
              color: #000000 !important;
              print-color-adjust: exact;
              -webkit-print-color-adjust: exact;
            }
            .tesoreria-documento-imprimible {
              width: 100% !important;
              max-width: none !important;
              border: 1px solid #52525b !important;
              border-radius: 8px !important;
              background: #ffffff !important;
              color: #000000 !important;
              padding: 8mm !important;
              margin: 0 !important;
              box-shadow: none !important;
              font-size: 9pt !important;
              line-height: 1.25 !important;
            }
            .tesoreria-documento-imprimible * {
              color: #18181b !important;
              box-shadow: none !important;
              text-shadow: none !important;
            }
            .tesoreria-documento-imprimible header {
              break-inside: avoid;
            }
            .tesoreria-documento-imprimible section {
              break-inside: avoid;
              margin-bottom: 5px !important;
            }
            .tesoreria-documento-imprimible table {
              font-size: 7.5pt !important;
              width: 100% !important;
            }
            .tesoreria-documento-imprimible th,
            .tesoreria-documento-imprimible td {
              padding: 4px 5px !important;
            }
            .tesoreria-documento-imprimible .grid {
              gap: 5px !important;
            }
          }
        `}</style>

        {!eventoActual ? (
          <div className="tes-marco-principal rounded-2xl border border-zinc-800 p-5 shadow-lg">
            {eventos.length > 0 ? (
              <div className="flex h-full flex-col items-center justify-center text-center">
                <h2 className="text-lg font-bold text-zinc-100">
                  Seleccione un evento para tesorería
                </h2>
                <p className="mt-1 max-w-md text-xs text-zinc-400">
                  Puede administrar su caja en eventos activos o consultar
                  reportes e historial en eventos finalizados.
                </p>
                <select
                  aria-label="Seleccionar evento de tesorería"
                  defaultValue=""
                  onChange={(ev) => {
                    const id = Number(ev.target.value);
                    if (id > 0) void seleccionarEvento(id);
                  }}
                  className="mt-4 w-full max-w-md rounded-xl border border-zinc-700 bg-zinc-950 px-3 py-2 text-sm text-zinc-100 focus:border-amber-500 focus:outline-none"
                >
                  <option value="" disabled>
                    Seleccione un evento
                  </option>
                  {eventos.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      N.° {ev.numeroEvento ?? ev.id} · {ev.nombre} (
                      {ETIQUETAS_ESTADO_EVENTO[ev.estado]})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <SinEventoActivo />
            )}
          </div>
        ) : (
          <section
            aria-label="Módulo independiente de tesorería"
            className="tes-marco-principal rounded-2xl border border-zinc-800 shadow-lg"
          >
            {/* Barra superior de pestañas + selector de evento interno (Tesorero) + acciones */}
            <nav
              aria-label="Secciones de tesorería"
              className="tes-barra-superior tesoreria-barra-secciones print:hidden"
            >
              <div className="tes-cabecera-modulo">
                <div>
                  <span className="tes-modulo-etiqueta">Gestión financiera</span>
                  <h1>Tesorería</h1>
                  <p className="tes-modulo-descripcion">
                    Consulta ingresos, administra fondos propios y descarga informes.
                  </p>
                </div>
                <div className="tes-barra-acciones">
                  {esSoloRolTesorero && eventos.length > 1 && (
                    <select
                      aria-label="Cambiar evento a consultar en tesorería"
                      value={eventoActual.id}
                      onChange={(ev) => {
                        const id = Number(ev.target.value);
                        if (id > 0) void seleccionarEvento(id);
                      }}
                      className="tes-selector-evento"
                      title="Cambiar entre eventos activos y finalizados para consultar reportes"
                    >
                      {eventos.map((ev) => (
                        <option key={ev.id} value={ev.id}>
                          N.° {ev.numeroEvento ?? ev.id} · {ev.nombre} (
                          {ETIQUETAS_ESTADO_EVENTO[ev.estado]})
                        </option>
                      ))}
                    </select>
                  )}

                  <button
                    type="button"
                    onClick={manejarActualizacionManual}
                    disabled={actualizando || cargando}
                    aria-label="Actualizar datos de tesorería"
                    className="op-boton-secundario inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-zinc-700 bg-zinc-800 px-3 py-2 text-xs font-bold text-zinc-100 transition hover:border-emerald-500/40 hover:bg-zinc-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    <IconoActualizar
                      className={`h-3.5 w-3.5 ${
                        actualizando ? "animate-spin" : ""
                      }`}
                    />
                    <span className="tes-texto-largo">
                      {actualizando ? "Actualizando..." : "Actualizar"}
                    </span>
                  </button>
                </div>
              </div>

              <div role="tablist" className="tes-tabs-track">
                {SECCIONES_TESORERIA.map((seccion) => {
                  const activa = seccionActiva === seccion.id;
                  return (
                    <button
                      key={seccion.id}
                      type="button"
                      role="tab"
                      id={`seccion-tesoreria-${seccion.id}`}
                      aria-selected={activa}
                      aria-controls={`panel-tesoreria-${seccion.id}`}
                      onClick={() => setSeccionActiva(seccion.id)}
                      className={`op-pestana tes-tab-item font-bold ${
                        activa
                          ? "op-pestana-activa"
                          : "border-transparent text-zinc-300 hover:bg-zinc-800/90 hover:text-zinc-100"
                      }`}
                    >
                      <span className="tes-texto-largo">{seccion.etiqueta}</span>
                      <span className="tes-texto-corto">{seccion.corta}</span>
                    </button>
                  );
                })}
              </div>
            </nav>

            {/* Lienzo principal */}
            <div className="tes-lienzo-scroll tesoreria-panel-interior">
              {cargando ? (
                <EsqueletoCarga />
              ) : (
                <>
                  {seccionActiva === "ingresos" && (
                    <div
                      role="tabpanel"
                      id="panel-tesoreria-ingresos"
                      aria-labelledby="seccion-tesoreria-ingresos"
                      className="space-y-4"
                    >
                      <PanelTotalesSistemaLectura
                        totales={totalesSistema}
                        resumenCaja={resumenTesoreria}
                        cargando={cargando}
                      />
                      <PanelCajaTesoreria
                        vista="ingresos"
                        estadoCaja={estadoCaja}
                        resumen={resumenTesoreria}
                        nombreResponsable={nombreResponsable}
                        puedeOperar={puedeOperar}
                        eventoFinalizado={eventoActual.estado === "Finalizado"}
                        cargando={cargando}
                        alAbrirCaja={manejarAbrirCaja}
                        alRegistrarMovimiento={manejarRegistrarMovimiento}
                        alAnularMovimiento={manejarAnularMovimiento}
                        alCorregirMovimiento={manejarCorregirMovimiento}
                        alIrACortes={() =>
                          document
                            .getElementById("panel-tesoreria-cortes")
                            ?.scrollIntoView({ behavior: "smooth", block: "start" })
                        }
                      />
                    </div>
                  )}

                  {seccionActiva === "egresos" && (
                    <div
                      role="tabpanel"
                      id="panel-tesoreria-egresos"
                      aria-labelledby="seccion-tesoreria-egresos"
                      className="space-y-4"
                    >
                      <PanelCajaTesoreria
                        vista="egresos"
                        estadoCaja={estadoCaja}
                        resumen={resumenTesoreria}
                        nombreResponsable={nombreResponsable}
                        puedeOperar={puedeOperar}
                        eventoFinalizado={eventoActual.estado === "Finalizado"}
                        cargando={cargando}
                        alAbrirCaja={manejarAbrirCaja}
                        alRegistrarMovimiento={manejarRegistrarMovimiento}
                        alAnularMovimiento={manejarAnularMovimiento}
                        alCorregirMovimiento={manejarCorregirMovimiento}
                        alIrACortes={() =>
                          document
                            .getElementById("panel-tesoreria-cortes")
                            ?.scrollIntoView({ behavior: "smooth", block: "start" })
                        }
                      />
                      <div id="panel-tesoreria-cortes" className="scroll-mt-4">
                        <PanelCortesCajaTesoreria
                          eventoId={eventoActual.id}
                          cortes={cortesCaja}
                          previa={previaCorte}
                          puedeOperar={puedeOperar}
                          eventoFinalizado={eventoActual.estado === "Finalizado"}
                          nombreResponsable={nombreResponsable}
                          alRegistrarCorte={manejarRegistrarCorte}
                          alAclararCorte={manejarAclararCorte}
                        />
                      </div>
                    </div>
                  )}

                  {seccionActiva === "informes" && (
                    <div
                      role="tabpanel"
                      id="panel-tesoreria-informes"
                      aria-labelledby="seccion-tesoreria-informes"
                      className="space-y-4"
                    >
                      <PanelReportesTesoreria
                        reporte={reporte}
                        historialCompleto={historialCache}
                        cargando={cargando}
                        alImprimir={manejarImprimirReporte}
                        alDescargarHistorialCsv={manejarDescargarHistorialCsv}
                      />
                      <PanelHistorialTesoreria
                        eventoId={eventoActual.id}
                        versionRefresco={versionRefresco}
                      />
                    </div>
                  )}
                </>
              )}
            </div>
          </section>
        )}
      </div>
  );
}
