"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import { createPortal } from "react-dom";
import {
  IconoDolar,
  IconoUsuarios,
  IconoTelefono,
  IconoBillete,
  IconoMas,
  IconoMenos,
  IconoCheck,
} from "@/componentes/comunes/Iconos";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { useEvento } from "@/contexto/EventoContexto";
import { apiGallera } from "@/servicios/apiServicio";
import { ResumenTaquilla, TipoZonaEntrada, VentaTaquilla } from "@/types/gallera";
import { useRefrescoSupervision } from "@/servicios/useRefrescoSupervision";
import { useAccionPerfil } from "@/contexto/AccionPerfilContexto";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";

interface MensajeVenta {
  tipo: "exito" | "error";
  texto: string;
}

interface RangoTalonario {
  primero: string;
  ultimo: string;
}

type MetodoPagoId = "Efectivo" | "Yape" | "Plin" | "Tarjeta";
type FiltroMetodo = "Todos" | MetodoPagoId;

const METODOS_PAGO: {
  id: MetodoPagoId;
  etiqueta: string;
  badgeClase: string;
}[] = [
  { id: "Efectivo", etiqueta: "Efectivo", badgeClase: "is-ok" },
  { id: "Yape", etiqueta: "Yape", badgeClase: "is-ok" },
  { id: "Plin", etiqueta: "Plin", badgeClase: "is-ok" },
  { id: "Tarjeta", etiqueta: "Tarjeta", badgeClase: "is-ok" },
];

// Selección rápida directa (reemplaza la cantidad, no suma)
const OPCIONES_RAPIDAS_ADULTOS = [1, 2, 4, 10];
const BILLETES_RAPIDOS = [50, 100, 200];
const DURACION_MENSAJE_MS = 6000;

/* ===================== Iconos auxiliares ===================== */

function IconoBuscar({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <circle cx="9" cy="9" r="5.5" />
      <path d="M13.5 13.5L17 17" />
    </svg>
  );
}

function IconoLimpiar({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      className={className}
      aria-hidden="true"
    >
      <path d="M5.5 5.5l9 9M14.5 5.5l-9 9" />
    </svg>
  );
}

function IconoCopiar({ className = "" }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 20 20"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.8}
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      aria-hidden="true"
    >
      <rect x="7" y="7" width="9" height="9" rx="2" />
      <path d="M4.5 13H4a1.5 1.5 0 0 1-1.5-1.5V4A1.5 1.5 0 0 1 4 2.5h7.5A1.5 1.5 0 0 1 13 4v.5" />
    </svg>
  );
}

/* ===================== Utilidades puras ===================== */

const formateadorMoneda = new Intl.NumberFormat("es-PE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formateadorFecha = new Intl.DateTimeFormat("es-PE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Lima",
});

function formatearSoles(monto: number): string {
  return `S/ ${formateadorMoneda.format(monto)}`;
}

function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function formatearNumeroTalonario(numero: number): string {
  return `TAL-${String(numero).padStart(5, "0")}`;
}

function formatearFechaVenta(fecha: string): string {
  const date = new Date(fecha);
  return Number.isNaN(date.getTime()) ? fecha : formateadorFecha.format(date);
}

function obtenerClaseBadgeMetodo(metodo: string): string {
  return METODOS_PAGO.find((m) => m.id === metodo)?.badgeClase ?? "is-neutro";
}

function resaltarCoincidencias(texto: string, palabras: string[]): React.ReactNode {
  if (palabras.length === 0 || !texto) return texto;

  const caracteres = Array.from(texto);
  let normalizado = "";
  const propietario: number[] = [];

  caracteres.forEach((caracter, indice) => {
    const pieza = normalizarTexto(caracter);
    for (let k = 0; k < pieza.length; k++) propietario.push(indice);
    normalizado += pieza;
  });

  const marcados = new Array<boolean>(caracteres.length).fill(false);
  palabras.forEach((palabra) => {
    let desde = normalizado.indexOf(palabra);
    while (desde !== -1) {
      for (let k = desde; k < desde + palabra.length; k++) {
        marcados[propietario[k]] = true;
      }
      desde = normalizado.indexOf(palabra, desde + 1);
    }
  });

  if (!marcados.some(Boolean)) return texto;

  const fragmentos: React.ReactNode[] = [];
  let inicio = 0;
  while (inicio < caracteres.length) {
    let fin = inicio;
    while (fin < caracteres.length && marcados[fin] === marcados[inicio]) fin++;
    const trozo = caracteres.slice(inicio, fin).join("");
    fragmentos.push(
      marcados[inicio] ? (
        <span key={inicio} className="taquilla-coincidencia">
          {trozo}
        </span>
      ) : (
        <React.Fragment key={inicio}>{trozo}</React.Fragment>
      )
    );
    inicio = fin;
  }
  return fragmentos;
}

/* ===================== Componente Principal ===================== */

export default function PaginaTaquilla() {
  return (
    <ProtectorRuta
      rolesPermitidos={["Taquilla", "Administrador"]}
      tituloModulo="el Módulo de Taquilla y Control de Aforo"
      requiereEventoActivo
    >
      <ContenidoPaginaTaquilla />
    </ProtectorRuta>
  );
}

