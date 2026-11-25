"use client";

import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { LibroApuestasTabla } from "@/componentes/apuestas/LibroApuestasTabla";
import {
  ModalConfirmacionApuesta,
  type SolicitudConfirmacionApuesta,
} from "@/componentes/apuestas/ModalConfirmacionApuesta";
import { ModalTicketTermicoApuesta } from "@/componentes/apuestas/ModalTicketTermicoApuesta";
import { TerminalRegistroRapido } from "@/componentes/apuestas/TerminalRegistroRapido";
import { VentanillaLiquidacionPagos } from "@/componentes/apuestas/VentanillaLiquidacionPagos";
import {
  calcularVistaPreviaLiquidacion,
  formatearSoles,
  obtenerMensajeErrorApi,
} from "@/componentes/apuestas/utilidadesApuestas";
import { useAccionPerfil } from "@/contexto/AccionPerfilContexto";
import { useEvento } from "@/contexto/EventoContexto";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import {
  usePulsoOperativo,
  type DatosPulsoOperativo,
} from "@/contexto/PulsoOperativoContexto";
import { apiGallera } from "@/servicios/apiServicio";
import { useApuestasEnVivo } from "@/servicios/useApuestasEnVivo";
import type {
  AporteApuesta,
  PactoApuesta,
  PeticionRegistrarPactoDirecto,
  PeticionRegistrarPactoGrupal,
  ResumenApuestasPelea,
  ResumenPeleaApuestasLigero,
} from "@/types/gallera";

type PestanaApuestas = "reportes" | "terminal" | "libro" | "liquidacion";

export default function PaginaApuestas() {
  return (
    <ProtectorRuta
      rolesPermitidos={["Administrador", "OperadorApuestas"]}
      tituloModulo="Apuestas"
      requiereEventoActivo
    >
      <ContenidoPaginaApuestas />
    </ProtectorRuta>
  );
}

