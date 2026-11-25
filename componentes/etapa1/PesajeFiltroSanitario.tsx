"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ElegibilidadGallo,
  EstadoSanitarioGallo,
  GalloCombate,
  PeticionRegistrarGalpon,
  Galpon,
} from "@/types/gallera";
import {
  IconoBalanza,
  IconoUsuarios,
} from "../comunes/Iconos";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import {
  BorradorDuenio,
  COLORES_PLUMA,
  MAXIMO_GALLOS_POR_PERSONA,
  TIPOS_ARMA,
  contarGallosDePersonaPorDni,
  extraerTerminos,
  generarAvatar,
  normalizarTexto,
  obtenerConteoGallosGalpon,
  resaltarCoincidencia,
} from "./utilidadesInscripcion";

interface PropiedadesPesaje {
  eventoId: number;
  galpones: Galpon[];
  gallos: GalloCombate[];
  elegibilidadGallos?: ElegibilidadGallo[];
  esDuenio: boolean;
  borradorDuenio: BorradorDuenio | null;
  galponPreseleccionadaId: number | null;
  claveEnfoqueAnillo: number;
  alEditarBorradorDuenio: () => void;
  alCancelarYVolverInicio: () => void;
  alSeleccionarGalpon: (galponId: number | null) => void;
  alRegistrarGalponConPrimerGallo: (
    datos: PeticionRegistrarGalpon
  ) => Promise<Galpon | undefined>;
  alRegistrarGallo: (datos: {
    eventoId: number;
    galponId: number;
    numeroAnillo: string;
    pesoGramos: number;
    colorPluma: string;
    tipoArma: string;
    estadoSanitario: EstadoSanitarioGallo;
    motivoObservacion?: string;
  }) => Promise<void>;
  alReingresarGallo?: (
    galloId: number,
    datos: { pesoVerificadoGramos: number; motivo: string }
  ) => Promise<void>;
  alEliminarGallo: (id: number) => Promise<void>;
  alNotificarMensaje?: (tipo: "ok" | "error", texto: string | null) => void;
}

interface PuertoSerieBalanza {
  open: (opciones: { baudRate: number }) => Promise<void>;
  close: () => Promise<void>;
  readable: ReadableStream<Uint8Array> | null;
}

interface APIWebSerialBalanza {
  requestPort: () => Promise<PuertoSerieBalanza>;
}

type ModoPesaje = "manual" | "automatico";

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

const IconoCandado = ({ className = "" }: { className?: string }) => (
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
    <rect x="5" y="11" width="14" height="10" rx="2" />
    <path d="M8 11V7a4 4 0 0 1 8 0v4" />
  </svg>
);

const traducirErrorBalanza = (error: unknown): string => {
  if (error instanceof DOMException) {
    if (error.name === "NotFoundError") {
      return "No se seleccionó ninguna balanza USB. Conecte el equipo o cambie a modo Manual.";
    }
    if (error.name === "SecurityError" || error.name === "NotAllowedError") {
      return "El navegador bloqueó el acceso al puerto USB. Verifique los permisos o use el modo Manual.";
    }
    if (error.name === "InvalidStateError") {
      return "El puerto de la balanza ya se encuentra abierto o en uso por otro programa.";
    }
    if (error.name === "NetworkError") {
      return "No se pudo abrir el puerto USB seleccionado. Revise el cable o los baudios configurados.";
    }
  }

  if (error instanceof Error) {
    const mensaje = error.message.toLowerCase();
    if (
      mensaje.includes("no port selected") ||
      mensaje.includes("requestport")
    ) {
      return "No se seleccionó ninguna balanza USB. Conecte el equipo o cambie a modo Manual.";
    }
    if (mensaje.includes("failed to open serial port")) {
      return "No se pudo abrir el puerto USB de la balanza. Verifique que no esté ocupado por otra aplicación.";
    }
    if (
      mensaje.includes("device has been lost") ||
      mensaje.includes("disconnected")
    ) {
      return "La balanza USB se desconectó durante la lectura. Reconecte el cable o cambie a modo Manual.";
    }
    if (
      error.message.trim().length > 0 &&
      !/[a-z]{4,}\s+to\s+execute/i.test(error.message)
    ) {
      return error.message;
    }
  }

  return "No se pudo establecer comunicación con la balanza USB. Verifique la conexión o cambie a modo Manual.";
};

const convertirLecturaEnGramos = (lectura: string): number | null => {
  const coincidencia = lectura
    .trim()
    .match(/([+-]?[0-9]+(?:[.,][0-9]+)?)\s*(kg|g)?\s*$/i);
  if (!coincidencia) return null;

  const valor = Number(coincidencia[1].replace(",", "."));
  if (!Number.isFinite(valor) || valor <= 0) return null;

  const unidad = coincidencia[2]?.toLowerCase();
  const gramos =
    unidad === "kg" || (!unidad && valor < 100) ? valor * 1000 : valor;
  return Number(gramos.toFixed(1));
};

