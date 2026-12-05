"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useEvento } from "@/contexto/EventoContexto";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";
import { apiGallera } from "@/servicios/apiServicio";
import {
  ElegibilidadGallo,
  GalloCombate,
  Galpon,
  PagoInscripcion,
  PeticionPagoInicialInscripcion,
  PeticionRegistrarPagoInscripcion,
  ResumenPagosInscripcion,
} from "@/types/gallera";
import { InscripcionExpress } from "@/componentes/etapa1/InscripcionExpress";
import { PesajeFiltroSanitario } from "@/componentes/etapa1/PesajeFiltroSanitario";
import { PagosInscripcion } from "@/componentes/etapa1/PagosInscripcion";
import {
  ContextoTicketInscripcion,
  ModalTicketInscripcion,
} from "@/componentes/etapa1/ModalTicketInscripcion";
import {
  BorradorDuenio,
  BorradorPrimerGallo,
  formatearSolesInscripcion,
} from "@/componentes/etapa1/utilidadesInscripcion";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { useRefrescoSupervision } from "@/servicios/useRefrescoSupervision";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";

type VistaRegistro = "inscripcion" | "balanza" | "pagos";

const CLAVE_ESTADO_INSCRIPCION_BALANZA = "gallera_estado_inscripcion_balanza_v1";

interface EstadoPersistidoInscripcionBalanza {
  eventoId: number | null;
  vista: VistaRegistro;
  galponPreseleccionadaId: number | null;
  galponPreseleccionadaPagoId: number | null;
  borradorDuenio: BorradorDuenio | null;
  borradorPrimerGallo: BorradorPrimerGallo | null;
  borradorGalloAdicional: BorradorPrimerGallo | null;
}

interface PropiedadesPaginaInscripcionBalanza {
  vistaInicial?: VistaRegistro;
}

export function PaginaInscripcionBalanza({
  vistaInicial = "inscripcion",
}: PropiedadesPaginaInscripcionBalanza) {
  return (
    <ProtectorRuta
      rolesPermitidos={["Administrador", "MesaInscripcionBalanza"]}
      tituloModulo="Inscripción y Balanza"
      requiereEventoActivo
    >
      <ContenidoPaginaInscripcionBalanza vistaInicial={vistaInicial} />
    </ProtectorRuta>
  );
}

