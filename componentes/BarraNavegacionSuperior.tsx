"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEvento } from "@/contexto/EventoContexto";
import { useMensajesCabecera } from "@/contexto/MensajesCabeceraContexto";
import {
  useAutenticacion,
  obtenerRutaPorRol,
} from "@/contexto/AutenticacionContexto";
import { useAccionPerfil } from "@/contexto/AccionPerfilContexto";
import { usePulsoOperativo } from "@/contexto/PulsoOperativoContexto";
import { useModoAdministrador } from "@/contexto/ModoAdministradorContexto";
import { useTema } from "@/contexto/TemaContexto";
import { ModalPerfilCuenta } from "@/componentes/perfil/ModalPerfilCuenta";
import {
  EstadoEvento,
  esRolDirectivo,
  esRolOperativoBloqueadoEnEvento,
} from "@/types/gallera";
import {
  IconoBalanza,
  IconoBilletera,
  IconoDados,
  IconoMazo,
  IconoTrofeo,
  IconoPantalla,
  IconoTicket,
  IconoTv,
  IconoSalir,
  IconoEspadas,
  IconoRotar,
  IconoSol,
  IconoLuna,
  IconoUsuario,
} from "./comunes/Iconos";

type IconoComponente = React.ComponentType<{ className?: string }>;

interface AccesoPrioritario {
  ruta: string;
  etiqueta: string;
  Icono: IconoComponente;
}

const ETIQUETAS_ESTADO: Record<EstadoEvento, string> = {
  Configuracion: "Configuración",
  InscripcionAbierta: "Inscripción abierta",
  InscripcionCerrada: "Inscripción cerrada",
  EnProgreso: "En progreso",
  Finalizado: "Finalizado",
};

const ACCESOS_POR_ROL: Record<string, readonly AccesoPrioritario[]> = {
  Taquilla: [{ ruta: "/taquilla", etiqueta: "Taquilla (S/)", Icono: IconoTicket }],
  MesaInscripcionBalanza: [
    {
      ruta: "/inscripcion",
      etiqueta: "Inscripción y balanza",
      Icono: IconoBalanza,
    },
  ],
  JuezPelea: [{ ruta: "/ruedo", etiqueta: "Consola de ruedo", Icono: IconoMazo }],
  OperadorEmparejamientosPactos: [
    { ruta: "/cotejo", etiqueta: "Emparejamientos", Icono: IconoEspadas },
    { ruta: "/presentacion", etiqueta: "Presentación", Icono: IconoPantalla },
    { ruta: "/tv", etiqueta: "Pantalla TV", Icono: IconoTv },
    { ruta: "/ranking", etiqueta: "Posiciones", Icono: IconoTrofeo },
    { ruta: "/campeones", etiqueta: "Campeones", Icono: IconoTrofeo },
  ],
  Tesorero: [{ ruta: "/liquidacion", etiqueta: "Tesorería", Icono: IconoBilletera }],
  OperadorApuestas: [{ ruta: "/apuestas", etiqueta: "Apuestas", Icono: IconoDados }],
};

const SECCIONES_OPERATIVAS: readonly { prefijo: string; titulo: string }[] = [
  { prefijo: "/liquidacion", titulo: "Tesorería" },
  { prefijo: "/inscripcion", titulo: "Inscripción y balanza" },
  { prefijo: "/cotejo", titulo: "Emparejamientos y pactos" },
  { prefijo: "/presentacion", titulo: "Presentación cara a cara" },
  { prefijo: "/ranking", titulo: "Posiciones del torneo" },
  { prefijo: "/campeones", titulo: "Campeones y premios" },
];

const SELECTOR_ENFOCABLES =
  'a[href], button:not(:disabled), select:not(:disabled), [tabindex]:not([tabindex="-1"])';

function coincideRuta(rutaActual: string | null, ruta: string): boolean {
  if (!rutaActual) return false;
  return ruta === "/"
    ? rutaActual === "/"
    : rutaActual === ruta || rutaActual.startsWith(`${ruta}/`);
}

function obtenerNombreSeccion(
  rutaActual: string | null,
  rolEtiqueta: string
): string {
  if (!rutaActual) return rolEtiqueta;
  const seccion = SECCIONES_OPERATIVAS.find(({ prefijo }) =>
    rutaActual.startsWith(prefijo)
  );
  return seccion?.titulo ?? rolEtiqueta;
}

function atraparFocoModal(
  event: React.KeyboardEvent<HTMLElement>,
  contenedor: HTMLElement | null
) {
  if (event.key !== "Tab" || !contenedor) return;
  const elementos = contenedor.querySelectorAll<HTMLElement>(SELECTOR_ENFOCABLES);
  if (!elementos.length) return;

  const primero = elementos[0];
  const ultimo = elementos[elementos.length - 1];
  if (event.shiftKey && document.activeElement === primero) {
    event.preventDefault();
    ultimo.focus();
  } else if (!event.shiftKey && document.activeElement === ultimo) {
    event.preventDefault();
    primero.focus();
  }
}

