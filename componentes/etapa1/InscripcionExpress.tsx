"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { GalloCombate, Galpon, PagoInscripcion } from "@/types/gallera";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import {
  REGEX_CELULAR_PERU,
  normalizarEntradaCelularPeru,
} from "@/servicios/utilidadesTorneo";
import {
  IconoBilletera,
  IconoCheck,
  IconoEscudo,
  IconoTicket,
} from "../comunes/Iconos";
import {
  BorradorDuenio,
  MAXIMO_GALLOS_POR_PERSONA,
  contarGallosDePersonaPorDni,
  extraerTerminos,
  generarAvatar,
  normalizarTexto,
  obtenerConteoGallosGalpon,
  obtenerResumenPagosGalpon,
  resaltarCoincidencia,
} from "./utilidadesInscripcion";

interface PropiedadesInscripcion {
  galpones: Galpon[];
  gallos: GalloCombate[];
  pagos: PagoInscripcion[];
  esDuenio: boolean;
  borradorInicial: BorradorDuenio | null;
  alContinuarAPesajeNuevoDuenio: (datos: BorradorDuenio) => void;
  alAgregarOtroGalloAGalpon: (galpon: Galpon) => void;
  alIrAPagosConGalpon: (galpon: Galpon) => void;
  alVerTicketGalpon: (galpon: Galpon) => void;
  alCambiarSuspensionGalpon: (
    id: number,
    suspendida: boolean,
    motivo?: string
  ) => Promise<void>;
  alEliminarGalpon: (id: number) => Promise<void>;
}

interface MenuFlotanteGalpon {
  galponId: number;
  top: number;
  right: number;
  abrirHaciaArriba: boolean;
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

const IconoMas = ({ className = "" }: { className?: string }) => (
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
    <path d="M12 5v14M5 12h14" />
  </svg>
);

const IconoPausa = ({ className = "" }: { className?: string }) => (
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
    <circle cx="12" cy="12" r="9" />
    <path d="M10 9v6M14 9v6" />
  </svg>
);

const IconoBasura = ({ className = "" }: { className?: string }) => (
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
    <path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6M10 11v6M14 11v6" />
  </svg>
);

const IconoTresPuntos = ({ className = "" }: { className?: string }) => (
  <svg
    aria-hidden="true"
    viewBox="0 0 24 24"
    fill="currentColor"
    className={className}
  >
    <circle cx="12" cy="5" r="1.8" />
    <circle cx="12" cy="12" r="1.8" />
    <circle cx="12" cy="19" r="1.8" />
  </svg>
);

async function validarYLeerFotoGalpon(archivo: File): Promise<string> {
  const tiposPermitidos = ["image/jpeg", "image/png", "image/webp"];
  if (!tiposPermitidos.includes(archivo.type.toLowerCase())) {
    throw new Error("Solo se permiten imágenes JPEG, PNG o WEBP.");
  }
  const maximoBytes = 2 * 1024 * 1024;
  if (archivo.size <= 0 || archivo.size > maximoBytes) {
    throw new Error("La fotografía del galpón debe pesar como máximo 2 MB.");
  }
  const buffer = await archivo.slice(0, 12).arrayBuffer();
  const bytes = new Uint8Array(buffer);
  const esJpeg = bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  const esPng =
    bytes.length >= 4 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47;
  const esWebp =
    bytes.length >= 12 &&
    bytes[0] === 0x52 &&
    bytes[1] === 0x49 &&
    bytes[2] === 0x46 &&
    bytes[3] === 0x46 &&
    bytes[8] === 0x57 &&
    bytes[9] === 0x45 &&
    bytes[10] === 0x42 &&
    bytes[11] === 0x50;

  if (!esJpeg && !esPng && !esWebp) {
    throw new Error("El contenido real de la imagen no corresponde a JPEG, PNG o WEBP.");
  }

  return await new Promise<string>((resolve, reject) => {
    const lector = new FileReader();
    lector.onload = () => {
      if (typeof lector.result === "string" && lector.result.startsWith("data:image/")) {
        resolve(lector.result);
      } else {
        reject(new Error("No se pudo procesar la fotografía seleccionada."));
      }
    };
    lector.onerror = () => reject(new Error("No se pudo leer el archivo seleccionado."));
    lector.readAsDataURL(archivo);
  });
}

export function InscripcionExpress({
  galpones,
  gallos,
  pagos,
  esDuenio,
  borradorInicial,
  alContinuarAPesajeNuevoDuenio,
  alAgregarOtroGalloAGalpon,
  alIrAPagosConGalpon,
  alVerTicketGalpon,
  alCambiarSuspensionGalpon,
  alEliminarGalpon,
}: PropiedadesInscripcion) {
  // Paso 1: datos completos del dueño / galpón
  const [nombreGalpon, setNombreGalpon] = useState(
    borradorInicial?.nombreGalpon ?? ""
  );
  const [nombreDuenio, setNombreDuenio] = useState(
    borradorInicial?.nombreDuenio ?? ""
  );
  const [documentoIdentidad, setDocumentoIdentidad] = useState(
    borradorInicial?.documentoIdentidad ?? ""
  );
  const [telefono, setTelefono] = useState(() =>
    normalizarEntradaCelularPeru(borradorInicial?.telefono ?? "")
  );
  const [avisoPrefijoCelular, setAvisoPrefijoCelular] = useState(false);
  const [ciudad, setCiudad] = useState(borradorInicial?.ciudad ?? "");
  const [fotoUrl, setFotoUrl] = useState<string | undefined>(
    borradorInicial?.fotoUrl
  );

  // Menú contextual de 3 puntos y modales de confirmación
  const [menuFlotante, setMenuFlotante] = useState<MenuFlotanteGalpon | null>(
    null
  );
  const [accionConfirmacion, setAccionConfirmacion] = useState<{
    galpon: Galpon;
    tipo: "suspender" | "eliminar";
  } | null>(null);
  const [motivoSuspensionTexto, setMotivoSuspensionTexto] = useState("");
  const [procesandoAccionId, setProcesandoAccionId] = useState<number | null>(
    null
  );

  // Buscador de dueños
  const [busqueda, setBusqueda] = useState("");
  const refBusqueda = useRef<HTMLInputElement>(null);
  const refMenuFlotante = useRef<HTMLDivElement>(null);

  const [errorFormulario, setErrorFormulario] = useState<string | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);

