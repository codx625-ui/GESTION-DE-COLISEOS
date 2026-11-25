"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import { useEvento } from "@/contexto/EventoContexto";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";
import { apiGallera } from "@/servicios/apiServicio";
import {
  ElegibilidadGallo,
  EstadoSanitarioGallo,
  GalloCombate,
  PeticionRegistrarGalpon,
  Galpon,
} from "@/types/gallera";
import { InscripcionExpress } from "@/componentes/etapa1/InscripcionExpress";
import { PesajeFiltroSanitario } from "@/componentes/etapa1/PesajeFiltroSanitario";
import { BorradorDuenio } from "@/componentes/etapa1/utilidadesInscripcion";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { useRefrescoSupervision } from "@/servicios/useRefrescoSupervision";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";

type VistaRegistro = "inscripcion" | "balanza";

const CLAVE_ESTADO_INSCRIPCION_BALANZA = "gallera_estado_inscripcion_balanza_v1";

interface EstadoPersistidoInscripcionBalanza {
  eventoId: number | null;
  vista: VistaRegistro;
  galponPreseleccionadaId: number | null;
  borradorDuenio: BorradorDuenio | null;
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
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [avisoGlobal, setAvisoGlobal] = useState<{
    tipo: "ok" | "error";
    texto: string;
  } | null>(null);
  const [eventoDatosCargadosId, setEventoDatosCargadosId] = useState<
    number | null
  >(null);
  const [eventoErrorId, setEventoErrorId] = useState<number | null>(null);

  const [borradorDuenio, setBorradorDuenio] = useState<BorradorDuenio | null>(
    null
  );
  const [galponPreseleccionadaId, setGalponPreseleccionadaId] = useState<
    number | null
  >(null);
  const [claveEnfoqueAnillo, setClaveEnfoqueAnillo] = useState(0);
  const [claveReinicioInscripcion, setClaveReinicioInscripcion] = useState(0);

  const eventoActualId = eventoActual?.id ?? null;
  const referenciaEventoActualId = useRef(eventoActualId);

  useEffect(() => {
    referenciaEventoActualId.current = eventoActualId;
  }, [eventoActualId]);

