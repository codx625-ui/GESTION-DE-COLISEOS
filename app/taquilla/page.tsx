"use client";

import React, { useState, useEffect, useCallback, useRef, useMemo } from "react";
import {
  IconoDolar,
  IconoUsuarios,
  IconoTelefono,
  IconoTarjeta,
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
  icono: React.ComponentType<{ className?: string }>;
  badgeClase: string;
}[] = [
  {
    id: "Efectivo",
    etiqueta: "Efectivo",
    icono: IconoBillete,
    badgeClase: "border-0 bg-[#10261e] text-[#34d399]",
  },
  {
    id: "Yape",
    etiqueta: "Yape",
    icono: IconoTelefono,
    badgeClase: "border-0 bg-[#10261e] text-[#34d399]",
  },
  {
    id: "Plin",
    etiqueta: "Plin",
    icono: IconoTelefono,
    badgeClase: "border-0 bg-[#10261e] text-[#34d399]",
  },
  {
    id: "Tarjeta",
    etiqueta: "Tarjeta",
    icono: IconoTarjeta,
    badgeClase: "border-0 bg-[#10261e] text-[#34d399]",
  },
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
  return (
    METODOS_PAGO.find((m) => m.id === metodo)?.badgeClase ??
    "border-neutral-700 bg-neutral-800 text-neutral-300"
  );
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
        <span
          key={inicio}
          className="taquilla-coincidencia"
          style={{
            backgroundColor: "rgba(245, 158, 11, 0.28)",
            color: "#fde68a",
            borderRadius: "0.25rem",
            padding: "0 1px",
          }}
        >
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

  const etiquetaCampo =
    "mb-1 block text-[11px] font-semibold uppercase tracking-wider text-[#9aa1ae]";

  return (
    <div className="taquilla-pantalla flex w-full min-h-0 flex-col gap-3.5 text-[#f2f3f5]">
        <style>{`
          @keyframes filaBoletoAparece {
            from { opacity: 0; transform: translateY(3px); }
            to { opacity: 1; transform: none; }
          }
          @media (prefers-reduced-motion: reduce) {
            .fila-boleto-animada { animation: none !important; }
          }

          /* 1) Limpieza de superficie de página y barra superior cuando se está en Taquilla */
          body:not([data-tema="claro"]):has(.taquilla-pantalla) {
            background-color: #0d0e11 !important;
            color: #f2f3f5 !important;
            height: auto !important;
            min-height: 100dvh !important;
            overflow-y: auto !important;
          }
          body:not([data-tema="claro"]):has(.taquilla-pantalla) main.aplicacion-principal {
            overflow-x: hidden !important;
            overflow-y: visible !important;
          }
          body:not([data-tema="claro"]):has(.taquilla-pantalla) .marco-pagina {
            background: transparent !important;
            border-color: transparent !important;
            box-shadow: none !important;
            overflow: visible !important;
          }

          /* Barra superior de roles (1: Izquierda pestañas, Derecha Modo editor) */
          body:not([data-tema="claro"]):has(.taquilla-pantalla) .bra-barra {
            border-bottom: 0 !important;
          }
          body:not([data-tema="claro"]):has(.taquilla-pantalla) .bra-barra .bra-btn-rol:not(.bra-btn-rol-activo) {
            background: transparent !important;
            border-color: transparent !important;
            color: #b4bbc8 !important;
          }
          body:not([data-tema="claro"]):has(.taquilla-pantalla) .bra-barra .bra-btn-rol:not(.bra-btn-rol-activo):hover {
            background: rgba(255, 255, 255, 0.04) !important;
            border-color: transparent !important;
            color: #f2f3f5 !important;
          }
          body:not([data-tema="claro"]):has(.taquilla-pantalla) .bra-barra .bra-btn-rol.bra-btn-rol-activo {
            background: #f5b53d !important;
            border-color: transparent !important;
            color: #1a1304 !important;
          }
          body:not([data-tema="claro"]):has(.taquilla-pantalla) .bra-barra .bra-btn-modo {
            background: transparent !important;
            border-color: #3a3f4a !important;
            color: #f2f3f5 !important;
          }
          body:not([data-tema="claro"]):has(.taquilla-pantalla) .bra-barra .bra-btn-modo .bra-modo-punto {
            background: #f5b53d !important;
          }

          /* Foco de teclado: contorno #f5b53d */
          .taquilla-pantalla button:focus-visible,
          .taquilla-pantalla input:focus-visible,
          body:not([data-tema="claro"]):has(.taquilla-pantalla) .bra-barra a:focus-visible,
          body:not([data-tema="claro"]):has(.taquilla-pantalla) .bra-barra button:focus-visible {
            outline: 2px solid #f5b53d !important;
            outline-offset: 2px !important;
          }

          /* Garantiza contraste en hover sobre fondo oscuro */
          .taquilla-btn-metodo:not([aria-pressed="true"]):hover,
          .taquilla-btn-rapido:not([aria-pressed="true"]):hover {
            background-color: #1b1e25 !important;
            color: #f2f3f5 !important;
            border-color: #3a3f4a !important;
          }

          /* Lista de boletos emitidos con scroll interno propio (máx. 4–5 filas a la altura del panel izquierdo) */
          body:has(.taquilla-pantalla) .taquilla-lista-ventas {
            max-height: 17.25rem !important;
            overflow-x: hidden !important;
            overflow-y: auto !important;
            overscroll-behavior: contain !important;
            scrollbar-width: thin !important;
            scrollbar-color: #2b303a transparent !important;
          }
          body:has(.taquilla-pantalla) .taquilla-lista-ventas::-webkit-scrollbar {
            width: 6px;
          }
          body:has(.taquilla-pantalla) .taquilla-lista-ventas::-webkit-scrollbar-track {
            background: transparent;
          }
          body:has(.taquilla-pantalla) .taquilla-lista-ventas::-webkit-scrollbar-thumb {
            background-color: #2b303a;
            border-radius: 9999px;
          }
          body:has(.taquilla-pantalla) .taquilla-lista-ventas::-webkit-scrollbar-thumb:hover {
            background-color: #3a3f4a;
          }
          @media (min-width: 1024px) {
            body:has(.taquilla-pantalla) .taquilla-pantalla {
              height: calc(100dvh - 6.25rem) !important;
              min-height: 36rem !important;
            }
            body:has(.taquilla-pantalla) .taquilla-paneles {
              flex: 1 1 0% !important;
              min-height: 0 !important;
              align-items: stretch !important;
            }
            body:has(.taquilla-pantalla) .taquilla-paneles > section {
              height: 100% !important;
            }
            body:has(.taquilla-pantalla) .taquilla-paneles > div:last-child > section {
              position: absolute !important;
              inset: 0 !important;
            }
            body:has(.taquilla-pantalla) .taquilla-lista-ventas {
              max-height: none !important;
            }
          }
        `}</style>

        {/* ================= 2) Franja de indicadores (UNA sola caja con 4 celdas) ================= */}
        <section
          aria-label="Indicadores"
          className="taquilla-resumen grid shrink-0 grid-cols-2 rounded-2xl border border-[#262a33] bg-[#15171c] lg:grid-cols-4"
        >
          <div className="flex items-center gap-3 px-4 py-2.5">
            <IconoDolar className="h-4 w-4 shrink-0 text-[#34d399]" />
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase text-[#9aa1ae]">
                Recaudación Total
              </p>
              <p className="whitespace-nowrap text-xl font-black tabular-nums text-[#34d399] sm:text-2xl">
                {formatearSoles(resumen?.totalRecaudadoSoles || 0)}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 border-l border-[#262a33] px-4 py-2.5">
            <IconoUsuarios className="h-4 w-4 shrink-0 text-[#60a5fa]" />
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase text-[#9aa1ae]">
                Aforo Ingresado
              </p>
              <p className="whitespace-nowrap text-xl font-black tabular-nums text-[#f2f3f5] sm:text-2xl">
                {resumen?.totalBoletosVendidos || 0}{" "}
                <span className="text-xs font-normal text-[#9aa1ae]">
                  espectadores
                </span>
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 border-t border-[#262a33] px-4 py-2.5 lg:border-l lg:border-t-0">
            <IconoTelefono className="h-4 w-4 shrink-0 text-[#f5b53d]" />
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase text-[#9aa1ae]">
                Billeteras Digitales
              </p>
              <p className="whitespace-nowrap text-xl font-black tabular-nums text-[#f5b53d] sm:text-2xl">
                {formatearSoles(
                  (resumen?.recaudacionPorMetodo?.["Yape"] || 0) +
                    (resumen?.recaudacionPorMetodo?.["Plin"] || 0)
                )}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-3 border-l border-t border-[#262a33] px-4 py-2.5 lg:border-t-0">
            <IconoBillete className="h-4 w-4 shrink-0 text-[#c4a1ff]" />
            <div className="min-w-0">
              <p className="text-[10px] font-medium uppercase text-[#9aa1ae]">
                Efectivo en Caja
              </p>
              <p className="whitespace-nowrap text-xl font-black tabular-nums text-[#f2f3f5] sm:text-2xl">
                {formatearSoles(resumen?.recaudacionPorMetodo?.["Efectivo"] || 0)}
              </p>
            </div>
          </div>
        </section>

        {/* ================= Pestañas en móvil ================= */}
        <div
          role="tablist"
          aria-label="Vistas de taquilla"
          className="flex rounded-xl border border-[#262a33] bg-[#15171c] p-1 lg:hidden"
        >
          <button
            type="button"
            role="tab"
            aria-selected={tabMovil === "venta"}
            onClick={() => setTabMovil("venta")}
            className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
              tabMovil === "venta"
                ? "bg-[#f5b53d] text-[#1a1304]"
                : "text-[#9aa1ae] hover:text-[#f2f3f5]"
            }`}
          >
            Venta de boletos
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tabMovil === "historial"}
            onClick={() => setTabMovil("historial")}
            className={`flex-1 rounded-lg py-2 text-xs font-bold transition ${
              tabMovil === "historial"
                ? "bg-[#f5b53d] text-[#1a1304]"
                : "text-[#9aa1ae] hover:text-[#f2f3f5]"
            }`}
          >
            Historial ({ventasRegistradas.length})
          </button>
        </div>

        {/* ================= 3) Dos paneles lado a lado (izquierdo más ancho) ================= */}
        <div className="taquilla-paneles grid min-h-0 grid-cols-1 gap-3 lg:grid-cols-12">
          {/* ---------- Panel Izquierdo: Emisión Rápida (una sola superficie) ---------- */}
          <section
            aria-label="Emisión rápida de boletos"
            className={`flex flex-col rounded-2xl border border-[#262a33] bg-[#15171c] p-3.5 lg:col-span-7 ${
              tabMovil === "venta" ? "flex" : "hidden lg:flex"
            }`}
          >
            <div className="flex items-center justify-between">
              <h2 className="text-base font-bold text-[#f2f3f5]">
                Emisión rápida de boletos
              </h2>
            </div>

            <form
              onSubmit={registrarVenta}
              className="mt-2.5 flex flex-1 flex-col justify-between gap-3"
              noValidate
            >
              {/* a. Tipo de boleto */}
              <div>
                <p className={etiquetaCampo}>Tipo de boleto</p>
                <div className="grid grid-cols-3 gap-2">
                  {zonasDisponibles.map((zona) => {
                    const activo = zonaSeleccionada === zona.id;
                    return (
                      <button
                        key={zona.id}
                        type="button"
                        aria-pressed={activo}
                        onClick={() => setZonaSeleccionada(zona.id)}
                        className={`taquilla-opcion-boleto flex flex-col items-center justify-center rounded-xl border p-2 text-center transition ${
                          activo
                            ? "border-[#f5b53d] bg-[#2a2112] text-[#f2f3f5]"
                            : "border-[#2b303a] bg-[#1b1e25] text-[#f2f3f5] hover:border-[#3a3f4a]"
                        }`}
                      >
                        <span className="text-xs font-bold text-[#f2f3f5]">
                          {zona.etiqueta}
                        </span>
                        <span className="text-[11px] font-black tabular-nums text-[#f5b53d]">
                          {formatearSoles(zona.precio)}
                        </span>
                        {!zona.disponible && zona.id !== "General" && (
                          <span className="text-[9px] text-[#9aa1ae]">Tarifa base</span>
                        )}
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* b. Cantidades en dos columnas SIN cajas (solo texto y controles) */}
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {/* Adultos */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className={etiquetaCampo}>Adultos · boleto individual</p>
                      <p className="text-[11px] font-bold tabular-nums text-[#f5b53d]">
                        {formatearSoles(precioAdulto)} c/u
                      </p>
                    </div>
                    <div className="flex h-8 shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={cantidadAdultos <= 1}
                        onClick={() => actualizarAdultos(cantidadAdultos - 1)}
                        className="taquilla-boton-cantidad flex h-full items-center justify-center rounded-lg border border-[#3a3f4a] bg-transparent px-2 text-[#f2f3f5] transition hover:bg-[#1b1e25] disabled:cursor-not-allowed disabled:opacity-35"
                        aria-label="Quitar un adulto"
                      >
                        <IconoMenos className="h-4 w-4" />
                      </button>
                      <span className="w-8 text-center text-lg font-extrabold tabular-nums text-[#f2f3f5]">
                        {cantidadAdultos}
                      </span>
                      <button
                        type="button"
                        onClick={() => actualizarAdultos(cantidadAdultos + 1)}
                        className="taquilla-boton-cantidad flex h-full items-center justify-center rounded-lg border border-[#3a3f4a] bg-transparent px-2 text-[#f2f3f5] transition hover:bg-[#1b1e25]"
                        aria-label="Agregar un adulto"
                      >
                        <IconoMas className="h-4 w-4" />
                      </button>
                    </div>
                  </div>

                  {/* Opciones rápidas directas (fijan el valor exacto) */}
                  <div className="mt-1.5 flex flex-wrap items-center gap-1">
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
                          className={`taquilla-btn-rapido h-6 min-w-7 rounded-lg border px-2 text-[11px] font-bold tabular-nums transition ${
                            seleccionado
                              ? "border-[#f5b53d] bg-[#f5b53d] text-[#1a1304]"
                              : "border-[#2b303a] bg-transparent text-[#d6dae2]"
                          }`}
                        >
                          {numero}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* Niños */}
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div className="min-w-0">
                      <p className={etiquetaCampo}>Niños · hasta 14 años</p>
                      <p className="text-[11px] font-bold tabular-nums text-[#60a5fa]">
                        {precioNino > 0 ? `${formatearSoles(precioNino)} c/u` : "Ingreso libre"}
                      </p>
                    </div>
                    <div className="flex h-8 shrink-0 items-center gap-1">
                      <button
                        type="button"
                        disabled={cantidadNinos <= 0}
                        onClick={() => actualizarNinos(cantidadNinos - 1)}
                        className="taquilla-boton-cantidad flex h-full items-center justify-center rounded-lg border border-[#3a3f4a] bg-transparent px-2 text-[#f2f3f5] transition hover:bg-[#1b1e25] disabled:cursor-not-allowed disabled:opacity-35"
                        aria-label="Quitar un niño"
                      >
                        <IconoMenos className="h-4 w-4" />
                      </button>
                      <span className="w-8 text-center text-lg font-extrabold tabular-nums text-[#f2f3f5]">
                        {cantidadNinos}
                      </span>
                      <button
                        type="button"
                        disabled={cantidadNinos >= cantidadAdultos}
                        onClick={() => actualizarNinos(cantidadNinos + 1)}
                        className="taquilla-boton-cantidad flex h-full items-center justify-center rounded-lg border border-[#3a3f4a] bg-transparent px-2 text-[#f2f3f5] transition hover:bg-[#1b1e25] disabled:cursor-not-allowed disabled:opacity-35"
                        aria-label="Agregar un niño"
                      >
                        <IconoMas className="h-4 w-4" />
                      </button>
                    </div>
                  </div>
                  <p className="mt-1.5 text-[10px] leading-tight text-[#9aa1ae]">
                    Sin boleto individual; máx. {cantidadAdultos} (1 por adulto).
                  </p>
                </div>
              </div>

              {/* c. Nombre del adulto comprador */}
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label
                    htmlFor="nombre-comprador"
                    className="block text-[11px] font-semibold uppercase tracking-wider text-[#9aa1ae]"
                  >
                    Nombre del adulto comprador
                  </label>
                  <span className="text-[10px] font-medium text-[#9aa1ae]">
                    Obligatorio
                  </span>
                </div>
                <div className="relative">
                  <input
                    ref={refNombre}
                    id="nombre-comprador"
                    type="text"
                    value={nombreComprador}
                    onChange={(e) => setNombreComprador(e.target.value)}
                    placeholder="Ej. Juan Pérez"
                    maxLength={500}
                    autoComplete="off"
                    title={nombreComprador}
                    className="block h-8 w-full rounded-xl border border-[#2b303a] bg-[#0f1115] px-3 pr-8 text-sm text-[#f2f3f5] placeholder:text-[#8b93a1] focus:border-[#f5b53d] focus:outline-none"
                  />
                  {nombreComprador && (
                    <button
                      type="button"
                      onClick={() => {
                        setNombreComprador("");
                        refNombre.current?.focus();
                      }}
                      aria-label="Limpiar nombre"
                      className="absolute right-2 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-[#9aa1ae] transition hover:bg-[#1b1e25] hover:text-[#f2f3f5]"
                    >
                      <IconoLimpiar className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* d. Dos columnas: Método de pago (sin caja contenedora) y Paga con / Comprobante */}
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label id="etiqueta-metodo-pago" className={etiquetaCampo}>
                    Método de pago
                  </label>
                  <div
                    role="group"
                    aria-labelledby="etiqueta-metodo-pago"
                    className="grid grid-cols-4 gap-1"
                  >
                    {METODOS_PAGO.map((metodo) => {
                      const activo = metodoPago === metodo.id;
                      return (
                        <button
                          key={metodo.id}
                          type="button"
                          aria-pressed={activo}
                          onClick={() => cambiarMetodoPago(metodo.id)}
                          className={`taquilla-btn-metodo flex h-8 min-w-0 items-center justify-center gap-1 rounded-lg border px-1 text-[11px] font-bold transition ${
                            activo
                              ? "border-[#10b981] bg-[#10261e] text-[#34d399]"
                              : "border-[#2b303a] bg-transparent text-[#d6dae2]"
                          }`}
                        >
                          <span className="truncate">{metodo.etiqueta}</span>
                        </button>
                      );
                    })}
                  </div>
                </div>

                {pagaEnEfectivo ? (
                  <div>
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <label
                        htmlFor="monto-paga-con"
                        className="text-[11px] font-semibold uppercase tracking-wider text-[#9aa1ae]"
                      >
                        Paga con (S/)
                      </label>
                      {montoPagaConNumero !== null && (
                        <span
                          className={`whitespace-nowrap text-[11px] font-black tabular-nums ${
                            faltante > 0 ? "text-red-400" : "text-[#34d399]"
                          }`}
                        >
                          {faltante > 0
                            ? `Falta ${formatearSoles(faltante)}`
                            : `Vuelto ${formatearSoles(vuelto)}`}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-1">
                      <input
                        ref={refMontoPagaCon}
                        id="monto-paga-con"
                        type="number"
                        min="0"
                        step="0.50"
                        inputMode="decimal"
                        value={montoPagaConTexto}
                        onChange={(e) => setMontoPagaConTexto(e.target.value)}
                        placeholder="Monto"
                        className="h-8 min-w-0 flex-1 rounded-xl border border-[#2b303a] bg-[#0f1115] px-2.5 text-sm tabular-nums text-[#f2f3f5] placeholder:text-[#8b93a1] focus:border-[#f5b53d] focus:outline-none [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                      />
                      <button
                        type="button"
                        onClick={() => setMontoPagaConTexto(totalACobrar.toFixed(2))}
                        className="taquilla-btn-rapido h-8 shrink-0 rounded-xl border border-[#2b303a] bg-transparent px-2 text-[10px] font-bold text-[#f2f3f5] transition"
                      >
                        Exacto
                      </button>
                      {BILLETES_RAPIDOS.map((billete) => (
                        <button
                          key={billete}
                          type="button"
                          onClick={() => setMontoPagaConTexto(String(billete))}
                          className="taquilla-btn-rapido h-8 shrink-0 rounded-xl border border-[#2b303a] bg-transparent px-2 text-[11px] font-semibold tabular-nums text-[#f2f3f5] transition"
                        >
                          {billete}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div>
                    <label htmlFor="numero-comprobante" className={etiquetaCampo}>
                      N.º de comprobante / operación
                    </label>
                    <input
                      id="numero-comprobante"
                      type="text"
                      value={comprobante}
                      onChange={(e) => setComprobante(e.target.value)}
                      placeholder="ej. OP-458129"
                      className="h-8 w-full rounded-xl border border-[#2b303a] bg-[#0f1115] px-3 text-sm text-[#f2f3f5] placeholder:text-[#8b93a1] focus:border-[#f5b53d] focus:outline-none"
                    />
                  </div>
                )}
              </div>

              {/* e. Pie, separado por una línea #262a33 arriba */}
              <div className="mt-auto flex flex-col items-stretch gap-3 border-t border-[#262a33] pt-2.5 sm:flex-row sm:items-center">
                <div className="shrink-0">
                  <span className="block text-[11px] font-semibold uppercase tracking-wider text-[#9aa1ae]">
                    Total a cobrar
                  </span>
                  <span className="whitespace-nowrap text-2xl font-black leading-tight tabular-nums text-[#f5b53d]">
                    {formatearSoles(totalACobrar)}
                  </span>
                </div>

                <div className="hidden sm:block sm:flex-1" />

                <button
                  type="submit"
                  disabled={guardandoVenta}
                  className="flex shrink-0 items-center justify-center gap-2 rounded-xl border-0 bg-[#10b981] px-6 py-2 text-sm font-bold text-[#04130d] transition hover:brightness-105 disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {guardandoVenta
                    ? "Emitiendo..."
                    : `Emitir ${cantidadAdultos === 1 ? "boleto" : `${cantidadAdultos} boletos`}`}
                </button>
              </div>
            </form>
          </section>

          {/* ---------- Panel Derecho: Boletos Emitidos (una sola superficie, misma altura que panel izquierdo) ---------- */}
          <div
            className={`relative min-h-0 lg:col-span-5 ${
              tabMovil === "historial" ? "block" : "hidden lg:block"
            }`}
          >
            <section
              aria-label="Boletos emitidos"
              className="flex h-full min-h-0 flex-col rounded-2xl border border-[#262a33] bg-[#15171c] p-3.5 lg:absolute lg:inset-0"
            >
              {/* a. Título a la izquierda y contador de compras a la derecha en #9aa1ae */}
              <div className="flex shrink-0 items-baseline justify-between gap-2.5">
                <h2 className="shrink-0 text-base font-bold text-[#f2f3f5]">
                  Boletos emitidos
                </h2>
                <span className="shrink-0 whitespace-nowrap text-right text-xs tabular-nums text-[#9aa1ae]">
                  {contadorCompras}
                </span>
              </div>

              {/* b. Buscador en su propia fila, ancho completo, con ícono de lupa (fondo #0f1115, borde #2b303a) */}
              <div className="mt-2.5 w-full">
                <div className="group relative flex h-8 w-full items-center">
                  <IconoBuscar className="pointer-events-none absolute left-2.5 h-4 w-4 shrink-0 text-[#9aa1ae]" />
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
                    spellCheck={false}
                    className="h-full w-full rounded-xl border border-[#2b303a] bg-[#0f1115] pl-8 pr-7 text-xs text-[#f2f3f5] placeholder:text-[#8b93a1] focus:border-[#f5b53d] focus:outline-none"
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
                      className="absolute right-1.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-md text-[#9aa1ae] transition hover:bg-[#1b1e25] hover:text-[#f2f3f5]"
                    >
                      <IconoLimpiar className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>

              {/* c. Filtros en forma de píldora */}
              <div className="mt-2.5 flex shrink-0 flex-wrap items-center gap-1.5">
                {(["Todos", "Efectivo", "Yape", "Plin", "Tarjeta"] as FiltroMetodo[]).map(
                  (metodo) => {
                    const activo = filtroMetodo === metodo;
                    return (
                      <button
                        key={metodo}
                        type="button"
                        aria-pressed={activo}
                        onClick={() => setFiltroMetodo(metodo)}
                        className={`taquilla-btn-rapido shrink-0 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold transition ${
                          activo
                            ? "border-[#f5b53d] bg-[#f5b53d] text-[#1a1304]"
                            : "border-[#2b303a] bg-transparent text-[#d6dae2]"
                        }`}
                      >
                        {metodo}
                      </button>
                    );
                  }
                )}
              </div>

              {/* d. Lista SIN tarjetas con borde, en caja de scroll propia a la altura de Emisión rápida */}
              <div className="taquilla-lista-ventas mt-2.5 flex min-h-0 w-full flex-1 flex-col overflow-x-hidden overflow-y-auto overscroll-contain pr-1">
                {ventasFiltradas.length > 0 ? (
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
                          onClick={() => {
                            setCopiadoModal(false);
                            setVentaSeleccionada(venta);
                          }}
                          className="fila-boleto-animada flex w-full items-center justify-between gap-3 border-t border-[#262a33] bg-transparent py-2.5 text-left text-xs transition hover:bg-[#1b1e25]/40"
                          style={{ animation: "filaBoletoAparece 160ms ease-out" }}
                          aria-label={`Ver compra ${etiquetaTalonario}, ${venta.cantidadBoletos} boletos de adulto y ${ninos} niños incluidos`}
                        >
                          <div className="min-w-0 flex-1 space-y-0.5">
                            {/* Línea 1: nombre en negrita + etiqueta método (sin borde) + etiqueta tipo (sin borde) */}
                            <div className="flex flex-wrap items-center gap-1.5">
                              <span className="truncate font-bold text-[#f2f3f5]">
                                {resaltarCoincidencias(comprador, palabrasBusqueda)}
                              </span>
                              <span
                                className={`taquilla-badge-metodo shrink-0 rounded border-0 px-1.5 py-0.5 text-[10px] font-semibold ${obtenerClaseBadgeMetodo(
                                  venta.metodoPago
                                )}`}
                              >
                                {resaltarCoincidencias(venta.metodoPago, palabrasBusqueda)}
                              </span>
                              <span className="shrink-0 rounded border-0 bg-[#2a2112] px-1.5 py-0.5 text-[10px] font-semibold text-[#f5b53d]">
                                {resaltarCoincidencias(zona, palabrasBusqueda)}
                              </span>
                            </div>
                            {/* Línea 2: código · detalle en #9aa1ae */}
                            <p className="truncate text-[11px] text-[#9aa1ae]" title={detalle}>
                              {resaltarCoincidencias(
                                `${etiquetaTalonario} · ${venta.cantidadBoletos} ad.${
                                  ninos > 0 ? ` + ${ninos} niñ.` : ""
                                }`,
                                palabrasBusqueda
                              )}
                            </p>
                            {/* Línea 3: fecha y hora en #9aa1ae */}
                            <p className="truncate text-[11px] text-[#9aa1ae]">
                              {resaltarCoincidencias(fechaFormateada, palabrasBusqueda)}
                            </p>
                          </div>

                          <span className="shrink-0 whitespace-nowrap text-sm font-black tabular-nums text-[#34d399]">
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
                  <div className="flex min-h-[8rem] flex-col items-center justify-center border-t border-[#262a33] py-6 text-center">
                    <p className="text-xs text-[#9aa1ae]">
                      {hayFiltroActivo
                        ? `Sin coincidencias${
                            terminoBusqueda.trim()
                              ? ` para «${terminoBusqueda.trim()}»`
                              : ""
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
                        className="mt-2.5 rounded-lg border border-[#2b303a] bg-transparent px-3 py-1 text-[11px] font-semibold text-[#d6dae2] transition hover:bg-[#1b1e25] hover:text-[#f2f3f5]"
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

        {/* ================= Modal de Boleto Emitido ================= */}
        {ventaSeleccionada && rangoModal && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-black/75 p-3 backdrop-blur-xs"
            onClick={() => setVentaSeleccionada(null)}
          >
            <section
              role="dialog"
              aria-modal="true"
              aria-labelledby="titulo-boleto"
              className="my-auto flex max-h-[calc(100dvh-1.5rem)] w-full max-w-[486px] flex-col overflow-hidden rounded-2xl border border-slate-400/20 bg-[#141923] shadow-2xl"
              onClick={(evento) => evento.stopPropagation()}
            >
              <div className="flex shrink-0 items-center justify-between border-b border-white/10 px-5 py-4">
                <h2
                  id="titulo-boleto"
                  className="font-mono text-lg font-bold text-neutral-100"
                >
                  Boleto emitido
                </h2>
                <button
                  type="button"
                  onClick={() => setVentaSeleccionada(null)}
                  className="cursor-pointer rounded-lg px-2.5 py-1 text-neutral-400 transition hover:bg-neutral-800 hover:text-white"
                  aria-label="Cerrar boleto"
                >
                  ✕
                </button>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto p-5">

              <article className="overflow-hidden rounded-2xl border border-neutral-800 bg-neutral-900 font-mono">
                <header className="border-b border-neutral-800 border-l-4 border-l-amber-400 px-5 py-4">
                  <div className="flex items-center justify-between gap-2">
                    <p className="text-xs font-bold uppercase tracking-wider text-amber-400">
                      Entrada oficial
                    </p>
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-bold ${obtenerClaseBadgeMetodo(
                        ventaSeleccionada.metodoPago
                      )}`}
                    >
                      {ventaSeleccionada.metodoPago}
                    </span>
                  </div>
                  <h3 className="mt-1.5 text-lg font-black leading-snug text-neutral-100">
                    {eventoActual?.nombre}
                  </h3>
                </header>

                <div className="relative px-5 py-5">
                  <div className="grid grid-cols-2 gap-x-4 gap-y-3 text-xs">
                    <div className="min-w-0">
                      <p className="text-neutral-400">Zona</p>
                      <p className="mt-0.5 break-words font-bold text-neutral-100">
                        {ventaSeleccionada.tipoEntrada || "General"}
                      </p>
                    </div>
                    <div>
                      <p className="text-neutral-400">Adultos con boleto</p>
                      <p className="mt-0.5 font-bold text-neutral-100">
                        {ventaSeleccionada.cantidadBoletos} boleto(s) de adulto
                      </p>
                    </div>
                    <div>
                      <p className="text-neutral-400">Niños incluidos</p>
                      <p className="mt-0.5 font-bold text-neutral-100">
                        {ventaSeleccionada.cantidadNinos ?? 0} niño(s) (hasta 14 años)
                      </p>
                    </div>
                    <div className="min-w-0">
                      <p className="text-neutral-400">Comprador</p>
                      <p className="mt-0.5 break-words font-bold text-neutral-100">
                        {ventaSeleccionada.nombreComprador?.trim() || "No registrado"}
                      </p>
                    </div>
                    <div className="col-span-2">
                      <p className="text-neutral-400">Fecha y hora</p>
                      <p className="mt-0.5 font-bold leading-snug text-neutral-100">
                        {formatearFechaVenta(ventaSeleccionada.fechaVenta)}
                      </p>
                    </div>
                  </div>

                  <div className="relative my-5 border-t border-dashed border-neutral-700">
                    <span
                      aria-hidden="true"
                      className="absolute -left-5 -top-2 h-4 w-2 rounded-r-full border border-l-0 border-neutral-700 bg-neutral-950"
                    />
                    <span
                      aria-hidden="true"
                      className="absolute -right-5 -top-2 h-4 w-2 rounded-l-full border border-r-0 border-neutral-700 bg-neutral-950"
                    />
                  </div>

                  <div className="flex items-end justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs text-neutral-400">
                        {ventaSeleccionada.cantidadBoletos > 1
                          ? "Talonarios"
                          : "Talonario"}
                      </p>
                      <p className="mt-0.5 break-words text-base font-black tracking-wider text-amber-400">
                        {rangoModal.primero}
                        {ventaSeleccionada.cantidadBoletos > 1 &&
                          ` al ${rangoModal.ultimo}`}
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <p className="text-xs text-neutral-400">Total</p>
                      <p className="mt-0.5 text-2xl font-black tabular-nums text-emerald-400">
                        {formatearSoles(ventaSeleccionada.totalSoles)}
                      </p>
                    </div>
                  </div>
                </div>
              </article>
              </div>

              <div className="flex shrink-0 items-center justify-end gap-2 border-t border-white/10 px-5 py-3.5">
                <button
                  type="button"
                  onClick={copiarDetalleBoleto}
                  className="flex h-9 cursor-pointer items-center gap-1.5 rounded-xl border border-neutral-700 bg-neutral-900 px-3.5 text-xs font-bold text-neutral-200 transition hover:bg-neutral-800"
                >
                  {copiadoModal ? (
                    <>
                      <IconoCheck className="h-3.5 w-3.5 text-emerald-400" />
                      <span className="text-emerald-300">Copiado</span>
                    </>
                  ) : (
                    <>
                      <IconoCopiar className="h-3.5 w-3.5" />
                      <span>Copiar detalle</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => setVentaSeleccionada(null)}
                  className="h-9 cursor-pointer rounded-xl bg-amber-500 px-4 text-xs font-black text-neutral-950 transition hover:bg-amber-400"
                >
                  Cerrar
                </button>
              </div>
            </section>
          </div>
        )}
      </div>
  );
}