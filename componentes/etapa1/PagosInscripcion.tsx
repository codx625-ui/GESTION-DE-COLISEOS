"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  GalloCombate,
  Galpon,
  MetodoPagoInscripcion,
  PagoInscripcion,
  PeticionPagoInicialInscripcion,
  PeticionRegistrarPagoInscripcion,
} from "@/types/gallera";
import {
  IconoBilletera,
  IconoCandado,
  IconoMas,
  IconoMenos,
  IconoTicket,
  IconoUsuarios,
} from "../comunes/Iconos";
import {
  BorradorDuenio,
  BorradorPrimerGallo,
  MAXIMO_GALLOS_POR_PERSONA,
  METODOS_PAGO_INSCRIPCION,
  contarGallosPagadosDePersonaPorDni,
  extraerTerminos,
  formatearFechaPagoInscripcion,
  formatearSolesInscripcion,
  generarAvatar,
  normalizarTexto,
  obtenerResumenPagosGalpon,
  resaltarCoincidencia,
} from "./utilidadesInscripcion";

type FiltroMetodoPago = "Todos" | MetodoPagoInscripcion;

const BILLETES_RAPIDOS = [100, 200, 500] as const;
const OPCIONES_RAPIDAS_GALLOS = [1, 2, 4] as const;

function crearClaveIdempotenciaLocal(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `ins-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

interface PropiedadesPagosInscripcion {
  eventoId: number;
  tarifaInscripcionSoles: number;
  galpones: Galpon[];
  gallos: GalloCombate[];
  pagos: PagoInscripcion[];
  totalRecaudadoSoles: number;
  borradorDuenio: BorradorDuenio | null;
  borradorPrimerGallo: BorradorPrimerGallo | null;
  borradorGalloAdicional: BorradorPrimerGallo | null;
  galponPreseleccionadaId: number | null;
  alSeleccionarGalpon: (galponId: number | null) => void;
  alVolverAPesaje: () => void;
  alCancelarRegistroNuevo: () => void;
  alFinalizarInscripcionConPago: (
    pagoInicial: PeticionPagoInicialInscripcion
  ) => Promise<void>;
  alRegistrarPagoExistente: (
    datos: PeticionRegistrarPagoInscripcion
  ) => Promise<PagoInscripcion | undefined>;
  alAbrirTicketPago: (pago: PagoInscripcion) => void;
  alNotificarMensaje?: (tipo: "ok" | "error", texto: string | null) => void;
}

const IconoLupa = ({ className = "" }: { className?: string }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="none"
    stroke="currentColor"
    strokeWidth={2}
    strokeLinecap="round"
    strokeLinejoin="round"
    className={className}
  >
    <circle cx="11" cy="11" r="7" />
    <path d="m20 20-3.5-3.5" />
  </svg>
);

export function PagosInscripcion({
  eventoId,
  tarifaInscripcionSoles,
  galpones,
  gallos,
  pagos,
  totalRecaudadoSoles,
  borradorDuenio,
  borradorPrimerGallo,
  borradorGalloAdicional,
  galponPreseleccionadaId,
  alSeleccionarGalpon,
  alVolverAPesaje,
  alCancelarRegistroNuevo,
  alFinalizarInscripcionConPago,
  alRegistrarPagoExistente,
  alAbrirTicketPago,
  alNotificarMensaje,
}: PropiedadesPagosInscripcion) {
  const esCierreNuevoDuenio =
    borradorDuenio !== null && borradorPrimerGallo !== null;
  const faltaPesajeNuevoDuenio =
    borradorDuenio !== null && borradorPrimerGallo === null;

  const [cantidadGallos, setCantidadGallos] = useState<number>(() => {
    if (esCierreNuevoDuenio || galponPreseleccionadaId === null) return 1;
    const pre = galpones.find((g) => g.id === galponPreseleccionadaId);
    if (!pre) return 1;
    const res = obtenerResumenPagosGalpon(pre, galpones, gallos, pagos);
    const cantidadObjetivo =
      res.pendientesPago + (borradorGalloAdicional ? 1 : 0);
    if (cantidadObjetivo > 0 && res.cupoRestantePago > 0) {
      return Math.min(cantidadObjetivo, res.cupoRestantePago);
    }
    return 1;
  });
  const [metodoPago, setMetodoPago] =
    useState<MetodoPagoInscripcion>("Efectivo");
  const [montoPagaConTexto, setMontoPagaConTexto] = useState("");
  const [numeroComprobante, setNumeroComprobante] = useState("");
  const [guardando, setGuardando] = useState(false);
  const claveIdempotenciaPendiente = useRef<string | null>(null);

  // Selector de dueño existente
  const [busquedaDuenio, setBusquedaDuenio] = useState("");
  const [selectorAbierto, setSelectorAbierto] = useState(false);
  const contenedorSelectorRef = useRef<HTMLDivElement>(null);
  const refMontoPagaCon = useRef<HTMLInputElement>(null);

  // Buscador y filtro del historial de pagos
  const [busquedaPagos, setBusquedaPagos] = useState("");
  const [filtroMetodo, setFiltroMetodo] = useState<FiltroMetodoPago>("Todos");
  const refBuscadorPagos = useRef<HTMLInputElement>(null);

  const tarifaSegura = Number.isFinite(tarifaInscripcionSoles)
    ? Math.max(0, tarifaInscripcionSoles)
    : 0;

  // Cerrar desplegable de selector de dueños con clic fuera o Escape
  useEffect(() => {
    if (!selectorAbierto) return;
    const alClicFuera = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !contenedorSelectorRef.current?.contains(event.target)
      ) {
        setSelectorAbierto(false);
      }
    };
    const alEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") setSelectorAbierto(false);
    };
    document.addEventListener("pointerdown", alClicFuera);
    document.addEventListener("keydown", alEscape);
    return () => {
      document.removeEventListener("pointerdown", alClicFuera);
      document.removeEventListener("keydown", alEscape);
    };
  }, [selectorAbierto]);

  // Atajo Ctrl+K para buscar en historial de cobros
  useEffect(() => {
    const alPresionarTecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        refBuscadorPagos.current?.focus();
      }
    };
    document.addEventListener("keydown", alPresionarTecla);
    return () => document.removeEventListener("keydown", alPresionarTecla);
  }, []);

  const galponSeleccionada = useMemo(() => {
    if (esCierreNuevoDuenio || galponPreseleccionadaId === null) {
      return undefined;
    }
    return galpones.find((g) => g.id === galponPreseleccionadaId);
  }, [esCierreNuevoDuenio, galponPreseleccionadaId, galpones]);

  const resumenGalponSeleccionada = useMemo(() => {
    if (!galponSeleccionada) return null;
    return obtenerResumenPagosGalpon(
      galponSeleccionada,
      galpones,
      gallos,
      pagos
    );
  }, [galponSeleccionada, galpones, gallos, pagos]);

  const cupoRestanteNuevoDuenio = useMemo(() => {
    if (!borradorDuenio) return MAXIMO_GALLOS_POR_PERSONA;
    const pagadosPersona = contarGallosPagadosDePersonaPorDni(
      borradorDuenio.documentoIdentidad,
      galpones,
      pagos
    );
    return Math.max(0, MAXIMO_GALLOS_POR_PERSONA - pagadosPersona);
  }, [borradorDuenio, galpones, pagos]);

  const maximoGallosCobrables = esCierreNuevoDuenio
    ? 1
    : Math.max(
        1,
        Math.min(
          resumenGalponSeleccionada?.cupoRestantePago ?? MAXIMO_GALLOS_POR_PERSONA,
          (resumenGalponSeleccionada?.pendientesPago ?? 0) +
            (borradorGalloAdicional ? 1 : 0)
        )
      );

  const cantidadEfectiva = Math.max(
    1,
    Math.min(maximoGallosCobrables, cantidadGallos)
  );

  // Sincroniza cantidad sugerida cuando cambia el dueño seleccionado o se entra al Paso 3
  const sugerirCantidadParaGalpon = (galpon: Galpon | undefined) => {
    if (!galpon) {
      setCantidadGallos(1);
      return;
    }
    const res = obtenerResumenPagosGalpon(galpon, galpones, gallos, pagos);
    const cantidadObjetivo =
      res.pendientesPago + (borradorGalloAdicional ? 1 : 0);
    if (cantidadObjetivo > 0 && res.cupoRestantePago > 0) {
      setCantidadGallos(Math.min(cantidadObjetivo, res.cupoRestantePago));
    } else {
      setCantidadGallos(1);
    }
  };

  const totalACobrar = Number((cantidadEfectiva * tarifaSegura).toFixed(2));
  const pagaEnEfectivo = metodoPago === "Efectivo";

  const montoPagaConNumero = useMemo(() => {
    if (!montoPagaConTexto.trim()) return null;
    const valor = Number(montoPagaConTexto);
    return Number.isFinite(valor) && valor >= 0 ? valor : null;
  }, [montoPagaConTexto]);

  const vuelto =
    montoPagaConNumero !== null && montoPagaConNumero >= totalACobrar
      ? montoPagaConNumero - totalACobrar
      : 0;
  const faltante =
    montoPagaConNumero !== null && montoPagaConNumero < totalACobrar
      ? totalACobrar - montoPagaConNumero
      : 0;

  const formularioBloqueado = esCierreNuevoDuenio
    ? cupoRestanteNuevoDuenio <= 0
    : !galponSeleccionada ||
      Boolean(galponSeleccionada.suspendida) ||
      (resumenGalponSeleccionada?.cupoRestantePago ?? 0) <= 0 ||
      (!borradorGalloAdicional &&
        (resumenGalponSeleccionada?.pendientesPago ?? 0) <= 0);
  const cantidadBloqueada =
    esCierreNuevoDuenio || Boolean(galponSeleccionada);

  const terminosSelector = useMemo(
    () => extraerTerminos(busquedaDuenio.trim()),
    [busquedaDuenio]
  );

  const galponesFiltradosSelector = useMemo(() => {
    if (terminosSelector.length === 0) return galpones;
    return galpones.filter((g) => {
      const texto = normalizarTexto(
        [
          g.nombreDuenio,
          g.nombreGalpon,
          g.documentoIdentidad ?? "",
          g.telefono ?? "",
          g.ciudad ?? "",
        ].join(" ")
      );
      return terminosSelector.every((t) => texto.includes(t));
    });
  }, [galpones, terminosSelector]);

  const consultaPagosLimpia = busquedaPagos.trim();
  const terminosPagos = useMemo(
    () => extraerTerminos(consultaPagosLimpia),
    [consultaPagosLimpia]
  );

  const pagosFiltrados = useMemo(() => {
    return pagos.filter((pago) => {
      if (filtroMetodo !== "Todos" && pago.metodoPago !== filtroMetodo) {
        return false;
      }
      if (terminosPagos.length === 0) return true;
      const texto = normalizarTexto(
        [
          pago.codigoTicket,
          pago.nombreGalpon,
          pago.nombreDuenio,
          pago.documentoIdentidad ?? "",
          pago.telefono ?? "",
          pago.metodoPago,
          pago.numeroComprobante ?? "",
          pago.totalSoles.toFixed(2),
          pago.anillosGallos.join(" "),
          formatearFechaPagoInscripcion(pago.fechaPago),
        ].join(" ")
      );
      return terminosPagos.every((t) => texto.includes(t));
    });
  }, [pagos, filtroMetodo, terminosPagos]);

  const hayFiltroPagos =
    terminosPagos.length > 0 || filtroMetodo !== "Todos";

  const seleccionarGalponDesdeBuscador = (galpon: Galpon | null) => {
    alSeleccionarGalpon(galpon?.id ?? null);
    sugerirCantidadParaGalpon(galpon ?? undefined);
    setSelectorAbierto(false);
    setBusquedaDuenio("");
    setMontoPagaConTexto("");
    setNumeroComprobante("");
  };

  const cambiarMetodoPago = (nuevoMetodo: MetodoPagoInscripcion) => {
    setMetodoPago(nuevoMetodo);
    if (nuevoMetodo === "Efectivo") {
      setNumeroComprobante("");
    } else {
      setMontoPagaConTexto("");
    }
  };

  const manejarCobro = async (e: React.FormEvent) => {
    e.preventDefault();
    if (guardando) return;

    if (pagaEnEfectivo && montoPagaConNumero !== null && faltante > 0) {
      refMontoPagaCon.current?.focus();
      alNotificarMensaje?.(
        "error",
        `El monto entregado es insuficiente. Faltan ${formatearSolesInscripcion(
          faltante
        )}.`
      );
      return;
    }

    if (esCierreNuevoDuenio) {
      if (cupoRestanteNuevoDuenio <= 0) {
        alNotificarMensaje?.(
          "error",
          `Este dueño ya alcanzó el máximo de ${MAXIMO_GALLOS_POR_PERSONA} gallos pagados.`
        );
        return;
      }

      setGuardando(true);
      try {
        await alFinalizarInscripcionConPago({
          cantidadGallos: cantidadEfectiva,
          metodoPago,
          numeroComprobante: !pagaEnEfectivo
            ? numeroComprobante.trim() || undefined
            : undefined,
          claveIdempotencia:
            claveIdempotenciaPendiente.current ??
            (claveIdempotenciaPendiente.current = crearClaveIdempotenciaLocal()),
        });
        claveIdempotenciaPendiente.current = null;
        setCantidadGallos(1);
        setMontoPagaConTexto("");
        setNumeroComprobante("");
      } catch (err: unknown) {
        alNotificarMensaje?.(
          "error",
          err instanceof Error
            ? err.message
            : "No se pudo completar el pago e inscripción."
        );
      } finally {
        setGuardando(false);
      }
      return;
    }

    if (!galponSeleccionada || !resumenGalponSeleccionada) {
      alNotificarMensaje?.(
        "error",
        "Seleccione un dueño registrado para cobrar su inscripción."
      );
      return;
    }

    if (galponSeleccionada.suspendida) {
      alNotificarMensaje?.(
        "error",
        "No se pueden registrar pagos para un galpón suspendido."
      );
      return;
    }

    if (resumenGalponSeleccionada.cupoRestantePago <= 0) {
      alNotificarMensaje?.(
        "error",
        `Este dueño ya completó el pago máximo de ${MAXIMO_GALLOS_POR_PERSONA} gallos.`
      );
      return;
    }

    setGuardando(true);
    try {
      await alRegistrarPagoExistente({
        eventoId,
        galponId: galponSeleccionada.id,
        cantidadGallos: cantidadEfectiva,
        metodoPago,
        numeroComprobante: !pagaEnEfectivo
          ? numeroComprobante.trim() || undefined
          : undefined,
        claveIdempotencia:
          claveIdempotenciaPendiente.current ??
          (claveIdempotenciaPendiente.current = crearClaveIdempotenciaLocal()),
        galloPorRegistrar: borradorGalloAdicional ?? undefined,
      });
      claveIdempotenciaPendiente.current = null;

      if (borradorGalloAdicional) return;

      const resumenVuelto =
        pagaEnEfectivo && montoPagaConNumero !== null && vuelto > 0
          ? ` · Vuelto: ${formatearSolesInscripcion(vuelto)}`
          : "";
      alNotificarMensaje?.(
        "ok",
        `Pago registrado: ${cantidadEfectiva} ${
          cantidadEfectiva === 1 ? "gallo" : "gallos"
        } de "${galponSeleccionada.nombreGalpon}" por ${formatearSolesInscripcion(
          totalACobrar
        )}${resumenVuelto}.`
      );

      setCantidadGallos(1);
      setMontoPagaConTexto("");
      setNumeroComprobante("");
      alSeleccionarGalpon(null);
    } catch (err: unknown) {
      alNotificarMensaje?.(
        "error",
        err instanceof Error
          ? err.message
          : "No se pudo registrar el pago de inscripción."
      );
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="pi-shell">
      <div className="pi-grid">
        {/* ================= Panel Izquierdo: Formulario simple de cobro ================= */}
        <form onSubmit={manejarCobro} className="pi-form" noValidate>
          <div className="pi-form-body">
            {/* 1. Dueño / Jugador */}
            <div>
              <div className="pi-label-row">
                <span className="pi-label pi-label-icon">
                  {esCierreNuevoDuenio ? (
                    <IconoCandado className="pi-icon-xs pi-accent-color" />
                  ) : (
                    <IconoUsuarios className="pi-icon-xs pi-accent-color" />
                  )}
                  Dueño / Jugador
                </span>
                {esCierreNuevoDuenio && (
                  <span className="pi-step-pill">Paso 3 · Cierre de registro</span>
                )}
              </div>

              {esCierreNuevoDuenio && borradorDuenio && borradorPrimerGallo ? (
                <div className="pi-locked-summary">
                  <div className="pi-locked-head">
                    <div className="pi-avatar">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={
                          generarAvatar(borradorDuenio.nombreDuenio)
                        }
                        alt={borradorDuenio.nombreDuenio}
                        onError={(e) => {
                          e.currentTarget.src = generarAvatar(
                            borradorDuenio.nombreDuenio
                          );
                        }}
                      />
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="pi-locked-title">{borradorDuenio.nombreGalpon}</p>
                      <p className="pi-locked-sub">
                        {borradorDuenio.nombreDuenio} · DNI{" "}
                        {borradorDuenio.documentoIdentidad}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={alVolverAPesaje}
                      disabled={guardando}
                      className="pi-btn-mini"
                    >
                      Editar
                    </button>
                  </div>
                  <div className="pi-gallo-chip">
                    <span>1er gallo:</span>
                    <strong className="pi-mono">{borradorPrimerGallo.numeroAnillo}</strong>
                    <span>· {borradorPrimerGallo.pesoGramos.toFixed(1)} g</span>
                    <span>· {borradorPrimerGallo.colorPluma}</span>
                  </div>
                </div>
              ) : (
                <div className="space-y-1.5">
                  {faltaPesajeNuevoDuenio && borradorDuenio && (
                    <div className="pi-pending-draft">
                      <span className="truncate">
                        Falta pesar el 1er gallo de{" "}
                        <strong>{borradorDuenio.nombreGalpon}</strong>.
                      </span>
                      <button
                        type="button"
                        onClick={alVolverAPesaje}
                        className="pi-btn-mini shrink-0"
                      >
                        Ir a pesaje →
                      </button>
                    </div>
                  )}

                  <div ref={contenedorSelectorRef} className="relative">
                    <div className="relative flex items-center">
                      <input
                        type="text"
                        role="combobox"
                        aria-expanded={selectorAbierto}
                        aria-controls="lista-duenios-pagos"
                        aria-autocomplete="list"
                        aria-label="Buscar o seleccionar dueño registrado"
                        disabled={guardando || Boolean(borradorGalloAdicional)}
                        value={
                          selectorAbierto
                            ? busquedaDuenio
                            : galponSeleccionada
                              ? `${galponSeleccionada.nombreDuenio} — ${galponSeleccionada.nombreGalpon}${
                                  galponSeleccionada.documentoIdentidad
                                    ? ` · DNI ${galponSeleccionada.documentoIdentidad}`
                                    : ""
                                }`
                              : busquedaDuenio
                        }
                        placeholder="Buscar dueño por nombre, galpón, DNI o celular..."
                        onFocus={() => {
                          setSelectorAbierto(true);
                          setBusquedaDuenio("");
                        }}
                        onChange={(e) => {
                          setBusquedaDuenio(e.target.value);
                          if (!selectorAbierto) setSelectorAbierto(true);
                        }}
                        className="pi-input pi-input-combobox"
                      />

                      {(galponSeleccionada || busquedaDuenio) &&
                        !guardando &&
                        !borradorGalloAdicional && (
                        <button
                          type="button"
                          onClick={() => seleccionarGalponDesdeBuscador(null)}
                          aria-label="Limpiar dueño seleccionado"
                          className="pi-combo-clear"
                        >
                          ×
                        </button>
                      )}
                      <button
                        type="button"
                        disabled={guardando || Boolean(borradorGalloAdicional)}
                        onClick={() => setSelectorAbierto((prev) => !prev)}
                        aria-label="Mostrar lista de dueños"
                        className="pi-combo-arrow"
                      >
                        {selectorAbierto ? "▲" : "▼"}
                      </button>
                    </div>

                    {selectorAbierto && (
                      <div
                        id="lista-duenios-pagos"
                        role="listbox"
                        aria-label="Dueños registrados"
                        className="pi-dropdown"
                      >
                        {galponesFiltradosSelector.length === 0 ? (
                          <div className="pi-dropdown-empty">
                            Sin coincidencias para &ldquo;{busquedaDuenio}&rdquo;.
                          </div>
                        ) : (
                          galponesFiltradosSelector.map((galpon) => {
                            const info = obtenerResumenPagosGalpon(
                              galpon,
                              galpones,
                              gallos,
                              pagos
                            );
                            const activo = galponSeleccionada?.id === galpon.id;
                            const etiquetaEstado = galpon.suspendida
                              ? "Suspendido"
                              : info.pendientesPago > 0
                                ? `${info.pendientesPago} pend.`
                                : info.cupoRestantePago <= 0
                                  ? "8/8 pag."
                                  : "Al día";

                            const claseEstado = galpon.suspendida
                              ? "is-warn"
                              : info.pendientesPago > 0
                                ? "is-warn"
                                : info.cupoRestantePago <= 0
                                  ? "is-full"
                                  : "is-ok";

                            return (
                              <button
                                key={galpon.id}
                                type="button"
                                role="option"
                                aria-selected={activo}
                                onClick={() =>
                                  seleccionarGalponDesdeBuscador(galpon)
                                }
                                className={`pi-dropdown-item ${
                                  activo ? "is-selected" : ""
                                }`}
                              >
                                <div className="min-w-0 flex-1">
                                  <div className="pi-dropdown-title">
                                    {resaltarCoincidencia(
                                      galpon.nombreDuenio,
                                      busquedaDuenio
                                    )}{" "}
                                    <span className="pi-muted">
                                      —{" "}
                                      {resaltarCoincidencia(
                                        galpon.nombreGalpon,
                                        busquedaDuenio
                                      )}
                                    </span>
                                  </div>
                                  <div className="pi-dropdown-sub">
                                    DNI{" "}
                                    {resaltarCoincidencia(
                                      galpon.documentoIdentidad ?? "—",
                                      busquedaDuenio
                                    )}{" "}
                                    · {info.gallosInscritos} insc. ·{" "}
                                    {info.gallosPagadosGalpon} pag.
                                  </div>
                                </div>
                                <span className={`pi-status-pill ${claseEstado}`}>
                                  {etiquetaEstado}
                                </span>
                              </button>
                            );
                          })
                        )}
                      </div>
                    )}
                  </div>

                  {galponSeleccionada && resumenGalponSeleccionada && (
                    <div className="pi-owner-meta">
                      <span>
                        Inscritos:{" "}
                        <strong>{resumenGalponSeleccionada.gallosInscritos}</strong>
                      </span>
                      <span>·</span>
                      <span>
                        Pagados:{" "}
                        <strong>
                          {resumenGalponSeleccionada.gallosPagadosGalpon}/
                          {MAXIMO_GALLOS_POR_PERSONA}
                        </strong>
                      </span>
                      {resumenGalponSeleccionada.pendientesPago > 0 && (
                        <>
                          <span>·</span>
                          <span className="pi-warn-text">
                            Pendientes: {resumenGalponSeleccionada.pendientesPago}
                          </span>
                        </>
                      )}
                    </div>
                  )}
                  {borradorGalloAdicional && (
                    <div className="pi-pending-draft">
                      <span className="min-w-0">
                        Nuevo gallo: <strong>{borradorGalloAdicional.numeroAnillo}</strong>
                        {" · "}
                        {borradorGalloAdicional.pesoGramos.toFixed(1)} g
                        {" · "}
                        {borradorGalloAdicional.colorPluma}
                      </span>
                      <button
                        type="button"
                        onClick={alVolverAPesaje}
                        disabled={guardando}
                        className="pi-btn-mini shrink-0"
                      >
                        Editar
                      </button>
                    </div>
                  )}
                  {!esCierreNuevoDuenio &&
                    !borradorGalloAdicional &&
                    galponSeleccionada &&
                    resumenGalponSeleccionada?.pendientesPago === 0 && (
                      <div className="pi-pending-draft" role="status">
                        Para inscribir otro gallo, complete el pesaje. Se cobrará
                        la tarifa antes de registrarlo.
                        <button
                          type="button"
                          onClick={alVolverAPesaje}
                          disabled={guardando}
                          className="pi-btn-mini shrink-0"
                        >
                          Ir a pesaje
                        </button>
                      </div>
                    )}
                </div>
              )}
            </div>

            {/* 2. Monto establecido por gallo + Cantidad */}
            <div className="pi-row-2">
              <div>
                <div className="pi-label-row">
                  <label htmlFor="pi-tarifa-oficial" className="pi-label">
                    Monto por gallo
                  </label>
                  <span className="pi-hint-tag">Tarifa oficial</span>
                </div>
                <input
                  id="pi-tarifa-oficial"
                  type="text"
                  readOnly
                  aria-readonly="true"
                  value={formatearSolesInscripcion(tarifaSegura)}
                  className="pi-input pi-input-readonly pi-num pi-tarifa-val"
                />
              </div>

              <div>
                <div className="pi-label-row">
                  <span className="pi-label">Cantidad de gallos</span>
                  <div className="pi-quick-chips">
                    {OPCIONES_RAPIDAS_GALLOS.map((num) => {
                          const permitido = num <= maximoGallosCobrables;
                      const seleccionado = cantidadEfectiva === num;
                      return (
                        <button
                          key={num}
                          type="button"
                          disabled={
                            formularioBloqueado ||
                            cantidadBloqueada ||
                            !permitido
                          }
                          aria-pressed={seleccionado}
                          onClick={() => setCantidadGallos(num)}
                          className={`pi-chip ${seleccionado ? "is-active" : ""}`}
                        >
                          {num}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div className="pi-stepper">
                  <button
                    type="button"
                    disabled={
                      formularioBloqueado ||
                      cantidadBloqueada ||
                      cantidadEfectiva <= 1
                    }
                    onClick={() =>
                      setCantidadGallos(Math.max(1, cantidadEfectiva - 1))
                    }
                    aria-label="Disminuir cantidad de gallos"
                    className="pi-stepper-btn"
                  >
                    <IconoMenos className="h-4 w-4" />
                  </button>
                  <span className="pi-stepper-val pi-num" aria-live="polite">
                    {cantidadEfectiva}
                  </span>
                  <button
                    type="button"
                    disabled={
                      formularioBloqueado ||
                      cantidadBloqueada ||
                      cantidadEfectiva >= maximoGallosCobrables
                    }
                    onClick={() =>
                      setCantidadGallos(
                        Math.min(maximoGallosCobrables, cantidadEfectiva + 1)
                      )
                    }
                    aria-label="Aumentar cantidad de gallos"
                    className="pi-stepper-btn"
                  >
                    <IconoMas className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>

            {/* 3. Método de pago */}
            <div>
              <span id="etiqueta-metodo-pago-ins" className="pi-label block mb-1.5">
                Método de pago
              </span>
              <div
                role="group"
                aria-labelledby="etiqueta-metodo-pago-ins"
                className="pi-methods-grid"
              >
                {METODOS_PAGO_INSCRIPCION.map((metodo) => {
                  const activo = metodoPago === metodo;
                  return (
                    <button
                      key={metodo}
                      type="button"
                      disabled={formularioBloqueado}
                      aria-pressed={activo}
                      onClick={() => cambiarMetodoPago(metodo)}
                      className={`pi-method-btn ${activo ? "is-active" : ""}`}
                    >
                      {metodo}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* 4. Paga con (Efectivo) o N.º Comprobante (Digital/Tarjeta) */}
            {pagaEnEfectivo ? (
              <div>
                <div className="pi-label-row">
                  <label htmlFor="pi-paga-con" className="pi-label">
                    Paga con (S/)
                  </label>
                  {montoPagaConNumero !== null && (
                    <span
                      className={`pi-vuelto pi-num ${
                        faltante > 0 ? "is-err" : "is-ok"
                      }`}
                    >
                      {faltante > 0
                        ? `Falta ${formatearSolesInscripcion(faltante)}`
                        : `Vuelto ${formatearSolesInscripcion(vuelto)}`}
                    </span>
                  )}
                </div>
                <div className="pi-efectivo-row">
                  <input
                    ref={refMontoPagaCon}
                    id="pi-paga-con"
                    type="number"
                    min="0"
                    max="1000000"
                    step="0.50"
                    inputMode="decimal"
                    disabled={formularioBloqueado}
                    value={montoPagaConTexto}
                    onKeyDown={(e) => {
                      if (["e", "E", "+", "-"].includes(e.key)) {
                        e.preventDefault();
                      }
                    }}
                    onChange={(e) => setMontoPagaConTexto(e.target.value)}
                    placeholder="Monto recibido"
                    className="pi-input pi-num flex-1 min-w-0"
                  />
                  <button
                    type="button"
                    disabled={formularioBloqueado}
                    onClick={() => setMontoPagaConTexto(totalACobrar.toFixed(2))}
                    className="pi-bill-btn"
                  >
                    Exacto
                  </button>
                  {BILLETES_RAPIDOS.map((billete) => (
                    <button
                      key={billete}
                      type="button"
                      disabled={formularioBloqueado}
                      onClick={() => setMontoPagaConTexto(String(billete))}
                      className="pi-bill-btn pi-num"
                    >
                      {billete}
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              <div>
                <div className="pi-label-row">
                  <label htmlFor="pi-comprobante" className="pi-label">
                    N.º de comprobante / operación
                  </label>
                  <span className="pi-hint-tag">Opcional</span>
                </div>
                <input
                  id="pi-comprobante"
                  type="text"
                  maxLength={80}
                  disabled={formularioBloqueado}
                  value={numeroComprobante}
                  onChange={(e) => setNumeroComprobante(e.target.value)}
                  placeholder="Ej. OP-458129"
                  className="pi-input"
                />
              </div>
            )}
          </div>

          {/* 5. Pie fijo del formulario */}
          <div className="pi-form-footer">
            <div className="min-w-0">
              <span className="pi-total-label">
                Total ({cantidadEfectiva}{" "}
                {cantidadEfectiva === 1 ? "gallo" : "gallos"})
              </span>
              <span className="pi-total-amount pi-num">
                {formatearSolesInscripcion(totalACobrar)}
              </span>
            </div>

            <div className="pi-footer-actions">
              {esCierreNuevoDuenio && (
                <button
                  type="button"
                  disabled={guardando}
                  onClick={alCancelarRegistroNuevo}
                  className="pi-btn-cancel"
                >
                  Cancelar
                </button>
              )}
              <button
                type="submit"
                disabled={guardando || formularioBloqueado}
                className="pi-btn-submit"
              >
                {guardando
                  ? "Procesando..."
                  : esCierreNuevoDuenio
                    ? "Cobrar e inscribir"
                    : borradorGalloAdicional
                      ? "Cobrar e inscribir gallo"
                      : "Cobrar inscripción"}
              </button>
            </div>
          </div>
        </form>

        {/* ================= Panel Derecho: Cobros y tickets emitidos ================= */}
        <section
          className="pi-list-panel"
          aria-label="Pagos y tickets de inscripción emitidos"
        >
          <div className="pi-toolbar">
            <div className="pi-search">
              <IconoLupa className="pi-search-icon" />
              <input
                ref={refBuscadorPagos}
                type="search"
                value={busquedaPagos}
                onChange={(e) => setBusquedaPagos(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && busquedaPagos) setBusquedaPagos("");
                }}
                placeholder="Buscar ticket, galpón, dueño, DNI o comprobante..."
                aria-label="Buscar en pagos de inscripción emitidos"
                className="pi-search-input"
              />
              {consultaPagosLimpia ? (
                <button
                  type="button"
                  onClick={() => {
                    setBusquedaPagos("");
                    refBuscadorPagos.current?.focus();
                  }}
                  aria-label="Limpiar búsqueda de pagos"
                  className="pi-search-clear"
                >
                  ×
                </button>
              ) : (
                <kbd className="pi-kbd" aria-hidden="true">
                  Ctrl K
                </kbd>
              )}
            </div>

            <div
              className="pi-recaudado-pill"
              title="Total recaudado en pagos de inscripción"
            >
              <IconoBilletera className="pi-icon-xs" />
              <span className="pi-num">
                {formatearSolesInscripcion(totalRecaudadoSoles)}
              </span>
            </div>
          </div>

          <div className="pi-filter-bar">
            <div className="pi-filter-pills">
              {(["Todos", ...METODOS_PAGO_INSCRIPCION] as FiltroMetodoPago[]).map(
                (metodo) => {
                  const activo = filtroMetodo === metodo;
                  return (
                    <button
                      key={metodo}
                      type="button"
                      aria-pressed={activo}
                      onClick={() => setFiltroMetodo(metodo)}
                      className={`pi-filter-pill ${activo ? "is-active" : ""}`}
                    >
                      {metodo}
                    </button>
                  );
                }
              )}
            </div>
            <span className="pi-count-label pi-num">
              {hayFiltroPagos
                ? `${pagosFiltrados.length} de ${pagos.length}`
                : `${pagos.length} ${pagos.length === 1 ? "cobro" : "cobros"}`}
            </span>
          </div>

          <div className="pi-list-scroll">
            {pagosFiltrados.length === 0 ? (
              <div className="pi-empty">
                <IconoTicket className="pi-empty-icon" />
                <h4>
                  {pagos.length === 0
                    ? "Aún no hay cobros de inscripción"
                    : "Sin coincidencias"}
                </h4>
                <p>
                  {pagos.length === 0
                    ? "Complete los pasos Inscripción → Pesaje → Pagos o seleccione un dueño registrado para cobrar y emitir su ticket."
                    : "Pruebe con otro código de ticket, dueño, galpón o método de pago."}
                </p>
                {hayFiltroPagos && (
                  <button
                    type="button"
                    onClick={() => {
                      setBusquedaPagos("");
                      setFiltroMetodo("Todos");
                    }}
                    className="pi-btn-mini"
                  >
                    Limpiar filtros
                  </button>
                )}
              </div>
            ) : (
              <ul className="pi-list">
                {pagosFiltrados.map((pago) => {
                  const fechaTexto = formatearFechaPagoInscripcion(pago.fechaPago);
                  return (
                    <li key={pago.id} className="pi-list-item">
                      <button
                        type="button"
                        onClick={() => alAbrirTicketPago(pago)}
                        className="pi-row-btn"
                        aria-label={`Ver ticket ${pago.codigoTicket} de ${pago.nombreGalpon}`}
                      >
                        <div className="min-w-0 flex-1 space-y-0.5">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="pi-row-title truncate">
                              {resaltarCoincidencia(
                                pago.nombreGalpon,
                                consultaPagosLimpia
                              )}
                            </span>
                            <span className="pi-badge-metodo">
                              {resaltarCoincidencia(
                                pago.metodoPago,
                                consultaPagosLimpia
                              )}
                            </span>
                            <span className="pi-badge-ticket pi-mono">
                              {resaltarCoincidencia(
                                pago.codigoTicket,
                                consultaPagosLimpia
                              )}
                            </span>
                          </div>
                          <p className="pi-row-sub truncate">
                            {resaltarCoincidencia(
                              pago.nombreDuenio,
                              consultaPagosLimpia
                            )}
                            {pago.documentoIdentidad ? (
                              <>
                                {" · DNI "}
                                {resaltarCoincidencia(
                                  pago.documentoIdentidad,
                                  consultaPagosLimpia
                                )}
                              </>
                            ) : null}
                            {" · "}
                            {pago.cantidadGallos}{" "}
                            {pago.cantidadGallos === 1 ? "gallo" : "gallos"} ×{" "}
                            {formatearSolesInscripcion(pago.tarifaUnitariaSoles)}
                          </p>
                          <p className="pi-row-date truncate">
                            {resaltarCoincidencia(fechaTexto, consultaPagosLimpia)}
                            {pago.numeroComprobante
                              ? ` · Op. ${pago.numeroComprobante}`
                              : ""}
                          </p>
                        </div>

                        <div className="pi-row-right">
                          <span className="pi-row-amount pi-num">
                            {formatearSolesInscripcion(pago.totalSoles)}
                          </span>
                          <span className="pi-row-ticket-hint">
                            <IconoTicket className="h-3.5 w-3.5" />
                            <span>Ticket</span>
                          </span>
                        </div>
                      </button>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>
    </div>
  );
}
