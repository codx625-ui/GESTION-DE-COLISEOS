"use client";

import React, { useEffect, useMemo, useRef, useState } from "react";
import { GalloCombate, Galpon } from "@/types/gallera";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import { IconoCheck, IconoEscudo } from "../comunes/Iconos";
import {
  BorradorDuenio,
  MAXIMO_GALLOS_POR_PERSONA,
  contarGallosDePersonaPorDni,
  extraerTerminos,
  generarAvatar,
  normalizarTexto,
  obtenerConteoGallosGalpon,
  resaltarCoincidencia,
} from "./utilidadesInscripcion";

interface PropiedadesInscripcion {
  galpones: Galpon[];
  gallos: GalloCombate[];
  esDuenio: boolean;
  borradorInicial: BorradorDuenio | null;
  alContinuarAPesajeNuevoDuenio: (datos: BorradorDuenio) => void;
  alAgregarOtroGalloAGalpon: (galpon: Galpon) => void;
  alCambiarSuspensionGalpon: (
    id: number,
    suspendida: boolean,
    motivo?: string
  ) => Promise<void>;
  alEliminarGalpon: (id: number) => Promise<void>;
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

export function InscripcionExpress({
  galpones,
  gallos,
  esDuenio,
  borradorInicial,
  alContinuarAPesajeNuevoDuenio,
  alAgregarOtroGalloAGalpon,
  alCambiarSuspensionGalpon,
  alEliminarGalpon,
}: PropiedadesInscripcion) {
  // Parte 1: datos completos del dueño / galpon
  const [nombreGalpon, setNombreGalpon] = useState(
    borradorInicial?.nombreGalpon ?? ""
  );
  const [nombreDuenio, setNombreDuenio] = useState(
    borradorInicial?.nombreDuenio ?? ""
  );
  const [documentoIdentidad, setDocumentoIdentidad] = useState(
    borradorInicial?.documentoIdentidad ?? ""
  );
  const [telefono, setTelefono] = useState(borradorInicial?.telefono ?? "");
  const [ciudad, setCiudad] = useState(borradorInicial?.ciudad ?? "");

  // Selección y acciones por clic en la lista de dueños
  const [galponSeleccionadaId, setGalponSeleccionadaId] = useState<number | null>(
    null
  );
  const [accionConfirmacion, setAccionConfirmacion] = useState<{
    galponId: number;
    tipo: "suspender" | "eliminar";
  } | null>(null);
  const [motivoSuspensionTexto, setMotivoSuspensionTexto] = useState("");
  const [procesandoAccionId, setProcesandoAccionId] = useState<number | null>(
    null
  );

  // Buscador de dueños
  const [busqueda, setBusqueda] = useState("");
  const refBusqueda = useRef<HTMLInputElement>(null);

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
        } else if (galponSeleccionadaId !== null) {
          setGalponSeleccionadaId(null);
        }
      }
    };
    document.addEventListener("keydown", alPresionarTecla);
    return () => document.removeEventListener("keydown", alPresionarTecla);
  }, [accionConfirmacion, galponSeleccionadaId]);

  const [desplazandoLista, setDesplazandoLista] = useState(false);
  const temporizadorScrollRef = useRef<ReturnType<typeof setTimeout> | null>(
    null
  );

  useEffect(() => {
    return () => {
      if (temporizadorScrollRef.current) {
        clearTimeout(temporizadorScrollRef.current);
      }
    };
  }, []);

  const manejarScrollLista = () => {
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

  // Validaciones de Parte 1 (datos completos del dueño)
  const documentoLimpio = documentoIdentidad.trim();
  const celularLimpio = telefono.trim();
  const dniValido = /^[0-9]{8}$/.test(documentoLimpio);
  const celularValido = /^9[0-9]{8}$/.test(celularLimpio);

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
      fotoUrl: undefined,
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
      if (galponSeleccionadaId === galpon.id) {
        setGalponSeleccionadaId(null);
      }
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

  return (
    <div className="ie-shell">
      <div className="ie-grid">
        {/* ───────── Tarjeta izquierda: Parte 1 - Datos completos del dueño ───────── */}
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
                <div className="ie-phone">
                  <span className="ie-phone-code">+51</span>
                  <input
                    id="telefono"
                    type="tel"
                    inputMode="numeric"
                    maxLength={9}
                    required
                    placeholder="987654321"
                    value={telefono}
                    onChange={(e) =>
                      setTelefono(
                        e.target.value.replace(/[^0-9]/g, "").slice(0, 9)
                      )
                    }
                    className="ie-phone-input ie-num"
                  />
                </div>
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
          </div>

          {/* En Parte 1 NO aparece "Inscribir galpon": pasa a Parte 2 (Pesaje y sanidad) para pesar el primer gallo */}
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

        {/* ───────── Tarjeta derecha: Dueños registrados (clic -> acciones) ───────── */}
        <section
          className="ie-card ie-list-card"
          aria-label="Dueños y galpones registradas"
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
                    ? "Complete los datos del dueño y pase a Pesaje y sanidad para registrar su primer gallo."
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
                  const conteo = obtenerConteoGallosGalpon(galpon, galpones, gallos);
                  const totalGallos = conteo.enGalpon;
                  const tieneGallos = totalGallos > 0;
                  const cupoLleno = conteo.restantes <= 0;
                  const estaSeleccionada = galponSeleccionadaId === galpon.id;
                  const estaProcesando = procesandoAccionId === galpon.id;
                  const confirmacionActual =
                    accionConfirmacion?.galponId === galpon.id
                      ? accionConfirmacion.tipo
                      : null;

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
                        estaSeleccionada ? "is-selected" : ""
                      } ${galpon.suspendida ? "is-suspended" : ""}`}
                    >
                      <button
                        type="button"
                        aria-expanded={estaSeleccionada}
                        onClick={() => {
                          setAccionConfirmacion(null);
                          setMotivoSuspensionTexto("");
                          setGalponSeleccionadaId((prev) =>
                            prev === galpon.id ? null : galpon.id
                          );
                        }}
                        className="ie-item-trigger"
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
                                <span className="ie-badge-suspended">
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
                                    {resaltarCoincidencia(extra, consultaLimpia)}
                                  </span>
                                </>
                              )}
                            </p>
                          </div>
                        </div>

                        <div className="ie-item-right">
                          <span
                            className={`ie-gallos-badge ${
                              tieneGallos ? "is-active" : ""
                            } ${cupoLleno ? "is-full" : ""}`}
                            title={`${conteo.enPersona} de ${MAXIMO_GALLOS_POR_PERSONA} gallos permitidos`}
                          >
                            {totalGallos}/{MAXIMO_GALLOS_POR_PERSONA}{" "}
                            {totalGallos === 1 ? "gallo" : "gallos"}
                          </span>
                          <span
                            className={`ie-chevron ${
                              estaSeleccionada ? "is-open" : ""
                            }`}
                            aria-hidden="true"
                          >
                            ▾
                          </span>
                        </div>
                      </button>

                      {estaSeleccionada && (
                        <div className="ie-item-actions-panel">
                          {galpon.suspendida && galpon.motivoSuspension && (
                            <p className="ie-suspend-note">
                              Motivo de suspensión: {galpon.motivoSuspension}
                            </p>
                          )}

                          <div className="ie-action-buttons">
                            {/* Lleva directo a la Parte 2 (Pesaje y sanidad) con este dueño seleccionado */}
                            <button
                              type="button"
                              disabled={
                                estaProcesando ||
                                Boolean(galpon.suspendida) ||
                                cupoLleno
                              }
                              onClick={() => alAgregarOtroGalloAGalpon(galpon)}
                              title={
                                galpon.suspendida
                                  ? "No se pueden agregar gallos mientras el galpón esté suspendido"
                                  : cupoLleno
                                    ? `Límite máximo de ${MAXIMO_GALLOS_POR_PERSONA} gallos alcanzado`
                                    : "Ir a Pesaje y sanidad para agregar otro gallo a este dueño"
                              }
                              className="ie-act-btn is-primary"
                            >
                              <IconoMas className="ie-svg-sm" />
                              <span>
                                {cupoLleno
                                  ? "Límite 8/8 alcanzado"
                                  : "Agregar otro gallo"}
                              </span>
                            </button>

                            {galpon.suspendida ? (
                              <button
                                type="button"
                                disabled={estaProcesando}
                                onClick={() =>
                                  void ejecutarSuspension(galpon, false)
                                }
                                className="ie-act-btn is-restore"
                              >
                                <IconoCheck className="ie-svg-sm" />
                                <span>
                                  {estaProcesando ? "Reactivando..." : "Reactivar"}
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                disabled={estaProcesando}
                                onClick={() => {
                                  setMotivoSuspensionTexto("");
                                  setAccionConfirmacion(
                                    confirmacionActual === "suspender"
                                      ? null
                                      : { galponId: galpon.id, tipo: "suspender" }
                                  );
                                }}
                                className="ie-act-btn is-warn"
                              >
                                <IconoPausa className="ie-svg-sm" />
                                <span>Suspender</span>
                              </button>
                            )}

                            {/* Solo el rol Dueño tiene poder para eliminar */}
                            {esDuenio && (
                              <button
                                type="button"
                                disabled={estaProcesando}
                                onClick={() =>
                                  setAccionConfirmacion(
                                    confirmacionActual === "eliminar"
                                      ? null
                                      : { galponId: galpon.id, tipo: "eliminar" }
                                  )
                                }
                                className="ie-act-btn is-danger"
                              >
                                <IconoBasura className="ie-svg-sm" />
                                <span>Eliminar</span>
                              </button>
                            )}
                          </div>

                          {confirmacionActual === "suspender" && (
                            <div className="ie-confirm-box is-warn">
                              <input
                                type="text"
                                value={motivoSuspensionTexto}
                                onChange={(e) =>
                                  setMotivoSuspensionTexto(e.target.value)
                                }
                                placeholder="Motivo de suspensión (opcional)..."
                                className="ie-confirm-input"
                              />
                              <div className="ie-confirm-btns">
                                <button
                                  type="button"
                                  disabled={estaProcesando}
                                  onClick={() =>
                                    void ejecutarSuspension(galpon, true)
                                  }
                                  className="ie-confirm-ok is-warn"
                                >
                                  {estaProcesando
                                    ? "Suspendiendo..."
                                    : "Confirmar suspensión"}
                                </button>
                                <button
                                  type="button"
                                  disabled={estaProcesando}
                                  onClick={() => {
                                    setAccionConfirmacion(null);
                                    setMotivoSuspensionTexto("");
                                  }}
                                  className="ie-confirm-cancel"
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          )}

                          {esDuenio && confirmacionActual === "eliminar" && (
                            <div className="ie-confirm-box is-danger">
                              <p className="ie-confirm-text">
                                ¿Eliminar definitivamente a{" "}
                                <strong>{galpon.nombreGalpon}</strong> y sus{" "}
                                {totalGallos}{" "}
                                {totalGallos === 1 ? "gallo" : "gallos"}? (Solo
                                permitido si no tienen peleas registradas.)
                              </p>
                              <div className="ie-confirm-btns">
                                <button
                                  type="button"
                                  disabled={estaProcesando}
                                  onClick={() => void ejecutarEliminacion(galpon)}
                                  className="ie-confirm-ok is-danger"
                                >
                                  {estaProcesando
                                    ? "Eliminando..."
                                    : "Sí, eliminar"}
                                </button>
                                <button
                                  type="button"
                                  disabled={estaProcesando}
                                  onClick={() => setAccionConfirmacion(null)}
                                  className="ie-confirm-cancel"
                                >
                                  Cancelar
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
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
