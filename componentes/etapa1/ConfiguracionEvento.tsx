"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { EstadoEvento, EventoGallera } from "@/types/gallera";
import { IconoEscudo } from "../comunes/Iconos";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";

type PestanaConfig = "datos" | "reglamento" | "taquilla" | "finanzas";

const ETIQUETAS_ESTADO: Record<EstadoEvento, string> = {
  Configuracion: "Configuración",
  InscripcionAbierta: "Inscripción abierta",
  InscripcionCerrada: "Inscripción cerrada",
  EnProgreso: "En progreso",
  Finalizado: "Finalizado",
};

const ESTADOS_OPERATIVOS: {
  valor: EstadoEvento;
  etiqueta: string;
  detalle: string;
  paso: string;
}[] = [
  {
    valor: "Configuracion",
    etiqueta: "Configuración",
    detalle: "Preparación interna previa a la apertura de registros.",
    paso: "01",
  },
  {
    valor: "InscripcionAbierta",
    etiqueta: "Inscripción abierta",
    detalle: "Mesa y taquilla habilitadas para recibir registros.",
    paso: "02",
  },
  {
    valor: "InscripcionCerrada",
    etiqueta: "Inscripción cerrada",
    detalle: "Registros cerrados; listo para cotejo y programación de combates.",
    paso: "03",
  },
  {
    valor: "EnProgreso",
    etiqueta: "En progreso",
    detalle: "Jornada activa en el ruedo y apuestas habilitadas.",
    paso: "04",
  },
];

const ETAPAS: { id: PestanaConfig; num: string; etiqueta: string }[] = [
  { id: "datos", num: "01", etiqueta: "Datos" },
  { id: "reglamento", num: "02", etiqueta: "Reglamento" },
  { id: "taquilla", num: "03", etiqueta: "Taquilla" },
  { id: "finanzas", num: "04", etiqueta: "Pozo y Comisiones" },
];

const VACIO = "— — —";

function obtenerFechaHoyLima(): string {
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const anio = partes.find((p) => p.type === "year")?.value ?? "2026";
  const mes = partes.find((p) => p.type === "month")?.value ?? "01";
  const dia = partes.find((p) => p.type === "day")?.value ?? "01";
  return `${anio}-${mes}-${dia}`;
}

function extraerFechaInput(iso?: string): string {
  if (!iso) return obtenerFechaHoyLima();
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return obtenerFechaHoyLima();
  const partes = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Lima",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(d);
  const anio = partes.find((p) => p.type === "year")?.value ?? "2026";
  const mes = partes.find((p) => p.type === "month")?.value ?? "01";
  const dia = partes.find((p) => p.type === "day")?.value ?? "01";
  return `${anio}-${mes}-${dia}`;
}

function formatearSoles(valor: number): string {
  return `S/ ${(Number.isFinite(valor) ? valor : 0).toFixed(2)}`;
}

interface PropiedadesConfiguracion {
  evento: EventoGallera | null;
  alGuardarEvento: (datos: {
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
  }) => Promise<void>;
  alActualizarTarifas?: (datos: {
    precioEntradaTaquillaSoles: number;
    precioEntradaNinoSoles: number;
    precioEntradaEstandarSoles: number;
    precioEntradaBalconSoles: number;
  }) => Promise<void>;
  alCambiarEstado?: (estado: EstadoEvento) => Promise<void>;
}