  const consultaLimpia = busqueda.trim();
  const terminos = useMemo(
    () => extraerTerminos(consultaLimpia),
    [consultaLimpia]
  );

  useEffect(() => {
    if (!mensajeExito) return;
    const temporizador = window.setTimeout(() => setMensajeExito(null), 4500);
    return () => window.clearTimeout(temporizador);
  }, [mensajeExito]);

  useSincronizarMensajeCabecera(
    "inscripcion-express-estado",
    errorFormulario
      ? {
          tipo: "error",
          texto: errorFormulario,
          alCerrar: () => setErrorFormulario(null),
        }
      : mensajeExito
        ? {
            tipo: "exito",
            texto: mensajeExito,
            duracionMs: 4500,
            alCerrar: () => setMensajeExito(null),
          }
        : null
  );

  useEffect(() => {
    const alPresionarTecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        refBusqueda.current?.focus();
      } else if (e.key === "Escape") {
        if (accionConfirmacion) {
          setAccionConfirmacion(null);
          setMotivoSuspensionTexto("");
        } else if (menuFlotante) {
          setMenuFlotante(null);
        }
      }
    };
    document.addEventListener("keydown", alPresionarTecla);
    return () => document.removeEventListener("keydown", alPresionarTecla);
  }, [accionConfirmacion, menuFlotante]);

  // Cierra el menú flotante al hacer clic fuera o redimensionar
  useEffect(() => {
    if (!menuFlotante) return;
    const alClicFuera = (e: PointerEvent) => {
      const target = e.target;
      if (!(target instanceof Node)) return;
      if (refMenuFlotante.current?.contains(target)) return;
      if (
        target instanceof Element &&
        target.closest("[data-ie-menu-trigger='true']")
      ) {
        return;
      }
      setMenuFlotante(null);
    };
    const alRedimensionar = () => setMenuFlotante(null);
    document.addEventListener("pointerdown", alClicFuera);
    window.addEventListener("resize", alRedimensionar);
    return () => {
      document.removeEventListener("pointerdown", alClicFuera);
      window.removeEventListener("resize", alRedimensionar);
    };
  }, [menuFlotante]);

  const [desplazandoLista, setDesplazandoLista] = useState(false);
  const temporizadorScrollRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );
  const temporizadorAvisoCelularRef = useRef<ReturnType<
    typeof setTimeout
  > | null>(null);

  useEffect(() => {
    return () => {
      if (temporizadorScrollRef.current) {
        clearTimeout(temporizadorScrollRef.current);
      }
      if (temporizadorAvisoCelularRef.current) {
        clearTimeout(temporizadorAvisoCelularRef.current);
      }
    };
  }, []);

  const manejarScrollLista = () => {
    if (menuFlotante) {
      setMenuFlotante(null);
    }
    setDesplazandoLista(true);
    if (temporizadorScrollRef.current) {
      clearTimeout(temporizadorScrollRef.current);
    }
    temporizadorScrollRef.current = setTimeout(() => {
      setDesplazandoLista(false);
    }, 900);
  };

  const anillosPorGalpon = useMemo(() => {
    const mapa = new Map<number, string[]>();
    for (const gallo of gallos) {
      const lista = mapa.get(gallo.galponId) ?? [];
      lista.push(gallo.numeroAnillo);
      mapa.set(gallo.galponId, lista);
    }
    return mapa;
  }, [gallos]);

  // Validaciones de Paso 1 (datos completos del dueño)
  const documentoLimpio = documentoIdentidad.trim();
  const celularLimpio = telefono.trim();
  const dniValido = /^[0-9]{8}$/.test(documentoLimpio);
  const celularValido = REGEX_CELULAR_PERU.test(celularLimpio);

  const datosDuenioCompletos =
    nombreGalpon.trim().length > 0 &&
    nombreDuenio.trim().length > 0 &&
    dniValido &&
    celularValido &&
    ciudad.trim().length > 0;

  const gallosExistentesMismoDni = useMemo(
    () =>
      dniValido
        ? contarGallosDePersonaPorDni(documentoLimpio, galpones, gallos)
        : 0,
    [dniValido, documentoLimpio, galpones, gallos]
  );

  const galponExistentePorDni = useMemo(
    () =>
      dniValido
        ? galpones.find((t) => t.documentoIdentidad?.trim() === documentoLimpio) ??
          null
        : null,
    [dniValido, documentoLimpio, galpones]
  );

  const cupoDisponibleNuevoDuenio = Math.max(
    0,
    MAXIMO_GALLOS_POR_PERSONA - gallosExistentesMismoDni
  );

  const galponesFiltradas = useMemo(() => {
    if (terminos.length === 0) return galpones;
    return galpones.filter((t) => {
      const anillos = (anillosPorGalpon.get(t.id) ?? []).join(" ");
      const texto = normalizarTexto(
        [
          t.nombreGalpon,
          t.nombreDuenio,
          t.documentoIdentidad ?? "",
          t.telefono ?? "",
          t.ciudad,
          t.pais,
          t.suspendida ? "suspendida suspendido" : "activa activo",
          anillos,
        ].join(" ")
      );
      return terminos.every((term) => texto.includes(term));
    });
  }, [galpones, terminos, anillosPorGalpon]);

  const limpiarBusqueda = () => {
    setBusqueda("");
    refBusqueda.current?.focus();
  };

  const abrirOTogglearMenuGalpon = (
    galponId: number,
    boton: HTMLButtonElement
  ) => {
    if (menuFlotante?.galponId === galponId) {
      setMenuFlotante(null);
      return;
    }

    const rect = boton.getBoundingClientRect();
    const alturaEstimadaMenu = esDuenio ? 228 : 188;
    const espacioAbajo = window.innerHeight - rect.bottom;
    const abrirHaciaArriba =
      espacioAbajo < alturaEstimadaMenu && rect.top > alturaEstimadaMenu;

    setMenuFlotante({
      galponId,
      top: abrirHaciaArriba ? rect.top - 6 : rect.bottom + 6,
      right: Math.max(12, window.innerWidth - rect.right),
      abrirHaciaArriba,
    });
  };

  const manejarContinuarAPesaje = (e: React.FormEvent) => {
    e.preventDefault();
    setErrorFormulario(null);
    setMensajeExito(null);

    if (!nombreGalpon.trim() || !nombreDuenio.trim()) {
      setErrorFormulario("Complete el nombre del galpón y del dueño.");
      return;
    }
    if (!dniValido) {
      setErrorFormulario("El DNI peruano es obligatorio y debe tener 8 dígitos.");
      return;
    }
    if (!celularValido) {
      setErrorFormulario(
        "El celular peruano es obligatorio, debe tener 9 dígitos y empezar con 9."
      );
      return;
    }
    if (!ciudad.trim()) {
      setErrorFormulario("La ciudad del dueño es obligatoria.");
      return;
    }
    if (cupoDisponibleNuevoDuenio <= 0) {
      setErrorFormulario(
        `El dueño con DNI ${documentoLimpio} ya alcanzó el máximo de ${MAXIMO_GALLOS_POR_PERSONA} gallos.`
      );
      return;
    }

    alContinuarAPesajeNuevoDuenio({
      nombreGalpon: nombreGalpon.trim(),
      nombreDuenio: nombreDuenio.trim(),
      documentoIdentidad: documentoLimpio,
      telefono: celularLimpio,
      ciudad: ciudad.trim(),
      pais: "Perú",
      fotoUrl,
    });
  };

  const ejecutarSuspension = async (galpon: Galpon, suspender: boolean) => {
    setErrorFormulario(null);
    setMensajeExito(null);
    setProcesandoAccionId(galpon.id);
    try {
      await alCambiarSuspensionGalpon(
        galpon.id,
        suspender,
        suspender ? motivoSuspensionTexto.trim() || undefined : undefined
      );
      setAccionConfirmacion(null);
      setMotivoSuspensionTexto("");
      setMensajeExito(
        suspender
          ? `Galpón "${galpon.nombreGalpon}" suspendido`
          : `Galpón "${galpon.nombreGalpon}" reactivado`
      );
    } catch (err: unknown) {
      setErrorFormulario(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar el estado del galpón."
      );
    } finally {
      setProcesandoAccionId(null);
    }
  };

  const ejecutarEliminacion = async (galpon: Galpon) => {
    if (!esDuenio) return;
    setErrorFormulario(null);
    setMensajeExito(null);
    setProcesandoAccionId(galpon.id);
    try {
      await alEliminarGalpon(galpon.id);
      setAccionConfirmacion(null);
      setMensajeExito(`Galpón "${galpon.nombreGalpon}" eliminado`);
    } catch (err: unknown) {
      setErrorFormulario(
        err instanceof Error ? err.message : "No se pudo eliminar el galpón."
      );
    } finally {
      setProcesandoAccionId(null);
    }
  };

  const galponMenuActivo = useMemo(() => {
    if (!menuFlotante) return null;
    return galpones.find((g) => g.id === menuFlotante.galponId) ?? null;
  }, [menuFlotante, galpones]);

  const infoMenuActivo = useMemo(() => {
    if (!galponMenuActivo) return null;
    const conteo = obtenerConteoGallosGalpon(galponMenuActivo, galpones, gallos);
    const resumenPagos = obtenerResumenPagosGalpon(
      galponMenuActivo,
      galpones,
      gallos,
      pagos
    );
    return { conteo, resumenPagos };
  }, [galponMenuActivo, galpones, gallos, pagos]);

  return (
    <div className="ie-shell">
      <div className="ie-grid">
        {/* ───────── Tarjeta izquierda: Paso 1 - Datos completos del dueño ───────── */}
        <form
          onSubmit={manejarContinuarAPesaje}
          className="ie-card ie-form-card"
          style={{ border: "none", background: "transparent", padding: "4px 12px 4px 4px" }}
        >
          <div className="ie-fields ie-fields-scroll">
            <div className="ie-field">
              <label htmlFor="nombreGalpon" className="ie-label">
                Nombre del galpón <span className="ie-req">*</span>
              </label>
              <input
                id="nombreGalpon"
                type="text"
                required
                maxLength={100}
                placeholder="Ej. Galpón San Isidro"
                value={nombreGalpon}
                onChange={(e) => setNombreGalpon(e.target.value)}
                className="ie-input"
              />
            </div>

            <div className="ie-field">
              <label htmlFor="nombreDuenio" className="ie-label">
                Nombre del dueño <span className="ie-req">*</span>
              </label>
              <input
                id="nombreDuenio"
                type="text"
                required
                maxLength={100}
                placeholder="Ej. Carlos Mendoza"
                value={nombreDuenio}
                onChange={(e) => setNombreDuenio(e.target.value)}
                className="ie-input"
              />
            </div>

            <div className="ie-row-2">
              <div className="ie-field">
                <div className="ie-label-row">
                  <label htmlFor="documentoIdentidad" className="ie-label">
                    DNI <span className="ie-req">*</span>
                  </label>
                  <span className={`ie-counter ${dniValido ? "is-ok" : ""}`}>
                    {documentoIdentidad.length}/8
                  </span>
                </div>
                <input
                  id="documentoIdentidad"
                  type="text"
                  inputMode="numeric"
                  maxLength={8}
                  required
                  placeholder="45892147"
                  value={documentoIdentidad}
                  onChange={(e) =>
                    setDocumentoIdentidad(
                      e.target.value.replace(/[^0-9]/g, "").slice(0, 8)
                    )
                  }
                  className="ie-input ie-num"
                />
              </div>

              <div className="ie-field">
                <div className="ie-label-row">
                  <label htmlFor="telefono" className="ie-label">
                    Celular <span className="ie-req">*</span>
                  </label>
                  <span className={`ie-counter ${celularValido ? "is-ok" : ""}`}>
                    {telefono.length}/9
                  </span>
                </div>
                <div
                  className={`ie-phone ${avisoPrefijoCelular ? "is-warn" : ""}`}
                >
                  <span className="ie-phone-code">+51</span>
                  <input
                    id="telefono"
                    type="tel"
                    inputMode="numeric"
                    maxLength={9}
                    pattern="9[0-9]{8}"
                    title="Celular peruano de 9 dígitos que inicie con 9"
                    required
                    placeholder="987654321"
                    value={telefono}
                    onChange={(e) => {
                      const valorCrudo = e.target.value;
                      const digitosCrudos = valorCrudo.replace(/\D/g, "");
                      const nuevo = normalizarEntradaCelularPeru(
                        valorCrudo,
                        telefono
                      );
                      setTelefono(nuevo);

                      const intentoPrefijoInvalido =
                        digitosCrudos.length > 0 &&
                        !digitosCrudos.startsWith("9") &&
                        !(
                          digitosCrudos.startsWith("519") &&
                          digitosCrudos.length >= 11
                        );

                      if (intentoPrefijoInvalido) {
                        setAvisoPrefijoCelular(true);
                        if (temporizadorAvisoCelularRef.current) {
                          clearTimeout(temporizadorAvisoCelularRef.current);
                        }
                        temporizadorAvisoCelularRef.current = setTimeout(() => {
                          setAvisoPrefijoCelular(false);
                        }, 2500);
                      } else {
                        if (temporizadorAvisoCelularRef.current) {
                          clearTimeout(temporizadorAvisoCelularRef.current);
                        }
                        setAvisoPrefijoCelular(false);
                      }
                    }}
                    className="ie-phone-input ie-num"
                  />
                </div>
                {avisoPrefijoCelular && (
                  <span className="ie-field-hint" role="status">
                    Debe tener 9 dígitos e iniciar con 9
                  </span>
                )}
              </div>
            </div>

            {galponExistentePorDni && (
              <div className="ie-existing-dni">
                <div className="ie-existing-dni-text">
                  <strong>
                    DNI ya registrado ({gallosExistentesMismoDni}/
                    {MAXIMO_GALLOS_POR_PERSONA} gallos)
                  </strong>
                  <span>
                    Pertenece a &ldquo;{galponExistentePorDni.nombreGalpon}&rdquo;.
                  </span>
                </div>
                {!galponExistentePorDni.suspendida &&
                  cupoDisponibleNuevoDuenio > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        alAgregarOtroGalloAGalpon(galponExistentePorDni)
                      }
                      className="ie-btn-cam"
                    >
                      Ir a pesaje →
                    </button>
                  )}
              </div>
            )}

            <div className="ie-row-2">
              <div className="ie-field">
                <label htmlFor="ciudad" className="ie-label">
                  Ciudad <span className="ie-req">*</span>
                </label>
                <input
                  id="ciudad"
                  type="text"
                  required
                  maxLength={100}
                  placeholder="Ej. Trujillo"
                  value={ciudad}
                  onChange={(e) => setCiudad(e.target.value)}
                  className="ie-input"
                />
              </div>

              <div className="ie-field">
                <label htmlFor="pais" className="ie-label">
                  País
                </label>
                <input
                  id="pais"
                  type="text"
                  value="Perú"
                  readOnly
                  aria-readonly="true"
                  className="ie-input is-readonly"
                />
              </div>
            </div>

            <div className="ie-field">
              <div className="ie-label-row">
                <label htmlFor="fotoGalpon" className="ie-label">
                  Foto o insignia del galpón (opcional)
                </label>
                {fotoUrl && (
                  <button
                    type="button"
                    onClick={() => setFotoUrl(undefined)}
                    className="ie-counter cursor-pointer underline"
                  >
                    Quitar imagen
                  </button>
                )}
              </div>
              <input
                id="fotoGalpon"
                type="file"
                accept="image/jpeg,image/png,image/webp"
                onChange={async (e) => {
                  const archivo = e.target.files?.[0];
                  if (!archivo) return;
                  try {
                    const dataUrl = await validarYLeerFotoGalpon(archivo);
                    setErrorFormulario(null);
                    setFotoUrl(dataUrl);
                  } catch (err: unknown) {
                    setFotoUrl(undefined);
                    setErrorFormulario(
                      err instanceof Error
                        ? err.message
                        : "Archivo de imagen no válido."
                    );
                    e.target.value = "";
                  }
                }}
                className="ie-input"
              />
            </div>
          </div>

          <div className="ie-footer-stack">
            <button
              type="submit"
              disabled={!datosDuenioCompletos || cupoDisponibleNuevoDuenio <= 0}
              className="ie-btn-next"
            >
              <span>Continuar a Pesaje y sanidad</span>
              <span aria-hidden="true">→</span>
            </button>
          </div>
        </form>

        {/* ───────── Tarjeta derecha: Dueños registrados con menú de 3 puntos y ticket ───────── */}
        <section
          className="ie-card ie-list-card"
          aria-label="Dueños y galpones registrados"
          style={{
            border: "none",
            borderLeft: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: 0,
            background: "transparent",
            padding: "4px 4px 4px 18px",
          }}
        >
          <div className="ie-card-header ie-list-header">
            <div className="ie-title-group">
              <IconoEscudo className="ie-title-icon" />
              <h3>Dueños</h3>
            </div>

            <div className="ie-search">
              <IconoLupa className="ie-search-icon" />
              <input
                ref={refBusqueda}
                type="search"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Escape" && busqueda) setBusqueda("");
                }}
                placeholder="Buscar galpón, dueño, DNI, celular o anillo…"
                aria-label="Buscar galpón, dueño, DNI, celular o anillo"
                className="ie-search-input"
              />
              {consultaLimpia ? (
                <button
                  type="button"
                  onClick={limpiarBusqueda}
                  aria-label="Limpiar búsqueda"
                  className="ie-search-clear"
                >
                  ×
                </button>
              ) : (
                <kbd className="ie-kbd" aria-hidden="true">
                  Ctrl K
                </kbd>
              )}
            </div>

            <span
              className="ie-total"
              title="Contador total de dueños registrados"
            >
              {consultaLimpia
                ? `${galponesFiltradas.length} de ${galpones.length}`
                : `${galpones.length} ${galpones.length === 1 ? "dueño" : "dueños"}`}
            </span>
          </div>

          <div className="ie-divider" />

          <div className="ie-list-area">
            {galponesFiltradas.length === 0 ? (
              <div className="ie-empty-list">
                <IconoEscudo className="ie-empty-icon" />
                <h4>
                  {galpones.length === 0
                    ? "Aún no se han registrado dueños"
                    : "Sin resultados"}
                </h4>
                <p>
                  {galpones.length === 0
                    ? "Complete los datos del dueño, pese su primer gallo y finalice el cobro en Pagos."
                    : `Ningún dueño coincide con "${consultaLimpia}".`}
                </p>
                {consultaLimpia && (
                  <button
                    type="button"
                    onClick={limpiarBusqueda}
                    className="ie-btn-cam"
                  >
                    Limpiar búsqueda
                  </button>
                )}
              </div>
            ) : (
              <ul
                className={`ie-list ${desplazandoLista ? "is-scrolling" : ""}`}
                onScroll={manejarScrollLista}
              >
                {galponesFiltradas.map((galpon) => {
                  const conteo = obtenerConteoGallosGalpon(
                    galpon,
                    galpones,
                    gallos
                  );
                  const resumenPagos = obtenerResumenPagosGalpon(
                    galpon,
                    galpones,
                    gallos,
                    pagos
                  );
                  const totalGallos = conteo.enGalpon;
                  const tieneGallos = totalGallos > 0;
                  const cupoLleno = conteo.restantes <= 0;
                  const menuAbierto = menuFlotante?.galponId === galpon.id;

                  const extra = [
                    galpon.documentoIdentidad
                      ? `DNI ${galpon.documentoIdentidad}`
                      : null,
                    galpon.telefono ? `+51 ${galpon.telefono}` : null,
                  ]
                    .filter(Boolean)
                    .join(" · ");

                  return (
                    <li
                      key={galpon.id}
                      className={`ie-item-card ${
                        menuAbierto ? "is-selected" : ""
                      } ${galpon.suspendida ? "is-suspended" : ""}`}
                    >
                      <div className="ie-item-row">
                        <button
                          type="button"
                          onClick={() => alVerTicketGalpon(galpon)}
                          className="ie-item-trigger ie-item-main"
                          title="Ver ticket de inscripción"
                        >
                          <div className="ie-item-left">
                            <div className="ie-item-avatar">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={
                                  galpon.fotoUrl ||
                                  generarAvatar(galpon.nombreDuenio)
                                }
                                alt={galpon.nombreDuenio}
                                onError={(e) => {
                                  e.currentTarget.src = generarAvatar(
                                    galpon.nombreDuenio
                                  );
                                }}
                              />
                            </div>

                            <div className="ie-item-info">
                              <div className="ie-item-top">
                                <h4>
                                  {resaltarCoincidencia(
                                    galpon.nombreGalpon,
                                    consultaLimpia
                                  )}
                                </h4>
                                <span className="ie-item-city">
                                  {resaltarCoincidencia(
                                    `${galpon.ciudad}, ${galpon.pais}`,
                                    consultaLimpia
                                  )}
                                </span>
                                {galpon.suspendida && (
                                  <span
                                    className="ie-badge-suspended"
                                    title={galpon.motivoSuspension || undefined}
                                  >
                                    Suspendida
                                  </span>
                                )}
                              </div>
                              <p className="ie-item-sub">
                                <span>
                                  {resaltarCoincidencia(
                                    galpon.nombreDuenio,
                                    consultaLimpia
                                  )}
                                </span>
                                {extra && (
                                  <>
                                    <span aria-hidden="true">·</span>
                                    <span className="ie-num">
                                      {resaltarCoincidencia(
                                        extra,
                                        consultaLimpia
                                      )}
                                    </span>
                                  </>
                                )}
                              </p>
                            </div>
                          </div>

                          <div className="ie-item-right">
                            {resumenPagos.pagosGalpon.length > 0 &&
                            resumenPagos.pendientesPago === 0 ? (
                              <span
                                className="ie-pago-badge is-paid"
                                title="Inscripción pagada — clic para ver ticket"
                              >
                                Pagado
                              </span>
                            ) : resumenPagos.pendientesPago > 0 ? (
                              <span
                                className="ie-pago-badge is-pending"
                                title={`${resumenPagos.pendientesPago} gallo(s) pendiente(s) de pago`}
                              >
                                Pend. {resumenPagos.pendientesPago}
                              </span>
                            ) : null}

                            <span
                              className={`ie-gallos-badge ${
                                tieneGallos ? "is-active" : ""
                              } ${cupoLleno ? "is-full" : ""}`}
                              title={`${conteo.enPersona} de ${MAXIMO_GALLOS_POR_PERSONA} gallos permitidos`}
                            >
                              {totalGallos}/{MAXIMO_GALLOS_POR_PERSONA}{" "}
                              {totalGallos === 1 ? "gallo" : "gallos"}
                            </span>
                          </div>
                        </button>

                        {/* Botón clásico de 3 puntos al extremo derecho de la fila */}
                        <button
                          type="button"
                          data-ie-menu-trigger="true"
                          aria-haspopup="menu"
                          aria-expanded={menuAbierto}
                          aria-label={`Opciones de ${galpon.nombreGalpon}`}
                          onClick={(e) => {
                            e.stopPropagation();
                            abrirOTogglearMenuGalpon(galpon.id, e.currentTarget);
                          }}
                          className={`ie-menu-trigger ${
                            menuAbierto ? "is-open" : ""
                          }`}
                        >
                          <IconoTresPuntos className="h-4 w-4" />
                        </button>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </div>
        </section>
      </div>

      {/* Menú flotante de opciones de 3 puntos (portal para evitar recorte en listas con scroll) */}
      {menuFlotante &&
        galponMenuActivo &&
        infoMenuActivo &&
        typeof document !== "undefined" &&
        createPortal(
          <div
            ref={refMenuFlotante}
            role="menu"
            aria-label={`Opciones para ${galponMenuActivo.nombreGalpon}`}
            className="ie-options-menu"
            style={{
              position: "fixed",
              top: menuFlotante.top,
              right: menuFlotante.right,
              transform: menuFlotante.abrirHaciaArriba
                ? "translateY(-100%)"
                : undefined,
            }}
          >
            <button
              type="button"
              role="menuitem"
              onClick={() => {
                setMenuFlotante(null);
                alVerTicketGalpon(galponMenuActivo);
              }}
              className="ie-menu-item"
            >
              <IconoTicket className="ie-svg-sm" />
              <span>Ver ticket</span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={
                procesandoAccionId === galponMenuActivo.id ||
                Boolean(galponMenuActivo.suspendida) ||
                infoMenuActivo.resumenPagos.cupoRestantePago <= 0
              }
              onClick={() => {
                setMenuFlotante(null);
                alIrAPagosConGalpon(galponMenuActivo);
              }}
              className="ie-menu-item"
            >
              <IconoBilletera className="ie-svg-sm" />
              <span>
                {infoMenuActivo.resumenPagos.pendientesPago > 0
                  ? `Cobrar pago (${infoMenuActivo.resumenPagos.pendientesPago} pend.)`
                  : "Registrar pago"}
              </span>
            </button>

            <button
              type="button"
              role="menuitem"
              disabled={
                procesandoAccionId === galponMenuActivo.id ||
                Boolean(galponMenuActivo.suspendida) ||
                infoMenuActivo.conteo.restantes <= 0
              }
              onClick={() => {
                setMenuFlotante(null);
                alAgregarOtroGalloAGalpon(galponMenuActivo);
              }}
              className="ie-menu-item"
            >
              <IconoMas className="ie-svg-sm" />
              <span>
                {infoMenuActivo.conteo.restantes <= 0
                  ? "Límite 8/8 alcanzado"
                  : "Agregar otro gallo"}
              </span>
            </button>

            <div className="ie-menu-sep" role="separator" />

            {galponMenuActivo.suspendida ? (
              <button
                type="button"
                role="menuitem"
                disabled={procesandoAccionId === galponMenuActivo.id}
                onClick={() => {
                  setMenuFlotante(null);
                  void ejecutarSuspension(galponMenuActivo, false);
                }}
                className="ie-menu-item is-restore"
              >
                <IconoCheck className="ie-svg-sm" />
                <span>Reactivar</span>
              </button>
            ) : (
              <button
                type="button"
                role="menuitem"
                disabled={procesandoAccionId === galponMenuActivo.id}
                onClick={() => {
                  setMenuFlotante(null);
                  setMotivoSuspensionTexto("");
                  setAccionConfirmacion({
                    galpon: galponMenuActivo,
                    tipo: "suspender",
                  });
                }}
                className="ie-menu-item is-warn"
              >
                <IconoPausa className="ie-svg-sm" />
                <span>Suspender</span>
              </button>
            )}

            {esDuenio && (
              <button
                type="button"
                role="menuitem"
                disabled={procesandoAccionId === galponMenuActivo.id}
                onClick={() => {
                  setMenuFlotante(null);
                  setAccionConfirmacion({
                    galpon: galponMenuActivo,
                    tipo: "eliminar",
                  });
                }}
                className="ie-menu-item is-danger"
              >
                <IconoBasura className="ie-svg-sm" />
                <span>Eliminar</span>
              </button>
            )}
          </div>,
          document.body
        )}

      {/* Modal compacto de confirmación para Suspender o Eliminar */}
      {accionConfirmacion && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-3 backdrop-blur-xs"
          onClick={() => {
            if (procesandoAccionId === null) {
              setAccionConfirmacion(null);
              setMotivoSuspensionTexto("");
            }
          }}
        >
          <section
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-confirmacion-galpon"
            className="ie-modal-confirm"
            onClick={(e) => e.stopPropagation()}
          >
            <header className="ie-modal-head">
              <h3 id="titulo-confirmacion-galpon">
                {accionConfirmacion.tipo === "suspender"
                  ? "Suspender galpón"
                  : "Eliminar galpón"}
              </h3>
              <button
                type="button"
                disabled={procesandoAccionId !== null}
                onClick={() => {
                  setAccionConfirmacion(null);
                  setMotivoSuspensionTexto("");
                }}
                aria-label="Cerrar ventana"
                className="ie-modal-close"
              >
                ✕
              </button>
            </header>

            <div className="ie-modal-body">
              {accionConfirmacion.tipo === "suspender" ? (
                <>
                  <p className="ie-modal-desc">
                    Se suspenderá temporalmente a{" "}
                    <strong>{accionConfirmacion.galpon.nombreGalpon}</strong> (
                    {accionConfirmacion.galpon.nombreDuenio}).
                  </p>
                  <label htmlFor="ie-motivo-susp" className="ie-label">
                    Motivo de suspensión (opcional)
                  </label>
                  <input
                    id="ie-motivo-susp"
                    type="text"
                    maxLength={300}
                    value={motivoSuspensionTexto}
                    onChange={(e) => setMotivoSuspensionTexto(e.target.value)}
                    placeholder="Ej. Observación de mesa o retiro temporal..."
                    className="ie-input"
                  />
                </>
              ) : (
                <p className="ie-modal-desc">
                  ¿Eliminar definitivamente a{" "}
                  <strong>{accionConfirmacion.galpon.nombreGalpon}</strong> y sus
                  gallos registrados? Solo está permitido si no tienen peleas
                  programadas.
                </p>
              )}
            </div>

            <footer className="ie-modal-foot">
              <button
                type="button"
                disabled={procesandoAccionId !== null}
                onClick={() => {
                  setAccionConfirmacion(null);
                  setMotivoSuspensionTexto("");
                }}
                className="ie-confirm-cancel"
              >
                Cancelar
              </button>
              {accionConfirmacion.tipo === "suspender" ? (
                <button
                  type="button"
                  disabled={procesandoAccionId !== null}
                  onClick={() =>
                    void ejecutarSuspension(accionConfirmacion.galpon, true)
                  }
                  className="ie-confirm-ok is-warn"
                >
                  {procesandoAccionId !== null
                    ? "Suspendiendo..."
                    : "Confirmar suspensión"}
                </button>
              ) : (
                <button
                  type="button"
                  disabled={procesandoAccionId !== null}
                  onClick={() =>
                    void ejecutarEliminacion(accionConfirmacion.galpon)
                  }
                  className="ie-confirm-ok is-danger"
                >
                  {procesandoAccionId !== null
                    ? "Eliminando..."
                    : "Sí, eliminar"}
                </button>
              )}
            </footer>
          </section>
        </div>
      )}
    </div>
  );
}