function ContenidoPaginaApuestas() {
  const { eventoActual } = useEvento();
  const { establecerAccionPerfil } = useAccionPerfil();
  const { establecerPulsoOperativo } = usePulsoOperativo();

  const {
    resumenLigero,
    peleaActiva,
    peleaLiquidacion,
    ultimoDictamenRecibidoId,
    apostadoresFrecuentes,
    cargandoInicial,
    cargandoPelea,
    actualizando,
    error,
    setError,
    seleccionarPelea,
    refrescarTodo,
    recargarConIndicador,
  } = useApuestasEnVivo(eventoActual?.id);

  const [pestanaActiva, setPestanaActiva] =
    useState<PestanaApuestas>("terminal");
  const hidratadoEstadoApuestasRef = useRef<string | null>(null);

  useEffect(() => {
    if (typeof window === "undefined" || !eventoActual?.id) return;
    const clave = `gallera:apuestas:estado:${eventoActual.id}`;
    if (hidratadoEstadoApuestasRef.current === clave) return;
    hidratadoEstadoApuestasRef.current = clave;
    try {
      const guardado = window.sessionStorage.getItem(clave);
      if (!guardado) return;
      const datos = JSON.parse(guardado) as {
        pestanaActiva?: PestanaApuestas;
      };
      Promise.resolve().then(() => {
        if (
          datos.pestanaActiva === "terminal" ||
          datos.pestanaActiva === "libro" ||
          datos.pestanaActiva === "liquidacion" ||
          datos.pestanaActiva === "reportes"
        ) {
          setPestanaActiva(datos.pestanaActiva);
        } else {
          setPestanaActiva("terminal");
        }
      });
    } catch {
      // Ignorar datos corruptos en sessionStorage
    }
  }, [eventoActual?.id]);

  useEffect(() => {
    if (typeof window === "undefined" || !eventoActual?.id) return;
    const clave = `gallera:apuestas:estado:${eventoActual.id}`;
    if (hidratadoEstadoApuestasRef.current !== clave) return;
    try {
      window.sessionStorage.setItem(
        clave,
        JSON.stringify({ pestanaActiva })
      );
    } catch {
      // Ignorar errores de cuota de sessionStorage
    }
  }, [eventoActual?.id, pestanaActiva]);

  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [registrandoAporte, setRegistrandoAporte] = useState<boolean>(false);
  const [relojVentana, setRelojVentana] = useState<{
    firma: string;
    segundosTranscurridos: number;
  }>({ firma: "", segundosTranscurridos: 0 });
  const [procesandoConfirmacion, setProcesandoConfirmacion] =
    useState<boolean>(false);
  const [solicitudConfirmacion, setSolicitudConfirmacion] =
    useState<SolicitudConfirmacionApuesta | null>(null);
  const [ticketModalAporte, setTicketModalAporte] =
    useState<AporteApuesta | null>(null);

  const manejarActualizarManual = useCallback(async () => {
    await recargarConIndicador();
  }, [recargarConIndicador]);

  useEffect(() => {
    establecerAccionPerfil({
      etiqueta: "Actualizar apuestas",
      alEjecutar: manejarActualizarManual,
      cargando: actualizando,
    });
    return () => establecerAccionPerfil(null);
  }, [establecerAccionPerfil, manejarActualizarManual, actualizando]);

  useEffect(() => {
    if (!mensajeExito) return;
    const temporizador = window.setTimeout(() => setMensajeExito(null), 6500);
    return () => window.clearTimeout(temporizador);
  }, [mensajeExito]);

  const manejarRegistrarPactoDirecto = async (
    datos: PeticionRegistrarPactoDirecto
  ): Promise<PactoApuesta | null> => {
    if (!eventoActual || !peleaActiva) return null;
    setRegistrandoAporte(true);
    setError(null);
    setMensajeExito(null);

    try {
      const pacto = await apiGallera.registrarPactoDirectoApuesta(
        eventoActual.id,
        peleaActiva.peleaId,
        datos
      );

      setMensajeExito(
        `Pacto ${pacto.codigoPacto} casado entre ${datos.rojo.nombreApostador} (Rojo) y ${datos.azul.nombreApostador} (Azul) · Pozo ${formatearSoles(
          pacto.pozoTotalSoles
        )}.`
      );
      await refrescarTodo(true);
      return pacto;
    } catch (err: unknown) {
      setError(obtenerMensajeErrorApi(err));
      return null;
    } finally {
      setRegistrandoAporte(false);
    }
  };

  const manejarRegistrarPactoGrupal = async (
    datos: PeticionRegistrarPactoGrupal
  ): Promise<PactoApuesta | null> => {
    if (!eventoActual || !peleaActiva) return null;
    setRegistrandoAporte(true);
    setError(null);
    setMensajeExito(null);

    try {
      const pacto = await apiGallera.registrarPactoGrupalApuesta(
        eventoActual.id,
        peleaActiva.peleaId,
        datos
      );

      setMensajeExito(
        `Pacto grupal ${pacto.codigoPacto} (${pacto.aportesRojos.length} Rojo vs ${pacto.aportesAzules.length} Azul) registrado · Pozo ${formatearSoles(
          pacto.pozoTotalSoles
        )}.`
      );
      await refrescarTodo(true);
      return pacto;
    } catch (err: unknown) {
      setError(obtenerMensajeErrorApi(err));
      return null;
    } finally {
      setRegistrandoAporte(false);
    }
  };

  const manejarConfirmarAnularPacto = async (
    pactoId: number,
    peleaId: number,
    motivo: string
  ) => {
    if (!eventoActual) return;
    setProcesandoConfirmacion(true);
    setError(null);
    try {
      const pacto = await apiGallera.anularPactoApuesta(
        eventoActual.id,
        peleaId,
        pactoId,
        { motivo }
      );
      setSolicitudConfirmacion(null);
      setMensajeExito(
        `Se anuló el pacto ${pacto.codigoPacto} y todos sus tickets asociados.`
      );
      await refrescarTodo(true);
    } catch (err: unknown) {
      setError(obtenerMensajeErrorApi(err));
    } finally {
      setProcesandoConfirmacion(false);
    }
  };

  const abrirModalAnularPacto = (pacto: PactoApuesta) => {
    const nombresRojo = pacto.aportesRojos
      .map((a) => a.nombreApostador)
      .join(", ");
    const nombresAzul = pacto.aportesAzules
      .map((a) => a.nombreApostador)
      .join(", ");
    setSolicitudConfirmacion({
      tipo: "anularPacto",
      pactoId: pacto.id,
      peleaId: pacto.peleaId,
      codigoPacto: pacto.codigoPacto,
      descripcionParticipantes: `${nombresRojo} vs ${nombresAzul}`,
      pozoTotalSoles: pacto.pozoTotalSoles,
    });
  };

  const manejarConfirmarAnular = async (
    aporteId: number,
    peleaId: number,
    motivo: string
  ) => {
    if (!eventoActual) return;
    setProcesandoConfirmacion(true);
    setError(null);
    try {
      const aporte = await apiGallera.anularAporteApuesta(
        eventoActual.id,
        peleaId,
        aporteId,
        { motivo }
      );
      setSolicitudConfirmacion(null);
      setMensajeExito(
        `Se anuló el ticket #${aporte.id} de ${aporte.nombreApostador}.`
      );
      await refrescarTodo(true);
    } catch (err: unknown) {
      setError(obtenerMensajeErrorApi(err));
    } finally {
      setProcesandoConfirmacion(false);
    }
  };

  const manejarConfirmarReembolsoAnticipado = async (
    aporteId: number,
    peleaId: number
  ) => {
    if (!eventoActual) return;
    setProcesandoConfirmacion(true);
    setError(null);
    try {
      const aporte = await apiGallera.devolverSinCalceAporte(
        eventoActual.id,
        peleaId,
        aporteId
      );
      setSolicitudConfirmacion(null);
      setMensajeExito(
        `Devolución anticipada registrada para ${aporte.nombreApostador} (${formatearSoles(
          aporte.montoReembolsoAnticipadoEntregadoSoles
        )}).`
      );
      await refrescarTodo(true);
    } catch (err: unknown) {
      setError(obtenerMensajeErrorApi(err));
    } finally {
      setProcesandoConfirmacion(false);
    }
  };

  const manejarConfirmarLiquidar = async (peleaId: number) => {
    if (!eventoActual) return;
    setProcesandoConfirmacion(true);
    setError(null);
    try {
      const res = await apiGallera.liquidarApuestasPelea(
        eventoActual.id,
        peleaId
      );
      setSolicitudConfirmacion(null);
      setMensajeExito(res.mensajeResultado);
      await refrescarTodo(true);
    } catch (err: unknown) {
      setError(obtenerMensajeErrorApi(err));
    } finally {
      setProcesandoConfirmacion(false);
    }
  };

  const manejarConfirmarEntregar = async (
    aporteId: number,
    peleaId: number
  ) => {
    if (!eventoActual) return;
    setProcesandoConfirmacion(true);
    setError(null);
    try {
      const aporte = await apiGallera.marcarAporteApuestaPagado(
        eventoActual.id,
        peleaId,
        aporteId
      );
      setSolicitudConfirmacion(null);
      setMensajeExito(
        `Entrega registrada para ${aporte.nombreApostador} (Ticket #${aporte.id}).`
      );
      await refrescarTodo(true);
    } catch (err: unknown) {
      setError(obtenerMensajeErrorApi(err));
    } finally {
      setProcesandoConfirmacion(false);
    }
  };

  const manejarConfirmarEntregarLote = async (aporteIds: number[]) => {
    if (!eventoActual) return;
    setProcesandoConfirmacion(true);
    setError(null);
    try {
      const res = await apiGallera.entregarLoteApuestas(
        eventoActual.id,
        aporteIds
      );
      setSolicitudConfirmacion(null);
      setMensajeExito(
        `Se entregaron ${res.cantidadEntregada} ticket(s) por un total de ${formatearSoles(
          res.montoTotalEntregadoSoles
        )}.`
      );
      await refrescarTodo(true);
    } catch (err: unknown) {
      setError(obtenerMensajeErrorApi(err));
    } finally {
      setProcesandoConfirmacion(false);
    }
  };

  const manejarConfirmarConciliar = async (
    peleaId: number | null,
    datos: {
      metodoPago: string;
      numeroComprobante?: string;
      observaciones?: string;
    }
  ) => {
    if (!eventoActual) return;
    setProcesandoConfirmacion(true);
    setError(null);
    try {
      if (peleaId !== null) {
        const mov = await apiGallera.conciliarApuestasTesoreria(
          eventoActual.id,
          peleaId,
          datos
        );
        setMensajeExito(
          `Comisión de ${formatearSoles(mov.montoSoles)} ingresada a Tesorería.`
        );
      } else {
        const lote = await apiGallera.conciliarPendientesTesoreria(
          eventoActual.id,
          datos
        );
        setMensajeExito(
          `Se pasaron ${lote.cantidadPeleasConciliadas} pelea(s) por ${formatearSoles(
            lote.montoTotalConciliadoSoles
          )} a Tesorería.`
        );
      }
      setSolicitudConfirmacion(null);
      await refrescarTodo(true);
    } catch (err: unknown) {
      setError(obtenerMensajeErrorApi(err));
    } finally {
      setProcesandoConfirmacion(false);
    }
  };

  const abrirModalLiquidar = (pelea: ResumenApuestasPelea) => {
    const previa = calcularVistaPreviaLiquidacion(pelea);
    setSolicitudConfirmacion({
      tipo: "liquidar",
      peleaId: pelea.peleaId,
      numeroPelea: pelea.numeroPelea,
      resultadoEtiqueta: pelea.resultadoOficialEtiqueta,
      pozoCasado: previa.pozoCasadoTotal,
      comisionEstimada: previa.comisionEstimada,
      totalPremios: previa.totalPremios,
      totalDevoluciones: previa.totalDevoluciones,
    });
  };

  const abrirModalConciliarPelea = (
    pelea: ResumenApuestasPelea | ResumenPeleaApuestasLigero
  ) => {
    setSolicitudConfirmacion({
      tipo: "conciliar",
      peleaId: pelea.peleaId,
      numeroPelea: pelea.numeroPelea,
      montoComisionSoles: pelea.comisionRetenidaSoles,
    });
  };

  const resumenActual =
    resumenLigero?.eventoId === eventoActual?.id ? resumenLigero : null;

  const kpisReporte = useMemo(() => {
    if (!resumenActual) return [];
    return [
      {
        id: "aportado",
        etiqueta: "Total apostado",
        valor: formatearSoles(resumenActual.totalAportadoSoles),
        sub: `${resumenActual.totalAportesCount} apuestas registradas`,
        valorClase: "text-zinc-100",
      },
      {
        id: "comision",
        etiqueta: "Comisión coliseo",
        valor: formatearSoles(resumenActual.totalComisionRetenidaSoles),
        sub: `Ganador ${resumenActual.porcentajeComisionApuesta}% · Empate ${resumenActual.porcentajeComisionEmpate}%`,
        valorClase: "text-amber-400",
      },
      {
        id: "conciliar",
        etiqueta: "Comisión por conciliar",
        valor: formatearSoles(resumenActual.totalComisionPendienteConciliarSoles),
        sub: "Pendiente de pasar a Tesorería",
        valorClase: "text-amber-300",
      },
      {
        id: "premios",
        etiqueta: "Premios entregados",
        valor: formatearSoles(resumenActual.totalPremiosPagadosSoles),
        sub: "Pagos registrados a ganadores",
        valorClase: "text-emerald-400",
      },
    ];
  }, [resumenActual]);

  const pestanas = useMemo(
    () => [
      {
        id: "terminal" as const,
        numero: "1",
        etiqueta: "Nueva apuesta",
        corta: "Apostar",
        contador: null,
      },
      {
        id: "libro" as const,
        numero: "2",
        etiqueta: "Lista de apuestas",
        corta: "Lista",
        contador: peleaActiva?.cantidadAportesVigentes ?? 0,
      },
      {
        id: "liquidacion" as const,
        numero: "3",
        etiqueta: "Pagar premios",
        corta: "Pagos",
        contador:
          resumenActual && resumenActual.totalPendientesEntregaCount > 0
            ? resumenActual.totalPendientesEntregaCount
            : null,
        alertaContador: (resumenActual?.totalPendientesEntregaCount ?? 0) > 0,
      },
    ],
    [peleaActiva, resumenActual]
  );

  const pulsoCalculado = useMemo<DatosPulsoOperativo | null>(() => {
    if (!eventoActual) return null;

    if (eventoActual.estado === "Finalizado") {
      return {
        mensajeCentro: "Torneo finalizado",
        detalleCentro: "Solo consulta y reportes",
        tonoCentro: "neutro",
        etiquetaActividadDerecha: "Torneo finalizado",
        tonoActividadDerecha: "neutro",
        pulsoEnVivo: false,
      };
    }

    const peleas = resumenActual?.peleas ?? [];
    if (peleas.length === 0) {
      return {
        mensajeCentro: "Esperando programa de peleas",
        detalleCentro: null,
        tonoCentro: "neutro",
        etiquetaActividadDerecha: "Sin combates",
        tonoActividadDerecha: "neutro",
        pulsoEnVivo: false,
      };
    }

    const peleaEnRuedo = peleas.find(
      (p) => p.estadoPelea === "EnRuedo" || p.estadoPelea === "Pausada"
    );
    if (peleaEnRuedo) {
      const esPausada = peleaEnRuedo.estadoPelea === "Pausada";
      return {
        mensajeCentro: "Solo se permiten pagos",
        detalleCentro: `Pelea #${peleaEnRuedo.numeroPelea} en ${
          esPausada ? "pausa" : "ruedo"
        } (apuestas cerradas)`,
        tonoCentro: "pagos",
        etiquetaActividadDerecha: esPausada
          ? `Pelea #${peleaEnRuedo.numeroPelea} pausada`
          : `Pelea #${peleaEnRuedo.numeroPelea} en ruedo`,
        tonoActividadDerecha: esPausada ? "pausada" : "ruedo",
        pulsoEnVivo: !esPausada,
      };
    }

    const ultimaFinalizada = [...peleas]
      .reverse()
      .find(
        (p) =>
          p.estaFinalizada ||
          p.estadoPelea === "Finalizada" ||
          p.estadoPelea === "Descalificada"
      );
    const pendientesUltima =
      ultimaFinalizada?.pendientesEntregaCount ??
      ultimaFinalizada?.cantidadPendientesEntrega ??
      0;
    const proximaProgramada = peleas.find(
      (p) => p.estadoPelea === "Programada"
    );

    if (ultimaFinalizada && pendientesUltima > 0 && pestanaActiva === "liquidacion") {
      return {
        mensajeCentro: "Solo se permiten pagos",
        detalleCentro: `Pelea #${ultimaFinalizada.numeroPelea} · ${pendientesUltima} por cobrar`,
        tonoCentro: "pagos",
        etiquetaActividadDerecha: `Pelea #${ultimaFinalizada.numeroPelea} · ${ultimaFinalizada.resultadoOficialEtiqueta}`,
        tonoActividadDerecha: "pagos",
        pulsoEnVivo: true,
      };
    }

    if (proximaProgramada) {
      if (ultimaFinalizada && pendientesUltima > 0) {
        return {
          mensajeCentro: "Solo se permiten pagos",
          detalleCentro: `Pelea #${ultimaFinalizada.numeroPelea} con ${pendientesUltima} por cobrar · Próxima #${proximaProgramada.numeroPelea}`,
          tonoCentro: "pagos",
          etiquetaActividadDerecha: `Pelea #${ultimaFinalizada.numeroPelea} finalizada`,
          tonoActividadDerecha: "pagos",
          pulsoEnVivo: true,
        };
      }

      return {
        mensajeCentro: "Solo se permiten apuestas",
        detalleCentro: `Pelea #${proximaProgramada.numeroPelea} · ${proximaProgramada.nombreGalponRoja} vs ${proximaProgramada.nombreGalponAzul}`,
        tonoCentro: "apuestas",
        etiquetaActividadDerecha: `Próxima: Pelea #${proximaProgramada.numeroPelea}`,
        tonoActividadDerecha: "apuestas",
        pulsoEnVivo: true,
      };
    }

    const pendientesTotales = resumenActual?.totalPendientesEntregaCount ?? 0;
    if (pendientesTotales > 0) {
      return {
        mensajeCentro: "Solo se permiten pagos",
        detalleCentro: `${pendientesTotales} ${
          pendientesTotales === 1 ? "cobro pendiente" : "cobros pendientes"
        }`,
        tonoCentro: "pagos",
        etiquetaActividadDerecha: ultimaFinalizada
          ? `Pelea #${ultimaFinalizada.numeroPelea} finalizada`
          : "Combates concluidos",
        tonoActividadDerecha: "pagos",
        pulsoEnVivo: true,
      };
    }

    return {
      mensajeCentro: "Cartelera concluida",
      detalleCentro: "Todos los premios fueron entregados",
      tonoCentro: "neutro",
      etiquetaActividadDerecha: "Cartelera concluida",
      tonoActividadDerecha: "neutro",
      pulsoEnVivo: false,
    };
  }, [eventoActual, resumenActual, pestanaActiva]);

  useEffect(() => {
    establecerPulsoOperativo(pulsoCalculado);
  }, [establecerPulsoOperativo, pulsoCalculado]);

  useEffect(() => {
    return () => establecerPulsoOperativo(null);
  }, [establecerPulsoOperativo]);

  const ultimoDictamenProcesadoRef = useRef<number | null>(null);
  useEffect(() => {
    if (
      !ultimoDictamenRecibidoId ||
      ultimoDictamenProcesadoRef.current === ultimoDictamenRecibidoId
    ) {
      return;
    }
    ultimoDictamenProcesadoRef.current = ultimoDictamenRecibidoId;
    void Promise.resolve().then(() => {
      setPestanaActiva("liquidacion");
    });
  }, [ultimoDictamenRecibidoId]);

  const pendientesPreviosRef = useRef<number | null>(null);
  useEffect(() => {
    const actuales = peleaLiquidacion?.cantidadPendientesEntrega ?? null;
    const previos = pendientesPreviosRef.current;
    pendientesPreviosRef.current = actuales;

    if (
      previos !== null &&
      previos > 0 &&
      actuales === 0 &&
      pestanaActiva === "liquidacion" &&
      resumenActual?.peleas.some((p) => p.estadoPelea === "Programada")
    ) {
      void Promise.resolve().then(() => {
        setPestanaActiva("terminal");
      });
    }
  }, [
    peleaLiquidacion?.cantidadPendientesEntrega,
    pestanaActiva,
    resumenActual?.peleas,
  ]);

  const ventanaActivaEnCurso = resumenActual?.ventanaActivaEvento ?? null;
  const enCuentaRegresivaApuestas =
    Boolean(ventanaActivaEnCurso) &&
    (ventanaActivaEnCurso?.estado === "CuentaRegresivaCierre" ||
      (ventanaActivaEnCurso?.estado === "Abierta" &&
        Boolean(ventanaActivaEnCurso?.fechaFinProgramadaUtc))) &&
    (ventanaActivaEnCurso?.segundosRestantes ?? 0) > 0;

  const firmaVentanaApuestas = `${ventanaActivaEnCurso?.id ?? 0}:${
    ventanaActivaEnCurso?.peleaId ?? 0
  }:${ventanaActivaEnCurso?.estado ?? ""}:${
    ventanaActivaEnCurso?.segundosRestantes ?? 0
  }:${ventanaActivaEnCurso?.fechaFinProgramadaUtc ?? ""}`;

  const segundosBaseVentana = enCuentaRegresivaApuestas
    ? Math.max(0, ventanaActivaEnCurso?.segundosRestantes ?? 0)
    : 0;
  const segundosTranscurridosVentana =
    relojVentana.firma === firmaVentanaApuestas
      ? relojVentana.segundosTranscurridos
      : 0;
  const segundosRestantesVentana = Math.max(
    0,
    segundosBaseVentana - segundosTranscurridosVentana
  );

  useEffect(() => {
    if (!enCuentaRegresivaApuestas || segundosBaseVentana <= 0) return;
    const inicioMs = Date.now();
    const id = window.setInterval(() => {
      const transcurridos = Math.max(
        0,
        Math.floor((Date.now() - inicioMs) / 1000)
      );
      setRelojVentana((prev) =>
        prev.firma === firmaVentanaApuestas &&
        prev.segundosTranscurridos === transcurridos
          ? prev
          : { firma: firmaVentanaApuestas, segundosTranscurridos: transcurridos }
      );
    }, 250);
    return () => window.clearInterval(id);
  }, [enCuentaRegresivaApuestas, segundosBaseVentana, firmaVentanaApuestas]);

  const refrescoCierreVentanaRef = useRef<string | null>(null);
  useEffect(() => {
    if (!enCuentaRegresivaApuestas || !ventanaActivaEnCurso?.fechaFinProgramadaUtc) {
      return;
    }
    if (segundosRestantesVentana === 0) {
      const clave = `${ventanaActivaEnCurso.id ?? 0}:${ventanaActivaEnCurso.fechaFinProgramadaUtc}`;
      if (refrescoCierreVentanaRef.current !== clave) {
        refrescoCierreVentanaRef.current = clave;
        void refrescarTodo(true);
      }
    }
  }, [
    enCuentaRegresivaApuestas,
    segundosRestantesVentana,
    ventanaActivaEnCurso?.id,
    ventanaActivaEnCurso?.fechaFinProgramadaUtc,
    refrescarTodo,
  ]);

  useSincronizarMensajeCabecera(
    "apuestas-estado",
    error
      ? {
          tipo: "error",
          titulo: "Aviso",
          texto: error,
          alCerrar: () => setError(null),
        }
      : mensajeExito
        ? {
            tipo: "exito",
            titulo: "Listo",
            texto: mensajeExito,
            alCerrar: () => setMensajeExito(null),
          }
        : null
  );

  return (
    <div className="apuestas-pantalla w-full space-y-3.5">
        {cargandoInicial && !resumenActual ? (
          <EsqueletoCarga
            variante="operativo"
            mensaje="Cargando combates y lista de apuestas en vivo..."
          />
        ) : resumenActual && resumenActual.peleas.length > 0 ? (
          <div className="space-y-3.5">
            {/* Aviso sincronizado de cierre de apuestas disparado por el juez */}
            {enCuentaRegresivaApuestas &&
              ventanaActivaEnCurso &&
              segundosRestantesVentana > 0 && (
                <div
                  role="status"
                  aria-live="polite"
                  className="rounded-2xl border-2 border-amber-400/80 bg-amber-950/65 px-4 py-3 text-amber-100 shadow-lg"
                >
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <div className="min-w-0">
                      <p className="m-0 flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
                        <span
                          className="h-2 w-2 animate-pulse rounded-full bg-amber-400"
                          aria-hidden="true"
                        />
                        <span>
                          Cierre de apuestas en curso
                          {ventanaActivaEnCurso.numeroPelea
                            ? ` · Pelea #${ventanaActivaEnCurso.numeroPelea}`
                            : ""}
                        </span>
                      </p>
                      <p className="m-0 mt-0.5 text-xs text-amber-100/90">
                        El juez inició el aviso de cierre. Al llegar a 00:00 se
                        bloquearán automáticamente nuevas apuestas para este
                        combate.
                      </p>
                    </div>
                    <div className="shrink-0 text-right">
                      <span className="block text-[10px] font-bold uppercase tracking-widest text-amber-300/80">
                        Quedan
                      </span>
                      <strong className="font-mono text-2xl font-black tabular-nums text-amber-300">
                        {String(Math.floor(segundosRestantesVentana / 60)).padStart(
                          2,
                          "0"
                        )}
                        :{String(segundosRestantesVentana % 60).padStart(2, "0")}
                      </strong>
                    </div>
                  </div>
                  <div
                    className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-amber-950"
                    aria-hidden="true"
                  >
                    <div
                      className="h-full rounded-full bg-amber-400 transition-all duration-300"
                      style={{
                        width: `${Math.min(
                          100,
                          Math.max(
                            0,
                            Math.round(
                              (segundosRestantesVentana /
                                Math.max(
                                  1,
                                  ventanaActivaEnCurso.duracionSegundos || 300
                                )) *
                                100
                            )
                          )
                        )}%`,
                      }}
                    />
                  </div>
                </div>
              )}

            {!enCuentaRegresivaApuestas &&
              peleaActiva &&
              peleaActiva.estadoPelea === "Programada" &&
              peleaActiva.ventanaApuestas &&
              (peleaActiva.ventanaApuestas.estado === "CerradaPorTiempo" ||
                peleaActiva.ventanaApuestas.estado === "CerradaManual") && (
                <div
                  role="status"
                  className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-amber-500/45 bg-amber-950/35 px-4 py-2.5 text-xs text-amber-100"
                >
                  <span className="font-bold text-amber-300">
                    Apuestas cerradas · Pelea #{peleaActiva.numeroPelea}
                  </span>
                  <span className="text-amber-100/85">
                    El plazo de apuestas concluyó. Esperando inicio del combate en ruedo.
                  </span>
                </div>
              )}

            {/* Barra superior limpia sin cajas envolventes redundantes */}
            <div className="flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
              <nav
                aria-label="Opciones de apuestas"
                className="ap-segmentos flex w-full items-center gap-1 overflow-x-auto md:w-auto"
              >
                {pestanas.map((tab) => {
                  const activa = pestanaActiva === tab.id;
                  return (
                    <button
                      key={tab.id}
                      type="button"
                      onClick={() => setPestanaActiva(tab.id)}
                      aria-current={activa ? "page" : undefined}
                      className={`ap-segmento-btn inline-flex h-9 shrink-0 cursor-pointer items-center gap-2 rounded-lg px-3 text-xs font-bold whitespace-nowrap ${
                        activa ? "ap-segmento-activo shadow-xs" : ""
                      }`}
                    >
                      <span
                        className={`inline-flex h-4 w-4 items-center justify-center rounded text-[10px] font-black ${
                          activa
                            ? "bg-black/15 text-current"
                            : "bg-zinc-500/15 text-current opacity-80"
                        }`}
                      >
                        {tab.numero}
                      </span>
                      <span className="hidden sm:inline">{tab.etiqueta}</span>
                      <span className="sm:hidden">{tab.corta}</span>
                      {tab.contador !== null && (
                        <span
                          className={`rounded-full px-1.5 py-0.5 font-mono text-[10px] font-black leading-none tabular-nums ${
                            activa
                              ? "bg-black/15 text-current"
                              : tab.alertaContador
                              ? "bg-sky-500/20 text-sky-400"
                              : "bg-zinc-500/15 text-current opacity-80"
                          }`}
                        >
                          {tab.contador}
                        </span>
                      )}
                    </button>
                  );
                })}

                <button
                  type="button"
                  onClick={() => setPestanaActiva("reportes")}
                  aria-current={
                    pestanaActiva === "reportes" ? "page" : undefined
                  }
                  className={`ap-segmento-btn inline-flex h-9 shrink-0 cursor-pointer items-center rounded-lg px-3 text-xs font-bold whitespace-nowrap ${
                    pestanaActiva === "reportes"
                      ? "ap-segmento-activo shadow-xs"
                      : ""
                  }`}
                >
                  Reportes
                </button>
              </nav>

              {pestanaActiva === "libro" &&
                resumenActual.peleas.length > 0 && (
                  <div className="flex items-center justify-end">
                    <select
                      aria-label="Seleccionar pelea activa"
                      value={
                        peleaActiva?.peleaId ?? resumenActual.peleas[0].peleaId
                      }
                      onChange={(e) => seleccionarPelea(Number(e.target.value))}
                      className="ap-campo h-9 min-w-0 flex-1 rounded-xl px-3 text-xs font-semibold sm:flex-initial sm:max-w-[320px]"
                    >
                      {resumenActual.peleas.map((p) => (
                        <option key={p.peleaId} value={p.peleaId}>
                          Pelea #{p.numeroPelea} · {p.nombreGalponRoja} vs{" "}
                          {p.nombreGalponAzul} ({p.estadoPeleaEtiqueta})
                        </option>
                      ))}
                    </select>
                  </div>
                )}
            </div>

            {pestanaActiva === "reportes" ? (
              <section
                aria-labelledby="ap-titulo-reportes"
                className="space-y-5"
              >
                <header className="ap-divisor border-b pb-4">
                  <p className="text-[11px] font-bold uppercase tracking-widest text-amber-400">
                    Reporte del evento
                  </p>
                  <h2
                    id="ap-titulo-reportes"
                    className="mt-1 text-xl font-black tracking-tight text-zinc-100"
                  >
                    {resumenActual.nombreEvento}
                  </h2>
                  <p className="ap-texto-sec mt-1 text-sm">
                    Resumen financiero de las apuestas y premios del evento.
                  </p>
                </header>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
                  {kpisReporte.map((kpi) => (
                    <div
                      key={kpi.id}
                      className="ap-superficie min-w-0 rounded-2xl p-5"
                    >
                      <p className="ap-texto-sec truncate text-[11px] font-bold uppercase tracking-wider">
                        {kpi.etiqueta}
                      </p>
                      <p
                        className={`mt-2.5 truncate font-mono text-2xl font-black tabular-nums ${kpi.valorClase}`}
                      >
                        {kpi.valor}
                      </p>
                      <p className="ap-texto-tenue mt-1.5 truncate text-xs">
                        {kpi.sub}
                      </p>
                    </div>
                  ))}
                </div>
              </section>
            ) : cargandoPelea && !peleaActiva ? (
              <div className="ap-superficie flex min-h-[200px] items-center justify-center rounded-2xl p-6 text-center text-sm ap-texto-sec">
                Cargando detalle del combate...
              </div>
            ) : (
              <div>
                {pestanaActiva === "terminal" && peleaActiva && (
                  <TerminalRegistroRapido
                    pelea={peleaActiva}
                    apostadoresFrecuentes={apostadoresFrecuentes}
                    registrando={registrandoAporte}
                    mensajeError={error}
                    mensajeExito={mensajeExito}
                    alLimpiarError={() => setError(null)}
                    alLimpiarExito={() => setMensajeExito(null)}
                    alRegistrarPactoDirecto={manejarRegistrarPactoDirecto}
                    alRegistrarPactoGrupal={manejarRegistrarPactoGrupal}
                    alAbrirTicket={setTicketModalAporte}
                    alReportarErrorValidacion={(msg) => setError(msg)}
                    alCancelarRegistro={() => {
                      setError(null);
                      setMensajeExito(null);
                    }}
                  />
                )}

                {pestanaActiva === "libro" && peleaActiva && (
                  <LibroApuestasTabla
                    pelea={peleaActiva}
                    alAbrirTicket={setTicketModalAporte}
                    alSolicitarAnular={(aporte) =>
                      setSolicitudConfirmacion({
                        tipo: "anular",
                        aporteId: aporte.id,
                        peleaId: aporte.peleaId,
                        nombreApostador: aporte.nombreApostador,
                        montoSoles: aporte.montoAportadoSoles,
                      })
                    }
                    alSolicitarAnularPacto={abrirModalAnularPacto}
                    alSolicitarDevolverSinCalce={(aporte) =>
                      setSolicitudConfirmacion({
                        tipo: "reembolsoAnticipado",
                        aporteId: aporte.id,
                        peleaId: aporte.peleaId,
                        nombreApostador: aporte.nombreApostador,
                        montoDevolverSoles: aporte.montoPendienteSoles,
                      })
                    }
                  />
                )}

                {pestanaActiva === "liquidacion" &&
                  eventoActual &&
                  (peleaLiquidacion ? (
                    <VentanillaLiquidacionPagos
                      eventoId={eventoActual.id}
                      pelea={peleaLiquidacion}
                      peleas={resumenActual.peleas}
                      ventanaActivaEvento={resumenActual.ventanaActivaEvento}
                      pagosBloqueados={resumenActual.pagosBloqueados}
                      motivoBloqueoPagos={resumenActual.motivoBloqueoPagos}
                      alAbrirTicket={setTicketModalAporte}
                      alSolicitarLiquidar={abrirModalLiquidar}
                      alSolicitarEntregar={(aporte) =>
                        setSolicitudConfirmacion({
                          tipo: "entregar",
                          aporteId: aporte.id,
                          peleaId: aporte.peleaId,
                          nombreApostador: aporte.nombreApostador,
                          montoEntregarSoles: aporte.montoPendienteEntregaSoles,
                        })
                      }
                      alSolicitarEntregarLote={(
                        aporteIds,
                        descripcion,
                        montoTotal
                      ) =>
                        setSolicitudConfirmacion({
                          tipo: "entregarLote",
                          aporteIds,
                          descripcion,
                          montoTotalEntregarSoles: montoTotal,
                        })
                      }
                      alSolicitarDevolverSinCalce={(aporte) =>
                        setSolicitudConfirmacion({
                          tipo: "reembolsoAnticipado",
                          aporteId: aporte.id,
                          peleaId: aporte.peleaId,
                          nombreApostador: aporte.nombreApostador,
                          montoDevolverSoles: aporte.montoPendienteSoles,
                        })
                      }
                      alSolicitarConciliarPelea={abrirModalConciliarPelea}
                    />
                  ) : (
                    <div className="ap-superficie flex min-h-[200px] flex-col items-center justify-center rounded-2xl p-8 text-center">
                      <p className="text-sm font-semibold text-zinc-200">
                        Aún no hay peleas finalizadas para pagar premios
                      </p>
                      <p className="ap-texto-tenue mt-1 max-w-md text-xs">
                        Apenas el Juez de ruedo registre el fallo oficial del
                        combate en curso, los ganadores aparecerán aquí
                        automáticamente listos para cobrar.
                      </p>
                    </div>
                  ))}
              </div>
            )}
          </div>
        ) : (
          <div className="ap-superficie flex min-h-[220px] items-center justify-center rounded-2xl p-8 text-center text-sm ap-texto-sec">
            No hay peleas programadas para el evento activo. El operador de
            emparejamientos debe generar el programa oficial antes de recibir
            apuestas.
          </div>
        )}

        <ModalConfirmacionApuesta
          solicitud={solicitudConfirmacion}
          procesando={procesandoConfirmacion}
          alCerrar={() => setSolicitudConfirmacion(null)}
          alConfirmarAnular={manejarConfirmarAnular}
          alConfirmarAnularPacto={manejarConfirmarAnularPacto}
          alConfirmarReembolsoAnticipado={manejarConfirmarReembolsoAnticipado}
          alConfirmarLiquidar={manejarConfirmarLiquidar}
          alConfirmarEntregar={manejarConfirmarEntregar}
          alConfirmarEntregarLote={manejarConfirmarEntregarLote}
          alConfirmarConciliar={manejarConfirmarConciliar}
        />

        <ModalTicketTermicoApuesta
          aporte={ticketModalAporte}
          nombreEvento={eventoActual?.nombre ?? ""}
          pelea={
            pestanaActiva === "liquidacion" && peleaLiquidacion
              ? peleaLiquidacion
              : peleaActiva
          }
          alCerrar={() => setTicketModalAporte(null)}
        />
      </div>
  );
}