export function ConfiguracionEvento({
  evento,
  alGuardarEvento,
  alActualizarTarifas,
  alCambiarEstado,
}: PropiedadesConfiguracion) {
  const [pestanaActiva, setPestanaActiva] = useState<PestanaConfig>(() =>
    evento ? "taquilla" : "datos"
  );
  const [maxEtapaAlcanzada, setMaxEtapaAlcanzada] = useState<number>(
    evento ? ETAPAS.length - 1 : 0
  );
  const [intentoAvanzar, setIntentoAvanzar] = useState(false);
  const [modalEstadoAbierto, setModalEstadoAbierto] = useState(false);

  const disparadorEstadoRef = useRef<HTMLButtonElement>(null);
  const modalRef = useRef<HTMLDivElement>(null);

  const [nombre, setNombre] = useState(evento?.nombre || "");
  const [fechaInput, setFechaInput] = useState(() =>
    extraerFechaInput(evento?.fecha)
  );
  const [ubicacion, setUbicacion] = useState(evento?.ubicacion || "");
  const [puntosVictoria, setPuntosVictoria] = useState(
    evento?.puntosVictoria ?? 3
  );
  const [puntosEmpate, setPuntosEmpate] = useState(evento?.puntosEmpate ?? 1);
  const [puntosDerrota, setPuntosDerrota] = useState(
    evento?.puntosDerrota ?? 0
  );
  const [tiempoLimiteMinutos, setTiempoLimiteMinutos] = useState(
    evento ? Math.round(evento.tiempoLimiteSegundos / 60) : 10
  );
  const [toleranciaPesoGramos, setToleranciaPesoGramos] = useState(
    evento?.toleranciaPesoGramos ?? 20
  );
  const [tarifaInscripcionSoles, setTarifaInscripcionSoles] = useState(
    evento?.tarifaInscripcionSoles ?? 150
  );
  const [precioEntradaTaquillaSoles, setPrecioEntradaTaquillaSoles] = useState(
    evento?.precioEntradaTaquillaSoles ?? 25
  );
  const [precioEntradaNinoSoles, setPrecioEntradaNinoSoles] = useState(
    evento?.precioEntradaNinoSoles ?? 10
  );
  const [precioEntradaEstandarSoles, setPrecioEntradaEstandarSoles] = useState(
    evento?.precioEntradaEstandarSoles ?? 0
  );
  const [precioEntradaBalconSoles, setPrecioEntradaBalconSoles] = useState(
    evento?.precioEntradaBalconSoles ?? 0
  );
  const [porcentajeComisionApuesta, setPorcentajeComisionApuesta] = useState(
    evento?.porcentajeComisionApuesta ?? 10
  );
  const [porcentajeComisionEmpate, setPorcentajeComisionEmpate] = useState(
    evento?.porcentajeComisionEmpate ?? 5
  );
  const [porcentajePozoPremios, setPorcentajePozoPremios] = useState(
    evento?.porcentajePozoPremios ?? 50
  );
  const [duracionVentanaMinutos, setDuracionVentanaMinutos] = useState(
    evento?.duracionVentanaApuestasSegundos
      ? Math.max(5, Math.min(10, Math.round(evento.duracionVentanaApuestasSegundos / 60)))
      : 5
  );
  const [abrirVentanaApuestasAlIniciar, setAbrirVentanaApuestasAlIniciar] =
    useState(evento?.abrirVentanaApuestasAlIniciar ?? true);

  const [guardando, setGuardando] = useState(false);
  const [cambiandoEstado, setCambiandoEstado] = useState(false);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [errorServidor, setErrorServidor] = useState<string | null>(null);

  const esSoloLectura = Boolean(evento);
  const estaFinalizado = evento?.estado === "Finalizado";
  const indicePestana = ETAPAS.findIndex((e) => e.id === pestanaActiva);
  const esUltimaEtapa = indicePestana === ETAPAS.length - 1;
  const porcentajeCasa = Math.max(
    0,
    Math.min(
      100,
      100 - (Number.isFinite(porcentajePozoPremios) ? porcentajePozoPremios : 0)
    )
  );

  // Visibilidad progresiva en el resumen lateral (se activa al pasar a cada etapa)
  const mostrarReglamentoEnResumen = Boolean(evento) || maxEtapaAlcanzada >= 1;
  const mostrarTaquillaEnResumen = Boolean(evento) || maxEtapaAlcanzada >= 2;
  const mostrarFinanzasEnResumen = Boolean(evento) || maxEtapaAlcanzada >= 3;

  // Validación real por etapa con mensajes naturales
  const validacionEtapas = useMemo(() => {
    const errorDatos = !nombre.trim()
      ? "Escribe el nombre oficial del torneo para continuar"
      : !fechaInput
        ? "Selecciona la fecha en que se realizará el torneo"
        : null;

    const errorReglamento =
      !Number.isFinite(puntosVictoria) ||
      puntosVictoria < 1 ||
      puntosVictoria > 10
        ? "Los puntos por victoria deben estar entre 1 y 10"
        : !Number.isFinite(puntosEmpate) || puntosEmpate < 0 || puntosEmpate > 5
          ? "Los puntos por empate deben estar entre 0 y 5"
          : !Number.isFinite(puntosDerrota) ||
              puntosDerrota < 0 ||
              puntosDerrota > 5
            ? "Los puntos por derrota deben estar entre 0 y 5"
            : !Number.isFinite(tiempoLimiteMinutos) ||
                tiempoLimiteMinutos < 1 ||
                tiempoLimiteMinutos > 60
              ? "Define un tiempo límite entre 1 y 60 minutos"
              : !Number.isFinite(toleranciaPesoGramos) ||
                  toleranciaPesoGramos < 1 ||
                  toleranciaPesoGramos > 500
                ? "La tolerancia de peso debe estar entre 1 y 500 gramos"
                : !Number.isFinite(tarifaInscripcionSoles) ||
                    tarifaInscripcionSoles < 0
                  ? "El costo de inscripción no puede ser negativo"
                  : !Number.isFinite(duracionVentanaMinutos) ||
                      duracionVentanaMinutos < 5 ||
                      duracionVentanaMinutos > 10
                    ? "La ventana de apuestas debe durar entre 5 y 10 minutos"
                    : null;

    const errorTaquilla =
      !Number.isFinite(precioEntradaTaquillaSoles) ||
      precioEntradaTaquillaSoles < 0.01 ||
      precioEntradaTaquillaSoles > 10000
        ? "Define un precio válido para la entrada general"
        : !Number.isFinite(precioEntradaNinoSoles) ||
            precioEntradaNinoSoles < 0 ||
            precioEntradaNinoSoles > 10000
          ? "Revisa el precio ingresado para la entrada de niño"
          : precioEntradaTaquillaSoles === precioEntradaNinoSoles
            ? "La tarifa de adulto y la de niño deben tener montos distintos"
            : !Number.isFinite(precioEntradaEstandarSoles) ||
                precioEntradaEstandarSoles < 0 ||
                precioEntradaEstandarSoles > 10000
              ? "Revisa el monto asignado a Zona Estándar"
              : !Number.isFinite(precioEntradaBalconSoles) ||
                  precioEntradaBalconSoles < 0 ||
                  precioEntradaBalconSoles > 10000
                ? "Revisa el monto asignado a Zona Balcón"
                : null;

    const errorFinanzas =
      !Number.isFinite(porcentajePozoPremios) ||
      porcentajePozoPremios < 1 ||
      porcentajePozoPremios > 100
        ? "Asigna al premio del torneo un porcentaje entre 1% y 100%"
        : !Number.isFinite(porcentajeComisionApuesta) ||
            porcentajeComisionApuesta < 0 ||
            porcentajeComisionApuesta > 100
          ? "La comisión por peleas ganadas debe estar entre 0% y 100%"
          : !Number.isFinite(porcentajeComisionEmpate) ||
              porcentajeComisionEmpate < 0 ||
              porcentajeComisionEmpate > 100
            ? "La comisión por empate o pelea nula debe estar entre 0% y 100%"
            : null;

    return {
      datos: { ok: !errorDatos, error: errorDatos },
      reglamento: { ok: !errorReglamento, error: errorReglamento },
      taquilla: { ok: !errorTaquilla, error: errorTaquilla },
      finanzas: { ok: !errorFinanzas, error: errorFinanzas },
    };
  }, [
    nombre,
    fechaInput,
    puntosVictoria,
    puntosEmpate,
    puntosDerrota,
    tiempoLimiteMinutos,
    toleranciaPesoGramos,
    tarifaInscripcionSoles,
    duracionVentanaMinutos,
    precioEntradaTaquillaSoles,
    precioEntradaNinoSoles,
    precioEntradaEstandarSoles,
    precioEntradaBalconSoles,
    porcentajePozoPremios,
    porcentajeComisionApuesta,
    porcentajeComisionEmpate,
  ]);

  const primeraEtapaPendiente = (() => {
    for (const etapa of ETAPAS) {
      const estado = validacionEtapas[etapa.id];
      if (!estado.ok) {
        return { etapa, error: estado.error! };
      }
    }
    return null;
  })();

  const etapaActualValida = validacionEtapas[pestanaActiva].ok;
  const todasLasEtapasValidas = primeraEtapaPendiente === null;
  const todasLasEtapasRecorridas = maxEtapaAlcanzada >= ETAPAS.length - 1;
  const puedeCrearTorneo =
    !evento && esUltimaEtapa && todasLasEtapasValidas && todasLasEtapasRecorridas;
  const puedeGuardarTarifas =
    Boolean(evento) &&
    Boolean(alActualizarTarifas) &&
    !estaFinalizado &&
    validacionEtapas.taquilla.ok;

  const etapasCompletadasCount = ETAPAS.filter(
    (e, idx) =>
      validacionEtapas[e.id].ok && (evento || idx <= maxEtapaAlcanzada)
  ).length;
  const progresoPorcentaje = (etapasCompletadasCount / ETAPAS.length) * 100;

  // Cierre con Escape (bloqueado mientras se guarda el cambio de fase)
  useEffect(() => {
    if (!modalEstadoAbierto) return;
    const alPresionarTecla = (e: KeyboardEvent) => {
      if (e.key === "Escape" && !cambiandoEstado) {
        setModalEstadoAbierto(false);
      }
    };
    window.addEventListener("keydown", alPresionarTecla);
    return () => window.removeEventListener("keydown", alPresionarTecla);
  }, [modalEstadoAbierto, cambiandoEstado]);

  // Bloqueo de scroll del fondo, foco inicial en el diálogo y retorno del foco al cerrar
  useEffect(() => {
    if (!modalEstadoAbierto) return;
    const overflowPrevio = document.body.style.overflow;
    const disparador = disparadorEstadoRef.current;
    document.body.style.overflow = "hidden";
    modalRef.current?.focus();
    return () => {
      document.body.style.overflow = overflowPrevio;
      disparador?.focus();
    };
  }, [modalEstadoAbierto]);

  const atraparFocoModal = (e: React.KeyboardEvent<HTMLDivElement>) => {
    if (e.key !== "Tab" || !modalRef.current) return;
    const enfocables = modalRef.current.querySelectorAll<HTMLElement>(
      "button:not(:disabled), a[href]"
    );
    if (enfocables.length === 0) return;
    const primero = enfocables[0];
    const ultimo = enfocables[enfocables.length - 1];
    const activo = document.activeElement;
    if (e.shiftKey && (activo === primero || activo === modalRef.current)) {
      e.preventDefault();
      ultimo.focus();
    } else if (!e.shiftKey && activo === ultimo) {
      e.preventDefault();
      primero.focus();
    }
  };

  const manejarTeclasPestanas = (e: React.KeyboardEvent<HTMLElement>) => {
    if (!["ArrowRight", "ArrowLeft", "Home", "End"].includes(e.key)) return;
    const pestanas = Array.from(
      e.currentTarget.querySelectorAll<HTMLButtonElement>('[role="tab"]')
    );
    const actual = pestanas.indexOf(document.activeElement as HTMLButtonElement);
    if (actual < 0) return;
    e.preventDefault();
    let destino = actual;
    if (e.key === "ArrowRight") destino = (actual + 1) % pestanas.length;
    if (e.key === "ArrowLeft")
      destino = (actual - 1 + pestanas.length) % pestanas.length;
    if (e.key === "Home") destino = 0;
    if (e.key === "End") destino = pestanas.length - 1;
    pestanas[destino].focus();
  };

  const seleccionarEtapa = (destinoId: PestanaConfig) => {
    setErrorServidor(null);
    setMensajeExito(null);

    if (evento) {
      setPestanaActiva(destinoId);
      return;
    }

    const destinoIdx = ETAPAS.findIndex((e) => e.id === destinoId);

    if (destinoIdx <= maxEtapaAlcanzada) {
      setIntentoAvanzar(false);
      setPestanaActiva(destinoId);
      return;
    }

    for (let i = 0; i < destinoIdx; i++) {
      const previa = ETAPAS[i];
      if (!validacionEtapas[previa.id].ok) {
        setIntentoAvanzar(true);
        setPestanaActiva(previa.id);
        return;
      }
    }

    const siguientePermitido = Math.min(destinoIdx, maxEtapaAlcanzada + 1);
    setIntentoAvanzar(false);
    setMaxEtapaAlcanzada((prev) => Math.max(prev, siguientePermitido));
    setPestanaActiva(ETAPAS[siguientePermitido].id);
  };

  const manejarEnvio = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorServidor(null);
    setMensajeExito(null);

    if (!evento) {
      if (!esUltimaEtapa) {
        if (!etapaActualValida) {
          setIntentoAvanzar(true);
          return;
        }
        const siguienteIdx = indicePestana + 1;
        setIntentoAvanzar(false);
        setMaxEtapaAlcanzada((prev) => Math.max(prev, siguienteIdx));
        setPestanaActiva(ETAPAS[siguienteIdx].id);
        return;
      }
      if (!todasLasEtapasValidas) {
        setIntentoAvanzar(true);
        if (primeraEtapaPendiente) {
          setPestanaActiva(primeraEtapaPendiente.etapa.id);
        }
        return;
      }
    } else if (!validacionEtapas.taquilla.ok) {
      setPestanaActiva("taquilla");
      setIntentoAvanzar(true);
      return;
    }

    setGuardando(true);

    try {
      if (evento) {
        if (!alActualizarTarifas) {
          throw new Error(
            "No está habilitada la actualización de tarifas para este evento."
          );
        }
        await alActualizarTarifas({
          precioEntradaTaquillaSoles,
          precioEntradaNinoSoles,
          precioEntradaEstandarSoles,
          precioEntradaBalconSoles,
        });
        setMensajeExito("Las tarifas de taquilla fueron actualizadas.");
        return;
      }

      const fechaIso = new Date(`${fechaInput}T14:00:00-05:00`).toISOString();

      await alGuardarEvento({
        nombre: nombre.trim(),
        fecha: fechaIso,
        ubicacion: ubicacion.trim() || undefined,
        puntosVictoria,
        puntosEmpate,
        puntosDerrota,
        tiempoLimiteSegundos: tiempoLimiteMinutos * 60,
        toleranciaPesoGramos,
        tarifaInscripcionSoles,
        precioEntradaTaquillaSoles,
        precioEntradaNinoSoles,
        precioEntradaEstandarSoles,
        precioEntradaBalconSoles,
        porcentajeComisionApuesta,
        porcentajeComisionEmpate,
        porcentajePozoPremios,
        duracionVentanaApuestasSegundos: duracionVentanaMinutos * 60,
        abrirVentanaApuestasAlIniciar,
      });
      setMensajeExito("Torneo creado correctamente.");
    } catch (err: unknown) {
      setErrorServidor(
        err instanceof Error
          ? err.message
          : "No se pudo guardar la configuración."
      );
    } finally {
      setGuardando(false);
    }
  };

  const manejarCambioEstado = async (nuevoEstado: EstadoEvento) => {
    if (!evento || !alCambiarEstado || evento.estado === nuevoEstado) return;
    setErrorServidor(null);
    setMensajeExito(null);
    setCambiandoEstado(true);
    try {
      await alCambiarEstado(nuevoEstado);
      setMensajeExito(
        `Fase actualizada a "${ETIQUETAS_ESTADO[nuevoEstado]}".`
      );
      setModalEstadoAbierto(false);
    } catch (err: unknown) {
      setErrorServidor(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar el estado del evento."
      );
    } finally {
      setCambiandoEstado(false);
    }
  };

  // Mensaje natural, profesional y accionable para la barra superior
  const estadoBannerSuperior = useMemo(() => {
    if (errorServidor) {
      return {
        tipo: "error" as const,
        texto: errorServidor,
        accionTexto: null as string | null,
        etapaDestino: null as PestanaConfig | null,
      };
    }
    if (mensajeExito) {
      return {
        tipo: "exito" as const,
        texto: mensajeExito,
        accionTexto: null as string | null,
        etapaDestino: null as PestanaConfig | null,
      };
    }

    if (!evento) {
      // Si la etapa actual tiene algo pendiente
      if (!etapaActualValida) {
        return {
          tipo: "aviso" as const,
          texto: validacionEtapas[pestanaActiva].error!,
          accionTexto: null as string | null,
          etapaDestino: null as PestanaConfig | null,
        };
      }

      // Si una etapa anterior quedó incompleta mientras estamos en otra
      if (primeraEtapaPendiente) {
        return {
          tipo: "aviso" as const,
          texto: `Revisa ${primeraEtapaPendiente.etapa.etiqueta}: ${primeraEtapaPendiente.error.toLowerCase()}`,
          accionTexto: `Ir a ${primeraEtapaPendiente.etapa.etiqueta}`,
          etapaDestino: primeraEtapaPendiente.etapa.id,
        };
      }

      // Etapa actual lista y hay etapa siguiente
      if (!esUltimaEtapa) {
        const siguiente = ETAPAS[indicePestana + 1];
        return {
          tipo: "guia" as const,
          texto: `${ETAPAS[indicePestana].etiqueta} listo · Continúa con ${siguiente.etiqueta}`,
          accionTexto: `${siguiente.etiqueta} →`,
          etapaDestino: siguiente.id,
        };
      }

      return {
        tipo: "exito" as const,
        texto: "Configuración completa · Ya puedes crear el torneo",
        accionTexto: null as string | null,
        etapaDestino: null as PestanaConfig | null,
      };
    }

    if (!validacionEtapas.taquilla.ok) {
      return {
        tipo: "aviso" as const,
        texto: validacionEtapas.taquilla.error!,
        accionTexto: pestanaActiva !== "taquilla" ? "Ir a Taquilla" : null,
        etapaDestino:
          pestanaActiva !== "taquilla" ? ("taquilla" as PestanaConfig) : null,
      };
    }

    return {
      tipo: "neutro" as const,
      texto: estaFinalizado
        ? `${evento.nombre} · Torneo cerrado oficialmente`
        : `${evento.nombre} · Tarifas editables antes del cierre`,
      accionTexto: null as string | null,
      etapaDestino: null as PestanaConfig | null,
    };
  }, [
    errorServidor,
    mensajeExito,
    evento,
    etapaActualValida,
    validacionEtapas,
    pestanaActiva,
    primeraEtapaPendiente,
    esUltimaEtapa,
    indicePestana,
    estaFinalizado,
  ]);

  const textoZonasExtra = useMemo(() => {
    const zonas = [
      precioEntradaEstandarSoles > 0 ? "Estándar" : null,
      precioEntradaBalconSoles > 0 ? "Balcón" : null,
    ].filter(Boolean);
    return zonas.length > 0 ? zonas.join(" + ") : "Solo general";
  }, [precioEntradaEstandarSoles, precioEntradaBalconSoles]);

  useSincronizarMensajeCabecera(
    "configuracion-evento-estado",
    estadoBannerSuperior.tipo === "neutro"
      ? null
      : {
          tipo:
            estadoBannerSuperior.tipo === "guia"
              ? "info"
              : estadoBannerSuperior.tipo,
          texto: estadoBannerSuperior.texto,
          persistente:
            estadoBannerSuperior.tipo === "error" ||
            estadoBannerSuperior.tipo === "aviso" ||
            estadoBannerSuperior.tipo === "guia",
          acciones:
            estadoBannerSuperior.accionTexto &&
            estadoBannerSuperior.etapaDestino
              ? [
                  {
                    etiqueta: estadoBannerSuperior.accionTexto,
                    alEjecutar: () => {
                      if (estadoBannerSuperior.etapaDestino) {
                        seleccionarEtapa(estadoBannerSuperior.etapaDestino);
                      }
                    },
                  },
                ]
              : undefined,
          alCerrar: () => {
            if (errorServidor) setErrorServidor(null);
            if (mensajeExito) setMensajeExito(null);
          },
        }
  );

  const nombreInvalido = intentoAvanzar && !nombre.trim();
  const fechaInvalida = intentoAvanzar && !fechaInput;
  const tarifaAdultoInvalida =
    precioEntradaTaquillaSoles < 0.01 ||
    precioEntradaTaquillaSoles === precioEntradaNinoSoles;
  const tarifaNinoInvalida =
    precioEntradaTaquillaSoles === precioEntradaNinoSoles;
  const pozoInvalido =
    porcentajePozoPremios < 1 || porcentajePozoPremios > 100;

  return (
    <div className="cfg-shell">
      {/* BARRA SUPERIOR: ETAPAS + ESTADO */}
      <div className="cfg-nav-bar">
        <nav
          className="cfg-tabs"
          role="tablist"
          aria-label="Etapas de configuración"
          onKeyDown={manejarTeclasPestanas}
        >
          {ETAPAS.map((etapa, idx) => {
            const activa = pestanaActiva === etapa.id;
            const estadoEtapa = validacionEtapas[etapa.id];
            const bloqueada =
              !evento &&
              (idx > maxEtapaAlcanzada + 1 ||
                (idx > maxEtapaAlcanzada &&
                  !validacionEtapas[ETAPAS[idx - 1].id].ok));
            const completada =
              !evento && idx <= maxEtapaAlcanzada && estadoEtapa.ok;
            const conPendiente =
              !evento && idx <= maxEtapaAlcanzada && !estadoEtapa.ok;
            const editableEvento =
              Boolean(evento) && !estaFinalizado && etapa.id === "taquilla";

            return (
              <button
                key={etapa.id}
                id={`cfg-tab-${etapa.id}`}
                type="button"
                role="tab"
                aria-selected={activa}
                aria-controls={activa ? `cfg-panel-${etapa.id}` : undefined}
                aria-disabled={bloqueada || undefined}
                tabIndex={activa ? 0 : -1}
                className={`cfg-tab ${activa ? "is-active" : ""} ${
                  completada ? "is-done" : ""
                } ${conPendiente ? "is-warn" : ""} ${
                  bloqueada ? "is-locked" : ""
                }`}
                onClick={() => seleccionarEtapa(etapa.id)}
              >
                <span className="cfg-tab-num" aria-hidden="true">
                  {completada ? "✓" : etapa.num}
                </span>
                <span className="cfg-tab-label">{etapa.etiqueta}</span>
                {editableEvento && (
                  <span className="cfg-tab-badge">Editable</span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="cfg-nav-right">
          {evento ? (
            <>
              <button
                ref={disparadorEstadoRef}
                type="button"
                className="cfg-status-trigger"
                data-estado={evento.estado}
                onClick={() => alCambiarEstado && setModalEstadoAbierto(true)}
                disabled={!alCambiarEstado}
                aria-haspopup="dialog"
                aria-expanded={modalEstadoAbierto}
              >
                <span className="cfg-dot" aria-hidden="true" />
                <span>{ETIQUETAS_ESTADO[evento.estado]}</span>
                {alCambiarEstado && !estaFinalizado && (
                  <span className="cfg-status-cta">Fase</span>
                )}
              </button>

              {!estaFinalizado && (
                <Link href="/acta" className="cfg-btn-acta">
                  <IconoEscudo className="cfg-btn-icon" />
                  <span>Acta</span>
                </Link>
              )}
            </>
          ) : (
            <span className="cfg-step-badge">
              Etapa {indicePestana + 1} de {ETAPAS.length}
            </span>
          )}
        </div>

        {!evento && (
          <div className="cfg-progress-track" aria-hidden="true">
            <div
              className="cfg-progress-fill"
              style={{ width: `${progresoPorcentaje}%` }}
            />
          </div>
        )}
      </div>

      {/* CONTENIDO PRINCIPAL */}
      <form onSubmit={manejarEnvio} className="cfg-workspace" noValidate>
        {/* PANEL IZQUIERDO */}
        <div className="cfg-panel-main">
          {pestanaActiva === "datos" && (
            <fieldset
              id="cfg-panel-datos"
              aria-labelledby="cfg-tab-datos"
              disabled={esSoloLectura}
              className="cfg-pane"
              role="tabpanel"
            >
              <div className="cfg-section-head">
                <div>
                  <h3>Identidad del evento</h3>
                  <p>
                    Define el nombre oficial, la fecha de jornada y la sede del
                    coliseo.
                  </p>
                </div>
                <span className="cfg-req-pill">
                  {validacionEtapas.datos.ok
                    ? "Etapa completa"
                    : "Campos obligatorios *"}
                </span>
              </div>

              <div className="cfg-grid-3">
                <div className="cfg-field cfg-span-2">
                  <label htmlFor="cfg-nombre" className="cfg-label">
                    Nombre oficial del torneo <span className="cfg-req">*</span>
                  </label>
                  <input
                    id="cfg-nombre"
                    type="text"
                    maxLength={150}
                    autoComplete="off"
                    value={nombre}
                    aria-invalid={nombreInvalido || undefined}
                    onChange={(e) => {
                      setNombre(e.target.value);
                      if (intentoAvanzar) setIntentoAvanzar(false);
                    }}
                    placeholder="Ej. Gran Derbi Nacional de Noviembre"
                    className={`cfg-input ${nombreInvalido ? "is-invalid" : ""}`}
                  />
                </div>

                <div className="cfg-field">
                  <label htmlFor="cfg-fecha" className="cfg-label">
                    Fecha del torneo <span className="cfg-req">*</span>
                  </label>
                  <input
                    id="cfg-fecha"
                    type="date"
                    autoComplete="off"
                    value={fechaInput}
                    aria-invalid={fechaInvalida || undefined}
                    onChange={(e) => setFechaInput(e.target.value)}
                    className={`cfg-input ${fechaInvalida ? "is-invalid" : ""}`}
                  />
                </div>

                <div className="cfg-field cfg-span-3">
                  <div className="cfg-label-row">
                    <label htmlFor="cfg-ubicacion" className="cfg-label">
                      Ubicación / Coliseo
                    </label>
                    <span className="cfg-opt-tag">Opcional</span>
                  </div>
                  <input
                    id="cfg-ubicacion"
                    type="text"
                    maxLength={200}
                    autoComplete="off"
                    value={ubicacion}
                    onChange={(e) => setUbicacion(e.target.value)}
                    placeholder="Ej. Coliseo Monumental El Rosedal, Lima"
                    className="cfg-input"
                  />
                </div>
              </div>
            </fieldset>
          )}

          {pestanaActiva === "reglamento" && (
            <fieldset
              id="cfg-panel-reglamento"
              aria-labelledby="cfg-tab-reglamento"
              disabled={esSoloLectura}
              className="cfg-pane"
              role="tabpanel"
            >
              <div className="cfg-section-head">
                <div>
                  <h3>Reglamento de combate y puntuación</h3>
                  <p>
                    Parámetros de tabla general, cronómetro de ruedo y margen de
                    cotejo.
                  </p>
                </div>
                <span className="cfg-req-pill">
                  {validacionEtapas.reglamento.ok
                    ? "Reglas válidas"
                    : "Revisar valores"}
                </span>
              </div>

              <div className="cfg-grid-3">
                <div className="cfg-field">
                  <label htmlFor="cfg-pts-vic" className="cfg-label">
                    Victoria (pts) <span className="cfg-req">*</span>
                  </label>
                  <input
                    id="cfg-pts-vic"
                    type="number"
                    inputMode="numeric"
                    autoComplete="off"
                    min={1}
                    max={10}
                    value={puntosVictoria}
                    onChange={(e) => setPuntosVictoria(Number(e.target.value))}
                    className="cfg-input cfg-num"
                  />
                </div>

                <div className="cfg-field">
                  <label htmlFor="cfg-pts-emp" className="cfg-label">
                    Empate (pts) <span className="cfg-req">*</span>
                  </label>
                  <input
                    id="cfg-pts-emp"
                    type="number"
                    inputMode="numeric"
                    autoComplete="off"
                    min={0}
                    max={5}
                    value={puntosEmpate}
                    onChange={(e) => setPuntosEmpate(Number(e.target.value))}
                    className="cfg-input cfg-num"
                  />
                </div>

                <div className="cfg-field">
                  <label htmlFor="cfg-pts-der" className="cfg-label">
                    Derrota (pts) <span className="cfg-req">*</span>
                  </label>
                  <input
                    id="cfg-pts-der"
                    type="number"
                    inputMode="numeric"
                    autoComplete="off"
                    min={0}
                    max={5}
                    value={puntosDerrota}
                    onChange={(e) => setPuntosDerrota(Number(e.target.value))}
                    className="cfg-input cfg-num"
                  />
                </div>

                <div className="cfg-field">
                  <div className="cfg-label-row">
                    <label htmlFor="cfg-tiempo" className="cfg-label">
                      Límite (min) <span className="cfg-req">*</span>
                    </label>
                    <span className="cfg-inline-hint">
                      {Math.max(0, tiempoLimiteMinutos) * 60}s
                    </span>
                  </div>
                  <input
                    id="cfg-tiempo"
                    type="number"
                    inputMode="numeric"
                    autoComplete="off"
                    min={1}
                    max={60}
                    value={tiempoLimiteMinutos}
                    onChange={(e) =>
                      setTiempoLimiteMinutos(Number(e.target.value))
                    }
                    className="cfg-input cfg-num"
                  />
                </div>

                <div className="cfg-field">
                  <div className="cfg-label-row">
                    <label htmlFor="cfg-tolerancia" className="cfg-label">
                      Tolerancia (g) <span className="cfg-req">*</span>
                    </label>
                    <span className="cfg-inline-hint">± cotejo</span>
                  </div>
                  <input
                    id="cfg-tolerancia"
                    type="number"
                    inputMode="numeric"
                    autoComplete="off"
                    min={1}
                    max={500}
                    value={toleranciaPesoGramos}
                    onChange={(e) =>
                      setToleranciaPesoGramos(Number(e.target.value))
                    }
                    className="cfg-input cfg-num"
                  />
                </div>

                <div className="cfg-field">
                  <div className="cfg-label-row">
                    <label htmlFor="cfg-inscripcion" className="cfg-label">
                      Inscripción / gallo <span className="cfg-req">*</span>
                    </label>
                    <span className="cfg-inline-hint">
                      {formatearSoles(tarifaInscripcionSoles)}
                    </span>
                  </div>
                  <div className="cfg-input-wrap">
                    <span className="cfg-prefix" aria-hidden="true">
                      S/
                    </span>
                    <input
                      id="cfg-inscripcion"
                      type="number"
                      inputMode="decimal"
                      autoComplete="off"
                      min={0}
                      step={1}
                      value={tarifaInscripcionSoles}
                      onChange={(e) => {
                        const val = Number(e.target.value);
                        setTarifaInscripcionSoles(Number.isFinite(val) ? val : 0);
                      }}
                      className="cfg-input cfg-num has-prefix"
                    />
                  </div>
                </div>
              </div>

              <div className="cfg-grid-2 cfg-row-top">
                <div className="cfg-field">
                  <div className="cfg-label-row">
                    <label htmlFor="cfg-ventana-apuestas" className="cfg-label">
                      Ventana de apuestas (min) <span className="cfg-req">*</span>
                    </label>
                    <span className="cfg-inline-hint">
                      {duracionVentanaMinutos * 60}s (5 a 10 min)
                    </span>
                  </div>
                  <select
                    id="cfg-ventana-apuestas"
                    autoComplete="off"
                    value={duracionVentanaMinutos}
                    onChange={(e) =>
                      setDuracionVentanaMinutos(Number(e.target.value) || 5)
                    }
                    className="cfg-input cfg-num"
                  >
                    {[5, 6, 7, 8, 9, 10].map((min) => (
                      <option key={min} value={min}>
                        {min} minutos ({min * 60}s)
                      </option>
                    ))}
                  </select>
                </div>

                <div className="cfg-field">
                  <span className="cfg-label">Apertura automática de apuestas</span>
                  <label
                    htmlFor="cfg-abrir-ventana-iniciar"
                    className="cfg-switch-row"
                  >
                    <input
                      id="cfg-abrir-ventana-iniciar"
                      type="checkbox"
                      role="switch"
                      className="cfg-switch"
                      checked={abrirVentanaApuestasAlIniciar}
                      onChange={(e) =>
                        setAbrirVentanaApuestasAlIniciar(e.target.checked)
                      }
                    />
                    <span>
                      Abrir ventana automáticamente al iniciar la pelea
                    </span>
                  </label>
                </div>
              </div>
            </fieldset>
          )}

          {pestanaActiva === "taquilla" && (
            <div
              id="cfg-panel-taquilla"
              aria-labelledby="cfg-tab-taquilla"
              className="cfg-pane"
              role="tabpanel"
            >
              <div className="cfg-section-head">
                <div>
                  <h3>Tarifas de taquilla (S/)</h3>
                  <p>
                    Tarifa infantil hasta 14 años. Las zonas en S/ 0.00 quedan
                    ocultas en caja.
                  </p>
                </div>
                {puedeGuardarTarifas ? (
                  <button
                    type="submit"
                    disabled={guardando}
                    aria-busy={guardando}
                    className="cfg-btn-primary"
                  >
                    {guardando ? "Guardando..." : "Guardar tarifas"}
                  </button>
                ) : (
                  <span className="cfg-req-pill">
                    {validacionEtapas.taquilla.ok
                      ? "Tarifas válidas"
                      : "Ajustar tarifas"}
                  </span>
                )}
              </div>

              <div className="cfg-grid-2">
                <div className="cfg-card is-required">
                  <div className="cfg-card-top">
                    <label
                      htmlFor="cfg-tarifa-adulto"
                      className="cfg-card-title"
                    >
                      General / Adulto <span className="cfg-req">*</span>
                    </label>
                    <span className="cfg-pill-state is-on">Obligatoria</span>
                  </div>
                  <div className="cfg-input-wrap">
                    <span className="cfg-prefix" aria-hidden="true">
                      S/
                    </span>
                    <input
                      id="cfg-tarifa-adulto"
                      type="number"
                      inputMode="decimal"
                      autoComplete="off"
                      min={0.01}
                      max={10000}
                      step={0.01}
                      disabled={estaFinalizado}
                      value={precioEntradaTaquillaSoles}
                      aria-invalid={tarifaAdultoInvalida || undefined}
                      onChange={(e) =>
                        setPrecioEntradaTaquillaSoles(Number(e.target.value))
                      }
                      className={`cfg-input cfg-num has-prefix ${
                        tarifaAdultoInvalida ? "is-invalid" : ""
                      }`}
                    />
                  </div>
                </div>

                <div className="cfg-card">
                  <div className="cfg-card-top">
                    <label htmlFor="cfg-tarifa-nino" className="cfg-card-title">
                      Entrada Niño <span className="cfg-req">*</span>
                    </label>
                    <span
                      className={`cfg-pill-state ${
                        precioEntradaNinoSoles > 0 ? "is-on" : "is-off"
                      }`}
                    >
                      {precioEntradaNinoSoles > 0 ? "Activa" : "Libre"}
                    </span>
                  </div>
                  <div className="cfg-input-wrap">
                    <span className="cfg-prefix" aria-hidden="true">
                      S/
                    </span>
                    <input
                      id="cfg-tarifa-nino"
                      type="number"
                      inputMode="decimal"
                      autoComplete="off"
                      min={0}
                      max={10000}
                      step={0.01}
                      disabled={estaFinalizado}
                      value={precioEntradaNinoSoles}
                      aria-invalid={tarifaNinoInvalida || undefined}
                      onChange={(e) =>
                        setPrecioEntradaNinoSoles(Number(e.target.value))
                      }
                      className={`cfg-input cfg-num has-prefix ${
                        tarifaNinoInvalida ? "is-invalid" : ""
                      }`}
                    />
                  </div>
                </div>

                <div className="cfg-card">
                  <div className="cfg-card-top">
                    <label
                      htmlFor="cfg-tarifa-estandar"
                      className="cfg-card-title"
                    >
                      Zona Estándar
                    </label>
                    <span
                      className={`cfg-pill-state ${
                        precioEntradaEstandarSoles > 0 ? "is-on" : "is-off"
                      }`}
                    >
                      {precioEntradaEstandarSoles > 0 ? "Habilitada" : "Oculta"}
                    </span>
                  </div>
                  <div className="cfg-input-wrap">
                    <span className="cfg-prefix" aria-hidden="true">
                      S/
                    </span>
                    <input
                      id="cfg-tarifa-estandar"
                      type="number"
                      inputMode="decimal"
                      autoComplete="off"
                      min={0}
                      max={10000}
                      step={0.01}
                      disabled={estaFinalizado}
                      value={precioEntradaEstandarSoles}
                      onChange={(e) =>
                        setPrecioEntradaEstandarSoles(Number(e.target.value))
                      }
                      className="cfg-input cfg-num has-prefix"
                    />
                  </div>
                </div>

                <div className="cfg-card">
                  <div className="cfg-card-top">
                    <label
                      htmlFor="cfg-tarifa-balcon"
                      className="cfg-card-title"
                    >
                      Zona Balcón
                    </label>
                    <span
                      className={`cfg-pill-state ${
                        precioEntradaBalconSoles > 0 ? "is-on" : "is-off"
                      }`}
                    >
                      {precioEntradaBalconSoles > 0 ? "Habilitada" : "Oculta"}
                    </span>
                  </div>
                  <div className="cfg-input-wrap">
                    <span className="cfg-prefix" aria-hidden="true">
                      S/
                    </span>
                    <input
                      id="cfg-tarifa-balcon"
                      type="number"
                      inputMode="decimal"
                      autoComplete="off"
                      min={0}
                      max={10000}
                      step={0.01}
                      disabled={estaFinalizado}
                      value={precioEntradaBalconSoles}
                      onChange={(e) =>
                        setPrecioEntradaBalconSoles(Number(e.target.value))
                      }
                      className="cfg-input cfg-num has-prefix"
                    />
                  </div>
                </div>
              </div>
            </div>
          )}

          {pestanaActiva === "finanzas" && (
            <fieldset
              id="cfg-panel-finanzas"
              aria-labelledby="cfg-tab-finanzas"
              disabled={esSoloLectura}
              className="cfg-pane"
              role="tabpanel"
            >
              <div className="cfg-section-head">
                <div>
                  <h3>Distribución del premio y comisiones por pelea</h3>
                  <p>
                    Define qué porcentaje del total de inscripciones va al
                    premio y la comisión del coliseo en apuestas.
                  </p>
                </div>

                {/* BOTÓN CREAR TORNEO: SOLO EN ETAPA 04 Y CUANDO TODO ESTÁ COMPLETO */}
                {puedeCrearTorneo ? (
                  <button
                    type="submit"
                    disabled={guardando}
                    aria-busy={guardando}
                    className="cfg-btn-primary"
                  >
                    {guardando ? "Creando torneo..." : "Crear torneo"}
                  </button>
                ) : (
                  <span className="cfg-req-pill">
                    {validacionEtapas.finanzas.ok
                      ? "Parámetros listos"
                      : "Revisar porcentajes"}
                  </span>
                )}
              </div>

              <div className="cfg-split-box">
                <div className="cfg-split-labels">
                  <span>
                    Para el premio (total de inscripciones):{" "}
                    <strong>{porcentajePozoPremios}%</strong>
                  </span>
                  <span>
                    Para la organización: <strong>{porcentajeCasa}%</strong>
                  </span>
                </div>
                <div className="cfg-split-bar" aria-hidden="true">
                  <div
                    className="cfg-split-fill"
                    style={{
                      width: `${Math.max(
                        0,
                        Math.min(100, porcentajePozoPremios)
                      )}%`,
                    }}
                  />
                </div>
              </div>

              <div className="cfg-grid-3">
                <div className="cfg-card">
                  <div className="cfg-card-head">
                    <label htmlFor="cfg-pozo" className="cfg-card-title">
                      Premio del torneo (pozo) <span className="cfg-req">*</span>
                    </label>
                    <p className="cfg-card-desc">
                      Porcentaje de todo lo recaudado en inscripciones destinado
                      al premio.
                    </p>
                  </div>
                  <div className="cfg-input-wrap">
                    <input
                      id="cfg-pozo"
                      type="number"
                      inputMode="decimal"
                      autoComplete="off"
                      min={1}
                      max={100}
                      step={1}
                      value={porcentajePozoPremios}
                      aria-invalid={pozoInvalido || undefined}
                      onChange={(e) =>
                        setPorcentajePozoPremios(Number(e.target.value))
                      }
                      className={`cfg-input cfg-num has-suffix ${
                        pozoInvalido ? "is-invalid" : ""
                      }`}
                    />
                    <span className="cfg-suffix" aria-hidden="true">
                      %
                    </span>
                  </div>
                </div>

                <div className="cfg-card">
                  <div className="cfg-card-head">
                    <label
                      htmlFor="cfg-comision-ganada"
                      className="cfg-card-title"
                    >
                      Comisión por peleas ganadas
                    </label>
                    <p className="cfg-card-desc">
                      Retención del coliseo sobre las apuestas cuando hay gallo
                      ganador.
                    </p>
                  </div>
                  <div className="cfg-input-wrap">
                    <input
                      id="cfg-comision-ganada"
                      type="number"
                      inputMode="decimal"
                      autoComplete="off"
                      min={0}
                      max={100}
                      step={0.5}
                      value={porcentajeComisionApuesta}
                      onChange={(e) =>
                        setPorcentajeComisionApuesta(Number(e.target.value))
                      }
                      className="cfg-input cfg-num has-suffix"
                    />
                    <span className="cfg-suffix" aria-hidden="true">
                      %
                    </span>
                  </div>
                </div>

                <div className="cfg-card">
                  <div className="cfg-card-head">
                    <label
                      htmlFor="cfg-comision-empate"
                      className="cfg-card-title"
                    >
                      Comisión por empate / nula
                    </label>
                    <p className="cfg-card-desc">
                      Retención del coliseo en peleas que quedan tablas, empate
                      o nulas.
                    </p>
                  </div>
                  <div className="cfg-input-wrap">
                    <input
                      id="cfg-comision-empate"
                      type="number"
                      inputMode="decimal"
                      autoComplete="off"
                      min={0}
                      max={100}
                      step={0.5}
                      value={porcentajeComisionEmpate}
                      onChange={(e) =>
                        setPorcentajeComisionEmpate(Number(e.target.value))
                      }
                      className="cfg-input cfg-num has-suffix"
                    />
                    <span className="cfg-suffix" aria-hidden="true">
                      %
                    </span>
                  </div>
                </div>
              </div>
            </fieldset>
          )}
        </div>

        {/* PANEL DERECHO: RESUMEN PROGRESIVO EN VIVO */}
        <aside className="cfg-summary" aria-label="Resumen en tiempo real">
          <div className="cfg-summary-top">
            <div className="cfg-summary-head">
              <span>Resumen en vivo</span>
              <strong>{fechaInput || VACIO}</strong>
            </div>

            <div className="cfg-summary-title">
              <span className={!nombre.trim() ? "is-placeholder" : ""}>
                {nombre.trim() || VACIO}
              </span>
              <small className={!ubicacion.trim() ? "is-placeholder" : ""}>
                {ubicacion.trim() || VACIO}
              </small>
            </div>
          </div>

          <div className="cfg-kpi-grid">
            <div className="cfg-kpi">
              <span>Puntos</span>
              <strong
                className={!mostrarReglamentoEnResumen ? "is-placeholder" : ""}
              >
                {mostrarReglamentoEnResumen
                  ? `${puntosVictoria}/${puntosEmpate}/${puntosDerrota}`
                  : VACIO}
              </strong>
            </div>
            <div className="cfg-kpi">
              <span>Combate</span>
              <strong
                className={!mostrarReglamentoEnResumen ? "is-placeholder" : ""}
              >
                {mostrarReglamentoEnResumen
                  ? `${tiempoLimiteMinutos} min`
                  : VACIO}
              </strong>
            </div>
            <div className="cfg-kpi">
              <span>Tolerancia</span>
              <strong
                className={!mostrarReglamentoEnResumen ? "is-placeholder" : ""}
              >
                {mostrarReglamentoEnResumen
                  ? `±${toleranciaPesoGramos} g`
                  : VACIO}
              </strong>
            </div>
            <div className="cfg-kpi">
              <span>Inscripción</span>
              <strong
                className={!mostrarReglamentoEnResumen ? "is-placeholder" : ""}
              >
                {mostrarReglamentoEnResumen
                  ? formatearSoles(tarifaInscripcionSoles)
                  : VACIO}
              </strong>
            </div>
          </div>

          <div className="cfg-summary-list">
            <div className="cfg-summary-row">
              <span>Entrada Adulto</span>
              <strong
                className={!mostrarTaquillaEnResumen ? "is-placeholder" : ""}
              >
                {mostrarTaquillaEnResumen
                  ? formatearSoles(precioEntradaTaquillaSoles)
                  : VACIO}
              </strong>
            </div>
            <div className="cfg-summary-row">
              <span>Entrada Niño</span>
              <strong
                className={!mostrarTaquillaEnResumen ? "is-placeholder" : ""}
              >
                {mostrarTaquillaEnResumen
                  ? formatearSoles(precioEntradaNinoSoles)
                  : VACIO}
              </strong>
            </div>
            <div className="cfg-summary-row">
              <span>Zonas extra</span>
              <strong
                className={!mostrarTaquillaEnResumen ? "is-placeholder" : ""}
              >
                {mostrarTaquillaEnResumen ? textoZonasExtra : VACIO}
              </strong>
            </div>
            <div className="cfg-summary-row">
              <span>Premio / Comis.</span>
              <strong
                className={!mostrarFinanzasEnResumen ? "is-placeholder" : ""}
              >
                {mostrarFinanzasEnResumen
                  ? `${porcentajePozoPremios}% · ${porcentajeComisionApuesta}% / ${porcentajeComisionEmpate}%`
                  : VACIO}
              </strong>
            </div>
          </div>
        </aside>
      </form>

      {/* VENTANA MODAL: FASE OPERATIVA (portal: evita el contenedor con contención de layout) */}
      {modalEstadoAbierto &&
        evento &&
        alCambiarEstado &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            className="cfg-modal-backdrop"
            onClick={() => !cambiandoEstado && setModalEstadoAbierto(false)}
            role="presentation"
          >
            <div
              ref={modalRef}
              className="cfg-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="cfg-modal-titulo"
              tabIndex={-1}
              onClick={(e) => e.stopPropagation()}
              onKeyDown={atraparFocoModal}
            >
              <div className="cfg-modal-head">
                <div>
                  <span className="cfg-eyebrow">Control de coliseo</span>
                  <h3 id="cfg-modal-titulo">Fase operativa del evento</h3>
                </div>
                <button
                  type="button"
                  className="cfg-modal-close"
                  disabled={cambiandoEstado}
                  onClick={() => setModalEstadoAbierto(false)}
                  aria-label="Cerrar ventana"
                >
                  ✕
                </button>
              </div>

              {estaFinalizado ? (
                <p className="cfg-modal-locked">
                  Este torneo fue cerrado oficialmente mediante acta y no admite
                  cambios de estado.
                </p>
              ) : (
                <div className="cfg-modal-grid" aria-busy={cambiandoEstado}>
                  {ESTADOS_OPERATIVOS.map((opcion) => {
                    const activo = evento.estado === opcion.valor;
                    return (
                      <button
                        key={opcion.valor}
                        type="button"
                        disabled={cambiandoEstado || activo}
                        onClick={() => void manejarCambioEstado(opcion.valor)}
                        className={`cfg-estado-card ${activo ? "is-active" : ""}`}
                        aria-pressed={activo}
                      >
                        <div className="cfg-estado-card-top">
                          <span className="cfg-estado-num">{opcion.paso}</span>
                          {activo && (
                            <span className="cfg-pill-state is-on">Actual</span>
                          )}
                        </div>
                        <strong>{opcion.etiqueta}</strong>
                        <small>{opcion.detalle}</small>
                      </button>
                    );
                  })}
                </div>
              )}

              <div className="cfg-modal-foot">
                {!estaFinalizado && (
                  <Link
                    href="/acta"
                    className="cfg-btn-acta"
                    onClick={() => setModalEstadoAbierto(false)}
                  >
                    <IconoEscudo className="cfg-btn-icon" />
                    <span>Ir a cierre definitivo (Acta)</span>
                  </Link>
                )}
                <button
                  type="button"
                  className="cfg-btn-ghost"
                  disabled={cambiandoEstado}
                  onClick={() => setModalEstadoAbierto(false)}
                >
                  Cerrar
                </button>
              </div>
            </div>
          </div>,
          document.body
        )}

      <style>{`
        .cfg-shell,
        .cfg-modal-backdrop {
          --cfg-bg: #ffffff;
          --cfg-surface: #f8fafc;
          --cfg-surface-2: #eef2f7;
          --cfg-border: #e2e8f0;
          --cfg-border-strong: #d0dae7;
          --cfg-text: #111827;
          --cfg-muted: #64748b;
          --cfg-placeholder: #94a3b8;
          --cfg-accent: #172042;
          --cfg-accent-soft: rgba(23, 32, 66, 0.08);
          --cfg-accent-text: #ffffff;
          --cfg-hl: #f96715;
          --cfg-grad: linear-gradient(180deg, #1b244a 0%, #131a38 100%);
          --cfg-input-bg: #ffffff;
          --cfg-ok: #047857;
          --cfg-ok-bg: #dcfce7;
          --cfg-warn: #b45309;
          --cfg-warn-bg: #fef3c7;
          color-scheme: light;
        }

        .cfg-shell {
          position: relative;
          display: flex;
          flex-direction: column;
          width: 100%;
          min-width: 0;
          border: 1px solid var(--cfg-border);
          border-radius: 14px;
          background: var(--cfg-bg);
          color: var(--cfg-text);
          overflow: hidden;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.04),
            0 4px 16px rgba(15, 23, 42, 0.04);
          container-type: inline-size;
          container-name: cfg;
        }

        /* Altura fija solo en escritorio con altura suficiente; en el resto, fluye */
        @media (min-width: 921px) and (min-height: 700px) {
          .cfg-shell {
            height: clamp(395px, calc(100dvh - 300px), 495px);
          }
        }

        /* BARRA SUPERIOR */
        .cfg-nav-bar {
          position: relative;
          display: grid;
          grid-template-columns: minmax(0, 1fr) auto;
          align-items: center;
          gap: 12px;
          padding: 9px 18px;
          background: var(--cfg-surface);
          border-bottom: 1px solid var(--cfg-border);
          flex-shrink: 0;
        }
        .cfg-tabs {
          display: flex;
          align-items: center;
          gap: 6px;
          min-width: 0;
          padding: 3px;
          margin: -3px;
          overflow-x: auto;
          scrollbar-width: none;
        }
        .cfg-tabs::-webkit-scrollbar { display: none; }
        .cfg-tab {
          position: relative;
          flex-shrink: 0;
          display: inline-flex;
          align-items: center;
          gap: 7px;
          height: 32px;
          padding: 0 11px;
          border-radius: 9px;
          border: 1px solid transparent;
          background: transparent;
          color: var(--cfg-muted);
          font: inherit;
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
          transition: color 0.15s ease, background 0.15s ease,
            border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .cfg-tab:hover:not(.is-locked) {
          color: var(--cfg-text);
          background: var(--cfg-surface-2);
        }
        .cfg-tab.is-active {
          color: var(--cfg-text);
          background: var(--cfg-bg);
          border-color: var(--cfg-border-strong);
          box-shadow: 0 1px 3px rgba(15, 23, 42, 0.08);
        }
        .cfg-tab.is-locked {
          opacity: 0.5;
          cursor: not-allowed;
        }
        .cfg-tab-num {
          display: inline-grid;
          place-items: center;
          min-width: 18px;
          height: 18px;
          padding: 0 4px;
          border-radius: 5px;
          font-size: 10px;
          font-weight: 800;
          font-variant-numeric: tabular-nums;
          color: var(--cfg-accent);
          background: var(--cfg-accent-soft);
        }
        .cfg-tab.is-done .cfg-tab-num {
          color: var(--cfg-ok);
          background: var(--cfg-ok-bg);
        }
        .cfg-tab.is-warn .cfg-tab-num {
          color: var(--cfg-warn);
          background: var(--cfg-warn-bg);
        }
        .cfg-tab-badge {
          font-size: 9.5px;
          font-weight: 700;
          padding: 1px 6px;
          border-radius: 999px;
          background: var(--cfg-accent-soft);
          color: var(--cfg-accent);
        }

        .cfg-nav-right {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }
        .cfg-step-badge {
          font-size: 11px;
          font-weight: 700;
          color: var(--cfg-muted);
          padding: 5px 11px;
          border-radius: 999px;
          background: var(--cfg-bg);
          border: 1px solid var(--cfg-border);
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
        }
        .cfg-status-trigger,
        .cfg-btn-acta {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          height: 32px;
          padding: 0 11px;
          border-radius: 9px;
          border: 1px solid var(--cfg-border-strong);
          background: var(--cfg-bg);
          color: var(--cfg-text);
          font: inherit;
          font-size: 12px;
          font-weight: 600;
          text-decoration: none;
          white-space: nowrap;
          cursor: pointer;
          transition: border-color 0.15s ease, background 0.15s ease;
        }
        .cfg-status-trigger:hover:not(:disabled),
        .cfg-btn-acta:hover { border-color: var(--cfg-accent); }
        .cfg-status-trigger:disabled { cursor: default; }
        .cfg-btn-icon {
          width: 14px;
          height: 14px;
          flex-shrink: 0;
        }
        .cfg-dot {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: var(--cfg-accent);
          flex-shrink: 0;
        }
        .cfg-status-trigger[data-estado="Configuracion"] .cfg-dot { background: var(--cfg-placeholder); }
        .cfg-status-trigger[data-estado="InscripcionAbierta"] .cfg-dot { background: #10b981; }
        .cfg-status-trigger[data-estado="InscripcionCerrada"] .cfg-dot { background: var(--cfg-warn); }
        .cfg-status-trigger[data-estado="EnProgreso"] .cfg-dot { background: var(--cfg-hl); }
        .cfg-status-trigger[data-estado="Finalizado"] .cfg-dot { background: var(--cfg-muted); }
        .cfg-status-cta {
          padding: 1px 6px;
          border-radius: 5px;
          background: var(--cfg-accent-soft);
          color: var(--cfg-accent);
          font-size: 10.5px;
          font-weight: 700;
        }

        .cfg-progress-track {
          position: absolute;
          left: 0;
          right: 0;
          bottom: -1px;
          height: 2px;
        }
        .cfg-progress-fill {
          height: 100%;
          background: var(--cfg-hl);
          transition: width 0.25s ease;
        }

        /* ÁREA DE TRABAJO */
        .cfg-workspace {
          flex: 1 1 auto;
          min-height: 0;
          display: grid;
          grid-template-columns: minmax(0, 1fr) clamp(240px, 34cqi, 292px);
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        .cfg-panel-main {
          min-width: 0;
          padding: clamp(14px, 3.2cqi, 26px);
          display: flex;
          flex-direction: column;
          justify-content: center;
        }
        .cfg-pane {
          min-width: 0;
          margin: 0;
          padding: 0;
          border: none;
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .cfg-section-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px 12px;
          flex-wrap: wrap;
        }
        .cfg-section-head h3 {
          margin: 0;
          font-size: 15px;
          font-weight: 700;
          letter-spacing: -0.01em;
          line-height: 1.3;
        }
        .cfg-section-head p {
          margin: 3px 0 0;
          font-size: 12.5px;
          line-height: 1.4;
          color: var(--cfg-muted);
        }
        .cfg-req-pill {
          font-size: 10.5px;
          font-weight: 700;
          padding: 4px 10px;
          border-radius: 999px;
          background: var(--cfg-surface);
          border: 1px solid var(--cfg-border);
          color: var(--cfg-muted);
          white-space: nowrap;
        }

        /* GRIDS */
        .cfg-grid-2 {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
        }
        .cfg-grid-3 {
          display: grid;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 14px;
        }
        .cfg-row-top { margin-top: 2px; }
        .cfg-span-2 { grid-column: span 2; }
        .cfg-span-3 { grid-column: span 3; }

        /* CAMPOS */
        .cfg-field {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }
        .cfg-label-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          margin-bottom: 6px;
        }
        .cfg-label {
          margin-bottom: 6px;
          font-size: 12px;
          font-weight: 600;
          color: var(--cfg-muted);
        }
        .cfg-label-row .cfg-label { margin-bottom: 0; }
        .cfg-req { color: var(--cfg-hl); }
        .cfg-opt-tag {
          font-size: 10.5px;
          font-weight: 600;
          color: var(--cfg-muted);
          opacity: 0.75;
        }
        .cfg-inline-hint {
          font-size: 11px;
          font-weight: 600;
          color: var(--cfg-accent);
          white-space: nowrap;
          font-variant-numeric: tabular-nums;
        }
        .cfg-input-wrap {
          position: relative;
          display: flex;
          align-items: center;
        }
        .cfg-prefix,
        .cfg-suffix {
          position: absolute;
          font-size: 12.5px;
          font-weight: 700;
          color: var(--cfg-muted);
          pointer-events: none;
        }
        .cfg-prefix { left: 12px; }
        .cfg-suffix { right: 12px; }

        .cfg-input {
          width: 100%;
          min-width: 0;
          height: 42px;
          padding: 0 13px;
          border: 1px solid var(--cfg-border-strong);
          border-radius: 10px;
          background: var(--cfg-input-bg);
          color: var(--cfg-text);
          font: inherit;
          font-size: 14px;
          font-weight: 600;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
        }
        .cfg-input::placeholder {
          color: var(--cfg-placeholder);
          font-weight: 500;
        }
        .cfg-input.has-prefix { padding-left: 32px; }
        .cfg-input.has-suffix { padding-right: 30px; }
        .cfg-num { font-variant-numeric: tabular-nums; }
        .cfg-input:focus {
          outline: none;
          border-color: var(--cfg-accent);
          box-shadow: 0 0 0 3px var(--cfg-accent-soft);
        }
        .cfg-input.is-invalid {
          border-color: var(--cfg-warn);
          box-shadow: 0 0 0 2px var(--cfg-warn-bg);
        }
        .cfg-input:disabled {
          background: var(--cfg-surface);
          color: var(--cfg-text);
          -webkit-text-fill-color: var(--cfg-text);
          opacity: 1;
          cursor: not-allowed;
        }
        select.cfg-input {
          appearance: none;
          padding-right: 34px;
          background-image: url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='12' viewBox='0 0 12 12' fill='none' stroke='%2364748b' stroke-width='1.8' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M2.5 4.5 6 8l3.5-3.5'/%3E%3C/svg%3E");
          background-repeat: no-repeat;
          background-position: right 12px center;
          cursor: pointer;
        }
        select.cfg-input:disabled { cursor: not-allowed; }

        /* INTERRUPTOR */
        .cfg-switch-row {
          display: flex;
          align-items: center;
          gap: 10px;
          min-height: 42px;
          font-size: 13px;
          line-height: 1.35;
          cursor: pointer;
        }
        .cfg-pane:disabled .cfg-switch-row { cursor: not-allowed; }
        .cfg-switch {
          appearance: none;
          position: relative;
          flex-shrink: 0;
          width: 34px;
          height: 20px;
          margin: 0;
          border-radius: 999px;
          background: #cbd5e1;
          cursor: inherit;
          transition: background 0.15s ease;
        }
        .cfg-switch::after {
          content: "";
          position: absolute;
          top: 2px;
          left: 2px;
          width: 16px;
          height: 16px;
          border-radius: 50%;
          background: #ffffff;
          box-shadow: 0 1px 2px rgba(15, 23, 42, 0.25);
          transition: transform 0.15s ease;
        }
        .cfg-switch:checked { background: var(--cfg-accent); }
        .cfg-switch:checked::after { transform: translateX(14px); }
        .cfg-switch:disabled { opacity: 0.6; }

        /* TARJETAS */
        .cfg-card {
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 9px;
          min-width: 0;
          padding: 12px 14px;
          border-radius: 12px;
          border: 1px solid var(--cfg-border);
          background: var(--cfg-surface);
        }
        .cfg-card.is-required { border-color: rgba(23, 32, 66, 0.2); }
        .cfg-card-head {
          display: flex;
          flex-direction: column;
          gap: 3px;
        }
        .cfg-card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 6px;
        }
        .cfg-card-title {
          font-size: 12.5px;
          font-weight: 700;
          color: var(--cfg-text);
        }
        .cfg-card-desc {
          margin: 0;
          font-size: 11.5px;
          line-height: 1.35;
          color: var(--cfg-muted);
        }
        .cfg-pill-state {
          font-size: 10px;
          font-weight: 700;
          padding: 2px 8px;
          border-radius: 999px;
          white-space: nowrap;
        }
        .cfg-pill-state.is-on { background: var(--cfg-ok-bg); color: var(--cfg-ok); }
        .cfg-pill-state.is-off { background: var(--cfg-surface-2); color: var(--cfg-muted); }

        /* BARRA DE REPARTO */
        .cfg-split-box {
          padding: 11px 14px;
          border-radius: 12px;
          border: 1px solid var(--cfg-border);
          background: var(--cfg-surface);
          display: flex;
          flex-direction: column;
          gap: 7px;
        }
        .cfg-split-labels {
          display: flex;
          flex-wrap: wrap;
          justify-content: space-between;
          gap: 4px 12px;
          font-size: 12px;
          color: var(--cfg-muted);
        }
        .cfg-split-labels strong {
          color: var(--cfg-text);
          font-variant-numeric: tabular-nums;
        }
        .cfg-split-bar {
          height: 7px;
          border-radius: 999px;
          background: var(--cfg-surface-2);
          overflow: hidden;
        }
        .cfg-split-fill {
          height: 100%;
          border-radius: 999px;
          background: var(--cfg-accent);
          transition: width 0.2s ease;
        }

        /* BOTONES */
        .cfg-btn-ghost {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          height: 34px;
          padding: 0 14px;
          border-radius: 9px;
          border: 1px solid var(--cfg-border-strong);
          background: transparent;
          color: var(--cfg-text);
          font: inherit;
          font-size: 12.5px;
          font-weight: 600;
          cursor: pointer;
          transition: border-color 0.15s ease;
        }
        .cfg-btn-ghost:hover:not(:disabled) { border-color: var(--cfg-accent); }
        .cfg-btn-ghost:disabled { opacity: 0.55; cursor: default; }
        .cfg-btn-primary {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          height: 36px;
          padding: 0 18px;
          border-radius: 9px;
          border: 1px solid #131a38;
          background: var(--cfg-grad);
          color: var(--cfg-accent-text);
          font: inherit;
          font-size: 13px;
          font-weight: 700;
          white-space: nowrap;
          cursor: pointer;
          box-shadow: 0 1px 2px rgba(19, 26, 56, 0.18),
            0 4px 10px rgba(19, 26, 56, 0.14);
          transition: filter 0.15s ease, box-shadow 0.15s ease;
        }
        .cfg-btn-primary:hover:not(:disabled) { filter: brightness(1.12); }
        .cfg-btn-primary:active:not(:disabled) { filter: brightness(0.96); }
        .cfg-btn-primary:disabled { opacity: 0.6; cursor: default; box-shadow: none; }
        .cfg-btn-primary[aria-busy="true"]::after {
          content: "";
          width: 12px;
          height: 12px;
          margin-left: 8px;
          border: 2px solid rgba(255, 255, 255, 0.35);
          border-top-color: #ffffff;
          border-radius: 50%;
          animation: cfg-spin 0.7s linear infinite;
        }

        /* PANEL DERECHO: RESUMEN */
        .cfg-summary {
          min-width: 0;
          padding: 20px 18px;
          background: var(--cfg-surface);
          border-left: 1px solid var(--cfg-border);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 14px;
        }
        .cfg-summary-top {
          display: flex;
          flex-direction: column;
          gap: 6px;
          min-width: 0;
        }
        .cfg-summary-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.04em;
          color: var(--cfg-muted);
        }
        .cfg-summary-head strong {
          color: var(--cfg-accent);
          font-variant-numeric: tabular-nums;
        }
        .cfg-summary-title {
          font-size: 15px;
          font-weight: 700;
          line-height: 1.3;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .cfg-summary-title small {
          display: block;
          margin-top: 2px;
          font-size: 12px;
          font-weight: 500;
          color: var(--cfg-muted);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .cfg-summary .is-placeholder {
          color: var(--cfg-placeholder);
          letter-spacing: 0.04em;
          font-weight: 600;
        }
        .cfg-kpi-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
        }
        .cfg-kpi {
          min-width: 0;
          padding: 9px 10px;
          border-radius: 10px;
          background: var(--cfg-bg);
          border: 1px solid var(--cfg-border);
          display: flex;
          flex-direction: column;
          gap: 3px;
        }
        .cfg-kpi span {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.02em;
          color: var(--cfg-muted);
        }
        .cfg-kpi strong {
          font-size: 13px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          overflow-wrap: anywhere;
        }
        .cfg-summary-list {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding-top: 12px;
          border-top: 1px solid var(--cfg-border);
        }
        .cfg-summary-row {
          display: flex;
          align-items: baseline;
          justify-content: space-between;
          gap: 8px;
          font-size: 12px;
        }
        .cfg-summary-row span {
          color: var(--cfg-muted);
          flex-shrink: 0;
        }
        .cfg-summary-row strong {
          min-width: 0;
          font-weight: 600;
          font-variant-numeric: tabular-nums;
          text-align: right;
          overflow-wrap: anywhere;
        }

        /* MODAL */
        .cfg-eyebrow {
          font-size: 10.5px;
          font-weight: 700;
          letter-spacing: 0.02em;
          color: var(--cfg-accent);
        }
        .cfg-modal-backdrop {
          position: fixed;
          inset: 0;
          z-index: 60;
          display: grid;
          place-items: center;
          padding: 16px;
          background: rgba(8, 10, 14, 0.6);
          backdrop-filter: blur(4px);
          animation: cfg-fade 0.15s ease-out;
        }
        .cfg-modal {
          display: flex;
          flex-direction: column;
          width: min(540px, 100%);
          max-height: calc(100dvh - 32px);
          border-radius: 14px;
          border: 1px solid var(--cfg-border-strong);
          background: var(--cfg-bg);
          color: var(--cfg-text);
          overflow: hidden;
          box-shadow: 0 12px 40px rgba(15, 23, 42, 0.22);
          animation: cfg-rise 0.18s ease-out;
        }
        .cfg-modal:focus { outline: none; }
        .cfg-modal-head {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 12px;
          padding: 14px 18px;
          background: var(--cfg-surface);
          border-bottom: 1px solid var(--cfg-border);
          flex-shrink: 0;
        }
        .cfg-modal-head h3 {
          margin: 2px 0 0;
          font-size: 15px;
          font-weight: 700;
        }
        .cfg-modal-close {
          width: 30px;
          height: 30px;
          flex-shrink: 0;
          border-radius: 8px;
          border: 1px solid var(--cfg-border);
          background: var(--cfg-bg);
          color: var(--cfg-muted);
          font: inherit;
          cursor: pointer;
          transition: border-color 0.15s ease, color 0.15s ease;
        }
        .cfg-modal-close:hover:not(:disabled) {
          border-color: var(--cfg-accent);
          color: var(--cfg-text);
        }
        .cfg-modal-close:disabled { opacity: 0.5; cursor: default; }
        .cfg-modal-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
          padding: 16px 18px;
          overflow-y: auto;
          overscroll-behavior: contain;
        }
        .cfg-estado-card {
          display: flex;
          flex-direction: column;
          gap: 4px;
          min-width: 0;
          padding: 11px 12px;
          border-radius: 10px;
          border: 1px solid var(--cfg-border-strong);
          background: var(--cfg-surface);
          color: var(--cfg-text);
          font: inherit;
          text-align: left;
          cursor: pointer;
          transition: border-color 0.15s ease, background 0.15s ease;
        }
        .cfg-estado-card:hover:not(:disabled) { border-color: var(--cfg-accent); }
        .cfg-estado-card:disabled:not(.is-active) {
          opacity: 0.6;
          cursor: not-allowed;
        }
        .cfg-estado-card.is-active {
          border-color: var(--cfg-accent);
          background: var(--cfg-accent-soft);
          cursor: default;
        }
        .cfg-estado-card-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
        }
        .cfg-estado-num {
          font-size: 10px;
          font-weight: 800;
          font-variant-numeric: tabular-nums;
          color: var(--cfg-accent);
        }
        .cfg-estado-card strong { font-size: 13px; }
        .cfg-estado-card small {
          font-size: 11px;
          color: var(--cfg-muted);
          line-height: 1.3;
        }
        .cfg-modal-locked {
          margin: 0;
          padding: 18px;
          font-size: 12.5px;
          line-height: 1.45;
          color: var(--cfg-muted);
        }
        .cfg-modal-foot {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 10px 18px;
          background: var(--cfg-surface);
          border-top: 1px solid var(--cfg-border);
          flex-shrink: 0;
        }
        .cfg-modal-foot .cfg-btn-ghost { margin-left: auto; }

        /* FOCO VISIBLE */
        .cfg-tab:focus-visible,
        .cfg-status-trigger:focus-visible,
        .cfg-btn-acta:focus-visible,
        .cfg-btn-primary:focus-visible,
        .cfg-btn-ghost:focus-visible,
        .cfg-modal-close:focus-visible,
        .cfg-estado-card:focus-visible,
        .cfg-switch:focus-visible {
          outline: 2px solid var(--cfg-accent);
          outline-offset: 2px;
        }
        .cfg-btn-primary:focus-visible { outline-color: var(--cfg-hl); }

        @keyframes cfg-fade {
          from { opacity: 0; }
          to { opacity: 1; }
        }
        @keyframes cfg-rise {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }
        @keyframes cfg-spin {
          to { transform: rotate(360deg); }
        }

        /* RESPONSIVE: según el ancho del contenedor (p. ej. con el sidebar abierto) */
        @container cfg (max-width: 820px) {
          .cfg-workspace { grid-template-columns: minmax(0, 1fr); }
          .cfg-summary {
            border-left: none;
            border-top: 1px solid var(--cfg-border);
          }
          .cfg-kpi-grid { grid-template-columns: repeat(4, minmax(0, 1fr)); }
        }
        @container cfg (max-width: 600px) {
          .cfg-nav-bar { padding: 8px 12px; }
          .cfg-summary { padding: 14px; }
          .cfg-kpi-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .cfg-grid-3 { grid-template-columns: repeat(2, minmax(0, 1fr)); }
          .cfg-span-3 { grid-column: span 2; }
        }
        @container cfg (max-width: 520px) {
          .cfg-nav-bar {
            grid-template-columns: minmax(0, 1fr);
            gap: 8px;
          }
          .cfg-nav-right { justify-content: space-between; }
          .cfg-tab:not(.is-active) { padding: 0 8px; }
          .cfg-tab:not(.is-active) .cfg-tab-label {
            position: absolute;
            width: 1px;
            height: 1px;
            overflow: hidden;
            clip: rect(0 0 0 0);
            white-space: nowrap;
          }
        }
        @container cfg (max-width: 440px) {
          .cfg-grid-2,
          .cfg-grid-3 { grid-template-columns: minmax(0, 1fr); }
          .cfg-span-2,
          .cfg-span-3 { grid-column: span 1; }
          .cfg-pane { gap: 14px; }
          .cfg-section-head .cfg-btn-primary { width: 100%; }
          .cfg-kpi-grid { gap: 6px; }
        }

        /* RESPONSIVE: viewport */
        @media (max-width: 640px), (pointer: coarse) {
          .cfg-input { font-size: 16px; }
          .cfg-tab,
          .cfg-status-trigger,
          .cfg-btn-acta { height: 36px; }
          .cfg-btn-ghost { height: 38px; }
          .cfg-btn-primary { height: 40px; }
        }
        @media (max-width: 640px) {
          .cfg-modal-backdrop {
            place-items: end stretch;
            padding: 0;
          }
          .cfg-modal {
            width: 100%;
            max-height: calc(100dvh - 24px);
            border-radius: 14px 14px 0 0;
            border-bottom: none;
            animation-name: cfg-rise;
          }
          .cfg-modal-grid {
            grid-template-columns: minmax(0, 1fr);
            padding: 14px;
          }
          .cfg-modal-head { padding: 12px 14px; }
          .cfg-modal-foot {
            flex-direction: column;
            align-items: stretch;
            padding: 10px 14px calc(10px + env(safe-area-inset-bottom, 0px));
          }
          .cfg-modal-foot .cfg-btn-ghost { margin-left: 0; }
        }

        /* Poca altura (landscape móvil): compacta y oculta lo secundario */
        @media (max-height: 600px) {
          .cfg-section-head p,
          .cfg-eyebrow { display: none; }
          .cfg-panel-main { padding-block: 12px; }
          .cfg-pane { gap: 10px; }
          .cfg-input { height: 38px; }
          .cfg-summary { padding-block: 12px; gap: 10px; }
          .cfg-kpi { padding: 6px 8px; }
          .cfg-modal-grid { padding: 10px 14px; gap: 8px; }
        }

        @media (prefers-reduced-motion: reduce) {
          .cfg-shell *,
          .cfg-modal-backdrop,
          .cfg-modal-backdrop * {
            animation-duration: 0.01ms !important;
            animation-iteration-count: 1 !important;
            transition-duration: 0.01ms !important;
          }
        }
      `}</style>
    </div>
  );
}