function ContenidoPaginaTaquilla() {
  const { eventoActual } = useEvento();
  const { establecerAccionPerfil } = useAccionPerfil();

  const [resumen, setResumen] = useState<ResumenTaquilla | null>(null);
  const [cargandoResumen, setCargandoResumen] = useState(false);
  const [ventaSeleccionada, setVentaSeleccionada] = useState<VentaTaquilla | null>(null);
  const [copiadoModal, setCopiadoModal] = useState(false);

  // Estado del formulario de emisión rápida
  const [zonaSeleccionada, setZonaSeleccionada] = useState<TipoZonaEntrada>("General");
  const [cantidadAdultos, setCantidadAdultos] = useState<number>(1);
  const [cantidadNinos, setCantidadNinos] = useState<number>(0);
  const [nombreComprador, setNombreComprador] = useState("");
  const [metodoPago, setMetodoPago] = useState<MetodoPagoId>("Efectivo");
  const [comprobante, setComprobante] = useState("");
  const [montoPagaConTexto, setMontoPagaConTexto] = useState("");
  const [mensajeVenta, setMensajeVenta] = useState<MensajeVenta | null>(null);
  const [guardandoVenta, setGuardandoVenta] = useState(false);

  // Estado del historial y navegación móvil
  const [terminoBusqueda, setTerminoBusqueda] = useState("");
  const [filtroMetodo, setFiltroMetodo] = useState<FiltroMetodo>("Todos");
  const [tabMovil, setTabMovil] = useState<"venta" | "historial">("venta");

  const refBuscador = useRef<HTMLInputElement>(null);
  const refNombre = useRef<HTMLInputElement>(null);
  const refMontoPagaCon = useRef<HTMLInputElement>(null);
  const refModal = useRef<HTMLElement>(null);
  const refDisparadorModal = useRef<HTMLElement | null>(null);
  const idPeticionRef = useRef(0);

  /* ---- Carga única protegida contra condiciones de carrera ---- */
  const cargarResumen = useCallback(async () => {
    if (!eventoActual) return;
    const peticionActual = ++idPeticionRef.current;
    setCargandoResumen(true);
    try {
      const datos = await apiGallera.obtenerResumenTaquilla(eventoActual.id);
      if (peticionActual === idPeticionRef.current) {
        setResumen(datos);
      }
    } catch {
      // Ignorar error temporal de red
    } finally {
      if (peticionActual === idPeticionRef.current) {
        setCargandoResumen(false);
      }
    }
  }, [eventoActual]);

  useEffect(() => {
    let cancelado = false;
    void Promise.resolve().then(() => {
      if (!cancelado) {
        void cargarResumen();
      }
    });
    return () => {
      cancelado = true;
    };
  }, [cargarResumen]);

  useRefrescoSupervision(Boolean(eventoActual), cargarResumen);

  useEffect(() => {
    establecerAccionPerfil({
      etiqueta: "Actualizar caja",
      alEjecutar: cargarResumen,
      cargando: cargandoResumen,
    });
    return () => establecerAccionPerfil(null);
  }, [establecerAccionPerfil, cargarResumen, cargandoResumen]);

  /* ---- Atajos de teclado: Esc (modal) y "/" (buscador) ---- */
  useEffect(() => {
    const manejarTecla = (evento: KeyboardEvent) => {
      if (evento.key === "Escape" && ventaSeleccionada) {
        setVentaSeleccionada(null);
        return;
      }

      if (
        evento.key === "/" &&
        !ventaSeleccionada &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA"
      ) {
        evento.preventDefault();
        setTabMovil("historial");
        requestAnimationFrame(() => refBuscador.current?.focus());
      }
    };

    window.addEventListener("keydown", manejarTecla);
    return () => window.removeEventListener("keydown", manejarTecla);
  }, [ventaSeleccionada]);

  /* ---- Modal: bloqueo de scroll del fondo, foco inicial y retorno del foco ---- */
  const modalAbierto = ventaSeleccionada !== null;
  useEffect(() => {
    if (!modalAbierto) return;
    const overflowPrevio = document.body.style.overflow;
    const disparador = refDisparadorModal.current;
    document.body.style.overflow = "hidden";
    refModal.current?.focus();
    return () => {
      document.body.style.overflow = overflowPrevio;
      disparador?.focus();
    };
  }, [modalAbierto]);

  const atraparFocoModal = (e: React.KeyboardEvent<HTMLElement>) => {
    if (e.key !== "Tab" || !refModal.current) return;
    const enfocables = refModal.current.querySelectorAll<HTMLElement>(
      "button:not(:disabled)"
    );
    if (enfocables.length === 0) return;
    const primero = enfocables[0];
    const ultimo = enfocables[enfocables.length - 1];
    const activo = document.activeElement;
    if (e.shiftKey && (activo === primero || activo === refModal.current)) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && activo === ultimo) {
      e.preventDefault();
      primero.focus();
    }
  };

  const manejarTeclasTabs = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(e.key)) return;
    e.preventDefault();
    const destino = e.key === "ArrowLeft" || e.key === "Home" ? "venta" : "historial";
    setTabMovil(destino);
    document.getElementById(`taquilla-tab-${destino}`)?.focus();
  };

  /* ---- Autocierre de mensaje de venta ---- */
  useEffect(() => {
    if (!mensajeVenta) return;
    const temporizador = window.setTimeout(() => setMensajeVenta(null), DURACION_MENSAJE_MS);
    return () => window.clearTimeout(temporizador);
  }, [mensajeVenta]);

  useSincronizarMensajeCabecera(
    "taquilla-venta",
    mensajeVenta
      ? {
          tipo: mensajeVenta.tipo,
          texto: mensajeVenta.texto,
          duracionMs: DURACION_MENSAJE_MS,
          alCerrar: () => setMensajeVenta(null),
        }
      : null
  );

  /* ---- Zonas y precios ---- */
  const zonasDisponibles = useMemo(() => {
    const precioBase = eventoActual?.precioEntradaTaquillaSoles ?? 0;
    const precioEstandar = eventoActual?.precioEntradaEstandarSoles ?? 0;
    const precioBalcon = eventoActual?.precioEntradaBalconSoles ?? 0;

    return [
      {
        id: "General" as TipoZonaEntrada,
        etiqueta: "General",
        precio: precioBase,
        disponible: true,
      },
      {
        id: "Estandar" as TipoZonaEntrada,
        etiqueta: "Estándar",
        precio: precioEstandar > 0 ? precioEstandar : precioBase,
        disponible: precioEstandar > 0,
      },
      {
        id: "Balcon" as TipoZonaEntrada,
        etiqueta: "Balcón",
        precio: precioBalcon > 0 ? precioBalcon : precioBase,
        disponible: precioBalcon > 0,
      },
    ];
  }, [eventoActual]);

  const precioAdulto = useMemo(
    () => zonasDisponibles.find((z) => z.id === zonaSeleccionada)?.precio ?? 0,
    [zonasDisponibles, zonaSeleccionada]
  );

  const precioNino = eventoActual?.precioEntradaNinoSoles ?? 0;
  const totalACobrar = cantidadAdultos * precioAdulto + cantidadNinos * precioNino;

  /* ---- Cantidades controladas (niños <= adultos) ---- */
  const actualizarAdultos = useCallback((nuevoValor: number) => {
    const adultosSeguros = Math.max(1, nuevoValor);
    setCantidadAdultos(adultosSeguros);
    setCantidadNinos((ninosActuales) => Math.min(ninosActuales, adultosSeguros));
  }, []);

  const actualizarNinos = useCallback(
    (nuevoValor: number) => {
      setCantidadNinos(Math.max(0, Math.min(cantidadAdultos, nuevoValor)));
    },
    [cantidadAdultos]
  );

  /* ---- Cálculo de vuelto y faltante ---- */
  const pagaEnEfectivo = metodoPago === "Efectivo";
  const montoPagaConNumero = useMemo(() => {
    if (!montoPagaConTexto.trim()) return null;
    const parsed = Number(montoPagaConTexto);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : null;
  }, [montoPagaConTexto]);

  const vuelto =
    montoPagaConNumero !== null && montoPagaConNumero >= totalACobrar
      ? montoPagaConNumero - totalACobrar
      : 0;
  const faltante =
    montoPagaConNumero !== null && montoPagaConNumero < totalACobrar
      ? totalACobrar - montoPagaConNumero
      : 0;

  /* ---- Ventas, talonarios en O(N log N) y búsqueda indexada ---- */
  const ventasRegistradas = useMemo(
    () => resumen?.ventas ?? resumen?.ultimasVentas ?? [],
    [resumen]
  );

  const rangosPorVenta = useMemo(() => {
    const mapa = new Map<VentaTaquilla["id"], RangoTalonario>();
    const porEvento = new Map<VentaTaquilla["eventoId"], number>();

    const ordenadas = [...ventasRegistradas].sort((a, b) =>
      a.id < b.id ? -1 : a.id > b.id ? 1 : 0
    );

    for (const venta of ordenadas) {
      const acumulados = porEvento.get(venta.eventoId) ?? 0;
      const primero = acumulados + 1;
      const ultimo = primero + Math.max(1, venta.cantidadBoletos) - 1;
      mapa.set(venta.id, {
        primero: formatearNumeroTalonario(primero),
        ultimo: formatearNumeroTalonario(ultimo),
      });
      porEvento.set(venta.eventoId, ultimo);
    }

    return mapa;
  }, [ventasRegistradas]);

  const ventasIndexadas = useMemo(() => {
    return ventasRegistradas.map((venta) => {
      const rango = rangosPorVenta.get(venta.id) ?? {
        primero: "TAL-00000",
        ultimo: "TAL-00000",
      };
      const fechaFormateada = formatearFechaVenta(venta.fechaVenta);
      const zona = venta.tipoEntrada || "General";
      const ninos = venta.cantidadNinos ?? 0;
      const comprador = venta.nombreComprador?.trim() || "Comprador no registrado";

      const textoBusqueda = normalizarTexto(
        [
          rango.primero,
          rango.ultimo,
          comprador,
          zona,
          venta.metodoPago,
          `${venta.cantidadBoletos} adulto(s) ${ninos} niño(s) incluido(s)`,
          venta.totalSoles.toFixed(2),
          fechaFormateada,
        ].join(" ")
      );

      return {
        venta,
        rango,
        fechaFormateada,
        zona,
        ninos,
        comprador,
        textoBusqueda,
      };
    });
  }, [ventasRegistradas, rangosPorVenta]);

  const palabrasBusqueda = useMemo(() => {
    const normalizado = normalizarTexto(terminoBusqueda.trim());
    return normalizado ? normalizado.split(/\s+/).filter(Boolean) : [];
  }, [terminoBusqueda]);

  const ventasFiltradas = useMemo(() => {
    return ventasIndexadas.filter((item) => {
      if (filtroMetodo !== "Todos" && item.venta.metodoPago !== filtroMetodo) {
        return false;
      }
      if (palabrasBusqueda.length === 0) return true;
      return palabrasBusqueda.every((palabra) => item.textoBusqueda.includes(palabra));
    });
  }, [ventasIndexadas, filtroMetodo, palabrasBusqueda]);

  const hayFiltroActivo = palabrasBusqueda.length > 0 || filtroMetodo !== "Todos";
  const contadorCompras = hayFiltroActivo
    ? `${ventasFiltradas.length} de ${ventasRegistradas.length} ${
        ventasRegistradas.length === 1 ? "compra" : "compras"
      }`
    : `${ventasRegistradas.length} ${
        ventasRegistradas.length === 1 ? "compra" : "compras"
      }`;
  const cargandoPrimeraVez = cargandoResumen && resumen === null;

  const cambiarMetodoPago = (nuevoMetodo: MetodoPagoId) => {
    setMetodoPago(nuevoMetodo);
    if (nuevoMetodo === "Efectivo") {
      setComprobante("");
    } else {
      setMontoPagaConTexto("");
    }
  };

  /* ---- Registro de venta ---- */
  const registrarVenta = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!eventoActual || guardandoVenta) return;

    const compradorLimpio = nombreComprador.trim();
    if (!compradorLimpio) {
      refNombre.current?.focus();
      setMensajeVenta({
        tipo: "error",
        texto: "Escribe el nombre del comprador para emitir el boleto.",
      });
      return;
    }

    if (cantidadAdultos < 1) {
      setMensajeVenta({
        tipo: "error",
        texto: "Todo niño debe estar incluido en la compra de al menos un adulto.",
      });
      return;
    }

    if (cantidadNinos > cantidadAdultos) {
      setMensajeVenta({
        tipo: "error",
        texto: "Cada niño debe estar acompañado por al menos un adulto con boleto.",
      });
      return;
    }

    if (pagaEnEfectivo && montoPagaConNumero !== null && faltante > 0) {
      refMontoPagaCon.current?.focus();
      setMensajeVenta({
        tipo: "error",
        texto: `El monto entregado es insuficiente. Faltan ${formatearSoles(faltante)}.`,
      });
      return;
    }

    setGuardandoVenta(true);
    setMensajeVenta(null);

    try {
      await apiGallera.registrarVentaTaquilla({
        eventoId: eventoActual.id,
        tipoEntrada: zonaSeleccionada,
        cantidadBoletos: cantidadAdultos,
        cantidadNinos,
        metodoPago,
        nombreComprador: compradorLimpio,
        numeroComprobante: !pagaEnEfectivo ? comprobante.trim() || undefined : undefined,
      });

      const resumenVuelto =
        pagaEnEfectivo && montoPagaConNumero !== null && vuelto > 0
          ? ` · Vuelto: ${formatearSoles(vuelto)}`
          : "";

      setMensajeVenta({
        tipo: "exito",
        texto: `Venta registrada: ${cantidadAdultos} adulto(s)${
          cantidadNinos > 0 ? ` y ${cantidadNinos} niño(s)` : ""
        } por ${formatearSoles(totalACobrar)}${resumenVuelto}.`,
      });

      setCantidadAdultos(1);
      setCantidadNinos(0);
      setNombreComprador("");
      setMontoPagaConTexto("");
      setComprobante("");
      await cargarResumen();
    } catch (err) {
      setMensajeVenta({
        tipo: "error",
        texto: err instanceof Error ? err.message : "Error al registrar la venta.",
      });
    } finally {
      setGuardandoVenta(false);
    }
  };

  /* ---- Copiar detalle desde el modal ---- */
  const copiarDetalleBoleto = async () => {
    if (!ventaSeleccionada) return;
    const rango = rangosPorVenta.get(ventaSeleccionada.id);
    const textoTalonario = rango
      ? ventaSeleccionada.cantidadBoletos > 1
        ? `${rango.primero} al ${rango.ultimo}`
        : rango.primero
      : "-";

    const texto = [
      `Entrada Oficial - ${eventoActual?.nombre ?? "Evento"}`,
      `Talonario: ${textoTalonario}`,
      `Comprador: ${ventaSeleccionada.nombreComprador?.trim() || "No registrado"}`,
      `Zona: ${ventaSeleccionada.tipoEntrada || "General"}`,
      `Asistentes: ${ventaSeleccionada.cantidadBoletos} adulto(s), ${
        ventaSeleccionada.cantidadNinos ?? 0
      } niño(s) incluido(s)`,
      `Pago: ${formatearSoles(ventaSeleccionada.totalSoles)} (${ventaSeleccionada.metodoPago})`,
      `Fecha: ${formatearFechaVenta(ventaSeleccionada.fechaVenta)}`,
    ].join("\n");

    try {
      await navigator.clipboard.writeText(texto);
      setCopiadoModal(true);
      window.setTimeout(() => setCopiadoModal(false), 2000);
    } catch {
      // Clipboard no disponible
    }
  };

  const rangoModal = ventaSeleccionada
    ? rangosPorVenta.get(ventaSeleccionada.id) ?? {
        primero: "TAL-00000",
        ultimo: "TAL-00000",
      }
    : null;

  return (
    <div className="taquilla-pantalla">
      <style>{`
        .taquilla-pantalla,
        .taquilla-modal-capa {
          --tq-bg: #ffffff;
          --tq-surface: #f8fafc;
          --tq-surface-2: #f1f5f9;
          --tq-borde: #e2e8f0;
          --tq-borde-fuerte: #cbd5e1;
          --tq-texto: #0f172a;
          --tq-etiqueta: #475569;
          --tq-muted: #64748b;
          --tq-placeholder: #94a3b8;
          --tq-acento: #172042;
          --tq-acento-suave: rgba(23, 32, 66, 0.08);
          --tq-hl: #f96715;
          --tq-hl-texto: #c2410c;
          --tq-hl-suave: #fff7ed;
          --tq-ok: #047857;
          --tq-ok-bg: #ecfdf5;
          --tq-ok-borde: #a7f3d0;
          --tq-err: #dc2626;
          --tq-grad: linear-gradient(180deg, #1b244a 0%, #131a38 100%);
          color-scheme: light;
        }

        /* ---------- Contenedor raíz ---------- */
        .taquilla-pantalla {
          display: flex;
          flex-direction: column;
          gap: 14px;
          width: 100%;
          min-width: 0;
          min-height: 0;
          color: var(--tq-texto);
          container-type: inline-size;
          container-name: taquilla;
        }
        .taquilla-solo-lector {
          position: absolute;
          width: 1px;
          height: 1px;
          overflow: hidden;
          clip: rect(0 0 0 0);
          white-space: nowrap;
        }

        /* ---------- Indicadores ---------- */
        .taquilla-resumen {
          flex-shrink: 0;
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 1px;
          overflow: hidden;
          border: 1px solid var(--tq-borde);
          border-radius: 14px;
          background: var(--tq-borde);
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
        }
        .taquilla-kpi {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          padding: 10px 14px;
          background: var(--tq-bg);
        }
        .taquilla-kpi-icono {
          display: none;
          width: 16px;
          height: 16px;
          flex-shrink: 0;
          color: var(--tq-muted);
        }
        .taquilla-kpi-cuerpo { min-width: 0; }
        .taquilla-kpi-etiqueta {
          margin: 0;
          overflow: hidden;
          font-size: 11px;
          font-weight: 600;
          color: var(--tq-muted);
          white-space: nowrap;
          text-overflow: ellipsis;
        }
        .taquilla-kpi-valor {
          margin: 2px 0 0;
          font-size: clamp(1.0625rem, 4.4cqi, 1.375rem);
          font-weight: 800;
          line-height: 1.15;
          font-variant-numeric: tabular-nums;
          color: var(--tq-acento);
          white-space: nowrap;
        }
        .taquilla-kpi-unidad {
          font-size: 11px;
          font-weight: 500;
          color: var(--tq-muted);
        }

        /* ---------- Pestañas (vista compacta) ---------- */
        .taquilla-tabs {
          display: flex;
          gap: 4px;
          padding: 4px;
          border: 1px solid var(--tq-borde);
          border-radius: 12px;
          background: var(--tq-bg);
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
        }
        .taquilla-tab {
          flex: 1;
          height: 34px;
          border: 0;
          border-radius: 9px;
          background: transparent;
          color: var(--tq-muted);
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          cursor: pointer;
          transition: background 0.15s ease, color 0.15s ease;
        }
        .taquilla-tab:hover:not(.is-activo) { color: var(--tq-texto); }
        .taquilla-tab.is-activo {
          background: var(--tq-grad);
          color: #ffffff;
        }

        /* ---------- Paneles ---------- */
        .taquilla-paneles {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 12px;
          min-height: 0;
        }
        .taquilla-panel {
          display: flex;
          flex-direction: column;
          min-width: 0;
          min-height: 0;
          padding: clamp(12px, 2.4cqi, 16px);
          border: 1px solid var(--tq-borde);
          border-radius: 14px;
          background: var(--tq-bg);
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04);
        }
        .taquilla-panel-emision {
          container-type: inline-size;
          container-name: emision;
        }
        .taquilla-col-historial {
          display: flex;
          flex-direction: column;
          min-width: 0;
          min-height: 0;
        }
        .taquilla-col-historial > .taquilla-panel { flex: 1 1 auto; }
        .taquilla-oculto-movil { display: none; }

        .taquilla-panel-cabecera {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          flex-shrink: 0;
        }
        .taquilla-panel-cabecera.is-baseline { align-items: baseline; }
        .taquilla-titulo {
          margin: 0;
          font-size: 15px;
          font-weight: 700;
          letter-spacing: -0.01em;
        }
        .taquilla-contador {
          flex-shrink: 0;
          font-size: 12px;
          font-variant-numeric: tabular-nums;
          color: var(--tq-muted);
          white-space: nowrap;
          text-align: right;
        }

        /* ---------- Formulario ---------- */
        .taquilla-form {
          display: flex;
          flex: 1 1 auto;
          flex-direction: column;
          justify-content: space-between;
          gap: 12px;
          margin-top: 10px;
        }
        .taquilla-etiqueta {
          display: block;
          margin: 0 0 4px;
          font-size: 11.5px;
          font-weight: 600;
          color: var(--tq-etiqueta);
        }
        .taquilla-campo-fila {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 4px;
        }
        .taquilla-campo-fila .taquilla-etiqueta { margin: 0; }
        .taquilla-campo-nota {
          font-size: 10.5px;
          font-weight: 500;
          color: var(--tq-muted);
        }
        .taquilla-nota {
          margin: 6px 0 0;
          font-size: 10.5px;
          line-height: 1.3;
          color: var(--tq-muted);
        }

        .taquilla-zonas {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 8px;
        }
        .taquilla-opcion-boleto {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          gap: 1px;
          min-width: 0;
          padding: 8px 6px;
          border: 1px solid var(--tq-borde-fuerte);
          border-radius: 12px;
          background: var(--tq-bg);
          color: var(--tq-texto);
          font: inherit;
          text-align: center;
          cursor: pointer;
          transition: border-color 0.15s ease, background 0.15s ease;
        }
        .taquilla-opcion-boleto:hover:not(.is-activo) { border-color: #94a3b8; }
        .taquilla-opcion-boleto.is-activo {
          border-color: var(--tq-acento);
          background: var(--tq-acento-suave);
          box-shadow: inset 0 0 0 1px var(--tq-acento);
        }
        .taquilla-zona-nombre { font-size: 12.5px; font-weight: 700; }
        .taquilla-zona-precio {
          font-size: 11.5px;
          font-weight: 800;
          font-variant-numeric: tabular-nums;
          color: var(--tq-hl-texto);
        }
        .taquilla-zona-nota { font-size: 10px; color: var(--tq-muted); }

        .taquilla-cantidades {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 12px 16px;
        }
        .taquilla-cantidad { min-width: 0; }
        .taquilla-cantidad-fila {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .taquilla-cantidad-texto { min-width: 0; }
        .taquilla-precio {
          margin: 0;
          font-size: 11.5px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          color: var(--tq-hl-texto);
        }
        .taquilla-precio.is-nino { color: var(--tq-etiqueta); }
        .taquilla-stepper {
          display: flex;
          align-items: center;
          gap: 4px;
          flex-shrink: 0;
          height: 32px;
        }
        .taquilla-boton-cantidad {
          display: flex;
          align-items: center;
          justify-content: center;
          height: 100%;
          min-width: 32px;
          padding: 0 8px;
          border: 1px solid var(--tq-borde-fuerte);
          border-radius: 9px;
          background: var(--tq-bg);
          color: var(--tq-texto);
          cursor: pointer;
          transition: background 0.15s ease;
        }
        .taquilla-boton-cantidad:hover:not(:disabled) { background: var(--tq-surface-2); }
        .taquilla-boton-cantidad:disabled { opacity: 0.35; cursor: not-allowed; }
        .taquilla-stepper-valor {
          min-width: 32px;
          font-size: 18px;
          font-weight: 800;
          font-variant-numeric: tabular-nums;
          text-align: center;
        }
        .taquilla-icono { width: 16px; height: 16px; }
        .taquilla-icono-sm { width: 14px; height: 14px; flex-shrink: 0; }
        .taquilla-icono-sm.is-ok { color: var(--tq-ok); }

        .taquilla-rapidos {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 4px;
          margin-top: 6px;
        }
        .taquilla-btn-rapido {
          height: 26px;
          min-width: 28px;
          padding: 0 8px;
          border: 1px solid var(--tq-borde-fuerte);
          border-radius: 9px;
          background: var(--tq-bg);
          color: var(--tq-etiqueta);
          font: inherit;
          font-size: 11px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
          cursor: pointer;
          transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
        }
        .taquilla-btn-rapido[aria-pressed="true"] {
          border-color: var(--tq-acento);
          background: var(--tq-acento);
          color: #ffffff;
        }
        .taquilla-btn-metodo:not([aria-pressed="true"]):hover,
        .taquilla-btn-rapido:not([aria-pressed="true"]):hover {
          border-color: #94a3b8;
          background: var(--tq-surface-2);
          color: var(--tq-texto);
        }
        .taquilla-filtro { border-radius: 999px; padding: 0 11px; }

        /* ---------- Inputs ---------- */
        .taquilla-input-wrap {
          position: relative;
          display: flex;
          align-items: center;
          width: 100%;
        }
        .taquilla-input {
          display: block;
          width: 100%;
          min-width: 0;
          height: 36px;
          padding: 0 12px;
          border: 1px solid var(--tq-borde-fuerte);
          border-radius: 10px;
          background: var(--tq-bg);
          color: var(--tq-texto);
          font: inherit;
          font-size: 14px;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .taquilla-input::placeholder { color: var(--tq-placeholder); }
        .taquilla-input:focus {
          outline: none;
          border-color: var(--tq-acento);
          box-shadow: 0 0 0 3px var(--tq-acento-suave);
        }
        .taquilla-input.has-accion { padding-right: 34px; }
        .taquilla-input-buscar {
          height: 34px;
          padding-left: 32px;
          padding-right: 30px;
          font-size: 13px;
        }
        .taquilla-num {
          font-variant-numeric: tabular-nums;
          -moz-appearance: textfield;
          appearance: textfield;
        }
        .taquilla-num::-webkit-inner-spin-button,
        .taquilla-num::-webkit-outer-spin-button {
          -webkit-appearance: none;
          margin: 0;
        }
        .taquilla-input-limpiar {
          position: absolute;
          right: 6px;
          display: flex;
          align-items: center;
          justify-content: center;
          width: 22px;
          height: 22px;
          border: 0;
          border-radius: 6px;
          background: transparent;
          color: var(--tq-muted);
          cursor: pointer;
          transition: background 0.15s ease, color 0.15s ease;
        }
        .taquilla-input-limpiar:hover {
          background: var(--tq-surface-2);
          color: var(--tq-texto);
        }
        .taquilla-buscador-icono {
          position: absolute;
          left: 10px;
          width: 16px;
          height: 16px;
          color: var(--tq-placeholder);
          pointer-events: none;
        }

        /* ---------- Pago ---------- */
        .taquilla-pago {
          display: grid;
          grid-template-columns: minmax(0, 1fr);
          gap: 10px;
        }
        .taquilla-metodos {
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          gap: 4px;
        }
        .taquilla-btn-metodo {
          display: flex;
          align-items: center;
          justify-content: center;
          min-width: 0;
          height: 36px;
          padding: 0 4px;
          border: 1px solid var(--tq-borde-fuerte);
          border-radius: 10px;
          background: var(--tq-bg);
          color: var(--tq-etiqueta);
          font: inherit;
          font-size: 11.5px;
          font-weight: 700;
          cursor: pointer;
          transition: background 0.15s ease, border-color 0.15s ease, color 0.15s ease;
        }
        .taquilla-btn-metodo[aria-pressed="true"] {
          border-color: var(--tq-acento);
          background: var(--tq-acento-suave);
          color: var(--tq-acento);
          box-shadow: inset 0 0 0 1px var(--tq-acento);
        }
        .taquilla-metodo-texto {
          overflow: hidden;
          white-space: nowrap;
          text-overflow: ellipsis;
        }
        .taquilla-estado-pago {
          font-size: 11px;
          font-weight: 800;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .taquilla-estado-pago.is-falta { color: var(--tq-err); }
        .taquilla-estado-pago.is-vuelto { color: var(--tq-ok); }
        .taquilla-pagacon {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 4px;
        }
        .taquilla-pagacon .taquilla-input { flex: 1 1 6rem; width: auto; }
        .taquilla-pagacon .taquilla-btn-rapido { height: 36px; border-radius: 10px; flex-shrink: 0; }

        /* ---------- Pie del formulario ---------- */
        .taquilla-pie {
          display: flex;
          flex-direction: column;
          align-items: stretch;
          gap: 10px;
          margin-top: auto;
          padding-top: 10px;
          border-top: 1px solid var(--tq-borde);
        }
        .taquilla-pie-espacio { display: none; }
        .taquilla-total { flex-shrink: 0; }
        .taquilla-total-etiqueta {
          display: block;
          font-size: 11.5px;
          font-weight: 600;
          color: var(--tq-muted);
        }
        .taquilla-total-valor {
          display: block;
          font-size: 24px;
          font-weight: 900;
          line-height: 1.15;
          font-variant-numeric: tabular-nums;
          color: var(--tq-hl-texto);
          white-space: nowrap;
        }

        /* ---------- Botones ---------- */
        .taquilla-btn-primario {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          flex-shrink: 0;
          height: 40px;
          padding: 0 24px;
          border: 1px solid #131a38;
          border-radius: 10px;
          background: var(--tq-grad);
          color: #ffffff;
          font: inherit;
          font-size: 14px;
          font-weight: 700;
          white-space: nowrap;
          cursor: pointer;
          box-shadow: 0 1px 2px rgba(19, 26, 56, 0.18), 0 4px 10px rgba(19, 26, 56, 0.14);
          transition: filter 0.15s ease;
        }
        .taquilla-btn-primario:hover:not(:disabled) { filter: brightness(1.12); }
        .taquilla-btn-primario:active:not(:disabled) { filter: brightness(0.96); }
        .taquilla-btn-primario:disabled { opacity: 0.6; cursor: not-allowed; box-shadow: none; }
        .taquilla-btn-primario[aria-busy="true"]::after {
          content: "";
          width: 12px;
          height: 12px;
          border: 2px solid rgba(255, 255, 255, 0.35);
          border-top-color: #ffffff;
          border-radius: 50%;
          animation: taquilla-giro 0.7s linear infinite;
        }
        .taquilla-btn-secundario {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 6px;
          height: 36px;
          padding: 0 14px;
          border: 1px solid var(--tq-borde-fuerte);
          border-radius: 10px;
          background: var(--tq-bg);
          color: var(--tq-etiqueta);
          font: inherit;
          font-size: 12px;
          font-weight: 700;
          white-space: nowrap;
          cursor: pointer;
          transition: background 0.15s ease, border-color 0.15s ease;
        }
        .taquilla-btn-secundario:hover { background: var(--tq-surface); border-color: #94a3b8; }
        .taquilla-btn-secundario.is-ok { color: var(--tq-ok); }

        /* ---------- Historial ---------- */
        .taquilla-buscador { display: flex; margin-top: 10px; width: 100%; flex-shrink: 0; }
        .taquilla-filtros {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 6px;
          margin-top: 10px;
          flex-shrink: 0;
        }
        .taquilla-lista-ventas {
          display: flex;
          flex: 1 1 auto;
          flex-direction: column;
          width: 100%;
          min-height: 0;
          max-height: 17.25rem;
          margin-top: 10px;
          padding-right: 4px;
          overflow-x: hidden;
          overflow-y: auto;
          overscroll-behavior: contain;
          scrollbar-width: thin;
          scrollbar-color: #cbd5e1 transparent;
        }
        .taquilla-lista-ventas::-webkit-scrollbar { width: 6px; }
        .taquilla-lista-ventas::-webkit-scrollbar-track { background: transparent; }
        .taquilla-lista-ventas::-webkit-scrollbar-thumb {
          background-color: #cbd5e1;
          border-radius: 9999px;
        }
        .taquilla-lista-ventas::-webkit-scrollbar-thumb:hover { background-color: #94a3b8; }

        .taquilla-fila {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          width: 100%;
          padding: 10px 4px;
          border: 0;
          border-top: 1px solid var(--tq-borde);
          background: transparent;
          color: inherit;
          font: inherit;
          font-size: 12px;
          text-align: left;
          cursor: pointer;
          transition: background 0.15s ease;
        }
        .taquilla-fila:hover { background: var(--tq-surface); }
        .fila-boleto-animada { animation: filaBoletoAparece 160ms ease-out; }
        .taquilla-fila-info {
          display: flex;
          flex: 1;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
        }
        .taquilla-fila-linea {
          display: flex;
          flex-wrap: wrap;
          align-items: center;
          gap: 6px;
          min-width: 0;
        }
        .taquilla-fila-nombre {
          max-width: 100%;
          overflow: hidden;
          font-weight: 700;
          white-space: nowrap;
          text-overflow: ellipsis;
        }
        .taquilla-fila-meta {
          margin: 0;
          overflow: hidden;
          font-size: 11px;
          color: var(--tq-muted);
          white-space: nowrap;
          text-overflow: ellipsis;
        }
        .taquilla-fila-monto {
          flex-shrink: 0;
          font-size: 14px;
          font-weight: 800;
          font-variant-numeric: tabular-nums;
          color: var(--tq-acento);
          white-space: nowrap;
        }
        .taquilla-chip {
          display: inline-flex;
          align-items: center;
          flex-shrink: 0;
          padding: 1px 6px;
          border: 1px solid transparent;
          border-radius: 6px;
          font-size: 10px;
          font-weight: 600;
          line-height: 1.5;
        }
        .taquilla-chip.is-ok {
          border-color: var(--tq-ok-borde);
          background: var(--tq-ok-bg);
          color: var(--tq-ok);
        }
        .taquilla-chip.is-neutro {
          border-color: var(--tq-borde);
          background: var(--tq-surface-2);
          color: var(--tq-etiqueta);
        }
        .taquilla-chip.is-zona {
          border-color: #fed7aa;
          background: var(--tq-hl-suave);
          color: var(--tq-hl-texto);
        }
        .taquilla-coincidencia {
          padding: 0 1px;
          border-radius: 4px;
          background: #fff0c2;
          color: #704b00;
        }

        .taquilla-vacio {
          display: flex;
          flex-direction: column;
          align-items: center;
          justify-content: center;
          min-height: 8rem;
          padding: 24px 8px;
          border-top: 1px solid var(--tq-borde);
          text-align: center;
        }
        .taquilla-vacio p {
          margin: 0;
          font-size: 12px;
          line-height: 1.45;
          color: var(--tq-muted);
          overflow-wrap: anywhere;
        }
        .taquilla-vacio .taquilla-btn-secundario { margin-top: 10px; height: 32px; }
        .taquilla-esqueleto-fila {
          height: 56px;
          border-top: 1px solid var(--tq-borde);
          background: linear-gradient(90deg, transparent 0%, var(--tq-surface-2) 50%, transparent 100%);
          background-size: 200% 100%;
          animation: taquilla-brillo 1.4s ease-in-out infinite;
        }

        /* ---------- Modal (portal en body) ---------- */
        .taquilla-modal-capa {
          position: fixed;
          inset: 0;
          z-index: 50;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 12px;
          overflow-y: auto;
          background: rgba(15, 23, 42, 0.5);
          backdrop-filter: blur(4px);
          animation: taquilla-fundido 0.15s ease-out;
        }
        .taquilla-modal {
          display: flex;
          flex-direction: column;
          width: 100%;
          max-width: 486px;
          max-height: calc(100dvh - 24px);
          margin: auto;
          overflow: hidden;
          border: 1px solid var(--tq-borde);
          border-radius: 16px;
          background: var(--tq-bg);
          color: var(--tq-texto);
          box-shadow: 0 12px 40px rgba(15, 23, 42, 0.22);
          animation: taquilla-elevar 0.18s ease-out;
        }
        .taquilla-modal:focus { outline: none; }
        .taquilla-modal-cabecera {
          display: flex;
          flex-shrink: 0;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 12px 18px;
          border-bottom: 1px solid var(--tq-borde);
        }
        .taquilla-modal-titulo { margin: 0; font-size: 16px; font-weight: 700; }
        .taquilla-modal-cerrar {
          width: 32px;
          height: 32px;
          flex-shrink: 0;
          border: 0;
          border-radius: 8px;
          background: transparent;
          color: var(--tq-muted);
          font: inherit;
          cursor: pointer;
          transition: background 0.15s ease, color 0.15s ease;
        }
        .taquilla-modal-cerrar:hover { background: var(--tq-surface-2); color: var(--tq-texto); }
        .taquilla-modal-cuerpo {
          flex: 1 1 auto;
          min-height: 0;
          padding: 18px;
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        .taquilla-modal-pie {
          display: flex;
          flex-shrink: 0;
          align-items: center;
          justify-content: flex-end;
          gap: 8px;
          padding: 12px 18px;
          border-top: 1px solid var(--tq-borde);
        }
        .taquilla-modal-pie .taquilla-btn-primario { height: 36px; padding: 0 18px; font-size: 12px; }

        .taquilla-boleto {
          --tq-boleto-pad: 18px;
          overflow: hidden;
          border: 1px solid var(--tq-borde);
          border-radius: 14px;
          background: var(--tq-surface);
          font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
        }
        .taquilla-boleto-cabecera {
          padding: 14px var(--tq-boleto-pad);
          border-bottom: 1px solid var(--tq-borde);
          border-left: 4px solid var(--tq-hl);
        }
        .taquilla-boleto-cabecera-fila {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .taquilla-boleto-kicker {
          margin: 0;
          font-size: 12px;
          font-weight: 700;
          color: var(--tq-hl-texto);
        }
        .taquilla-boleto-evento {
          margin: 6px 0 0;
          font-size: 17px;
          font-weight: 900;
          line-height: 1.3;
          overflow-wrap: anywhere;
        }
        .taquilla-boleto-cuerpo {
          position: relative;
          padding: var(--tq-boleto-pad);
        }
        .taquilla-boleto-datos {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px 16px;
          font-size: 12px;
        }
        .taquilla-dato { min-width: 0; }
        .taquilla-dato.is-ancho { grid-column: span 2; }
        .taquilla-dato-etiqueta { margin: 0; color: var(--tq-muted); }
        .taquilla-dato-valor {
          margin: 2px 0 0;
          font-weight: 700;
          line-height: 1.35;
          overflow-wrap: anywhere;
        }
        .taquilla-boleto-corte {
          position: relative;
          margin: 18px 0;
          border-top: 1px dashed var(--tq-borde-fuerte);
        }
        .taquilla-boleto-muesca {
          position: absolute;
          top: -8px;
          width: 8px;
          height: 16px;
          border: 1px solid var(--tq-borde-fuerte);
          background: var(--tq-bg);
        }
        .taquilla-boleto-muesca.is-izq {
          left: calc(var(--tq-boleto-pad) * -1);
          border-left: 0;
          border-radius: 0 999px 999px 0;
        }
        .taquilla-boleto-muesca.is-der {
          right: calc(var(--tq-boleto-pad) * -1);
          border-right: 0;
          border-radius: 999px 0 0 999px;
        }
        .taquilla-boleto-pie {
          display: flex;
          align-items: flex-end;
          justify-content: space-between;
          gap: 16px;
        }
        .taquilla-boleto-pie > div { min-width: 0; }
        .taquilla-talonario-valor {
          margin: 2px 0 0;
          font-size: 15px;
          font-weight: 900;
          letter-spacing: 0.04em;
          color: var(--tq-hl-texto);
          overflow-wrap: anywhere;
        }
        .taquilla-boleto-total {
          margin: 2px 0 0;
          font-size: 24px;
          font-weight: 900;
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .taquilla-boleto-pie .is-derecha { flex-shrink: 0; text-align: right; }

        /* ---------- Foco visible ---------- */
        .taquilla-pantalla button:focus-visible,
        .taquilla-modal-capa button:focus-visible {
          outline: 2px solid var(--tq-acento);
          outline-offset: 2px;
        }
        .taquilla-btn-primario:focus-visible { outline-color: var(--tq-hl); }
        .taquilla-fila:focus-visible { outline-offset: -2px; }

        @keyframes filaBoletoAparece {
          from { opacity: 0; transform: translateY(3px); }
          to { opacity: 1; transform: none; }
        }
        @keyframes taquilla-fundido {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes taquilla-elevar {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: none; }
        }
        @keyframes taquilla-giro { to { transform: rotate(360deg); } }
        @keyframes taquilla-brillo {
          from { background-position: 200% 0; }
          to { background-position: -200% 0; }
        }

        /* ---------- Responsive por contenedor ---------- */
        @container taquilla (min-width: 420px) {
          .taquilla-kpi-icono { display: block; }
        }
        @container taquilla (min-width: 800px) {
          .taquilla-resumen { grid-template-columns: repeat(4, minmax(0, 1fr)); }
          .taquilla-kpi-valor { font-size: clamp(1.0625rem, 2cqi, 1.375rem); }
        }
        @container taquilla (min-width: 860px) {
          .taquilla-tabs { display: none; }
          .taquilla-paneles { grid-template-columns: repeat(12, minmax(0, 1fr)); }
          .taquilla-panel-emision,
          .taquilla-panel-emision.taquilla-oculto-movil { display: flex; grid-column: span 7; }
          .taquilla-col-historial,
          .taquilla-col-historial.taquilla-oculto-movil { display: flex; grid-column: span 5; }
        }
        @container emision (min-width: 400px) {
          .taquilla-pie { flex-direction: row; align-items: center; }
          .taquilla-pie-espacio { display: block; flex: 1; }
        }
        @container emision (min-width: 440px) {
          .taquilla-cantidades,
          .taquilla-pago { grid-template-columns: repeat(2, minmax(0, 1fr)); }
        }
        @container emision (max-width: 399px) {
          .taquilla-pie .taquilla-btn-primario { width: 100%; }
        }

        /* ---------- Responsive por viewport ---------- */
        /* Altura fija solo cuando hay espacio real; el resto fluye sin scroll innecesario */
        @media (min-width: 1024px) and (min-height: 640px) {
          .taquilla-pantalla { height: calc(100dvh - 6.25rem); min-height: 36rem; }
          body:has(.bra-franja) .taquilla-pantalla { height: calc(100dvh - 9.5rem); }
          .taquilla-paneles { flex: 1 1 0%; overflow-y: auto; }
          .taquilla-panel-emision { overflow-y: auto; }
          @container taquilla (min-width: 860px) {
            .taquilla-paneles {
              grid-template-rows: minmax(0, 1fr);
              overflow: visible;
            }
            .taquilla-lista-ventas { max-height: none; }
          }
        }

        @media (max-width: 640px), (pointer: coarse) {
          .taquilla-input,
          .taquilla-input-buscar { font-size: 16px; }
          .taquilla-input { height: 40px; }
          .taquilla-input-buscar { height: 40px; }
          .taquilla-btn-metodo,
          .taquilla-pagacon .taquilla-btn-rapido { height: 40px; }
          .taquilla-stepper { height: 40px; }
          .taquilla-btn-rapido { height: 30px; }
          .taquilla-tab { height: 38px; }
        }

        @media (max-width: 640px) {
          .taquilla-modal-capa { align-items: flex-end; padding: 0; }
          .taquilla-modal {
            max-height: calc(100dvh - 12px);
            border-bottom: 0;
            border-radius: 16px 16px 0 0;
          }
          .taquilla-modal-cuerpo { padding: 14px; }
          .taquilla-modal-cabecera { padding: 10px 14px; }
          .taquilla-modal-pie {
            padding: 10px 14px calc(10px + env(safe-area-inset-bottom, 0px));
          }
          .taquilla-modal-pie .taquilla-btn-secundario,
          .taquilla-modal-pie .taquilla-btn-primario { flex: 1; height: 40px; }
        }
        @media (max-width: 400px) {
          .taquilla-boleto { --tq-boleto-pad: 14px; }
          .taquilla-boleto-datos { grid-template-columns: minmax(0, 1fr); }
          .taquilla-dato.is-ancho { grid-column: span 1; }
          .taquilla-boleto-total { font-size: 21px; }
        }

        /* Poca altura (landscape móvil): compacta y oculta lo secundario */
        @media (max-height: 600px) {
          .taquilla-pantalla { gap: 10px; }
          .taquilla-zona-nota,
          .taquilla-nota { display: none; }
          .taquilla-kpi { padding-block: 7px; }
          .taquilla-form { gap: 9px; margin-top: 8px; }
          .taquilla-opcion-boleto { padding-block: 5px; }
          .taquilla-total-valor { font-size: 20px; }
          .taquilla-modal-cuerpo { padding: 12px 14px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .taquilla-pantalla *,
          .taquilla-modal-capa,
          .taquilla-modal-capa * {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>

      {/* ================= Indicadores ================= */}
      <section
        aria-label="Indicadores"
        aria-busy={cargandoPrimeraVez}
        className="taquilla-resumen"
      >
        <div className="taquilla-kpi">
          <IconoDolar className="taquilla-kpi-icono" />
          <div className="taquilla-kpi-cuerpo">
            <p className="taquilla-kpi-etiqueta">Recaudación Total</p>
            <p className="taquilla-kpi-valor">
              {formatearSoles(resumen?.totalRecaudadoSoles || 0)}
            </p>
          </div>
        </div>

        <div className="taquilla-kpi">
          <IconoUsuarios className="taquilla-kpi-icono" />
          <div className="taquilla-kpi-cuerpo">
            <p className="taquilla-kpi-etiqueta">Aforo Ingresado</p>
            <p className="taquilla-kpi-valor">
              {resumen?.totalBoletosVendidos || 0}{" "}
              <span className="taquilla-kpi-unidad">espectadores</span>
            </p>
          </div>
        </div>

        <div className="taquilla-kpi">
          <IconoTelefono className="taquilla-kpi-icono" />
          <div className="taquilla-kpi-cuerpo">
            <p className="taquilla-kpi-etiqueta">Billeteras Digitales</p>
            <p className="taquilla-kpi-valor">
              {formatearSoles(
                (resumen?.recaudacionPorMetodo?.["Yape"] || 0) +
                  (resumen?.recaudacionPorMetodo?.["Plin"] || 0)
              )}
            </p>
          </div>
        </div>

        <div className="taquilla-kpi">
          <IconoBillete className="taquilla-kpi-icono" />
          <div className="taquilla-kpi-cuerpo">
            <p className="taquilla-kpi-etiqueta">Efectivo en Caja</p>
            <p className="taquilla-kpi-valor">
              {formatearSoles(resumen?.recaudacionPorMetodo?.["Efectivo"] || 0)}
            </p>
          </div>
        </div>
      </section>

      {/* ================= Pestañas en vista compacta ================= */}
      <div
        role="tablist"
        aria-label="Vistas de taquilla"
        className="taquilla-tabs"
        onKeyDown={manejarTeclasTabs}
      >
        <button
          id="taquilla-tab-venta"
          type="button"
          role="tab"
          aria-selected={tabMovil === "venta"}
          aria-controls="taquilla-panel-venta"
          tabIndex={tabMovil === "venta" ? 0 : -1}
          onClick={() => setTabMovil("venta")}
          className={`taquilla-tab ${tabMovil === "venta" ? "is-activo" : ""}`}
        >
          Venta de boletos
        </button>
        <button
          id="taquilla-tab-historial"
          type="button"
          role="tab"
          aria-selected={tabMovil === "historial"}
          aria-controls="taquilla-panel-historial"
          tabIndex={tabMovil === "historial" ? 0 : -1}
          onClick={() => setTabMovil("historial")}
          className={`taquilla-tab ${tabMovil === "historial" ? "is-activo" : ""}`}
        >
          Historial ({ventasRegistradas.length})
        </button>
      </div>

      {/* ================= Dos paneles ================= */}
      <div className="taquilla-paneles">
        {/* ---------- Panel izquierdo: emisión rápida ---------- */}
        <section
          id="taquilla-panel-venta"
          aria-label="Emisión rápida de boletos"
          className={`taquilla-panel taquilla-panel-emision ${
            tabMovil === "venta" ? "" : "taquilla-oculto-movil"
          }`}
        >
          <div className="taquilla-panel-cabecera">
            <h2 className="taquilla-titulo">Emisión rápida de boletos</h2>
          </div>

          <form onSubmit={registrarVenta} className="taquilla-form" noValidate>
            {/* a. Tipo de boleto */}
            <div>
              <p id="etiqueta-tipo-boleto" className="taquilla-etiqueta">
                Tipo de boleto
              </p>
              <div
                role="group"
                aria-labelledby="etiqueta-tipo-boleto"
                className="taquilla-zonas"
              >
                {zonasDisponibles.map((zona) => {
                  const activo = zonaSeleccionada === zona.id;
                  return (
                    <button
                      key={zona.id}
                      type="button"
                      aria-pressed={activo}
                      onClick={() => setZonaSeleccionada(zona.id)}
                      className={`taquilla-opcion-boleto ${activo ? "is-activo" : ""}`}
                    >
                      <span className="taquilla-zona-nombre">{zona.etiqueta}</span>
                      <span className="taquilla-zona-precio">
                        {formatearSoles(zona.precio)}
                      </span>
                      {!zona.disponible && zona.id !== "General" && (
                        <span className="taquilla-zona-nota">Tarifa base</span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* b. Cantidades */}
            <div className="taquilla-cantidades">
              {/* Adultos */}
              <div className="taquilla-cantidad">
                <div className="taquilla-cantidad-fila">
                  <div className="taquilla-cantidad-texto">
                    <p className="taquilla-etiqueta">Adultos · boleto individual</p>
                    <p className="taquilla-precio">{formatearSoles(precioAdulto)} c/u</p>
                  </div>
                  <div className="taquilla-stepper">
                    <button
                      type="button"
                      disabled={cantidadAdultos <= 1}
                      onClick={() => actualizarAdultos(cantidadAdultos - 1)}
                      className="taquilla-boton-cantidad"
                      aria-label="Quitar un adulto"
                    >
                      <IconoMenos className="taquilla-icono" />
                    </button>
                    <span className="taquilla-stepper-valor" aria-live="polite">
                      {cantidadAdultos}
                    </span>
                    <button
                      type="button"
                      onClick={() => actualizarAdultos(cantidadAdultos + 1)}
                      className="taquilla-boton-cantidad"
                      aria-label="Agregar un adulto"
                    >
                      <IconoMas className="taquilla-icono" />
                    </button>
                  </div>
                </div>

                {/* Opciones rápidas directas (fijan el valor exacto) */}
                <div className="taquilla-rapidos">
                  {OPCIONES_RAPIDAS_ADULTOS.map((numero) => {
                    const seleccionado = cantidadAdultos === numero;
                    return (
                      <button
                        key={numero}
                        type="button"
                        aria-pressed={seleccionado}
                        onClick={() => actualizarAdultos(numero)}
                        aria-label={`Seleccionar ${numero} ${
                          numero === 1 ? "adulto" : "adultos"
                        }`}
                        className="taquilla-btn-rapido"
                      >
                        {numero}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Niños */}
              <div className="taquilla-cantidad">
                <div className="taquilla-cantidad-fila">
                  <div className="taquilla-cantidad-texto">
                    <p className="taquilla-etiqueta">Niños · hasta 14 años</p>
                    <p className="taquilla-precio is-nino">
                      {precioNino > 0 ? `${formatearSoles(precioNino)} c/u` : "Ingreso libre"}
                    </p>
                  </div>
                  <div className="taquilla-stepper">
                    <button
                      type="button"
                      disabled={cantidadNinos <= 0}
                      onClick={() => actualizarNinos(cantidadNinos - 1)}
                      className="taquilla-boton-cantidad"
                      aria-label="Quitar un niño"
                    >
                      <IconoMenos className="taquilla-icono" />
                    </button>
                    <span className="taquilla-stepper-valor" aria-live="polite">
                      {cantidadNinos}
                    </span>
                    <button
                      type="button"
                      disabled={cantidadNinos >= cantidadAdultos}
                      onClick={() => actualizarNinos(cantidadNinos + 1)}
                      className="taquilla-boton-cantidad"
                      aria-label="Agregar un niño"
                    >
                      <IconoMas className="taquilla-icono" />
                    </button>
                  </div>
                </div>
                <p className="taquilla-nota">
                  Sin boleto individual; máx. {cantidadAdultos} (1 por adulto).
                </p>
              </div>
            </div>

            {/* c. Nombre del adulto comprador */}
            <div>
              <div className="taquilla-campo-fila">
                <label htmlFor="nombre-comprador" className="taquilla-etiqueta">
                  Nombre del adulto comprador
                </label>
                <span className="taquilla-campo-nota">Obligatorio</span>
              </div>
              <div className="taquilla-input-wrap">
                <input
                  ref={refNombre}
                  id="nombre-comprador"
                  type="text"
                  value={nombreComprador}
                  onChange={(e) => setNombreComprador(e.target.value)}
                  placeholder="Ej. Juan Pérez"
                  maxLength={500}
                  autoComplete="off"
                  autoCapitalize="words"
                  aria-required="true"
                  title={nombreComprador}
                  className="taquilla-input has-accion"
                />
                {nombreComprador && (
                  <button
                    type="button"
                    onClick={() => {
                      setNombreComprador("");
                      refNombre.current?.focus();
                    }}
                    aria-label="Limpiar nombre"
                    className="taquilla-input-limpiar"
                  >
                    <IconoLimpiar className="taquilla-icono-sm" />
                  </button>
                )}
              </div>
            </div>

            {/* d. Método de pago y Paga con / Comprobante */}
            <div className="taquilla-pago">
              <div>
                <label id="etiqueta-metodo-pago" className="taquilla-etiqueta">
                  Método de pago
                </label>
                <div
                  role="group"
                  aria-labelledby="etiqueta-metodo-pago"
                  className="taquilla-metodos"
                >
                  {METODOS_PAGO.map((metodo) => {
                    const activo = metodoPago === metodo.id;
                    return (
                      <button
                        key={metodo.id}
                        type="button"
                        aria-pressed={activo}
                        onClick={() => cambiarMetodoPago(metodo.id)}
                        className="taquilla-btn-metodo"
                      >
                        <span className="taquilla-metodo-texto">{metodo.etiqueta}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {pagaEnEfectivo ? (
                <div>
                  <div className="taquilla-campo-fila">
                    <label htmlFor="monto-paga-con" className="taquilla-etiqueta">
                      Paga con (S/)
                    </label>
                    {montoPagaConNumero !== null && (
                      <span
                        aria-live="polite"
                        className={`taquilla-estado-pago ${
                          faltante > 0 ? "is-falta" : "is-vuelto"
                        }`}
                      >
                        {faltante > 0
                          ? `Falta ${formatearSoles(faltante)}`
                          : `Vuelto ${formatearSoles(vuelto)}`}
                      </span>
                    )}
                  </div>
                  <div className="taquilla-pagacon">
                    <input
                      ref={refMontoPagaCon}
                      id="monto-paga-con"
                      type="number"
                      min="0"
                      step="0.50"
                      inputMode="decimal"
                      autoComplete="off"
                      value={montoPagaConTexto}
                      onChange={(e) => setMontoPagaConTexto(e.target.value)}
                      placeholder="Monto"
                      className="taquilla-input taquilla-num"
                    />
                    <button
                      type="button"
                      onClick={() => setMontoPagaConTexto(totalACobrar.toFixed(2))}
                      className="taquilla-btn-rapido"
                    >
                      Exacto
                    </button>
                    {BILLETES_RAPIDOS.map((billete) => (
                      <button
                        key={billete}
                        type="button"
                        onClick={() => setMontoPagaConTexto(String(billete))}
                        className="taquilla-btn-rapido"
                      >
                        {billete}
                      </button>
                    ))}
                  </div>
                </div>
              ) : (
                <div>
                  <label htmlFor="numero-comprobante" className="taquilla-etiqueta">
                    N.º de comprobante / operación
                  </label>
                  <input
                    id="numero-comprobante"
                    type="text"
                    value={comprobante}
                    onChange={(e) => setComprobante(e.target.value)}
                    placeholder="ej. OP-458129"
                    autoComplete="off"
                    className="taquilla-input"
                  />
                </div>
              )}
            </div>

            {/* e. Pie */}
            <div className="taquilla-pie">
              <div className="taquilla-total">
                <span className="taquilla-total-etiqueta">Total a cobrar</span>
                <span className="taquilla-total-valor">{formatearSoles(totalACobrar)}</span>
              </div>

              <div className="taquilla-pie-espacio" />

              <button
                type="submit"
                disabled={guardandoVenta}
                aria-busy={guardandoVenta}
                className="taquilla-btn-primario"
              >
                {guardandoVenta
                  ? "Emitiendo..."
                  : `Emitir ${cantidadAdultos === 1 ? "boleto" : `${cantidadAdultos} boletos`}`}
              </button>
            </div>
          </form>
        </section>

        {/* ---------- Panel derecho: boletos emitidos ---------- */}
        <div
          className={`taquilla-col-historial ${
            tabMovil === "historial" ? "" : "taquilla-oculto-movil"
          }`}
        >
          <section
            id="taquilla-panel-historial"
            aria-label="Boletos emitidos"
            className="taquilla-panel taquilla-panel-historial"
          >
            <div className="taquilla-panel-cabecera is-baseline">
              <h2 className="taquilla-titulo">Boletos emitidos</h2>
              <span className="taquilla-contador" aria-live="polite">
                {contadorCompras}
              </span>
            </div>

            <div className="taquilla-buscador">
              <div className="taquilla-input-wrap">
                <IconoBuscar className="taquilla-buscador-icono" />
                <input
                  ref={refBuscador}
                  type="text"
                  value={terminoBusqueda}
                  onChange={(e) => setTerminoBusqueda(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape") setTerminoBusqueda("");
                  }}
                  placeholder="Buscar"
                  aria-label="Buscar en boletos emitidos"
                  autoComplete="off"
                  autoCorrect="off"
                  autoCapitalize="off"
                  enterKeyHint="search"
                  spellCheck={false}
                  className="taquilla-input taquilla-input-buscar"
                />
                {terminoBusqueda && (
                  <button
                    type="button"
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => {
                      setTerminoBusqueda("");
                      refBuscador.current?.focus();
                    }}
                    aria-label="Limpiar búsqueda"
                    className="taquilla-input-limpiar"
                  >
                    <IconoLimpiar className="taquilla-icono-sm" />
                  </button>
                )}
              </div>
            </div>

            <div className="taquilla-filtros" role="group" aria-label="Filtrar por método de pago">
              {(["Todos", "Efectivo", "Yape", "Plin", "Tarjeta"] as FiltroMetodo[]).map(
                (metodo) => {
                  const activo = filtroMetodo === metodo;
                  return (
                    <button
                      key={metodo}
                      type="button"
                      aria-pressed={activo}
                      onClick={() => setFiltroMetodo(metodo)}
                      className="taquilla-btn-rapido taquilla-filtro"
                    >
                      {metodo}
                    </button>
                  );
                }
              )}
            </div>

            <div className="taquilla-lista-ventas" aria-busy={cargandoPrimeraVez}>
              {cargandoPrimeraVez ? (
                <div role="status">
                  <span className="taquilla-solo-lector">Cargando boletos emitidos…</span>
                  <div className="taquilla-esqueleto-fila" aria-hidden="true" />
                  <div className="taquilla-esqueleto-fila" aria-hidden="true" />
                  <div className="taquilla-esqueleto-fila" aria-hidden="true" />
                </div>
              ) : ventasFiltradas.length > 0 ? (
                ventasFiltradas.map(
                  ({ venta, rango, fechaFormateada, zona, ninos, comprador }) => {
                    const etiquetaTalonario =
                      venta.cantidadBoletos > 1
                        ? `${rango.primero} al ${rango.ultimo}`
                        : rango.primero;

                    const detalle = `${etiquetaTalonario} · ${comprador} · ${fechaFormateada} · Zona ${zona} · ${ninos} niño(s) incluido(s)`;

                    return (
                      <button
                        key={venta.id}
                        type="button"
                        onClick={(e) => {
                          refDisparadorModal.current = e.currentTarget;
                          setCopiadoModal(false);
                          setVentaSeleccionada(venta);
                        }}
                        className="taquilla-fila fila-boleto-animada"
                        aria-haspopup="dialog"
                        aria-label={`Ver compra ${etiquetaTalonario}, ${venta.cantidadBoletos} boletos de adulto y ${ninos} niños incluidos`}
                      >
                        <div className="taquilla-fila-info">
                          <div className="taquilla-fila-linea">
                            <span className="taquilla-fila-nombre">
                              {resaltarCoincidencias(comprador, palabrasBusqueda)}
                            </span>
                            <span
                              className={`taquilla-chip taquilla-badge-metodo ${obtenerClaseBadgeMetodo(
                                venta.metodoPago
                              )}`}
                            >
                              {resaltarCoincidencias(venta.metodoPago, palabrasBusqueda)}
                            </span>
                            <span className="taquilla-chip is-zona">
                              {resaltarCoincidencias(zona, palabrasBusqueda)}
                            </span>
                          </div>
                          <p className="taquilla-fila-meta" title={detalle}>
                            {resaltarCoincidencias(
                              `${etiquetaTalonario} · ${venta.cantidadBoletos} ad.${
                                ninos > 0 ? ` + ${ninos} niñ.` : ""
                              }`,
                              palabrasBusqueda
                            )}
                          </p>
                          <p className="taquilla-fila-meta">
                            {resaltarCoincidencias(fechaFormateada, palabrasBusqueda)}
                          </p>
                        </div>

                        <span className="taquilla-fila-monto">
                          {resaltarCoincidencias(
                            formatearSoles(venta.totalSoles),
                            palabrasBusqueda
                          )}
                        </span>
                      </button>
                    );
                  }
                )
              ) : (
                <div className="taquilla-vacio">
                  <p>
                    {hayFiltroActivo
                      ? `Sin coincidencias${
                          terminoBusqueda.trim() ? ` para «${terminoBusqueda.trim()}»` : ""
                        }${filtroMetodo !== "Todos" ? ` en ${filtroMetodo}` : ""}.`
                      : "No hay ventas registradas en esta jornada todavía."}
                  </p>
                  {hayFiltroActivo && (
                    <button
                      type="button"
                      onClick={() => {
                        setTerminoBusqueda("");
                        setFiltroMetodo("Todos");
                      }}
                      className="taquilla-btn-secundario"
                    >
                      Limpiar filtros
                    </button>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      </div>

      {/* ================= Modal de boleto emitido (portal: evita la contención del contenedor) ================= */}
      {ventaSeleccionada &&
        rangoModal &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="taquilla-modal-capa"
            onClick={() => setVentaSeleccionada(null)}
          >
            <section
              ref={refModal}
              role="dialog"
              aria-modal="true"
              aria-labelledby="titulo-boleto"
              tabIndex={-1}
              className="taquilla-modal"
              onClick={(evento) => evento.stopPropagation()}
              onKeyDown={atraparFocoModal}
            >
              <div className="taquilla-modal-cabecera">
                <h2 id="titulo-boleto" className="taquilla-modal-titulo">
                  Boleto emitido
                </h2>
                <button
                  type="button"
                  onClick={() => setVentaSeleccionada(null)}
                  className="taquilla-modal-cerrar"
                  aria-label="Cerrar boleto"
                >
                  ✕
                </button>
              </div>

              <div className="taquilla-modal-cuerpo">
                <article className="taquilla-boleto">
                  <header className="taquilla-boleto-cabecera">
                    <div className="taquilla-boleto-cabecera-fila">
                      <p className="taquilla-boleto-kicker">Entrada oficial</p>
                      <span
                        className={`taquilla-chip ${obtenerClaseBadgeMetodo(
                          ventaSeleccionada.metodoPago
                        )}`}
                      >
                        {ventaSeleccionada.metodoPago}
                      </span>
                    </div>
                    <h3 className="taquilla-boleto-evento">{eventoActual?.nombre}</h3>
                  </header>

                  <div className="taquilla-boleto-cuerpo">
                    <div className="taquilla-boleto-datos">
                      <div className="taquilla-dato">
                        <p className="taquilla-dato-etiqueta">Zona</p>
                        <p className="taquilla-dato-valor">
                          {ventaSeleccionada.tipoEntrada || "General"}
                        </p>
                      </div>
                      <div className="taquilla-dato">
                        <p className="taquilla-dato-etiqueta">Adultos con boleto</p>
                        <p className="taquilla-dato-valor">
                          {ventaSeleccionada.cantidadBoletos} boleto(s) de adulto
                        </p>
                      </div>
                      <div className="taquilla-dato">
                        <p className="taquilla-dato-etiqueta">Niños incluidos</p>
                        <p className="taquilla-dato-valor">
                          {ventaSeleccionada.cantidadNinos ?? 0} niño(s) (hasta 14 años)
                        </p>
                      </div>
                      <div className="taquilla-dato">
                        <p className="taquilla-dato-etiqueta">Comprador</p>
                        <p className="taquilla-dato-valor">
                          {ventaSeleccionada.nombreComprador?.trim() || "No registrado"}
                        </p>
                      </div>
                      <div className="taquilla-dato is-ancho">
                        <p className="taquilla-dato-etiqueta">Fecha y hora</p>
                        <p className="taquilla-dato-valor">
                          {formatearFechaVenta(ventaSeleccionada.fechaVenta)}
                        </p>
                      </div>
                    </div>

                    <div className="taquilla-boleto-corte">
                      <span aria-hidden="true" className="taquilla-boleto-muesca is-izq" />
                      <span aria-hidden="true" className="taquilla-boleto-muesca is-der" />
                    </div>

                    <div className="taquilla-boleto-pie">
                      <div>
                        <p className="taquilla-dato-etiqueta">
                          {ventaSeleccionada.cantidadBoletos > 1 ? "Talonarios" : "Talonario"}
                        </p>
                        <p className="taquilla-talonario-valor">
                          {rangoModal.primero}
                          {ventaSeleccionada.cantidadBoletos > 1 && ` al ${rangoModal.ultimo}`}
                        </p>
                      </div>
                      <div className="is-derecha">
                        <p className="taquilla-dato-etiqueta">Total</p>
                        <p className="taquilla-boleto-total">
                          {formatearSoles(ventaSeleccionada.totalSoles)}
                        </p>
                      </div>
                    </div>
                  </div>
                </article>
              </div>

              <div className="taquilla-modal-pie">
                <button
                  type="button"
                  onClick={copiarDetalleBoleto}
                  aria-live="polite"
                  className={`taquilla-btn-secundario ${copiadoModal ? "is-ok" : ""}`}
                >
                  {copiadoModal ? (
                    <>
                      <IconoCheck className="taquilla-icono-sm is-ok" />
                      <span>Copiado</span>
                    </>
                  ) : (
                    <>
                      <IconoCopiar className="taquilla-icono-sm" />
                      <span>Copiar detalle</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setVentaSeleccionada(null)}
                  className="taquilla-btn-primario"
                >
                  Cerrar
                </button>
              </div>
            </section>
          </div>,
          document.body
        )}
    </div>
  );
}