export function BarraNavegacionSuperior() {
  const rutaActual = usePathname();
  const {
    eventoActual,
    eventos,
    eventoIniciado,
    cargando,
    error,
    seleccionarEvento,
    recargarEventos,
  } = useEvento();

  const { sesion, estaListo, cerrarSesion } = useAutenticacion();
  const { esModoEditor, esModoGobierno, cambiarModoAdministrador } =
    useModoAdministrador();
  const { accionPerfil } = useAccionPerfil();
  const { pulsoOperativo } = usePulsoOperativo();
  const { mensajeActivo, cerrarMensajeActivo } = useMensajesCabecera();
  const {
    temaActual,
    temaPendiente,
    setTemaPendiente,
    modalTemaAbierto,
    abrirModalTema,
    cerrarModalTema: cerrarModalTemaContexto,
    aplicarTema: aplicarTemaContexto,
  } = useTema();

  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const [perfilAbierto, setPerfilAbierto] = useState(false);

  const menuMovilRef = useRef<HTMLElement>(null);
  const botonMenuRef = useRef<HTMLButtonElement>(null);
  const botonPerfilRef = useRef<HTMLButtonElement>(null);
  const modalTemaRef = useRef<HTMLDivElement>(null);
  const modalTemaFueAbiertoRef = useRef(false);
  const focoTrasCerrarTemaRef = useRef<"perfil" | "menu">("perfil");

  const cerrarTodo = useCallback(() => {
    setMenuMovilAbierto(false);
    setPerfilAbierto(false);
  }, []);

  // Cierra menús y modales ante cualquier cambio de ruta (incluyendo navegación del historial)
  useEffect(() => {
    let cancelado = false;
    void Promise.resolve().then(() => {
      if (!cancelado) {
        cerrarTodo();
      }
    });
    return () => {
      cancelado = true;
    };
  }, [rutaActual, cerrarTodo]);

  // Atajo Escape y cierre al hacer clic fuera del drawer móvil
  useEffect(() => {
    const manejarTecla = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (modalTemaAbierto) {
        cerrarModalTemaContexto();
        return;
      }
      if (perfilAbierto) {
        setPerfilAbierto(false);
        botonPerfilRef.current?.focus();
        return;
      }
      if (menuMovilAbierto) {
        setMenuMovilAbierto(false);
        botonMenuRef.current?.focus();
      }
    };

    const manejarClicFuera = (event: PointerEvent) => {
      if (!(event.target instanceof Node) || modalTemaAbierto) return;
      if (
        menuMovilAbierto &&
        !menuMovilRef.current?.contains(event.target) &&
        !botonMenuRef.current?.contains(event.target)
      ) {
        setMenuMovilAbierto(false);
      }
    };

    document.addEventListener("keydown", manejarTecla);
    document.addEventListener("pointerdown", manejarClicFuera);
    return () => {
      document.removeEventListener("keydown", manejarTecla);
      document.removeEventListener("pointerdown", manejarClicFuera);
    };
  }, [
    menuMovilAbierto,
    perfilAbierto,
    modalTemaAbierto,
    cerrarModalTemaContexto,
  ]);

  // Bloqueo de scroll del documento mientras haya un modal abierto
  useEffect(() => {
    if (!modalTemaAbierto) return;
    const overflowPrevio = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = overflowPrevio;
    };
  }, [modalTemaAbierto]);

  // Gestión de foco del modal de tema
  useEffect(() => {
    if (modalTemaAbierto) {
      modalTemaFueAbiertoRef.current = true;
      modalTemaRef.current
        ?.querySelector<HTMLElement>("[data-enfoque-inicial]")
        ?.focus();
    } else if (modalTemaFueAbiertoRef.current) {
      modalTemaFueAbiertoRef.current = false;
      const destino =
        focoTrasCerrarTemaRef.current === "menu" ? botonMenuRef : botonPerfilRef;
      focoTrasCerrarTemaRef.current = "perfil";
      destino.current?.focus();
    }
  }, [modalTemaAbierto]);

  const esAdmin = sesion ? esRolDirectivo(sesion.rol) : false;
  const esOperador = sesion?.rol === "OperadorEmparejamientosPactos";

  const accesosPrioritarios = useMemo(() => {
    if (!sesion || esAdmin) return [];
    const accesos = ACCESOS_POR_ROL[sesion.rol] ?? [];
    return accesos.filter(
      ({ ruta }) => esOperador || !coincideRuta(rutaActual, ruta)
    );
  }, [sesion, esAdmin, esOperador, rutaActual]);

  const ocultarBarra =
    !estaListo ||
    !sesion ||
    rutaActual === "/" ||
    rutaActual === "/tv" ||
    Boolean(rutaActual?.startsWith("/tv/")) ||
    rutaActual === "/limpiar-bd" ||
    Boolean(rutaActual?.startsWith("/limpiar-bd/"));

  if (ocultarBarra) {
    return null;
  }

  const esDuenio = sesion.rol === "Duenio";
  const esPropietarioPlataforma = sesion.rol === "PropietarioPlataforma";
  const rutaLogo = esPropietarioPlataforma
    ? "/propietario"
    : esAdmin
      ? "/panel"
      : obtenerRutaPorRol(sesion.rol);
  const etiquetaEstado = eventoActual
    ? ETIQUETAS_ESTADO[eventoActual.estado]
    : undefined;
  const nombreSeccionOperativa = obtenerNombreSeccion(
    rutaActual,
    sesion.rolEtiqueta
  );
  const resolverRutaEnlace = (ruta: string) =>
    ruta === "/tv" && eventoActual?.codigoPublico
      ? `/tv/${eventoActual.codigoPublico}`
      : ruta;

  const alternarPantallaCompleta = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(() => {});
    } else {
      document.exitFullscreen().catch(() => {});
    }
  };

  const manejarCambioEvento = (event: React.ChangeEvent<HTMLSelectElement>) => {
    const id = Number(event.target.value);
    if (id > 0) void seleccionarEvento(id);
  };

  const aplicarTema = () => {
    aplicarTemaContexto();
    cerrarModalTemaContexto();
  };

  const alternarMenuMovil = () => {
    setPerfilAbierto(false);
    setMenuMovilAbierto((prev) => !prev);
  };

  const tieneMensajeCentro = Boolean(error || mensajeActivo);

  const mostrarPulsoCentro = Boolean(
    pulsoOperativo && !tieneMensajeCentro && accesosPrioritarios.length === 0
  );

  return (
    <header
      className={`bns ${
        accesosPrioritarios.length === 0 && !tieneMensajeCentro && !mostrarPulsoCentro
          ? "bns-sin-centro"
          : ""
      } ${modalTemaAbierto ? "bns-tema-abierto" : ""}`}
      data-tema={temaActual}
    >
      <div className="bns-contenedor">
        <div className="bns-fila">
          {/* Izquierda: toggle móvil + acceso rápido admin + identidad y selector */}
          <div className="bns-izquierda">
            <button
              ref={botonMenuRef}
              type="button"
              className="bns-boton-icono bns-solo-movil"
              onClick={alternarMenuMovil}
              aria-expanded={menuMovilAbierto}
              aria-haspopup="true"
              aria-controls="bns-menu-movil"
              aria-label="Abrir menú de navegación"
            >
              <svg
                className="bns-icono"
                fill="none"
                viewBox="0 0 24 24"
                stroke="currentColor"
                aria-hidden="true"
              >
                <path
                  strokeLinecap="round"
                  strokeWidth="2"
                  d="M4 6h16M4 12h16M4 18h16"
                />
              </svg>
            </button>

            <div className="bns-marca">
              <Link
                href={rutaLogo}
                className="bns-identidad"
                onClick={() => {
                  if (esAdmin && (esModoEditor || esModoGobierno)) {
                    cambiarModoAdministrador("supervision");
                  }
                  cerrarTodo();
                }}
                title={
                  esAdmin
                    ? "Ir al centro de control"
                    : `Ir a ${sesion.rolEtiqueta}`
                }
              >
                <span className="bns-rol-etiqueta">
                  {esPropietarioPlataforma
                    ? "Propietario de Plataforma"
                    : esDuenio
                      ? "Dueño"
                      : esAdmin
                        ? "Administrador"
                        : nombreSeccionOperativa}
                </span>
                {esPropietarioPlataforma ? (
                  <span
                    className="bns-nombre-evento"
                    title="Padrón global de personas registradas (sin acceso a empresas)"
                  >
                    Padrón de Personas
                  </span>
                ) : (
                  (!esAdmin || eventos.length <= 1) &&
                  eventoActual?.nombre && (
                    <span
                      className="bns-nombre-evento"
                      title={eventoActual.nombre}
                    >
                      {eventoActual.nombre}
                    </span>
                  )
                )}
              </Link>

              {esAdmin && eventos.length > 1 && (
                <select
                  aria-label="Seleccionar torneo activo"
                  value={eventoActual?.id ?? ""}
                  onChange={manejarCambioEvento}
                  disabled={cargando}
                  className="bns-selector-evento"
                  title={eventoActual?.nombre || "Cambiar torneo"}
                >
                  {eventos.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      N.° {ev.numeroEvento ?? ev.id} · {ev.nombre} (
                      {ETIQUETAS_ESTADO[ev.estado]})
                    </option>
                  ))}
                </select>
              )}
            </div>
          </div>

          {/* Centro: sector único de mensajes del sistema o accesos prioritarios */}
          {error ? (
            <div
              className="bns-centro bns-alerta-inline"
              data-tipo="error"
              role="alert"
            >
              <span className="bns-alerta-inline-texto" title={error}>
                <strong>Sin conexión con la API.</strong> Comprueba que el
                servidor esté disponible.
              </span>
              <button
                type="button"
                className="bns-alerta-inline-btn"
                onClick={() => recargarEventos()}
                disabled={cargando}
                aria-busy={cargando}
              >
                {cargando ? "Reconectando…" : "Reconectar API"}
              </button>
            </div>
          ) : mensajeActivo ? (
            <div
              className="bns-centro bns-alerta-inline"
              data-tipo={mensajeActivo.tipo}
              role={
                mensajeActivo.tipo === "error" || mensajeActivo.tipo === "aviso"
                  ? "alert"
                  : "status"
              }
              aria-live={
                mensajeActivo.tipo === "error" ? "assertive" : "polite"
              }
            >
              <span
                className="bns-alerta-inline-texto"
                title={
                  mensajeActivo.titulo
                    ? `${mensajeActivo.titulo}: ${mensajeActivo.texto}`
                    : mensajeActivo.texto
                }
              >
                {mensajeActivo.titulo && (
                  <>
                    <strong>{mensajeActivo.titulo}:</strong>{" "}
                  </>
                )}
                {mensajeActivo.texto}
              </span>
              {mensajeActivo.acciones && mensajeActivo.acciones.length > 0 && (
                <div className="bns-alerta-inline-acciones">
                  {mensajeActivo.acciones.map((accion) =>
                    accion.enlaceHref ? (
                      <a
                        key={accion.etiqueta}
                        href={accion.enlaceHref}
                        className="bns-alerta-inline-btn"
                      >
                        {accion.etiqueta}
                      </a>
                    ) : (
                      <button
                        key={accion.etiqueta}
                        type="button"
                        className="bns-alerta-inline-btn"
                        onClick={() => accion.alEjecutar?.()}
                        disabled={accion.cargando}
                        aria-busy={accion.cargando}
                      >
                        {accion.etiqueta}
                      </button>
                    )
                  )}
                </div>
              )}
              <button
                type="button"
                className="bns-alerta-inline-cerrar"
                onClick={cerrarMensajeActivo}
                aria-label="Cerrar mensaje"
                title="Cerrar mensaje"
              >
                ×
              </button>
            </div>
          ) : accesosPrioritarios.length > 0 ? (
            <nav
              className="bns-centro bns-solo-escritorio"
              aria-label="Navegación principal"
            >
              {accesosPrioritarios.map(({ ruta, etiqueta, Icono }) => {
                const activo = coincideRuta(rutaActual, ruta);
                const esTv = ruta === "/tv";
                return (
                  <Link
                    key={ruta}
                    href={resolverRutaEnlace(ruta)}
                    target={esTv ? "_blank" : undefined}
                    rel={esTv ? "noopener noreferrer" : undefined}
                    aria-current={activo ? "page" : undefined}
                    onClick={cerrarTodo}
                    className={`bns-enlace ${activo ? "bns-enlace-activo" : ""}`}
                  >
                    <Icono className="bns-icono" />
                    <span>{etiqueta}</span>
                    {esTv && (
                      <span aria-hidden="true" className="bns-externo">
                        ↗
                      </span>
                    )}
                  </Link>
                );
              })}
            </nav>
          ) : pulsoOperativo ? (
            <div
              className="bns-centro bns-pulso-centro"
              data-tono={pulsoOperativo.tonoCentro}
              role="status"
              aria-live="polite"
            >
              <span className="bns-pulso-centro-punto" aria-hidden="true" />
              <strong className="bns-pulso-centro-principal">
                {pulsoOperativo.mensajeCentro}
              </strong>
              {pulsoOperativo.detalleCentro && (
                <span className="bns-pulso-centro-detalle">
                  · {pulsoOperativo.detalleCentro}
                </span>
              )}
            </div>
          ) : null}

          {/* Derecha: mostrador de actividad en vivo o estado del evento + perfil */}
          <div className="bns-derecha">
            {pulsoOperativo ? (
              <span
                className="bns-estado bns-estado-pulso"
                data-tono={pulsoOperativo.tonoActividadDerecha}
                data-vivo={pulsoOperativo.pulsoEnVivo ? "si" : "no"}
                role="status"
                aria-live="polite"
                title={pulsoOperativo.etiquetaActividadDerecha}
              >
                <span className="bns-estado-punto" aria-hidden="true" />
                <span className="bns-estado-texto">
                  {pulsoOperativo.etiquetaActividadDerecha}
                </span>
              </span>
            ) : (
              !esAdmin &&
              !esPropietarioPlataforma &&
              eventoActual && (
                <span
                  className="bns-estado"
                  data-estado={eventoActual.estado}
                  title={`Estado del torneo: ${etiquetaEstado}`}
                >
                  <span className="bns-estado-punto" aria-hidden="true" />
                  <span className="bns-estado-texto">{etiquetaEstado}</span>
                </span>
              )
            )}

            <div className="bns-perfil-contenedor">
              <button
                ref={botonPerfilRef}
                type="button"
                className={`bns-boton-perfil ${
                  perfilAbierto ? "bns-boton-perfil-activo" : ""
                }`}
                onClick={() => {
                  setMenuMovilAbierto(false);
                  setPerfilAbierto(true);
                }}
                aria-expanded={perfilAbierto}
                aria-haspopup="dialog"
                aria-label="Abrir perfil de cuenta y empresa"
              >
                {sesion.fotoPerfilUrl ? (
                  <Image
                    src={sesion.fotoPerfilUrl}
                    alt={sesion.nombreCompleto}
                    width={22}
                    height={22}
                    unoptimized
                    className="bns-avatar-img"
                  />
                ) : (
                  <IconoUsuario className="bns-icono" />
                )}
                <span className="bns-usuario-nombre">
                  @{sesion.nombreUsuario}
                </span>
              </button>
            </div>
          </div>
        </div>

        {/* Drawer móvil / tablet */}
        {menuMovilAbierto && (
          <nav
            ref={menuMovilRef}
            id="bns-menu-movil"
            className="bns-movil"
            aria-label="Menú de navegación"
          >
            <div className="bns-movil-cabecera">
              <div>
                <strong>{sesion.rolEtiqueta}</strong>
                <span>@{sesion.nombreUsuario}</span>
              </div>
              <button
                type="button"
                className="bns-cerrar-menu"
                aria-label="Cerrar menú"
                onClick={() => setMenuMovilAbierto(false)}
              >
                ×
              </button>
            </div>

            {esAdmin && eventos.length > 1 && (
              <div className="bns-movil-bloque">
                <label
                  htmlFor="bns-movil-evento"
                  className="bns-movil-subtitulo"
                >
                  Torneo activo
                </label>
                <select
                  id="bns-movil-evento"
                  value={eventoActual?.id ?? ""}
                  onChange={manejarCambioEvento}
                  disabled={cargando}
                  className="bns-movil-select"
                >
                  {eventos.map((ev) => (
                    <option key={ev.id} value={ev.id}>
                      N.° {ev.numeroEvento ?? ev.id} · {ev.nombre} (
                      {ETIQUETAS_ESTADO[ev.estado]})
                    </option>
                  ))}
                </select>
              </div>
            )}

            {accesosPrioritarios.length > 0 && (
              <div className="bns-movil-bloque">
                <span className="bns-movil-subtitulo">Accesos rápidos</span>
                <div className="bns-movil-grid">
                  {accesosPrioritarios.map(({ ruta, etiqueta, Icono }) => {
                    const esTv = ruta === "/tv";
                    return (
                      <Link
                        key={ruta}
                        href={resolverRutaEnlace(ruta)}
                        target={esTv ? "_blank" : undefined}
                        rel={esTv ? "noopener noreferrer" : undefined}
                        onClick={cerrarTodo}
                        className={`bns-movil-chip ${
                          coincideRuta(rutaActual, ruta)
                            ? "bns-movil-chip-activo"
                            : ""
                        }`}
                      >
                        <Icono className="bns-icono" />
                        <span>{etiqueta}</span>
                      </Link>
                    );
                  })}
                </div>
              </div>
            )}

            {esAdmin && (
              <div className="bns-movil-bloque">
                <span className="bns-movil-subtitulo">Pantalla pública</span>
                <Link
                  href={resolverRutaEnlace("/tv")}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={cerrarTodo}
                  className="bns-movil-accion"
                >
                  <IconoPantalla className="bns-icono" />
                  <span>Pantalla TV del evento</span>
                  <span aria-hidden="true">↗</span>
                </Link>
              </div>
            )}

            <div className="bns-movil-bloque bns-movil-utilidades">
              <button
                type="button"
                className="bns-movil-accion"
                onClick={() => {
                  setMenuMovilAbierto(false);
                  setPerfilAbierto(true);
                }}
              >
                <IconoUsuario className="bns-icono" />
                <span>{esDuenio ? "Mi cuenta y empresa" : "Mi cuenta"}</span>
              </button>
              <button
                type="button"
                className="bns-movil-accion"
                onClick={() => {
                  alternarPantallaCompleta();
                  setMenuMovilAbierto(false);
                }}
              >
                <IconoPantalla className="bns-icono" />
                <span>Pantalla completa</span>
              </button>
              <button
                type="button"
                className="bns-movil-accion"
                onClick={() => {
                  focoTrasCerrarTemaRef.current = "menu";
                  setMenuMovilAbierto(false);
                  abrirModalTema();
                }}
              >
                {temaActual === "claro" ? (
                  <IconoSol className="bns-icono" />
                ) : (
                  <IconoLuna className="bns-icono" />
                )}
                <span>
                  Tema: {temaActual === "claro" ? "Claro" : "Oscuro"}
                </span>
              </button>
              {accionPerfil && (
                <button
                  type="button"
                  className="bns-movil-accion"
                  onClick={() => {
                    void accionPerfil.alEjecutar();
                    setMenuMovilAbierto(false);
                  }}
                  disabled={accionPerfil.cargando}
                  aria-busy={accionPerfil.cargando}
                >
                  <IconoRotar
                    className={`bns-icono ${
                      accionPerfil.cargando ? "bns-girando" : ""
                    }`}
                  />
                  <span>
                    {accionPerfil.cargando
                      ? "Actualizando..."
                      : accionPerfil.etiqueta}
                  </span>
                </button>
              )}
              <button
                type="button"
                className="bns-movil-salir"
                disabled={
                  esRolOperativoBloqueadoEnEvento(sesion.rol) && eventoIniciado
                }
                title={
                  esRolOperativoBloqueadoEnEvento(sesion.rol) && eventoIniciado
                    ? "No es posible salir del puesto mientras el evento esté en curso"
                    : "Cerrar sesión"
                }
                onClick={() => {
                  if (
                    esRolOperativoBloqueadoEnEvento(sesion.rol) &&
                    eventoIniciado
                  ) {
                    return;
                  }
                  cerrarTodo();
                  cerrarSesion();
                }}
              >
                <IconoSalir className="bns-icono" />
                <span>
                  {esRolOperativoBloqueadoEnEvento(sesion.rol) && eventoIniciado
                    ? "Salida bloqueada (evento activo)"
                    : "Cerrar sesión"}
                </span>
              </button>
            </div>
          </nav>
        )}

        {/* Modal de selección de tema */}
        {modalTemaAbierto && (
          <div
            className="bns-tema-fondo"
            onMouseDown={(event) => {
              if (event.target === event.currentTarget) {
                cerrarModalTemaContexto();
              }
            }}
          >
            <div
              ref={modalTemaRef}
              id="bns-modal-tema"
              className="bns-tema-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="bns-tema-titulo"
              aria-describedby="bns-tema-descripcion"
              tabIndex={-1}
              onKeyDown={(event) =>
                atraparFocoModal(event, modalTemaRef.current)
              }
            >
              <header className="bns-tema-cabecera">
                <div>
                  <span className="bns-tema-etiqueta">PERSONALIZACIÓN</span>
                  <h2 id="bns-tema-titulo">Elige el tema</h2>
                  <p id="bns-tema-descripcion">
                    Selecciona la apariencia para todo el sistema.
                  </p>
                </div>
                <button
                  type="button"
                  className="bns-tema-cerrar"
                  aria-label="Cerrar selector de tema"
                  data-enfoque-inicial
                  onClick={cerrarModalTemaContexto}
                >
                  ×
                </button>
              </header>

              <div className="bns-tema-opciones" aria-label="Opciones de tema">
                <button
                  type="button"
                  className="bns-tema-opcion"
                  aria-pressed={temaPendiente === "claro"}
                  onClick={() => setTemaPendiente("claro")}
                >
                  <span
                    className="bns-tema-vista bns-tema-vista-clara"
                    aria-hidden="true"
                  >
                    <span className="bns-tema-vista-barra" />
                    <span className="bns-tema-vista-panel">
                      <i />
                      <i />
                      <i />
                    </span>
                  </span>
                  <span className="bns-tema-opcion-titulo">
                    <IconoSol className="bns-icono" />
                    Claro
                  </span>
                  <span className="bns-tema-opcion-descripcion">
                    Superficies claras y bordes suaves
                  </span>
                </button>

                <button
                  type="button"
                  className="bns-tema-opcion"
                  aria-pressed={temaPendiente === "oscuro"}
                  onClick={() => setTemaPendiente("oscuro")}
                >
                  <span
                    className="bns-tema-vista bns-tema-vista-oscura"
                    aria-hidden="true"
                  >
                    <span className="bns-tema-vista-barra" />
                    <span className="bns-tema-vista-panel">
                      <i />
                      <i />
                      <i />
                    </span>
                  </span>
                  <span className="bns-tema-opcion-titulo">
                    <IconoLuna className="bns-icono" />
                    Oscuro
                  </span>
                  <span className="bns-tema-opcion-descripcion">
                    Fondo oscuro con contraste cómodo
                  </span>
                </button>
              </div>

              <footer className="bns-tema-pie">
                <button
                  type="button"
                  className="bns-tema-secundario"
                  onClick={cerrarModalTemaContexto}
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  className="bns-tema-principal"
                  onClick={aplicarTema}
                >
                  Aplicar tema
                </button>
              </footer>
            </div>
          </div>
        )}

        <ModalPerfilCuenta
          abierto={perfilAbierto}
          alCerrar={() => {
            setPerfilAbierto(false);
            botonPerfilRef.current?.focus();
          }}
        />
      </div>

      <style>{`
        .bns {
          --bns-bg: #f8fbfe;
          --bns-surface: #ffffff;
          --bns-surface-alt: #edf4fa;
          --bns-border: #d3dee8;
          --bns-text: #0f1e2b;
          --bns-muted: #536b7d;
          --bns-accent: #1b5a87;
          --bns-accent-soft: #e5f0f7;
          --bns-accent-text: #ffffff;
          --bns-ring: #4ba3d9;
          --bns-danger-bg: #fde8ea;
          --bns-danger-border: #f2b5bd;
          --bns-danger-text: #9c0c24;
          position: sticky;
          top: 0;
          z-index: 50;
          width: 100%;
          background: var(--bns-bg);
          color: var(--bns-text);
          border-bottom: 1px solid var(--bns-border);
          font-family: var(--fuente-inter), Inter, sans-serif;
          color-scheme: light;
        }
        .bns[data-tema="oscuro"] {
          --bns-bg: #101216;
          --bns-surface: #181b21;
          --bns-surface-alt: #22262f;
          --bns-border: #2c313c;
          --bns-text: #f4f4f5;
          --bns-muted: #9ca3af;
          --bns-accent: #d6b579;
          --bns-accent-soft: #2a241b;
          --bns-accent-text: #111215;
          --bns-ring: #d6b579;
          --bns-danger-bg: #321e22;
          --bns-danger-border: #60343c;
          --bns-danger-text: #f3bec2;
          color-scheme: dark;
        }
        .bns *, .bns *::before, .bns *::after { box-sizing: border-box; }
        .bns a { text-decoration: none; color: inherit; }
        .bns button, .bns select { font: inherit; }
        .bns button { cursor: pointer; }
        .bns button:disabled, .bns select:disabled { opacity: 0.6; cursor: not-allowed; }
        .bns :is(a, button, select):focus-visible {
          outline: 2px solid var(--bns-ring);
          outline-offset: 2px;
        }
        .bns-icono { width: 17px; height: 17px; flex-shrink: 0; }

        .bns-contenedor {
          position: relative;
          width: 100%;
          max-width: 1380px;
          margin: 0 auto;
          padding: 0 clamp(12px, 2vw, 24px);
        }
        .bns-fila {
          position: relative;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          min-height: 64px;
          padding: 8px 0;
        }
        .bns-izquierda {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
          flex: 1 1 auto;
        }
        .bns-boton-icono {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 40px;
          height: 40px;
          flex-shrink: 0;
          border: 1px solid var(--bns-border);
          border-radius: 10px;
          background: var(--bns-surface);
          color: var(--bns-text);
          transition: background-color 0.15s;
        }
        .bns-boton-icono:hover { background: var(--bns-surface-alt); }
        .bns-marca {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .bns-identidad {
          display: flex;
          flex-direction: column;
          min-width: 0;
        }
        .bns-rol-etiqueta {
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: var(--bns-accent);
          line-height: 1.2;
        }
        .bns-nombre-evento {
          font-size: 14px;
          font-weight: 600;
          color: var(--bns-text);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
          max-width: 195px;
        }
        @media (min-width: 1024px) {
          .bns-sin-centro .bns-nombre-evento {
            max-width: clamp(220px, 34vw, 420px);
          }
        }
        .bns-selector-evento {
          height: 36px;
          max-width: 240px;
          padding: 0 10px;
          border: 1px solid var(--bns-border);
          border-radius: 9px;
          background: var(--bns-surface);
          color: var(--bns-text);
          font-size: 13px;
          font-weight: 600;
          text-overflow: ellipsis;
        }

        .bns-centro {
          display: flex;
          align-items: center;
          gap: 3px;
          flex-shrink: 1;
          min-width: 0;
          max-width: 100%;
          overflow-x: auto;
          scrollbar-width: none;
        }
        .bns-centro::-webkit-scrollbar { display: none; }
        .bns-enlace {
          display: inline-flex;
          align-items: center;
          gap: 5px;
          height: 36px;
          padding: 0 10px;
          border: 1px solid transparent;
          border-radius: 9px;
          color: var(--bns-muted);
          font-size: 12.5px;
          font-weight: 500;
          white-space: nowrap;
          flex-shrink: 0;
          transition: background-color 0.15s, color 0.15s, border-color 0.15s;
        }
        .bns-enlace:hover {
          background: var(--bns-surface-alt);
          color: var(--bns-text);
        }
        .bns-enlace-activo {
          background: var(--bns-accent-soft);
          border-color: var(--bns-accent);
          color: var(--bns-accent);
          font-weight: 700;
        }
        .bns-externo { font-size: 11px; opacity: 0.7; }

        .bns-derecha {
          display: flex;
          align-items: center;
          gap: 8px;
          flex-shrink: 0;
        }
        .bns-estado {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          height: 32px;
          padding: 0 11px;
          border: 1px solid var(--bns-border);
          border-radius: 999px;
          background: var(--bns-surface);
          color: var(--bns-text);
          font-size: 12px;
          font-weight: 500;
          white-space: nowrap;
        }
        .bns-estado-punto {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          background: var(--bns-accent);
        }
        .bns-estado[data-estado="EnProgreso"] .bns-estado-punto { background: #10b981; }
        .bns-estado[data-estado="Finalizado"] .bns-estado-punto { background: #71717a; }

        /* Pulso operativo sincronizado (centro + mostrador de actividad) */
        @keyframes bnsLatidoPulso {
          0%, 100% { opacity: 1; transform: scale(1); }
          50% { opacity: 0.45; transform: scale(0.86); }
        }
        .bns-pulso-centro {
          position: absolute;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%);
          z-index: 2;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 7px;
          height: 34px;
          padding: 0 14px;
          border-radius: 999px;
          border: 1px solid var(--bns-border);
          background: var(--bns-surface);
          font-size: 12.5px;
          line-height: 1;
          white-space: nowrap;
          max-width: min(560px, calc(100% - 540px));
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .bns-pulso-centro-punto {
          width: 7px;
          height: 7px;
          border-radius: 50%;
          flex-shrink: 0;
          background: var(--bns-muted);
        }
        .bns-pulso-centro-principal {
          font-weight: 700;
          letter-spacing: -0.01em;
        }
        .bns-pulso-centro-detalle {
          font-size: 12px;
          font-weight: 500;
          opacity: 0.85;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .bns-pulso-centro[data-tono="apuestas"] {
          border-color: rgba(245, 158, 11, 0.45);
          background: rgba(245, 158, 11, 0.1);
          color: #b45309;
        }
        .bns[data-tema="oscuro"] .bns-pulso-centro[data-tono="apuestas"] {
          border-color: rgba(245, 158, 11, 0.45);
          background: rgba(245, 158, 11, 0.12);
          color: #fcd34d;
        }
        .bns-pulso-centro[data-tono="apuestas"] .bns-pulso-centro-punto { background: #f59e0b; }

        .bns-pulso-centro[data-tono="pagos"] {
          border-color: rgba(16, 185, 129, 0.45);
          background: rgba(16, 185, 129, 0.1);
          color: #047857;
        }
        .bns[data-tema="oscuro"] .bns-pulso-centro[data-tono="pagos"] {
          border-color: rgba(16, 185, 129, 0.45);
          background: rgba(16, 185, 129, 0.12);
          color: #6ee7b7;
        }
        .bns-pulso-centro[data-tono="pagos"] .bns-pulso-centro-punto { background: #10b981; }

        .bns-pulso-centro[data-tono="ruedo"] {
          border-color: rgba(239, 68, 68, 0.45);
          background: rgba(239, 68, 68, 0.1);
          color: #b91c1c;
        }
        .bns[data-tema="oscuro"] .bns-pulso-centro[data-tono="ruedo"] {
          border-color: rgba(239, 68, 68, 0.5);
          background: rgba(239, 68, 68, 0.14);
          color: #fca5a5;
        }
        .bns-pulso-centro[data-tono="ruedo"] .bns-pulso-centro-punto { background: #ef4444; }

        .bns-estado-pulso {
          max-width: 240px;
          font-weight: 600;
        }
        .bns-estado-pulso .bns-estado-texto {
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .bns-estado-pulso[data-tono="ruedo"] {
          border-color: rgba(239, 68, 68, 0.5);
          background: rgba(239, 68, 68, 0.12);
          color: #b91c1c;
        }
        .bns[data-tema="oscuro"] .bns-estado-pulso[data-tono="ruedo"] {
          color: #fca5a5;
        }
        .bns-estado-pulso[data-tono="ruedo"] .bns-estado-punto { background: #ef4444; }

        .bns-estado-pulso[data-tono="pausada"] {
          border-color: rgba(245, 158, 11, 0.5);
          background: rgba(245, 158, 11, 0.12);
          color: #b45309;
        }
        .bns[data-tema="oscuro"] .bns-estado-pulso[data-tono="pausada"] {
          color: #fcd34d;
        }
        .bns-estado-pulso[data-tono="pausada"] .bns-estado-punto { background: #f59e0b; }

        .bns-estado-pulso[data-tono="apuestas"] .bns-estado-punto { background: #f59e0b; }
        .bns-estado-pulso[data-tono="pagos"] .bns-estado-punto { background: #10b981; }
        .bns-estado-pulso[data-tono="neutro"] .bns-estado-punto { background: #71717a; }

        .bns-estado-pulso[data-vivo="si"] .bns-estado-punto {
          animation: bnsLatidoPulso 1.8s ease-in-out infinite;
        }
        @media (prefers-reduced-motion: reduce) {
          .bns-estado-pulso[data-vivo="si"] .bns-estado-punto { animation: none; }
        }
        @media (max-width: 767px) {
          .bns-pulso-centro-detalle { display: none; }
          .bns-pulso-centro { padding: 0 10px; font-size: 11.5px; }
          .bns-estado-pulso { max-width: 150px; }
        }
        .bns-perfil-contenedor { position: relative; }
        .bns-boton-perfil {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          height: 38px;
          max-width: 190px;
          padding: 0 11px;
          border: 1px solid var(--bns-border);
          border-radius: 10px;
          background: var(--bns-surface);
          color: var(--bns-text);
          font-size: 12px;
          font-weight: 600;
          transition: background-color 0.15s, border-color 0.15s;
        }
        .bns-boton-perfil:hover,
        .bns-boton-perfil-activo {
          background: var(--bns-surface-alt);
          border-color: var(--bns-accent);
        }
        .bns-usuario-nombre {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
        }
        .bns-avatar-img {
          width: 22px;
          height: 22px;
          border-radius: 999px;
          object-fit: cover;
          flex-shrink: 0;
        }

        /* Modal Pantalla TV */
        .bns-modal-fondo {
          position: fixed;
          inset: 0;
          z-index: 120;
          display: grid;
          place-items: center;
          padding: 18px;
          background: rgb(5 8 14 / 68%);
          backdrop-filter: blur(6px);
        }
        .bns-modal {
          width: min(560px, 100%);
          max-height: calc(100dvh - 36px);
          overflow-y: auto;
          overscroll-behavior: contain;
          border: 1px solid var(--bns-border);
          border-radius: 20px;
          background: var(--bns-surface);
          color: var(--bns-text);
          box-shadow: 0 28px 80px rgb(0 0 0 / 45%);
        }
        .bns-modal-cabecera {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          flex-wrap: wrap;
          gap: 14px;
          padding: 18px 22px;
          border-bottom: 1px solid var(--bns-border);
          background: var(--bns-bg);
        }
        .bns-modal-eyebrow {
          display: block;
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.12em;
          text-transform: uppercase;
          color: var(--bns-accent);
        }
        .bns-modal-cabecera h2 {
          margin: 3px 0 0;
          font-size: 19px;
          font-weight: 700;
          letter-spacing: -0.02em;
        }
        .bns-modal-subtitulo {
          margin: 3px 0 0;
          font-size: 12px;
          color: var(--bns-muted);
        }
        .bns-modal-cabecera-der {
          display: flex;
          align-items: center;
          flex-wrap: wrap;
          gap: 8px;
        }
        .bns-modal-modo {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 32px;
          padding: 0 11px;
          border: 1px solid var(--bns-border);
          border-radius: 999px;
          background: var(--bns-surface);
          font-size: 11.5px;
          font-weight: 600;
          color: var(--bns-muted);
        }
        .bns-modal-modo-editor {
          border-color: var(--bns-accent);
          background: var(--bns-accent-soft);
          color: var(--bns-accent);
        }
        .bns-modal-modo-gobierno {
          border-color: #9a3412;
          background: #fff1eb;
          color: #9a3412;
        }
        .bns[data-tema="oscuro"] .bns-modal-modo-gobierno {
          border-color: #f59e0b;
          background: #2c2112;
          color: #f59e0b;
        }
        .bns-modal-modo-punto {
          width: 7px;
          height: 7px;
          border-radius: 999px;
          background: currentColor;
        }
        .bns-modal-cerrar,
        .bns-cerrar-menu {
          display: grid;
          place-items: center;
          width: 34px;
          height: 34px;
          border: 1px solid var(--bns-border);
          border-radius: 9px;
          background: var(--bns-surface-alt);
          color: var(--bns-text);
          font-size: 20px;
          line-height: 1;
        }
        .bns-modal-cuerpo {
          display: flex;
          flex-direction: column;
          gap: 16px;
          padding: 18px 22px 22px;
        }
        .bns-modal-nivel {
          display: flex;
          flex-direction: column;
          gap: 10px;
        }
        .bns-modal-nivel-cab {
          display: flex;
          align-items: center;
          gap: 8px;
        }
        .bns-modal-nivel-tag {
          padding: 2px 8px;
          border-radius: 999px;
          background: var(--bns-accent-soft);
          border: 1px solid var(--bns-accent);
          color: var(--bns-accent);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.05em;
          text-transform: uppercase;
        }
        .bns-modal-nivel-cab h3 {
          margin: 0;
          font-size: 12.5px;
          font-weight: 700;
          letter-spacing: 0.02em;
          text-transform: uppercase;
          color: var(--bns-muted);
        }
        .bns-modal-gobierno-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(220px, 1fr));
          gap: 10px;
        }
        .bns-modal-gobierno-card {
          display: flex;
          flex-direction: column;
          gap: 4px;
          padding: 14px 16px;
          border: 1px solid var(--bns-border);
          border-left: 3px solid var(--bns-accent);
          border-radius: 12px;
          background: var(--bns-bg);
          transition: transform 0.12s, border-color 0.15s, background-color 0.15s;
        }
        .bns-modal-gobierno-card:hover {
          background: var(--bns-surface-alt);
          border-color: var(--bns-accent);
          transform: translateY(-1px);
        }
        .bns-modal-gobierno-card-activa {
          background: var(--bns-accent-soft);
          border-color: var(--bns-accent);
        }
        .bns-modal-gobierno-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .bns-modal-rol-pill {
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.06em;
          text-transform: uppercase;
          color: var(--bns-accent);
        }
        .bns-modal-gobierno-card strong {
          font-size: 14px;
          font-weight: 700;
          color: var(--bns-text);
        }
        .bns-modal-gobierno-card small {
          font-size: 11.5px;
          color: var(--bns-muted);
        }
        .bns-modal-flecha {
          color: var(--bns-muted);
          font-size: 15px;
          flex-shrink: 0;
        }
        .bns-modal-vacio {
          margin: 0;
          padding: 14px;
          border: 1px dashed var(--bns-border);
          border-radius: 12px;
          color: var(--bns-muted);
          font-size: 13px;
        }

        /* Visibilidad responsive */
        .bns-solo-movil { display: none; }
        .bns-solo-escritorio { display: inline-flex; }
        .bns-centro.bns-solo-escritorio { display: flex; }

        @media (max-width: 1260px) {
          .bns-enlace { padding: 0 7px; gap: 4px; font-size: 12px; }
          .bns-nombre-evento { max-width: 145px; font-size: 13px; }
          .bns-estado { padding: 0 9px; font-size: 11.5px; }
        }
        @media (max-width: 1023px) {
          .bns-solo-movil { display: inline-flex; }
          .bns-solo-escritorio { display: none !important; }
          .bns-nombre-evento { max-width: 220px; }
          .bns-selector-evento { max-width: 210px; }
        }
        @media (max-width: 639px) {
          .bns-fila { min-height: 56px; gap: 8px; }
          .bns-estado-texto { display: none; }
          .bns-estado { padding: 0 8px; height: 28px; }
          .bns-nombre-evento { max-width: 160px; font-size: 13px; }
          .bns-selector-evento { max-width: 160px; font-size: 12px; }
          .bns-boton-perfil { max-width: 130px; padding: 0 9px; }
          .bns-modal-cuerpo { padding: 14px; }
          .bns-modal-cabecera { padding: 14px 16px; }
        }
        @media (max-width: 420px) {
          .bns-usuario-nombre { display: none; }
          .bns-boton-perfil { padding: 0 10px; }
          .bns-tema-opciones { grid-template-columns: 1fr; }
        }

        /* Drawer móvil y tablet */
        .bns-movil {
          position: absolute;
          top: calc(100% + 4px);
          left: clamp(12px, 2vw, 32px);
          width: min(380px, calc(100% - 24px));
          max-height: calc(100dvh - 80px);
          overflow-y: auto;
          overscroll-behavior: contain;
          padding: 16px;
          border: 1px solid var(--bns-border);
          border-radius: 14px;
          background: var(--bns-surface);
          color: var(--bns-text);
          box-shadow: 0 20px 50px rgb(0 0 0 / 35%);
          z-index: 95;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        .bns-movil-cabecera {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding-bottom: 12px;
          border-bottom: 1px solid var(--bns-border);
        }
        .bns-movil-cabecera strong { display: block; font-size: 14px; }
        .bns-movil-cabecera span { display: block; font-size: 12px; color: var(--bns-muted); }
        .bns-movil-bloque {
          display: flex;
          flex-direction: column;
          gap: 8px;
          padding-top: 10px;
          border-top: 1px solid var(--bns-border);
        }
        .bns-movil-cabecera + .bns-movil-bloque {
          padding-top: 0;
          border-top: 0;
        }
        .bns-movil-subtitulo {
          font-size: 11px;
          font-weight: 700;
          letter-spacing: 0.05em;
          text-transform: uppercase;
          color: var(--bns-muted);
        }
        .bns-movil-select {
          width: 100%;
          min-height: 42px;
          padding: 0 10px;
          border: 1px solid var(--bns-border);
          border-radius: 10px;
          background: var(--bns-bg);
          color: var(--bns-text);
          font-size: 13px;
        }
        .bns-movil-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
        }
        .bns-movil-chip {
          display: flex;
          align-items: center;
          gap: 8px;
          min-height: 42px;
          padding: 8px 10px;
          border: 1px solid var(--bns-border);
          border-radius: 10px;
          background: var(--bns-bg);
          font-size: 12px;
          font-weight: 600;
        }
        .bns-movil-chip-activo {
          border-color: var(--bns-accent);
          background: var(--bns-accent-soft);
          color: var(--bns-accent);
        }
        .bns-movil-accion,
        .bns-movil-salir {
          display: flex;
          align-items: center;
          gap: 9px;
          width: 100%;
          min-height: 42px;
          padding: 0 12px;
          border: 1px solid var(--bns-border);
          border-radius: 10px;
          background: var(--bns-bg);
          color: var(--bns-text);
          font-size: 13px;
          font-weight: 600;
          text-align: left;
        }
        .bns-movil-salir {
          border-color: var(--bns-danger-border);
          background: var(--bns-danger-bg);
          color: var(--bns-danger-text);
        }

        /* Sector único de mensajes del sistema, integrado y centrado en la cabecera */
        .bns-alerta-inline {
          position: absolute;
          left: 50%;
          top: 50%;
          transform: translate(-50%, -50%);
          z-index: 2;
          display: inline-flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          max-width: min(620px, calc(100% - 420px));
          padding: 5px 8px 5px 14px;
          border: 1px solid var(--bns-danger-border);
          border-radius: 11px;
          background: var(--bns-danger-bg);
          color: var(--bns-danger-text);
          font-size: 12px;
          line-height: 1.3;
          overflow: hidden;
        }
        .bns-alerta-inline[data-tipo="exito"] {
          border-color: #9ae6b4;
          background: #e6f9ee;
          color: #065f46;
        }
        .bns[data-tema="oscuro"] .bns-alerta-inline[data-tipo="exito"] {
          border-color: rgba(16, 185, 129, 0.48);
          background: #102a22;
          color: #a7f3d0;
        }
        .bns-alerta-inline[data-tipo="aviso"] {
          border-color: #f6d38b;
          background: #fef6e4;
          color: #92400e;
        }
        .bns[data-tema="oscuro"] .bns-alerta-inline[data-tipo="aviso"] {
          border-color: rgba(245, 158, 11, 0.5);
          background: #2e2310;
          color: #fde68a;
        }
        .bns-alerta-inline[data-tipo="info"] {
          border-color: #b7d7ec;
          background: #eaf4fb;
          color: #154d75;
        }
        .bns[data-tema="oscuro"] .bns-alerta-inline[data-tipo="info"] {
          border-color: rgba(96, 165, 250, 0.45);
          background: #132236;
          color: #bfdbfe;
        }
        .bns-alerta-inline-texto {
          overflow: hidden;
          text-overflow: ellipsis;
          white-space: nowrap;
          min-width: 0;
        }
        .bns-alerta-inline-acciones {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          flex-shrink: 0;
        }
        .bns-alerta-inline-btn {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          min-height: 28px;
          padding: 3px 10px;
          border: 1px solid var(--bns-accent);
          border-radius: 8px;
          background: var(--bns-accent);
          color: var(--bns-accent-text);
          font-size: 11.5px;
          font-weight: 700;
          white-space: nowrap;
        }
        .bns-alerta-inline-cerrar {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          flex-shrink: 0;
          width: 24px;
          height: 24px;
          border: 0;
          border-radius: 7px;
          background: transparent;
          color: currentColor;
          font-size: 16px;
          line-height: 1;
          opacity: 0.78;
          transition: opacity 0.15s, background-color 0.15s;
        }
        .bns-alerta-inline-cerrar:hover {
          opacity: 1;
          background: rgba(255, 255, 255, 0.1);
        }
        @media (max-width: 1023px) {
          .bns-fila {
            flex-wrap: wrap;
          }
          .bns-fila:has(.bns-pulso-centro)::after {
            content: "";
            order: 2;
            flex-basis: 100%;
            height: 0;
          }
          .bns-pulso-centro {
            position: static;
            transform: none;
            order: 3;
            margin: 2px auto 0;
            max-width: 100%;
          }
          .bns-alerta-inline {
            position: static;
            transform: none;
            order: 3;
            flex-basis: 100%;
            width: 100%;
            max-width: 100%;
            justify-content: space-between;
            margin: 2px 0 0;
          }
        }

        /* Modal selector de tema */
        .bns-tema-abierto { z-index: 200; }
        .bns-tema-fondo {
          position: fixed;
          inset: 0;
          z-index: 150;
          display: grid;
          place-items: center;
          padding: 20px;
          background: rgb(15 30 43 / 54%);
          backdrop-filter: blur(5px);
        }
        .bns-tema-modal {
          width: min(520px, 100%);
          max-height: calc(100dvh - 40px);
          overflow-y: auto;
          overscroll-behavior: contain;
          padding: 24px;
          border: 1px solid var(--bns-border);
          border-radius: 18px;
          background: var(--bns-surface);
          color: var(--bns-text);
          box-shadow: 0 28px 90px rgb(0 0 0 / 40%);
          outline: none;
        }
        .bns-tema-cabecera {
          display: flex;
          align-items: flex-start;
          justify-content: space-between;
          gap: 16px;
        }
        .bns-tema-etiqueta {
          color: var(--bns-accent);
          font-size: 10px;
          font-weight: 700;
          letter-spacing: 0.12em;
        }
        .bns-tema-cabecera h2 {
          margin: 6px 0 0;
          font-size: 20px;
          font-weight: 700;
        }
        .bns-tema-cabecera p {
          margin: 6px 0 0;
          color: var(--bns-muted);
          font-size: 13px;
        }
        .bns-tema-cerrar {
          display: grid;
          place-items: center;
          width: 34px;
          height: 34px;
          border: 1px solid var(--bns-border);
          border-radius: 9px;
          background: var(--bns-surface-alt);
          color: var(--bns-text);
          font-size: 20px;
        }
        .bns-tema-opciones {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 12px;
          margin-top: 20px;
        }
        .bns-tema-opcion {
          display: flex;
          flex-direction: column;
          gap: 10px;
          padding: 10px;
          border: 1px solid var(--bns-border);
          border-radius: 14px;
          background: var(--bns-bg);
          color: var(--bns-text);
          text-align: left;
        }
        .bns-tema-opcion[aria-pressed="true"] {
          border-color: var(--bns-accent);
          box-shadow: 0 0 0 2px var(--bns-accent-soft);
        }
        .bns-tema-vista {
          display: flex;
          height: 80px;
          flex-direction: column;
          gap: 6px;
          padding: 8px;
          border: 1px solid var(--bns-border);
          border-radius: 9px;
        }
        .bns-tema-vista-clara { background: #f2f7fb; border-color: #d3dee8; }
        .bns-tema-vista-oscura { background: #101114; border-color: #303238; }
        .bns-tema-vista-barra { height: 8px; border-radius: 4px; background: #ffffff; }
        .bns-tema-vista-oscura .bns-tema-vista-barra { background: #27272a; }
        .bns-tema-vista-panel {
          display: grid;
          flex: 1;
          grid-template-columns: repeat(3, minmax(0, 1fr));
          gap: 5px;
        }
        .bns-tema-vista-panel i {
          border: 1px solid #dce6ef;
          border-radius: 5px;
          background: #ffffff;
        }
        .bns-tema-vista-oscura .bns-tema-vista-panel i {
          border-color: #3f3f46;
          background: #202228;
        }
        .bns-tema-opcion-titulo {
          display: flex;
          align-items: center;
          gap: 8px;
          font-size: 14px;
          font-weight: 600;
        }
        .bns-tema-opcion-descripcion {
          color: var(--bns-muted);
          font-size: 11px;
        }
        .bns-tema-pie {
          display: flex;
          justify-content: flex-end;
          gap: 10px;
          margin-top: 20px;
          padding-top: 16px;
          border-top: 1px solid var(--bns-border);
        }
        .bns-tema-pie button {
          min-height: 40px;
          padding: 0 16px;
          border-radius: 10px;
          font-size: 13px;
          font-weight: 600;
        }
        .bns-tema-secundario {
          border: 1px solid var(--bns-border);
          background: var(--bns-surface);
          color: var(--bns-text);
        }
        .bns-tema-principal {
          border: 1px solid var(--bns-accent);
          background: var(--bns-accent);
          color: var(--bns-accent-text);
        }
        .bns-girando { animation: bns-girar 1s linear infinite; }
        @keyframes bns-girar { to { transform: rotate(360deg); } }
        @media (prefers-reduced-motion: reduce) {
          .bns *, .bns-girando {
            animation: none !important;
            transition: none !important;
          }
        }
        @media print { .bns { display: none !important; } }
      `}</style>
    </header>
  );
}