  // Restaura la pestaña activa, dueño seleccionado o borrador al recargar la página (F5)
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
            parsed.vista === "balanza"
          ) {
            setVista(parsed.vista);
          }
          if (
            typeof parsed.galponPreseleccionadaId === "number" &&
            parsed.galponPreseleccionadaId > 0
          ) {
            setGalponPreseleccionadaId(parsed.galponPreseleccionadaId);
          }
          if (parsed.borradorDuenio && typeof parsed.borradorDuenio === "object") {
            setBorradorDuenio(parsed.borradorDuenio);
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
        borradorDuenio,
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
    borradorDuenio,
  ]);

  const refrescarDatos = useCallback(async (eventoId: number) => {
    try {
      const [listaGalpones, listaGallos, listaElegibilidad] = await Promise.all([
        apiGallera.obtenerGalpones(eventoId),
        apiGallera.obtenerGallos(eventoId),
        apiGallera
          .obtenerElegibilidadGallos(eventoId)
          .catch(() => [] as ElegibilidadGallo[]),
      ]);
      if (referenciaEventoActualId.current !== eventoId) return;
      setGalpones(listaGalpones);
      setGallos(listaGallos);
      setElegibilidadGallos(listaElegibilidad);
      setEventoDatosCargadosId(eventoId);
      setError(null);
      setEventoErrorId(null);
    } catch (err: unknown) {
      if (referenciaEventoActualId.current !== eventoId) return;
      setError(
        err instanceof Error
          ? err.message
          : "No se pudieron cargar los datos de inscripción y balanza."
      );
      setEventoErrorId(eventoId);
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
        const [listaGalpones, listaGallos, listaElegibilidad] = await Promise.all([
          apiGallera.obtenerGalpones(eventoId),
          apiGallera.obtenerGallos(eventoId),
          apiGallera
            .obtenerElegibilidadGallos(eventoId)
            .catch(() => [] as ElegibilidadGallo[]),
        ]);
        if (!cancelado) {
          setGalpones(listaGalpones);
          setGallos(listaGallos);
          setElegibilidadGallos(listaElegibilidad);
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

  const manejarContinuarAPesajeNuevoDuenio = (datos: BorradorDuenio) => {
    setBorradorDuenio(datos);
    setGalponPreseleccionadaId(null);
    setClaveEnfoqueAnillo((n) => n + 1);
    setVista("balanza");
  };

  const manejarIrAPesajeConGalpon = (galpon: Galpon) => {
    setBorradorDuenio(null);
    setGalponPreseleccionadaId(galpon.id);
    setClaveEnfoqueAnillo((n) => n + 1);
    setVista("balanza");
  };

  const manejarSeleccionarGalponEnPesaje = (galponId: number | null) => {
    setBorradorDuenio(null);
    setGalponPreseleccionadaId(galponId);
  };

  const manejarEditarDuenioBorrador = () => {
    setVista("inscripcion");
  };

  const manejarCancelarPesajeYReiniciar = () => {
    setBorradorDuenio(null);
    setGalponPreseleccionadaId(null);
    setClaveReinicioInscripcion((n) => n + 1);
    setVista("inscripcion");
  };

  const manejarRegistrarGalpon = async (
    datos: PeticionRegistrarGalpon
  ): Promise<Galpon | undefined> => {
    if (!eventoActual) return undefined;
    const galponCreada = await apiGallera.registrarGalpon(datos);
    await refrescarDatos(eventoActual.id);
    setBorradorDuenio(null);
    setGalponPreseleccionadaId(null);
    setClaveReinicioInscripcion((n) => n + 1);
    return galponCreada;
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
    await refrescarDatos(eventoActual.id);
  };

  const manejarRegistrarGallo = async (datos: {
    eventoId: number;
    galponId: number;
    numeroAnillo: string;
    pesoGramos: number;
    colorPluma: string;
    tipoArma: string;
    estadoSanitario: EstadoSanitarioGallo;
    motivoObservacion?: string;
  }) => {
    if (!eventoActual) return;
    await apiGallera.registrarGallo(datos);
    await refrescarDatos(eventoActual.id);
    setGalponPreseleccionadaId(null);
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
    const temporizador = window.setTimeout(() => setAvisoGlobal(null), 5000);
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
            alCerrar: () => setAvisoGlobal(null),
          }
        : null
  );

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
                aria-label="Funciones de inscripción y balanza"
              >
                <button
                  type="button"
                  role="tab"
                  aria-selected={vista === "inscripcion"}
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
                  aria-selected={vista === "balanza"}
                  onClick={() => setVista("balanza")}
                  className={`ib-tab ${vista === "balanza" ? "is-active" : ""}`}
                >
                  <span>Pesaje y sanidad</span>
                  <span className="ib-tab-count">{gallos.length}</span>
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
              </div>
            </header>

            <div className="ib-content">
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
                    esDuenio={esDuenio}
                    borradorInicial={borradorDuenio}
                    alContinuarAPesajeNuevoDuenio={
                      manejarContinuarAPesajeNuevoDuenio
                    }
                    alAgregarOtroGalloAGalpon={manejarIrAPesajeConGalpon}
                    alCambiarSuspensionGalpon={manejarCambiarSuspensionGalpon}
                    alEliminarGalpon={manejarEliminarGalpon}
                  />
                </div>
              ) : (
                <div className="ib-vista-wrap ib-balanza-wrap tema-operativo balanza-pagina">
                  <PesajeFiltroSanitario
                    eventoId={eventoActual.id}
                    galpones={galpones}
                    gallos={gallos}
                    elegibilidadGallos={elegibilidadGallos}
                    esDuenio={esDuenio}
                    borradorDuenio={borradorDuenio}
                    galponPreseleccionadaId={galponPreseleccionadaId}
                    claveEnfoqueAnillo={claveEnfoqueAnillo}
                    alEditarBorradorDuenio={manejarEditarDuenioBorrador}
                    alCancelarYVolverInicio={manejarCancelarPesajeYReiniciar}
                    alSeleccionarGalpon={manejarSeleccionarGalponEnPesaje}
                    alRegistrarGalponConPrimerGallo={manejarRegistrarGalpon}
                    alRegistrarGallo={manejarRegistrarGallo}
                    alReingresarGallo={manejarReingresarGallo}
                    alEliminarGallo={manejarEliminarGallo}
                    alNotificarMensaje={notificarEnBarraSuperior}
                  />
                </div>
              )}
            </div>
          </>
        )}

      </section>
  );
}