function ContenidoPaginaInscripcionBalanza({
  vistaInicial = "inscripcion",
}: PropiedadesPaginaInscripcionBalanza) {
  const { eventoActual } = useEvento();
  const { sesion } = useAutenticacion();
  const esDuenio = sesion?.rol === "Duenio";

  const [vista, setVista] = useState<VistaRegistro>(vistaInicial);
  const [estadoRestaurado, setEstadoRestaurado] = useState(false);
  const [galpones, setGalpones] = useState<Galpon[]>([]);
  const [gallos, setGallos] = useState<GalloCombate[]>([]);
  const [elegibilidadGallos, setElegibilidadGallos] = useState<
    ElegibilidadGallo[]
  >([]);
  const [resumenPagos, setResumenPagos] =
    useState<ResumenPagosInscripcion | null>(null);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [avisoGlobal, setAvisoGlobal] = useState<{
    tipo: "ok" | "error";
    texto: string;
    accion?: { etiqueta: string; alEjecutar: () => void };
  } | null>(null);
  const [eventoDatosCargadosId, setEventoDatosCargadosId] = useState<
    number | null
  >(null);
  const [eventoErrorId, setEventoErrorId] = useState<number | null>(null);

  const [borradorDuenio, setBorradorDuenio] = useState<BorradorDuenio | null>(
    null
  );
  const [borradorPrimerGallo, setBorradorPrimerGallo] =
    useState<BorradorPrimerGallo | null>(null);
  const [borradorGalloAdicional, setBorradorGalloAdicional] =
    useState<BorradorPrimerGallo | null>(null);
  const [galponPreseleccionadaId, setGalponPreseleccionadaId] = useState<
    number | null
  >(null);
  const [galponPreseleccionadaPagoId, setGalponPreseleccionadaPagoId] =
    useState<number | null>(null);
  const [claveEnfoqueAnillo, setClaveEnfoqueAnillo] = useState(0);
  const [claveReinicioInscripcion, setClaveReinicioInscripcion] = useState(0);
  const [claveReinicioPesaje, setClaveReinicioPesaje] = useState(0);
  const [contextoTicket, setContextoTicket] =
    useState<ContextoTicketInscripcion | null>(null);

  const eventoActualId = eventoActual?.id ?? null;
  const referenciaEventoActualId = useRef(eventoActualId);

  useEffect(() => {
    referenciaEventoActualId.current = eventoActualId;
  }, [eventoActualId]);

  const pagosRegistrados = useMemo(
    () => resumenPagos?.pagos ?? [],
    [resumenPagos]
  );

  // Restaura la pestaña activa, dueño seleccionado o borradores al recargar la página (F5)
  useEffect(() => {
    if (typeof window === "undefined") return;
    let cancelado = false;
    void Promise.resolve().then(() => {
      if (cancelado) return;
      try {
        const guardado = window.sessionStorage.getItem(
          CLAVE_ESTADO_INSCRIPCION_BALANZA
        );
        if (guardado) {
          const parsed = JSON.parse(
            guardado
          ) as Partial<EstadoPersistidoInscripcionBalanza>;
          if (
            parsed.vista === "inscripcion" ||
            parsed.vista === "balanza" ||
            parsed.vista === "pagos"
          ) {
            setVista(parsed.vista);
          }
          if (
            typeof parsed.galponPreseleccionadaId === "number" &&
            parsed.galponPreseleccionadaId > 0
          ) {
            setGalponPreseleccionadaId(parsed.galponPreseleccionadaId);
          }
          if (
            typeof parsed.galponPreseleccionadaPagoId === "number" &&
            parsed.galponPreseleccionadaPagoId > 0
          ) {
            setGalponPreseleccionadaPagoId(parsed.galponPreseleccionadaPagoId);
          }
          if (
            parsed.borradorDuenio &&
            typeof parsed.borradorDuenio === "object"
          ) {
            setBorradorDuenio(parsed.borradorDuenio);
          }
          if (
            parsed.borradorPrimerGallo &&
            typeof parsed.borradorPrimerGallo === "object"
          ) {
            setBorradorPrimerGallo(parsed.borradorPrimerGallo);
          }
          if (
            parsed.borradorGalloAdicional &&
            typeof parsed.borradorGalloAdicional === "object"
          ) {
            setBorradorGalloAdicional(parsed.borradorGalloAdicional);
          }
        }
      } catch {
        // Ignorar errores de lectura de sessionStorage
      } finally {
        setEstadoRestaurado(true);
      }
    });
    return () => {
      cancelado = true;
    };
  }, []);

  // Guarda automáticamente la pestaña y selección actual para sobrevivir recargas
  useEffect(() => {
    if (!estadoRestaurado || typeof window === "undefined") return;
    try {
      const payload: EstadoPersistidoInscripcionBalanza = {
        eventoId: eventoActualId,
        vista,
        galponPreseleccionadaId,
        galponPreseleccionadaPagoId,
        borradorDuenio,
        borradorPrimerGallo,
        borradorGalloAdicional,
      };
      window.sessionStorage.setItem(
        CLAVE_ESTADO_INSCRIPCION_BALANZA,
        JSON.stringify(payload)
      );
    } catch {
      // Ignorar restricciones de almacenamiento
    }
  }, [
    estadoRestaurado,
    eventoActualId,
    vista,
    galponPreseleccionadaId,
    galponPreseleccionadaPagoId,
    borradorDuenio,
    borradorPrimerGallo,
    borradorGalloAdicional,
  ]);

  const refrescarDatos = useCallback(async (eventoId: number) => {
    try {
      let advertenciaCarga: string | null = null;
      const [listaGalpones, listaGallos, listaElegibilidad, datosPagos] =
        await Promise.all([
          apiGallera.obtenerGalpones(eventoId),
          apiGallera.obtenerGallos(eventoId),
          apiGallera
            .obtenerElegibilidadGallos(eventoId)
            .catch(() => {
              advertenciaCarga =
                "No se pudo actualizar la elegibilidad completa de los gallos.";
              return [] as ElegibilidadGallo[];
            }),
          apiGallera
            .obtenerResumenPagosInscripcion(eventoId)
            .catch(() => {
              advertenciaCarga =
                "No se pudo cargar el historial de pagos de inscripción.";
              return null as ResumenPagosInscripcion | null;
            }),
        ]);
      if (referenciaEventoActualId.current !== eventoId) return null;
      if (advertenciaCarga) {
        setAvisoGlobal({ tipo: "error", texto: advertenciaCarga });
      }
      setGalpones(listaGalpones);
      setGallos(listaGallos);
      setElegibilidadGallos(listaElegibilidad);
      setResumenPagos(datosPagos);
      setEventoDatosCargadosId(eventoId);
      setError(null);
      setEventoErrorId(null);
      return { listaGalpones, listaGallos, datosPagos };
    } catch (err: unknown) {
      if (referenciaEventoActualId.current !== eventoId) return null;
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar los datos de inscripción y balanza."
      );
      setEventoErrorId(eventoId);
      return null;
    }
  }, []);

  const actualizarDatosSupervision = useCallback(async () => {
    if (eventoActual) await refrescarDatos(eventoActual.id);
  }, [eventoActual, refrescarDatos]);
  useRefrescoSupervision(Boolean(eventoActual), actualizarDatosSupervision);

  useEffect(() => {
    let cancelado = false;
    const eventoId = eventoActualId;

    const cargar = async () => {
      if (!eventoId) {
        Promise.resolve().then(() => {
          if (!cancelado) setCargando(false);
        });
        return;
      }

      try {
        let advertenciaCarga: string | null = null;
        const [listaGalpones, listaGallos, listaElegibilidad, datosPagos] =
          await Promise.all([
            apiGallera.obtenerGalpones(eventoId),
            apiGallera.obtenerGallos(eventoId),
            apiGallera
              .obtenerElegibilidadGallos(eventoId)
              .catch(() => {
                advertenciaCarga =
                  "No se pudo actualizar la elegibilidad completa de los gallos.";
                return [] as ElegibilidadGallo[];
              }),
            apiGallera
              .obtenerResumenPagosInscripcion(eventoId)
              .catch(() => {
                advertenciaCarga =
                  "No se pudo cargar el historial de pagos de inscripción.";
                return null as ResumenPagosInscripcion | null;
              }),
          ]);
        if (!cancelado) {
          if (advertenciaCarga) {
            setAvisoGlobal({ tipo: "error", texto: advertenciaCarga });
          }
          setGalpones(listaGalpones);
          setGallos(listaGallos);
          setElegibilidadGallos(listaElegibilidad);
          setResumenPagos(datosPagos);
          setEventoDatosCargadosId(eventoId);
          setError(null);
          setEventoErrorId(null);
        }
      } catch (err: unknown) {
        if (!cancelado) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudieron cargar los datos de inscripción y balanza."
          );
          setEventoErrorId(eventoId);
        }
      } finally {
        if (!cancelado) setCargando(false);
      }
    };

    void cargar();
    return () => {
      cancelado = true;
    };
  }, [eventoActualId]);

  const abrirTicketParaGalpon = useCallback(
    (
      galpon: Galpon,
      listaPagos: PagoInscripcion[] = pagosRegistrados,
      listaGallos: GalloCombate[] = gallos,
      pagoSeleccionadoInicialId?: number | null
    ) => {
      const pagosGalpon = listaPagos.filter((p) => p.galponId === galpon.id);
      const anillosGalpon = listaGallos
        .filter((g) => g.galponId === galpon.id)
        .map((g) => g.numeroAnillo);
      setContextoTicket({
        galpon,
        pagos: pagosGalpon,
        pagoSeleccionadoInicialId: pagoSeleccionadoInicialId ?? null,
        anillosGalpon,
      });
    },
    [pagosRegistrados, gallos]
  );

  const abrirTicketParaPago = useCallback(
    (pago: PagoInscripcion) => {
      const galpon = galpones.find((g) => g.id === pago.galponId) ?? null;
      const pagosGalpon = pagosRegistrados.filter(
        (p) => p.galponId === pago.galponId
      );
      const anillosGalpon =
        pago.anillosGallos && pago.anillosGallos.length > 0
          ? pago.anillosGallos
          : gallos
              .filter((g) => g.galponId === pago.galponId)
              .map((g) => g.numeroAnillo);
      setContextoTicket({
        galpon,
        pagos: pagosGalpon.length > 0 ? pagosGalpon : [pago],
        pagoSeleccionadoInicialId: pago.id,
        anillosGalpon,
      });
    },
    [galpones, pagosRegistrados, gallos]
  );

  // Flujo 3 pasos: Paso 1 -> Paso 2 -> Paso 3 (Pagos)
  const manejarContinuarAPesajeNuevoDuenio = (datos: BorradorDuenio) => {
    setBorradorDuenio(datos);
    setBorradorGalloAdicional(null);
    setGalponPreseleccionadaId(null);
    setClaveEnfoqueAnillo((n) => n + 1);
    setVista("balanza");
  };

  const manejarContinuarAPagosNuevoDuenio = (gallo: BorradorPrimerGallo) => {
    setBorradorGalloAdicional(null);
    setBorradorPrimerGallo(gallo);
    setGalponPreseleccionadaPagoId(null);
    setVista("pagos");
  };

  const manejarIrAPesajeConGalpon = (galpon: Galpon) => {
    setBorradorDuenio(null);
    setBorradorPrimerGallo(null);
    setBorradorGalloAdicional(null);
    setGalponPreseleccionadaId(galpon.id);
    setClaveEnfoqueAnillo((n) => n + 1);
    setVista("balanza");
  };

  const manejarIrAPagosConGalpon = (galpon: Galpon) => {
    setBorradorDuenio(null);
    setBorradorPrimerGallo(null);
    setBorradorGalloAdicional(null);
    setGalponPreseleccionadaPagoId(galpon.id);
    setVista("pagos");
  };

  const manejarSeleccionarGalponEnPesaje = (galponId: number | null) => {
    setBorradorDuenio(null);
    setBorradorPrimerGallo(null);
    if (galponId !== galponPreseleccionadaId) setBorradorGalloAdicional(null);
    setGalponPreseleccionadaId(galponId);
  };

  const manejarSeleccionarGalponEnPagos = (galponId: number | null) => {
    setGalponPreseleccionadaPagoId(galponId);
  };

  const manejarEditarDuenioBorrador = () => {
    setVista("inscripcion");
  };

  const manejarVolverAPesajeDesdePagos = () => {
    setVista("balanza");
  };

  const manejarCancelarProcesoYReiniciar = () => {
    setBorradorDuenio(null);
    setBorradorPrimerGallo(null);
    setBorradorGalloAdicional(null);
    setGalponPreseleccionadaId(null);
    setGalponPreseleccionadaPagoId(null);
    setClaveReinicioInscripcion((n) => n + 1);
    setClaveReinicioPesaje((n) => n + 1);
    setVista("inscripcion");
  };

  const manejarContinuarAPagosGalloAdicional = (
    gallo: BorradorPrimerGallo
  ) => {
    if (!galponPreseleccionadaId) {
      setAvisoGlobal({
        tipo: "error",
        texto: "Seleccione el galpón del gallo antes de continuar al pago.",
      });
      return;
    }
    setBorradorGalloAdicional(gallo);
    setGalponPreseleccionadaPagoId(galponPreseleccionadaId);
    setVista("pagos");
  };

  // Paso 3: finaliza registro del dueño + primer gallo + pago en una sola transacción
  const manejarFinalizarInscripcionConPago = async (
    pagoInicial: PeticionPagoInicialInscripcion
  ) => {
    if (!eventoActual || !borradorDuenio || !borradorPrimerGallo) return;

    const galponCreada = await apiGallera.registrarGalpon({
      eventoId: eventoActual.id,
      nombreGalpon: borradorDuenio.nombreGalpon,
      nombreDuenio: borradorDuenio.nombreDuenio,
      documentoIdentidad: borradorDuenio.documentoIdentidad,
      telefono: borradorDuenio.telefono,
      ciudad: borradorDuenio.ciudad,
      pais: borradorDuenio.pais,
      gallosIniciales: [borradorPrimerGallo],
      pagoInicial,
    });

    const actualizado = await refrescarDatos(eventoActual.id);
    setBorradorDuenio(null);
    setBorradorPrimerGallo(null);
    setGalponPreseleccionadaId(null);
    setGalponPreseleccionadaPagoId(null);
    setClaveReinicioInscripcion((n) => n + 1);
    setClaveReinicioPesaje((n) => n + 1);

    const pagosActuales = actualizado?.datosPagos?.pagos ?? [];
    const gallosActuales = actualizado?.listaGallos ?? [];
    const pagoEmitido = pagosActuales.find(
      (p) => p.galponId === galponCreada.id
    );

    setAvisoGlobal({
      tipo: "ok",
      texto: `Inscripción y pago registrados para "${galponCreada.nombreGalpon}"${
        pagoEmitido ? ` (${pagoEmitido.codigoTicket})` : ""
      }.`,
      accion: {
        etiqueta: "Ver ticket",
        alEjecutar: () =>
          abrirTicketParaGalpon(
            galponCreada,
            pagosActuales,
            gallosActuales,
            pagoEmitido?.id ?? null
          ),
      },
    });
  };

  // Paso 3: cobro para un dueño ya registrado (gallos adicionales o pendientes)
  const manejarRegistrarPagoExistente = async (
    datos: PeticionRegistrarPagoInscripcion
  ): Promise<PagoInscripcion | undefined> => {
    if (!eventoActual) return undefined;
    const pagoCreado = await apiGallera.registrarPagoInscripcion(datos);
    const actualizado = await refrescarDatos(eventoActual.id);

    if (datos.galloPorRegistrar) {
      const galponActual =
        actualizado?.listaGalpones.find((g) => g.id === datos.galponId) ??
        galpones.find((g) => g.id === datos.galponId) ??
        null;
      const pagosGalpon = (actualizado?.datosPagos?.pagos ?? pagosRegistrados)
        .filter((p) => p.galponId === datos.galponId);
      const pagoActual = pagosGalpon.find((p) => p.id === pagoCreado.id) ?? pagoCreado;
      const anillosGalpon = (actualizado?.listaGallos ?? gallos)
        .filter((g) => g.galponId === datos.galponId)
        .map((g) => g.numeroAnillo);

      setBorradorGalloAdicional(null);
      setBorradorDuenio(null);
      setBorradorPrimerGallo(null);
      setGalponPreseleccionadaId(datos.galponId);
      setGalponPreseleccionadaPagoId(null);
      setClaveReinicioPesaje((n) => n + 1);
      setVista("balanza");
      setAvisoGlobal({
        tipo: "ok",
        texto: `Gallo ${datos.galloPorRegistrar.numeroAnillo} inscrito. Se cobró ${formatearSolesInscripcion(pagoActual.totalSoles)} por ${pagoActual.codigoTicket}.`,
        accion: {
          etiqueta: "Ver ticket",
          alEjecutar: () =>
            setContextoTicket({
              galpon: galponActual,
              pagos: pagosGalpon.length > 0 ? pagosGalpon : [pagoActual],
              pagoSeleccionadoInicialId: pagoActual.id,
              anillosGalpon: pagoActual.anillosGallos?.length
                ? pagoActual.anillosGallos
                : anillosGalpon,
            }),
        },
      });
    }

    return pagoCreado;
  };

  const manejarCambiarSuspensionGalpon = async (
    id: number,
    suspendida: boolean,
    motivo?: string
  ) => {
    if (!eventoActual) return;
    await apiGallera.cambiarSuspensionGalpon(id, { suspendida, motivo });
    await refrescarDatos(eventoActual.id);
  };

  const manejarEliminarGalpon = async (id: number) => {
    if (!eventoActual || !esDuenio) return;
    await apiGallera.eliminarGalpon(id);
    if (galponPreseleccionadaId === id) {
      setGalponPreseleccionadaId(null);
    }
    if (galponPreseleccionadaPagoId === id) {
      setGalponPreseleccionadaPagoId(null);
    }
    await refrescarDatos(eventoActual.id);
  };

  const manejarReingresarGallo = async (
    galloId: number,
    datos: { pesoVerificadoGramos: number; motivo: string }
  ) => {
    if (!eventoActual) return;
    await apiGallera.reingresarGallo(galloId, datos);
    await refrescarDatos(eventoActual.id);
  };

  const manejarEliminarGallo = async (id: number) => {
    if (!eventoActual || !esDuenio) return;
    if (!confirm("¿Está seguro de eliminar este gallo del registro oficial?"))
      return;
    try {
      await apiGallera.eliminarGallo(id);
      await refrescarDatos(eventoActual.id);
    } catch (err: unknown) {
      if (referenciaEventoActualId.current !== eventoActual.id) return;
      setError(
        err instanceof Error ? err.message : "Error al eliminar el gallo."
      );
      setEventoErrorId(eventoActual.id);
    }
  };

  const notificarEnBarraSuperior = useCallback(
    (tipo: "ok" | "error", texto: string | null) => {
      if (!texto) {
        setAvisoGlobal(null);
        return;
      }
      setAvisoGlobal({ tipo, texto });
    },
    []
  );

  useEffect(() => {
    if (!avisoGlobal) return;
    const temporizador = window.setTimeout(() => setAvisoGlobal(null), 6000);
    return () => window.clearTimeout(temporizador);
  }, [avisoGlobal]);

  const errorDelEventoActual =
    eventoErrorId === eventoActual?.id ? error : null;

  useSincronizarMensajeCabecera(
    "inscripcion-balanza-estado",
    errorDelEventoActual && eventoActual
      ? {
          tipo: "error",
          texto: errorDelEventoActual,
          acciones: [
            {
              etiqueta: "Reintentar",
              alEjecutar: () => void refrescarDatos(eventoActual.id),
            },
          ],
          alCerrar: () => setError(null),
        }
      : avisoGlobal
        ? {
            tipo: avisoGlobal.tipo === "error" ? "error" : "exito",
            texto: avisoGlobal.texto,
            acciones: avisoGlobal.accion ? [avisoGlobal.accion] : undefined,
            alCerrar: () => setAvisoGlobal(null),
          }
        : null
  );

  const tarifaEvento =
    resumenPagos?.tarifaInscripcionSoles ??
    eventoActual?.tarifaInscripcionSoles ??
    0;

  return (
    <section className="ib-shell" aria-label="Inscripción y balanza">
      {!eventoActual ? (
        <div className="ib-empty">
          <h2>Sin evento activo</h2>
          <p>Seleccione o cree un evento para iniciar el registro.</p>
        </div>
      ) : (
        <>
          <header className="ib-topbar" style={{ position: "relative" }}>
            <nav
              className="ib-tabs"
              role="tablist"
              aria-label="Funciones de inscripción, balanza y pagos"
            >
              <button
                type="button"
                role="tab"
                id="ib-tab-inscripcion"
                aria-selected={vista === "inscripcion"}
                aria-controls="ib-panel"
                onClick={() => setVista("inscripcion")}
                className={`ib-tab ${
                  vista === "inscripcion" ? "is-active" : ""
                }`}
              >
                <span>Inscripción</span>
                <span className="ib-tab-count">{galpones.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                id="ib-tab-balanza"
                aria-selected={vista === "balanza"}
                aria-controls="ib-panel"
                onClick={() => setVista("balanza")}
                className={`ib-tab ${vista === "balanza" ? "is-active" : ""}`}
              >
                <span>Pesaje y sanidad</span>
                <span className="ib-tab-count">{gallos.length}</span>
              </button>
              <button
                type="button"
                role="tab"
                id="ib-tab-pagos"
                aria-selected={vista === "pagos"}
                aria-controls="ib-panel"
                onClick={() => setVista("pagos")}
                className={`ib-tab ${vista === "pagos" ? "is-active" : ""}`}
              >
                <span>Pagos</span>
                <span className="ib-tab-count">{pagosRegistrados.length}</span>
                {borradorDuenio && borradorPrimerGallo && (
                  <span
                    className="ib-tab-dot"
                    title="Registro pendiente de pago"
                    aria-hidden="true"
                  />
                )}
              </button>
            </nav>

            <div className="ib-topbar-right">
              {vista === "balanza" && (
                <span
                  className="ib-tolerancia"
                  title="Tolerancia de peso del evento"
                >
                  Tolerancia ±{eventoActual.toleranciaPesoGramos} g
                </span>
              )}
              {vista === "pagos" && (
                <span
                  className="ib-tolerancia"
                  title="Tarifa oficial por inscripción de cada gallo"
                >
                  Tarifa {formatearSolesInscripcion(tarifaEvento)} / gallo
                </span>
              )}
            </div>
          </header>

          <div
            className="ib-content"
            role="tabpanel"
            id="ib-panel"
            aria-labelledby={`ib-tab-${vista}`}
          >
            {cargando || eventoDatosCargadosId !== eventoActual.id ? (
              errorDelEventoActual ? (
                <div className="ib-empty" role="alert">
                  <p>Error al cargar los datos. Reintente.</p>
                </div>
              ) : (
                <EsqueletoCarga
                  variante="operativo"
                  mensaje="Cargando inscripción y balanza..."
                />
              )
            ) : vista === "inscripcion" ? (
              <div className="ib-vista-wrap">
                <InscripcionExpress
                  key={claveReinicioInscripcion}
                  galpones={galpones}
                  gallos={gallos}
                  pagos={pagosRegistrados}
                  esDuenio={esDuenio}
                  borradorInicial={borradorDuenio}
                  alContinuarAPesajeNuevoDuenio={
                    manejarContinuarAPesajeNuevoDuenio
                  }
                  alAgregarOtroGalloAGalpon={manejarIrAPesajeConGalpon}
                  alIrAPagosConGalpon={manejarIrAPagosConGalpon}
                  alVerTicketGalpon={(galpon) => abrirTicketParaGalpon(galpon)}
                  alCambiarSuspensionGalpon={manejarCambiarSuspensionGalpon}
                  alEliminarGalpon={manejarEliminarGalpon}
                />
              </div>
            ) : vista === "balanza" ? (
              <div className="ib-vista-wrap ib-balanza-wrap tema-operativo balanza-pagina">
                <PesajeFiltroSanitario
                  key={claveReinicioPesaje}
                  eventoId={eventoActual.id}
                  galpones={galpones}
                  gallos={gallos}
                  elegibilidadGallos={elegibilidadGallos}
                  esDuenio={esDuenio}
                  borradorDuenio={borradorDuenio}
                  borradorPrimerGallo={borradorPrimerGallo}
                  borradorGalloAdicional={borradorGalloAdicional}
                  galponPreseleccionadaId={galponPreseleccionadaId}
                  claveEnfoqueAnillo={claveEnfoqueAnillo}
                  alEditarBorradorDuenio={manejarEditarDuenioBorrador}
                  alCancelarYVolverInicio={manejarCancelarProcesoYReiniciar}
                  alSeleccionarGalpon={manejarSeleccionarGalponEnPesaje}
                  alContinuarAPagosNuevoDuenio={
                    manejarContinuarAPagosNuevoDuenio
                  }
                  alContinuarAPagosGalloAdicional={
                    manejarContinuarAPagosGalloAdicional
                  }
                  alReingresarGallo={manejarReingresarGallo}
                  alEliminarGallo={manejarEliminarGallo}
                  alNotificarMensaje={notificarEnBarraSuperior}
                />
              </div>
            ) : (
              <div className="ib-vista-wrap">
                <PagosInscripcion
                  key={`${galponPreseleccionadaPagoId ?? "none"}-${
                    borradorPrimerGallo?.numeroAnillo ??
                    borradorGalloAdicional?.numeroAnillo ??
                    "sin-borrador"
                  }`}
                  eventoId={eventoActual.id}
                  tarifaInscripcionSoles={tarifaEvento}
                  galpones={galpones}
                  gallos={gallos}
                  pagos={pagosRegistrados}
                  totalRecaudadoSoles={resumenPagos?.totalRecaudadoSoles ?? 0}
                  borradorDuenio={borradorDuenio}
                  borradorPrimerGallo={borradorPrimerGallo}
                  borradorGalloAdicional={borradorGalloAdicional}
                  galponPreseleccionadaId={galponPreseleccionadaPagoId}
                  alSeleccionarGalpon={manejarSeleccionarGalponEnPagos}
                  alVolverAPesaje={manejarVolverAPesajeDesdePagos}
                  alCancelarRegistroNuevo={manejarCancelarProcesoYReiniciar}
                  alFinalizarInscripcionConPago={
                    manejarFinalizarInscripcionConPago
                  }
                  alRegistrarPagoExistente={manejarRegistrarPagoExistente}
                  alAbrirTicketPago={abrirTicketParaPago}
                  alNotificarMensaje={notificarEnBarraSuperior}
                />
              </div>
            )}
          </div>
        </>
      )}

      {contextoTicket && eventoActual && (
        <ModalTicketInscripcion
          key={`${contextoTicket.galpon?.id ?? "g"}-${
            contextoTicket.pagoSeleccionadoInicialId ?? "init"
          }`}
          contexto={contextoTicket}
          nombreEvento={eventoActual.nombre}
          tarifaInscripcionSoles={tarifaEvento}
          alCerrar={() => setContextoTicket(null)}
          alIrACobrar={manejarIrAPagosConGalpon}
        />
      )}
    </section>
  );
}