export function PesajeFiltroSanitario({
  eventoId,
  galpones,
  gallos,
  elegibilidadGallos = [],
  esDuenio,
  borradorDuenio,
  galponPreseleccionadaId,
  claveEnfoqueAnillo,
  alEditarBorradorDuenio,
  alCancelarYVolverInicio,
  alSeleccionarGalpon,
  alRegistrarGalponConPrimerGallo,
  alRegistrarGallo,
  alReingresarGallo,
  alEliminarGallo,
  alNotificarMensaje,
}: PropiedadesPesaje) {
  const [numeroAnillo, setNumeroAnillo] = useState("");
  const [modoPesaje, setModoPesaje] = useState<ModoPesaje>("manual");
  const [pesoGramos, setPesoGramos] = useState<number | "">("");
  const [colorPluma, setColorPluma] = useState<string>(COLORES_PLUMA[0]);
  const [tipoArma, setTipoArma] = useState<string>(TIPOS_ARMA[0]);
  const [estadoSanitario, setEstadoSanitario] =
    useState<EstadoSanitarioGallo>("Aprobado");
  const [motivoObservacion, setMotivoObservacion] = useState("");

  // Buscador en tiempo real del panel de registros (reemplaza el texto superior de la derecha)
  const [busquedaRegistros, setBusquedaRegistros] = useState("");
  const referenciaBuscadorRegistros = useRef<HTMLInputElement>(null);
  const referenciaInputAnillo = useRef<HTMLInputElement>(null);

  const [guardando, setGuardando] = useState(false);
  const [reingresandoGalloId, setReingresandoGalloId] = useState<number | null>(
    null
  );
  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);
  const [baudios, setBaudios] = useState(9600);
  const [balanzaConectada, setBalanzaConectada] = useState(false);
  const [conectandoBalanza, setConectandoBalanza] = useState(false);
  const [errorBalanza, setErrorBalanza] = useState<string | null>(null);

  useSincronizarMensajeCabecera(
    "pesaje-sanidad-estado",
    errorBalanza
      ? {
          tipo: "error",
          texto: errorBalanza,
          alCerrar: () => setErrorBalanza(null),
        }
      : !alNotificarMensaje && errorFormulario
        ? {
            tipo: "error",
            texto: errorFormulario,
            alCerrar: () => setErrorFormulario(null),
          }
        : !alNotificarMensaje && mensajeExito
          ? {
              tipo: "exito",
              texto: mensajeExito,
              alCerrar: () => setMensajeExito(null),
            }
          : null
  );
  const referenciaInputPesoManual = useRef<HTMLInputElement>(null);
  const puertoBalanza = useRef<PuertoSerieBalanza | null>(null);
  const lectorBalanza = useRef<ReadableStreamDefaultReader<Uint8Array> | null>(
    null
  );
  const desconexionVoluntariaRef = useRef(false);
  const modoPesajeRef = useRef<ModoPesaje>("manual");

  useEffect(() => {
    modoPesajeRef.current = modoPesaje;
  }, [modoPesaje]);

  useEffect(() => {
    if (claveEnfoqueAnillo <= 0) return;
    const frame = requestAnimationFrame(() => {
      referenciaInputAnillo.current?.focus();
    });
    return () => cancelAnimationFrame(frame);
  }, [claveEnfoqueAnillo]);

  useEffect(() => {
    const alPresionarTecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        referenciaBuscadorRegistros.current?.focus();
      }
    };
    document.addEventListener("keydown", alPresionarTecla);
    return () => document.removeEventListener("keydown", alPresionarTecla);
  }, []);

  const galponesPorId = useMemo(() => {
    const mapa = new Map<number, Galpon>();
    for (const galpon of galpones) {
      mapa.set(galpon.id, galpon);
    }
    return mapa;
  }, [galpones]);

  const elegibilidadPorGalloId = useMemo(() => {
    const mapa = new Map<number, ElegibilidadGallo>();
    for (const item of elegibilidadGallos) {
      mapa.set(item.galloId, item);
    }
    return mapa;
  }, [elegibilidadGallos]);

  const manejarRehabilitarGallo = async (gallo: GalloCombate) => {
    if (!alReingresarGallo || reingresandoGalloId !== null) return;
    setErrorFormulario(null);
    setMensajeExito(null);
    setReingresandoGalloId(gallo.id);
    try {
      await alReingresarGallo(gallo.id, {
        pesoVerificadoGramos: gallo.pesoGramos,
        motivo: "Re-habilitado en mesa de balanza para nueva pelea",
      });
      setMensajeExito(
        `Gallo #${gallo.numeroAnillo} re-habilitado para volver a participar.`
      );
    } catch (err: unknown) {
      setErrorFormulario(
        err instanceof Error
          ? err.message
          : "No se pudo re-habilitar la participación del gallo."
      );
    } finally {
      setReingresandoGalloId(null);
    }
  };

  const anillosRegistradosEvento = useMemo(() => {
    const conjunto = new Set<string>();
    for (const gallo of gallos) {
      conjunto.add(gallo.numeroAnillo.trim().toUpperCase());
    }
    return conjunto;
  }, [gallos]);

  const esInscripcionNuevoDuenio = borradorDuenio !== null;

  const gallosExistentesBorrador = useMemo(
    () =>
      borradorDuenio
        ? contarGallosDePersonaPorDni(
            borradorDuenio.documentoIdentidad,
            galpones,
            gallos
          )
        : 0,
    [borradorDuenio, galpones, gallos]
  );

  const restantesBorrador = Math.max(
    0,
    MAXIMO_GALLOS_POR_PERSONA - gallosExistentesBorrador
  );

  const galponSeleccionada =
    !esInscripcionNuevoDuenio && galponPreseleccionadaId !== null
      ? galpones.find((galpon) => galpon.id === galponPreseleccionadaId)
      : undefined;

  const conteoGalponSeleccionada = useMemo(() => {
    if (!galponSeleccionada) return null;
    return obtenerConteoGallosGalpon(galponSeleccionada, galpones, gallos);
  }, [galponSeleccionada, galpones, gallos]);

  const gallosPorOrden = useMemo(
    () => [...gallos].sort((primero, segundo) => primero.id - segundo.id),
    [gallos]
  );

  const consultaRegistrosLimpia = busquedaRegistros.trim();
  const terminosRegistros = useMemo(
    () => extraerTerminos(consultaRegistrosLimpia),
    [consultaRegistrosLimpia]
  );

  const gallosFiltrados = useMemo(() => {
    if (terminosRegistros.length === 0) return gallosPorOrden;
    return gallosPorOrden.filter((gallo) => {
      const galponActual = galponesPorId.get(gallo.galponId) ?? gallo.galpon;
      const texto = normalizarTexto(
        [
          gallo.numeroAnillo,
          galponActual?.nombreGalpon ?? "",
          galponActual?.nombreDuenio ?? "",
          galponActual?.documentoIdentidad ?? "",
          galponActual?.telefono ?? "",
          galponActual?.ciudad ?? "",
          gallo.pesoGramos.toFixed(1),
          String(gallo.pesoGramos),
          gallo.colorPluma,
          gallo.tipoArma,
          gallo.estadoSanitario,
          gallo.casillaJaula,
          galponActual?.suspendida ? "suspendida suspendido" : "",
        ].join(" ")
      );
      return terminosRegistros.every((term) => texto.includes(term));
    });
  }, [gallosPorOrden, terminosRegistros, galponesPorId]);

  // Contador exclusivo de usuarios/dueños registrados (sin contar gallos)
  const totalDueniosRegistrados = galpones.length;
  const dueniosEnResultados = useMemo(() => {
    if (!consultaRegistrosLimpia) return totalDueniosRegistrados;
    const idsUnicos = new Set<number>();
    for (const gallo of gallosFiltrados) {
      idsUnicos.add(gallo.galponId);
    }
    return idsUnicos.size;
  }, [consultaRegistrosLimpia, gallosFiltrados, totalDueniosRegistrados]);

  // Validación en vivo del gallo actual
  const anilloNormalizado = numeroAnillo.trim().toUpperCase();
  const anilloDuplicado =
    anilloNormalizado.length > 0 &&
    anillosRegistradosEvento.has(anilloNormalizado);
  const pesoValido =
    pesoGramos !== "" &&
    Number.isFinite(Number(pesoGramos)) &&
    Number(pesoGramos) > 0 &&
    Number(pesoGramos) <= 10000;
  const primerGalloCompleto =
    anilloNormalizado.length > 0 && !anilloDuplicado && pesoValido;

  // Para dueño nuevo: "Inscribir galpon" SOLO aparece cuando los datos del dueño y del primer gallo están completos
  const puedeMostrarInscribirGalpon =
    esInscripcionNuevoDuenio &&
    restantesBorrador > 0 &&
    primerGalloCompleto;

  useEffect(() => {
    return () => {
      desconexionVoluntariaRef.current = true;
      const lector = lectorBalanza.current;
      if (lector) {
        void lector.cancel().catch((error: unknown) => {
          console.error(
            "No se pudo cerrar la lectura USB de la balanza:",
            error
          );
        });
      }
    };
  }, []);

  const leerPuertoBalanza = async (
    puerto: PuertoSerieBalanza,
    lector: ReadableStreamDefaultReader<Uint8Array>
  ) => {
    const decodificador = new TextDecoder();
    let fragmento = "";

    try {
      while (true) {
        const { value, done } = await lector.read();
        if (done) break;

        fragmento += decodificador.decode(value, { stream: true });
        const lineas = fragmento.split(/[\r\n]+/);
        fragmento = lineas.pop() || "";

        for (const linea of lineas) {
          const gramos = convertirLecturaEnGramos(linea);
          if (gramos !== null && modoPesajeRef.current === "automatico") {
            setPesoGramos(gramos);
          }
        }
      }

      const gramosFinales = convertirLecturaEnGramos(fragmento);
      if (gramosFinales !== null && modoPesajeRef.current === "automatico") {
        setPesoGramos(gramosFinales);
      }
    } catch (error: unknown) {
      if (!desconexionVoluntariaRef.current) {
        setErrorBalanza(traducirErrorBalanza(error));
      }
    } finally {
      lector.releaseLock();
      if (puertoBalanza.current === puerto) {
        puertoBalanza.current = null;
        lectorBalanza.current = null;
        try {
          await puerto.close();
        } catch (error: unknown) {
          if (!desconexionVoluntariaRef.current) {
            setErrorBalanza(traducirErrorBalanza(error));
          }
        }
        desconexionVoluntariaRef.current = false;
        setBalanzaConectada(false);
      }
    }
  };

  const conectarBalanza = async () => {
    setErrorBalanza(null);
    setErrorFormulario(null);
    const apiSerie = (
      navigator as Navigator & { serial?: APIWebSerialBalanza }
    ).serial;
    if (!apiSerie) {
      setErrorBalanza(
        "La conexión USB directa requiere Chrome o Edge actualizado en una página segura (HTTPS o localhost). Puede usar el modo Manual."
      );
      return;
    }

    desconexionVoluntariaRef.current = false;
    setConectandoBalanza(true);
    let puerto: PuertoSerieBalanza | null = null;
    try {
      puerto = await apiSerie.requestPort();
      await puerto.open({ baudRate: baudios });
      if (!puerto.readable) {
        throw new Error("El dispositivo no ofrece una salida serial legible.");
      }

      const lector = puerto.readable.getReader();
      puertoBalanza.current = puerto;
      lectorBalanza.current = lector;
      setBalanzaConectada(true);
      void leerPuertoBalanza(puerto, lector);
    } catch (error: unknown) {
      if (puerto) {
        try {
          await puerto.close();
        } catch (errorCierre: unknown) {
          console.error(
            "No se pudo cerrar el puerto de la balanza:",
            errorCierre
          );
        }
      }
      setErrorBalanza(traducirErrorBalanza(error));
    } finally {
      setConectandoBalanza(false);
    }
  };

  const desconectarBalanza = async () => {
    const lector = lectorBalanza.current;
    if (!lector) return;

    desconexionVoluntariaRef.current = true;
    try {
      await lector.cancel();
    } catch (error: unknown) {
      desconexionVoluntariaRef.current = false;
      setErrorBalanza(traducirErrorBalanza(error));
    }
  };

  const cambiarModoPesaje = (nuevoModo: ModoPesaje) => {
    if (nuevoModo === modoPesaje) return;

    setErrorBalanza(null);
    setErrorFormulario(null);
    modoPesajeRef.current = nuevoModo;
    setModoPesaje(nuevoModo);

    if (nuevoModo === "manual") {
      if (lectorBalanza.current) {
        void desconectarBalanza();
      }
      requestAnimationFrame(() => {
        referenciaInputPesoManual.current?.focus();
      });
    } else if (!balanzaConectada) {
      setPesoGramos("");
    }
  };

  const manejarCancelarProceso = () => {
    setNumeroAnillo("");
    setPesoGramos("");
    setColorPluma(COLORES_PLUMA[0]);
    setTipoArma(TIPOS_ARMA[0]);
    setEstadoSanitario("Aprobado");
    setMotivoObservacion("");
    setErrorFormulario(null);
    setMensajeExito(null);
    alCancelarYVolverInicio();
  };

  const manejarEnvio = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorFormulario(null);
    setMensajeExito(null);

    if (!anilloNormalizado) {
      setErrorFormulario("El número de anillo es obligatorio.");
      return;
    }
    if (anilloDuplicado) {
      setErrorFormulario(
        `El número de anillo '${anilloNormalizado}' ya está registrado en este evento.`
      );
      return;
    }
    if (!pesoValido) {
      setErrorFormulario(
        modoPesaje === "automatico"
          ? "Esperando un peso válido de la balanza USB. Conecte el equipo o cambie a modo Manual."
          : "Ingrese un peso válido entre 1 y 10,000 gramos."
      );
      return;
    }

    // Caso 1: dueño nuevo (Parte 1 -> Parte 2) => inscribe galpon y su primer gallo en una sola operación
    if (borradorDuenio) {
      if (restantesBorrador <= 0) {
        setErrorFormulario(
          `Este dueño ya alcanzó el límite máximo de ${MAXIMO_GALLOS_POR_PERSONA} gallos.`
        );
        return;
      }

      setGuardando(true);
      try {
        await alRegistrarGalponConPrimerGallo({
          eventoId,
          nombreGalpon: borradorDuenio.nombreGalpon,
          nombreDuenio: borradorDuenio.nombreDuenio,
          documentoIdentidad: borradorDuenio.documentoIdentidad,
          telefono: borradorDuenio.telefono,
          ciudad: borradorDuenio.ciudad,
          pais: borradorDuenio.pais,
          fotoUrl: borradorDuenio.fotoUrl,
          gallosIniciales: [
            {
              numeroAnillo: anilloNormalizado,
              pesoGramos: Number(pesoGramos),
              colorPluma,
              tipoArma,
              estadoSanitario,
              motivoObservacion:
                estadoSanitario !== "Aprobado"
                  ? motivoObservacion.trim() || undefined
                  : undefined,
            },
          ],
        });

        setNumeroAnillo("");
        setPesoGramos("");
        setMotivoObservacion("");
        setBusquedaDuenio("");
        setMensajeExito(
          "Galpón y primer gallo inscritos correctamente."
        );
      } catch (err: unknown) {
        setErrorFormulario(
          err instanceof Error
            ? err.message
            : "Error al inscribir el galpón con su primer gallo."
        );
      } finally {
        setGuardando(false);
      }
      return;
    }

    // Caso 2: dueño ya registrado y bloqueado => agrega gallo adicional (hasta máximo 8)
    if (!galponSeleccionada || !conteoGalponSeleccionada) {
      setErrorFormulario("Seleccione primero un dueño desde Inscripción.");
      return;
    }
    if (galponSeleccionada.suspendida) {
      setErrorFormulario(
        "No se pueden registrar gallos porque este galpón está suspendido."
      );
      return;
    }
    if (conteoGalponSeleccionada.restantes <= 0) {
      setErrorFormulario(
        `Este dueño ya alcanzó el límite máximo de ${MAXIMO_GALLOS_POR_PERSONA} gallos.`
      );
      return;
    }

    setGuardando(true);
    try {
      await alRegistrarGallo({
        eventoId,
        galponId: galponSeleccionada.id,
        numeroAnillo: anilloNormalizado,
        pesoGramos: Number(pesoGramos),
        colorPluma,
        tipoArma,
        estadoSanitario,
        motivoObservacion:
          estadoSanitario !== "Aprobado"
            ? motivoObservacion.trim() || undefined
            : undefined,
      });

      setNumeroAnillo("");
      setPesoGramos("");
      setMotivoObservacion("");
      setBusquedaDuenio("");
      setMensajeExito("Pesaje registrado correctamente.");
    } catch (err: unknown) {
      setErrorFormulario(
        err instanceof Error
          ? err.message
          : "Error al registrar el gallo en balanza."
      );
    } finally {
      setGuardando(false);
    }
  };

  const formularioBloqueado = esInscripcionNuevoDuenio
    ? restantesBorrador <= 0
    : !galponSeleccionada ||
      Boolean(galponSeleccionada.suspendida) ||
      (conteoGalponSeleccionada?.restantes ?? 0) <= 0;

  const [busquedaDuenio, setBusquedaDuenio] = useState("");
  const [selectorDuenioAbierto, setSelectorDuenioAbierto] = useState(false);
  const contenedorSelectorDuenioRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!selectorDuenioAbierto) return;
    const alHacerClicFuera = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !contenedorSelectorDuenioRef.current?.contains(event.target)
      ) {
        setSelectorDuenioAbierto(false);
      }
    };
    const alPresionarEscape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setSelectorDuenioAbierto(false);
      }
    };
    document.addEventListener("pointerdown", alHacerClicFuera);
    document.addEventListener("keydown", alPresionarEscape);
    return () => {
      document.removeEventListener("pointerdown", alHacerClicFuera);
      document.removeEventListener("keydown", alPresionarEscape);
    };
  }, [selectorDuenioAbierto]);

  const terminosBusquedaDuenio = useMemo(
    () => extraerTerminos(busquedaDuenio.trim()),
    [busquedaDuenio]
  );

  const galponesFiltradosSelector = useMemo(() => {
    if (terminosBusquedaDuenio.length === 0) return galpones;
    return galpones.filter((galpon) => {
      const texto = normalizarTexto(
        [
          galpon.nombreDuenio,
          galpon.nombreGalpon,
          galpon.documentoIdentidad ?? "",
          galpon.telefono ?? "",
          galpon.ciudad ?? "",
          String(galpon.id),
        ].join(" ")
      );
      return terminosBusquedaDuenio.every((termino) => texto.includes(termino));
    });
  }, [galpones, terminosBusquedaDuenio]);

  const seleccionarGalponDesdeBuscador = (galponId: number | null) => {
    if (galponId !== galponPreseleccionadaId) {
      setNumeroAnillo("");
      setPesoGramos("");
      setMotivoObservacion("");
      setBusquedaDuenio("");
      setErrorFormulario(null);
      setMensajeExito(null);
    }

    alSeleccionarGalpon(galponId);
    setSelectorDuenioAbierto(false);
    setBusquedaDuenio("");
  };

  useEffect(() => {
    if (!alNotificarMensaje) return;
    if (errorFormulario) {
      alNotificarMensaje("error", errorFormulario);
    } else if (mensajeExito) {
      alNotificarMensaje("ok", mensajeExito);
    }
  }, [errorFormulario, mensajeExito, alNotificarMensaje]);

  return (
    <div className="balanza-estatica bg-zinc-900 border border-zinc-800 rounded-3xl p-6 md:p-8 lg:p-4">
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:flex-1 lg:min-h-0 lg:gap-4">
        {/* Formulario único de Parte 2: Pesaje y aprobación del animal */}
        <form
          onSubmit={manejarEnvio}
          style={{ overflow: "visible", scrollbarWidth: "none" }}
          className="pfs-form-flat lg:col-span-4 lg:min-h-0 space-y-4 lg:space-y-3 p-5 lg:p-4 flex flex-col"
        >
              {/* Selector de dueño para registrar gallos sin cambiar de vista. */}
              <div>
                <div className="flex items-center justify-between mb-1">
                  <span className="text-xs font-bold uppercase text-zinc-400 flex items-center gap-1.5">
                    {borradorDuenio ? (
                      <IconoCandado className="w-3.5 h-3.5 text-amber-400" />
                    ) : (
                      <IconoUsuarios className="w-3.5 h-3.5 text-amber-400" />
                    )}
                    Dueño del gallo
                  </span>
                  {borradorDuenio && (
                    <span className="text-[10px] font-semibold uppercase tracking-wide text-zinc-500">
                      Nuevo dueño
                    </span>
                  )}
                </div>

                {borradorDuenio ? (
                  <div className="pfs-locked-owner">
                    <div className="pfs-draft-avatar">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={
                          borradorDuenio.fotoUrl ||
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
                      <p className="m-0 text-xs font-bold text-white truncate">
                        {borradorDuenio.nombreGalpon}
                      </p>
                      <p className="m-0 text-[11px] text-zinc-400 truncate">
                        {borradorDuenio.nombreDuenio} · DNI{" "}
                        {borradorDuenio.documentoIdentidad} ·{" "}
                        {borradorDuenio.ciudad}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={alEditarBorradorDuenio}
                      className="pfs-draft-btn shrink-0"
                    >
                      Editar
                    </button>
                  </div>
                ) : (
                  <div className="space-y-2">
                    <div
                      ref={contenedorSelectorDuenioRef}
                      className="relative"
                    >
                      <div className="relative flex items-center">
                        <input
                          type="text"
                          role="combobox"
                          aria-expanded={selectorDuenioAbierto}
                          aria-controls="lista-duenios-pesaje"
                          aria-autocomplete="list"
                          aria-label="Buscar o seleccionar dueño registrado"
                          disabled={guardando}
                          value={
                            selectorDuenioAbierto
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
                            setSelectorDuenioAbierto(true);
                            setBusquedaDuenio("");
                          }}
                          onChange={(e) => {
                            setBusquedaDuenio(e.target.value);
                            if (!selectorDuenioAbierto) {
                              setSelectorDuenioAbierto(true);
                            }
                          }}
                          className="w-full rounded-xl pl-3.5 pr-16 py-2.5 text-sm focus:outline-none transition"
                          style={{
                            backgroundColor: "#14171f",
                            border: "1px solid #2a3140",
                            color: "#f4f4f5",
                          }}
                        />

                        {(galponSeleccionada || busquedaDuenio) && !guardando && (
                          <button
                            type="button"
                            onClick={() => seleccionarGalponDesdeBuscador(null)}
                            aria-label="Limpiar selección de dueño"
                            className="absolute right-8 px-1.5 text-zinc-400 hover:text-white text-base leading-none cursor-pointer"
                          >
                            ×
                          </button>
                        )}

                        <button
                          type="button"
                          disabled={guardando}
                          onClick={() =>
                            setSelectorDuenioAbierto((prev) => !prev)
                          }
                          aria-label="Mostrar lista de dueños registrados"
                          className="absolute right-2.5 text-zinc-400 hover:text-white text-xs cursor-pointer"
                        >
                          {selectorDuenioAbierto ? "▲" : "▼"}
                        </button>
                      </div>

                      {selectorDuenioAbierto && (
                        <div
                          id="lista-duenios-pesaje"
                          role="listbox"
                          aria-label="Coincidencias de dueños registrados"
                          className="absolute left-0 right-0 top-[calc(100%+6px)] z-50 max-h-64 overflow-y-auto rounded-xl border border-zinc-700 bg-zinc-950 shadow-2xl divide-y divide-zinc-800/80"
                        >
                          {galponesFiltradosSelector.length === 0 ? (
                            <div className="px-3.5 py-3 text-xs text-zinc-400 text-center">
                              No se encontraron coincidencias para &ldquo;
                              {busquedaDuenio}&rdquo;.
                            </div>
                          ) : (
                            galponesFiltradosSelector.map((galpon) => {
                              const conteo = obtenerConteoGallosGalpon(
                                galpon,
                                galpones,
                                gallos
                              );
                              const seleccionado =
                                galponSeleccionada?.id === galpon.id;
                              const sinCupo = conteo.restantes <= 0;
                              return (
                                <button
                                  key={galpon.id}
                                  type="button"
                                  role="option"
                                  aria-selected={seleccionado}
                                  onClick={() =>
                                    seleccionarGalponDesdeBuscador(galpon.id)
                                  }
                                  className={`w-full text-left px-3.5 py-2.5 text-xs transition flex items-center justify-between gap-2 cursor-pointer ${
                                    seleccionado
                                      ? "bg-amber-500/15 text-amber-200"
                                      : "hover:bg-zinc-900 text-zinc-100"
                                  }`}
                                >
                                  <div className="min-w-0 flex-1">
                                    <div className="font-bold truncate">
                                      {resaltarCoincidencia(
                                        galpon.nombreDuenio,
                                        busquedaDuenio,
                                        "pfs-match"
                                      )}{" "}
                                      <span className="font-normal text-zinc-400">
                                        —{" "}
                                        {resaltarCoincidencia(
                                          galpon.nombreGalpon,
                                          busquedaDuenio,
                                          "pfs-match"
                                        )}
                                      </span>
                                    </div>
                                    <div className="text-[11px] text-zinc-400 truncate mt-0.5">
                                      {galpon.documentoIdentidad ? (
                                        <>
                                          DNI{" "}
                                          {resaltarCoincidencia(
                                            galpon.documentoIdentidad,
                                            busquedaDuenio,
                                            "pfs-match"
                                          )}
                                        </>
                                      ) : (
                                        "Sin DNI"
                                      )}
                                      {galpon.telefono && (
                                        <>
                                          {" · "}
                                          {resaltarCoincidencia(
                                            galpon.telefono,
                                            busquedaDuenio,
                                            "pfs-match"
                                          )}
                                        </>
                                      )}
                                    </div>
                                  </div>

                                  <span
                                    className={`shrink-0 rounded-full px-2 py-0.5 text-[10px] font-bold tabular-nums ${
                                      galpon.suspendida
                                        ? "bg-amber-500/15 text-amber-300"
                                        : sinCupo
                                          ? "bg-red-500/15 text-red-300"
                                          : "bg-emerald-500/15 text-emerald-300"
                                    }`}
                                  >
                                    {galpon.suspendida
                                      ? "Suspendida"
                                      : sinCupo
                                        ? "Límite"
                                        : `${conteo.enPersona}/${MAXIMO_GALLOS_POR_PERSONA}`}
                                  </span>
                                </button>
                              );
                            })
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {!esInscripcionNuevoDuenio && galponSeleccionada?.suspendida && (
                <p className="rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-300">
                  Esta galpon está suspendida. Reactive el registro desde
                  Inscripción para agregar gallos.
                </p>
              )}
              {!esInscripcionNuevoDuenio &&
                galponSeleccionada &&
                !galponSeleccionada.suspendida &&
                (conteoGalponSeleccionada?.restantes ?? 0) <= 0 && (
                  <p className="rounded-lg border border-red-800 bg-red-950/40 px-3 py-2 text-xs text-red-200">
                    Este dueño ya alcanzó el máximo de{" "}
                    {MAXIMO_GALLOS_POR_PERSONA} gallos permitidos.
                  </p>
                )}

              {/* Número de Anillo */}
              <div>
                <label
                  htmlFor="balanza-numero-anillo"
                  className="block text-xs font-bold uppercase text-zinc-400 mb-1"
                >
                  Número de Anillo *
                </label>
                <input
                  ref={referenciaInputAnillo}
                  id="balanza-numero-anillo"
                  type="text"
                  required
                  disabled={formularioBloqueado}
                  value={numeroAnillo}
                  onChange={(e) => {
                    setNumeroAnillo(e.target.value);
                    setErrorFormulario(null);
                  }}
                  placeholder="Ej. PE-0891"
                  className="w-full rounded-xl px-3.5 py-2.5 text-sm text-amber-400 font-mono font-bold focus:outline-none uppercase transition disabled:opacity-50"
                  style={{
                    backgroundColor: "#14171f",
                    border: "1px solid #2a3140",
                  }}
                />
                {anilloDuplicado && (
                  <p className="mt-1 text-[11px] font-semibold text-red-400">
                    El anillo {anilloNormalizado} ya está registrado en este
                    evento.
                  </p>
                )}
              </div>

              {/* Sección de Peso separada en Modo Manual y Modo Automático */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <label
                    htmlFor={
                      modoPesaje === "manual"
                        ? "balanza-peso-manual"
                        : "balanza-peso-automatico"
                    }
                    className="text-xs font-bold uppercase text-zinc-400"
                  >
                    Peso Exacto (Gramos) *
                  </label>

                  <div
                    role="tablist"
                    aria-label="Modo de captura de peso"
                    className="inline-flex rounded-lg border border-zinc-800 bg-zinc-950/90 p-0.5"
                  >
                    <button
                      type="button"
                      role="tab"
                      aria-selected={modoPesaje === "manual"}
                      onClick={() => cambiarModoPesaje("manual")}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                        modoPesaje === "manual"
                          ? "bg-amber-500 text-zinc-950 shadow-sm"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      Manual
                    </button>
                    <button
                      type="button"
                      role="tab"
                      aria-selected={modoPesaje === "automatico"}
                      onClick={() => cambiarModoPesaje("automatico")}
                      className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                        modoPesaje === "automatico"
                          ? "bg-amber-500 text-zinc-950 shadow-sm"
                          : "text-zinc-400 hover:text-zinc-200"
                      }`}
                    >
                      Automático
                    </button>
                  </div>
                </div>

                {modoPesaje === "manual" ? (
                  <div
                    role="tabpanel"
                    aria-label="Ingreso manual de peso"
                    className="space-y-1.5"
                  >
                    <div className="relative">
                      <input
                        ref={referenciaInputPesoManual}
                        id="balanza-peso-manual"
                        type="number"
                        inputMode="decimal"
                        min="1"
                        max="10000"
                        step="0.1"
                        required
                        disabled={formularioBloqueado}
                        value={pesoGramos}
                        onChange={(e) => {
                          if (e.target.value === "") {
                            setPesoGramos("");
                            return;
                          }
                          const numero = Number(e.target.value);
                          if (Number.isFinite(numero)) {
                            setPesoGramos(numero);
                          }
                        }}
                        placeholder="Ej. 2155.0"
                        className="w-full rounded-xl pl-3.5 pr-9 py-2.5 text-sm text-white font-bold text-right tabular-nums focus:outline-none transition disabled:opacity-50"
                        style={{
                          backgroundColor: "#14171f",
                          border: "1px solid #2a3140",
                        }}
                      />
                      <span className="absolute right-3 top-2.5 text-xs font-bold text-zinc-500">
                        g
                      </span>
                    </div>
                    <p className="text-[11px] text-zinc-400">
                      Ingreso directo por teclado. Funciona sin balanza USB
                      conectada.
                    </p>
                  </div>
                ) : (
                  <div
                    role="tabpanel"
                    aria-label="Lectura automática desde balanza USB"
                    className="space-y-2"
                  >
                    <div className="relative">
                      <input
                        id="balanza-peso-automatico"
                        type="text"
                        readOnly
                        value={pesoGramos === "" ? "" : String(pesoGramos)}
                        placeholder={
                          balanzaConectada
                            ? "Esperando lectura de la balanza..."
                            : "Conecte la balanza USB para leer el peso"
                        }
                        className="w-full rounded-xl pl-3.5 pr-9 py-2.5 text-sm text-white font-bold text-right tabular-nums focus:outline-none cursor-default"
                        style={{
                          backgroundColor: "#14171f",
                          border: "1px solid #2a3140",
                        }}
                      />
                      <span className="absolute right-3 top-2.5 text-xs font-bold text-zinc-500">
                        g
                      </span>
                    </div>

                    <div className="flex items-center gap-2">
                      <select
                        aria-label="Velocidad de conexión serial en baudios"
                        value={baudios}
                        onChange={(e) => setBaudios(Number(e.target.value))}
                        disabled={balanzaConectada || conectandoBalanza}
                        className="h-9 w-24 shrink-0 rounded-lg border border-zinc-800 bg-zinc-900 px-2 text-xs text-zinc-200 focus:border-amber-500 focus:outline-none disabled:opacity-50"
                      >
                        {[
                          1200, 2400, 4800, 9600, 19200, 38400, 57600, 115200,
                        ].map((valor) => (
                          <option key={valor} value={valor}>
                            {valor} bd
                          </option>
                        ))}
                      </select>
                      <button
                        type="button"
                        onClick={() =>
                          balanzaConectada
                            ? void desconectarBalanza()
                            : void conectarBalanza()
                        }
                        disabled={conectandoBalanza}
                        className={`h-9 flex-1 rounded-lg border px-3 text-xs font-bold transition disabled:opacity-50 ${
                          balanzaConectada
                            ? "border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25"
                            : "border-amber-500/50 bg-amber-500/15 text-amber-300 hover:bg-amber-500/25"
                        }`}
                      >
                        {conectandoBalanza
                          ? "Conectando..."
                          : balanzaConectada
                            ? "Desconectar balanza USB"
                            : "Conectar balanza USB"}
                      </button>
                    </div>

                    <div className="flex items-center justify-between gap-2 text-[11px]">
                      <span
                        className={
                          balanzaConectada
                            ? "text-emerald-400 font-semibold"
                            : "text-zinc-400"
                        }
                      >
                        {balanzaConectada
                          ? "Balanza conectada: lectura automática en vivo."
                          : "Sin conexión USB activa."}
                      </span>
                      {!balanzaConectada && (
                        <button
                          type="button"
                          onClick={() => cambiarModoPesaje("manual")}
                          className="shrink-0 font-semibold text-amber-400 hover:underline"
                        >
                          Pasar a manual
                        </button>
                      )}
                    </div>
                  </div>
                )}
              </div>

              {/* Pluma y Arma */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-400 mb-1">
                    Color de Pluma
                  </label>
                  <select
                    value={colorPluma}
                    disabled={formularioBloqueado}
                    onChange={(e) => setColorPluma(e.target.value)}
                    className="w-full rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none transition disabled:opacity-50"
                    style={{
                      backgroundColor: "#14171f",
                      border: "1px solid #2a3140",
                    }}
                  >
                    {COLORES_PLUMA.map((col) => (
                      <option key={col} value={col}>
                        {col}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-bold uppercase text-zinc-400 mb-1">
                    Tipo de Espuela / Arma
                  </label>
                  <select
                    value={tipoArma}
                    disabled={formularioBloqueado}
                    onChange={(e) => setTipoArma(e.target.value)}
                    className="w-full rounded-xl px-3 py-2.5 text-xs text-white focus:outline-none transition disabled:opacity-50"
                    style={{
                      backgroundColor: "#14171f",
                      border: "1px solid #2a3140",
                    }}
                  >
                    {TIPOS_ARMA.map((arma) => (
                      <option key={arma} value={arma}>
                        {arma}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Filtro Sanitario + Acciones en una sola fila de 3 partes */}
              <div className="pt-1 space-y-2">
                {estadoSanitario !== "Aprobado" && (
                  <input
                    type="text"
                    disabled={formularioBloqueado}
                    value={motivoObservacion}
                    onChange={(e) => setMotivoObservacion(e.target.value)}
                    placeholder="Motivo del dictamen sanitario..."
                    className="w-full rounded-xl px-3 py-2 text-xs text-amber-300 focus:outline-none"
                    style={{
                      backgroundColor: "#14171f",
                      border: "1px solid #2a3140",
                    }}
                  />
                )}

                {esInscripcionNuevoDuenio && !puedeMostrarInscribirGalpon && (
                  <p className="rounded-xl border border-transparent px-2 py-1 text-center text-[11px] text-zinc-400 m-0">
                    Complete anillo y peso válido del primer gallo para
                    habilitar la inscripción.
                  </p>
                )}

                <div className="grid grid-cols-3 gap-2 items-stretch">
                  {/* Parte 1: Botón desplegable de Dictamen Sanitario */}
                  <select
                    aria-label="Dictamen sanitario del juez veterinario"
                    value={estadoSanitario}
                    disabled={formularioBloqueado}
                    onChange={(e) =>
                      setEstadoSanitario(e.target.value as EstadoSanitarioGallo)
                    }
                    className="h-11 w-full rounded-xl px-2.5 text-xs font-bold focus:outline-none transition cursor-pointer disabled:opacity-50"
                    style={{
                      backgroundColor:
                        estadoSanitario === "Aprobado"
                          ? "rgba(16, 185, 129, 0.16)"
                          : estadoSanitario === "Observado"
                            ? "rgba(245, 158, 11, 0.16)"
                            : "rgba(239, 68, 68, 0.16)",
                      border:
                        estadoSanitario === "Aprobado"
                          ? "1px solid rgba(16, 185, 129, 0.55)"
                          : estadoSanitario === "Observado"
                            ? "1px solid rgba(245, 158, 11, 0.55)"
                            : "1px solid rgba(239, 68, 68, 0.55)",
                      color:
                        estadoSanitario === "Aprobado"
                          ? "#6ee7b7"
                          : estadoSanitario === "Observado"
                            ? "#fcd34d"
                            : "#fca5a5",
                    }}
                  >
                    <option value="Aprobado" style={{ backgroundColor: "#14171f", color: "#f4f4f5" }}>
                      ✓ Aprobado
                    </option>
                    <option value="Observado" style={{ backgroundColor: "#14171f", color: "#f4f4f5" }}>
                      ⚠ Observado
                    </option>
                    <option value="Rechazado" style={{ backgroundColor: "#14171f", color: "#f4f4f5" }}>
                      ✕ Rechazado
                    </option>
                  </select>

                  {/* Parte 2: Botón Cancelar */}
                  <button
                    type="button"
                    disabled={guardando}
                    onClick={manejarCancelarProceso}
                    className="pfs-btn-cancelar h-11 w-full"
                  >
                    Cancelar
                  </button>

                  {/* Parte 3: Acción principal (Inscribir galpón / Confirmar pesaje) */}
                  {esInscripcionNuevoDuenio ? (
                    <button
                      type="submit"
                      disabled={guardando || !puedeMostrarInscribirGalpon}
                      className="op-boton-primario h-11 w-full rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-black text-xs uppercase tracking-wider transition px-2"
                    >
                      {guardando ? "Guardando..." : "Inscribir"}
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={guardando || formularioBloqueado}
                      className="op-boton-primario h-11 w-full rounded-xl bg-amber-500 hover:bg-amber-400 disabled:opacity-50 text-zinc-950 font-black text-xs uppercase tracking-wider transition px-2"
                    >
                      {guardando ? "Guardando..." : "Confirmar"}
                    </button>
                  )}
                </div>
              </div>
        </form>

        {/* Lista de Gallos Pesados: Barra de búsqueda en tiempo real + Contador exclusivo de dueños */}
        <div className="lg:col-span-8 flex flex-col lg:min-h-0">
          <div className="pfs-toolbar pb-3 mb-3 border-b border-zinc-800">
            {/* Área grande: Barra de búsqueda en tiempo real (letras y números) */}
            <div className="pfs-search">
              <IconoLupa className="pfs-search-icon" />
              <input
                ref={referenciaBuscadorRegistros}
                type="search"
                value={busquedaRegistros}
                onChange={(e) => setBusquedaRegistros(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && busquedaRegistros) {
                    setBusquedaRegistros("");
                  }
                }}
                placeholder="Buscar anillo, galpon, dueño, DNI, peso, pluma o N° orden..."
                aria-label="Buscar registros en tiempo real por letras o números"
                className="pfs-search-input"
              />
              {consultaRegistrosLimpia ? (
                <button
                  type="button"
                  onClick={() => {
                    setBusquedaRegistros("");
                    referenciaBuscadorRegistros.current?.focus();
                  }}
                  aria-label="Limpiar búsqueda"
                  className="pfs-search-clear"
                >
                  ×
                </button>
              ) : (
                <kbd className="pfs-kbd" aria-hidden="true">
                  Ctrl K
                </kbd>
              )}
            </div>

            {/* Sector pequeño: Contador total exclusivo de usuarios/dueños registrados */}
            <div
              className="pfs-users-counter"
              title="Contador total de dueños registrados (sin contar gallos)"
              aria-live="polite"
            >
              <IconoUsuarios className="w-3.5 h-3.5 shrink-0" />
              <span className="tabular-nums">
                {consultaRegistrosLimpia
                  ? `${dueniosEnResultados} de ${totalDueniosRegistrados}`
                  : totalDueniosRegistrados}{" "}
                {totalDueniosRegistrados === 1 ? "dueño" : "dueños"}
              </span>
            </div>
          </div>

          {gallos.length === 0 ? (
            <div className="h-64 lg:flex-1 lg:min-h-0 flex flex-col items-center justify-center rounded-2xl border border-transparent text-center p-6 text-zinc-500">
              <IconoBalanza className="w-10 h-10 mb-2 opacity-30 text-amber-400" />
              <p className="text-sm font-semibold">
                No hay gallos registrados en balanza.
              </p>
              <p className="text-xs mt-1">
                Complete los datos del dueño en Inscripción y registre su primer
                gallo aquí.
              </p>
            </div>
          ) : gallosFiltrados.length === 0 ? (
            <div className="h-64 lg:flex-1 lg:min-h-0 flex flex-col items-center justify-center rounded-2xl border border-transparent text-center p-6 text-zinc-400 gap-2">
              <p className="text-sm font-semibold">
                Sin coincidencias para &ldquo;{consultaRegistrosLimpia}&rdquo;
              </p>
              <p className="text-xs text-zinc-500">
                Pruebe buscando otro número de anillo, dueño, DNI, peso o número
                de orden.
              </p>
              <button
                type="button"
                onClick={() => {
                  setBusquedaRegistros("");
                  referenciaBuscadorRegistros.current?.focus();
                }}
                className="mt-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 py-1.5 text-xs font-bold text-amber-400"
              >
                Limpiar búsqueda
              </button>
            </div>
          ) : (
            <div className="pfs-table-wrap overflow-x-auto max-h-[460px] border border-transparent lg:flex-1 lg:min-h-0 lg:max-h-none">
              <table className="w-full text-left text-xs">
                <thead className="bg-zinc-900 text-zinc-400 uppercase text-[10px] font-black tracking-wider border-b border-zinc-800 sticky top-0">
                  <tr>
                    <th className="py-3 px-3 whitespace-nowrap">Anillo</th>
                    <th className="py-3 px-3 whitespace-nowrap">
                      Galpon / Dueño
                    </th>
                    <th className="py-3 px-3 text-right whitespace-nowrap">
                      Peso
                    </th>
                    <th className="py-3 px-3 whitespace-nowrap">
                      Pluma / Arma
                    </th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">
                      Filtro
                    </th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">
                      Participación
                    </th>
                    <th className="py-3 px-3 text-center whitespace-nowrap">
                      N° Orden
                    </th>
                    {esDuenio && (
                      <th className="py-3 px-3 text-right whitespace-nowrap">
                        Acción
                      </th>
                    )}
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800/60 text-zinc-200">
                  {gallosFiltrados.map((gallo) => {
                    const galponActual =
                      galponesPorId.get(gallo.galponId) ?? gallo.galpon;
                    const nombreGalpon =
                      galponActual?.nombreGalpon || `Galpon #${gallo.galponId}`;
                    const nombreDuenio = galponActual?.nombreDuenio || "";
                    const pesoTexto = `${gallo.pesoGramos.toFixed(1)} g`;

                    return (
                      <tr
                        key={gallo.id}
                        className="hover:bg-zinc-900/40 transition"
                      >
                        <td className="py-2.5 px-3 font-mono font-bold text-amber-400 whitespace-nowrap">
                          {resaltarCoincidencia(
                            gallo.numeroAnillo,
                            consultaRegistrosLimpia,
                            "pfs-match"
                          )}
                        </td>
                        <td className="py-2.5 px-3 min-w-[150px]">
                          <div className="font-bold text-white flex items-center gap-1.5 flex-wrap">
                            <span className="line-clamp-1">
                              {resaltarCoincidencia(
                                nombreGalpon,
                                consultaRegistrosLimpia,
                                "pfs-match"
                              )}
                            </span>
                            {galponActual?.suspendida && (
                              <span className="px-1.5 py-0.5 rounded-full text-[9px] font-extrabold uppercase border border-transparent bg-amber-500/15 text-amber-400 whitespace-nowrap">
                                Suspendida
                              </span>
                            )}
                          </div>
                          <div className="text-[10px] text-zinc-400">
                            {resaltarCoincidencia(
                              nombreDuenio,
                              consultaRegistrosLimpia,
                              "pfs-match"
                            )}
                            {galponActual?.documentoIdentidad ? (
                              <>
                                {" · DNI "}
                                {resaltarCoincidencia(
                                  galponActual.documentoIdentidad,
                                  consultaRegistrosLimpia,
                                  "pfs-match"
                                )}
                              </>
                            ) : null}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-right font-black text-sm text-zinc-100 tabular-nums whitespace-nowrap">
                          {resaltarCoincidencia(
                            pesoTexto,
                            consultaRegistrosLimpia,
                            "pfs-match"
                          )}
                        </td>
                        <td className="py-2.5 px-3 whitespace-nowrap">
                          <div className="text-zinc-300 font-semibold">
                            {resaltarCoincidencia(
                              gallo.colorPluma,
                              consultaRegistrosLimpia,
                              "pfs-match"
                            )}
                          </div>
                          <div className="text-[10px] text-zinc-500">
                            {resaltarCoincidencia(
                              gallo.tipoArma,
                              consultaRegistrosLimpia,
                              "pfs-match"
                            )}
                          </div>
                        </td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          <span
                            className={`inline-block px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase whitespace-nowrap ${
                              gallo.estadoSanitario === "Aprobado"
                                ? "pfs-pill pfs-pill-ok"
                                : gallo.estadoSanitario === "Observado"
                                  ? "pfs-pill pfs-pill-warn"
                                  : "pfs-pill pfs-pill-err"
                            }`}
                          >
                            {resaltarCoincidencia(
                              gallo.estadoSanitario,
                              consultaRegistrosLimpia,
                              "pfs-match"
                            )}
                          </span>
                        </td>
                        <td className="py-2.5 px-3 text-center whitespace-nowrap">
                          {(() => {
                            const eleg = elegibilidadPorGalloId.get(gallo.id);
                            const estadoPart =
                              eleg?.estadoParticipacion ??
                              gallo.estadoParticipacion ??
                              "Disponible";
                            const etiquetaPart =
                              eleg?.estadoParticipacionEtiqueta ??
                              (estadoPart === "EnPelea"
                                ? "En pelea"
                                : estadoPart === "YaParticipo"
                                ? "Ya participó"
                                : estadoPart === "Programado"
                                ? "Programado"
                                : "Disponible");
                            const puedeReingresar = Boolean(
                              eleg?.puedeReingresar ??
                                estadoPart === "YaParticipo"
                            );
                            return (
                              <div className="flex flex-col items-center gap-1">
                                <span
                                  className={`inline-block rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                                    estadoPart === "Disponible"
                                      ? "pfs-pill pfs-pill-info"
                                      : estadoPart === "Programado"
                                      ? "pfs-pill pfs-pill-violet"
                                      : estadoPart === "EnPelea"
                                      ? "pfs-pill pfs-pill-warn"
                                      : "pfs-pill pfs-pill-neutral"
                                  }`}
                                >
                                  {etiquetaPart}
                                </span>
                                {puedeReingresar && alReingresarGallo && (
                                  <button
                                    type="button"
                                    disabled={reingresandoGalloId === gallo.id}
                                    onClick={() =>
                                      void manejarRehabilitarGallo(gallo)
                                    }
                                    className="pfs-btn-rehab cursor-pointer rounded-md border px-2 py-0.5 text-[10px] font-black whitespace-nowrap disabled:opacity-45"
                                  >
                                    {reingresandoGalloId === gallo.id
                                      ? "Habilitando..."
                                      : "Re-habilitar"}
                                  </button>
                                )}
                              </div>
                            );
                          })()}
                        </td>
                        <td className="py-2.5 px-3 text-center font-mono font-extrabold text-amber-300 whitespace-nowrap">
                          {resaltarCoincidencia(
                            gallo.casillaJaula,
                            consultaRegistrosLimpia,
                            "pfs-match"
                          )}
                        </td>
                        {esDuenio && (
                          <td className="py-2.5 px-3 text-right whitespace-nowrap">
                            <button
                              type="button"
                              onClick={() => void alEliminarGallo(gallo.id)}
                              className="text-zinc-500 hover:text-red-400 p-1 transition"
                              title="Eliminar pesaje (exclusivo Dueño)"
                              aria-label={`Eliminar gallo ${gallo.numeroAnillo}`}
                            >
                              ✕
                            </button>
                          </td>
                        )}
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

    </div>
  );
}