"use client";

import React, {
  memo,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useTransition,
} from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEvento } from "@/contexto/EventoContexto";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";
import {
  useModoAdministrador,
  type ModoAdministrador,
} from "@/contexto/ModoAdministradorContexto";
import {
  coincideConRutas,
  esRutaExcluidaDeModo,
  leerUltimaRutaDeRol,
  obtenerEnlacesBarraPorModo,
  resolverRutaDestinoPorModo,
} from "@/servicios/navegacionModos";
import { esRolDirectivo } from "@/types/gallera";
import { IconoTv } from "@/componentes/comunes/Iconos";

const ESTILOS_BARRA = `
  .bra-franja {
    position: relative;
    z-index: 40;
    flex-shrink: 0;
    width: 100%;
    min-width: 0;
    margin: 0;
    padding: 0;
  }

  .bra-contenedor {
    box-sizing: border-box;
    width: 100%;
    max-width: var(--marco-ancho-maximo, 1380px);
    margin: 0 auto;
    padding-inline-start: max(clamp(12px, 2vw, 24px), env(safe-area-inset-left, 0px));
    padding-inline-end: max(clamp(12px, 2vw, 24px), env(safe-area-inset-right, 0px));
  }

  .bra-barra {
    --bra-surface: #ffffff;
    --bra-btn-bg: #ffffff;
    --bra-btn-hover: #f3f6fa;
    --bra-ghost-hover: rgba(15, 23, 42, 0.055);
    --bra-border: #e2e8f0;
    --bra-border-strong: #cbd5e1;
    --bra-border-hover: #94a3b8;
    --bra-text: #0f172a;
    --bra-muted: #475569;
    --bra-icon-muted: #64748b;

    --bra-sup: #10b981;
    --bra-sup-text: #ffffff;
    --bra-sup-ring: rgba(16, 185, 129, 0.6);
    --bra-sup-soft: rgba(16, 185, 129, 0.1);

    --bra-editor: #f1b241;
    --bra-editor-text: #111318;
    --bra-editor-ring: rgba(241, 178, 65, 0.85);
    --bra-editor-soft: rgba(241, 178, 65, 0.14);

    --bra-gov: #ea580c;
    --bra-gov-text: #ffffff;
    --bra-gov-ring: rgba(234, 88, 12, 0.7);
    --bra-gov-soft: rgba(234, 88, 12, 0.12);

    --bra-active-bg: var(--bra-sup);
    --bra-active-text: var(--bra-sup-text);
    --bra-active-ring: var(--bra-sup-ring);
    --bra-dot: var(--bra-sup);

    position: relative;
    z-index: 40;
    flex-shrink: 0;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14px;
    height: 54px;
    padding: 0 2px;
    margin: 0;
    border-bottom: 1px solid var(--bra-border);
    color: var(--bra-text);
    width: 100%;
    min-width: 0;
  }

  body[data-tema="oscuro"] .bra-barra {
    --bra-surface: #13161d;
    --bra-btn-bg: #13161d;
    --bra-btn-hover: #1a1f29;
    --bra-ghost-hover: rgba(255, 255, 255, 0.06);
    --bra-border: #1e232d;
    --bra-border-strong: #2c3340;
    --bra-border-hover: #424c5e;
    --bra-text: #f3f4f6;
    --bra-muted: #b5bcc9;
    --bra-icon-muted: #8a93a4;

    --bra-sup: #10b981;
    --bra-sup-text: #091310;
    --bra-sup-ring: rgba(16, 185, 129, 0.75);
    --bra-sup-soft: rgba(16, 185, 129, 0.12);

    --bra-editor: #f1b241;
    --bra-editor-text: #12141a;
    --bra-editor-ring: rgba(241, 178, 65, 0.8);
    --bra-editor-soft: rgba(241, 178, 65, 0.12);

    --bra-gov: #f97316;
    --bra-gov-text: #12141a;
    --bra-gov-ring: rgba(249, 115, 22, 0.78);
    --bra-gov-soft: rgba(249, 115, 22, 0.14);
  }

  .bra-barra-editor {
    --bra-active-bg: var(--bra-editor);
    --bra-active-text: var(--bra-editor-text);
    --bra-active-ring: var(--bra-editor-ring);
    --bra-dot: var(--bra-editor);
  }

  .bra-barra-gobierno {
    --bra-active-bg: var(--bra-gov);
    --bra-active-text: var(--bra-gov-text);
    --bra-active-ring: var(--bra-gov-ring);
    --bra-dot: var(--bra-gov);
  }

  .bra-barra *,
  .bra-barra *::before,
  .bra-barra *::after {
    box-sizing: border-box;
  }

  .bra-barra a {
    text-decoration: none;
  }

  .bra-roles {
    display: flex;
    align-items: center;
    flex-wrap: nowrap;
    gap: 6px;
    flex: 1 1 auto;
    min-width: 0;
    padding: 4px;
    margin: -4px;
    overflow-x: auto;
    overflow-y: hidden;
    scrollbar-width: none;
    -ms-overflow-style: none;
  }

  .bra-roles::-webkit-scrollbar {
    display: none;
  }

  .bra-btn-rol {
    display: inline-flex;
    align-items: center;
    gap: 7px;
    height: 34px;
    padding: 0 12px;
    border-radius: 8px;
    background: transparent;
    color: var(--bra-muted);
    font-size: 13px;
    font-weight: 600;
    line-height: 1;
    white-space: nowrap;
    flex-shrink: 0;
    user-select: none;
    -webkit-tap-highlight-color: transparent;
  }

  .bra-btn-rol .bra-icono {
    color: var(--bra-icon-muted);
  }

  .bra-btn-rol:hover {
    background: var(--bra-ghost-hover);
    color: var(--bra-text);
  }

  .bra-btn-rol:hover .bra-icono {
    color: var(--bra-text);
  }

  .bra-btn-rol.bra-btn-rol-activo,
  .bra-btn-rol.bra-btn-rol-activo:hover {
    background: var(--bra-active-bg);
    color: var(--bra-active-text);
    outline: 1.5px solid var(--bra-active-ring);
    outline-offset: 2px;
  }

  .bra-btn-rol.bra-btn-rol-activo .bra-icono,
  .bra-btn-rol.bra-btn-rol-activo:hover .bra-icono {
    color: var(--bra-active-text);
  }

  .bra-icono {
    width: 15px;
    height: 15px;
    flex-shrink: 0;
  }

  .bra-flecha-ext {
    font-size: 11px;
    opacity: 0.72;
    margin-left: -2px;
  }

  .bra-modo {
    position: relative;
    flex-shrink: 0;
  }

  .bra-btn-modo {
    display: inline-flex;
    align-items: center;
    gap: 8px;
    height: 36px;
    padding: 0 14px;
    border: 1px solid var(--bra-border-strong);
    border-radius: 10px;
    background: var(--bra-btn-bg);
    color: var(--bra-text);
    font-size: 13px;
    font-weight: 600;
    line-height: 1;
    cursor: pointer;
    white-space: nowrap;
    user-select: none;
  }

  .bra-btn-modo:hover {
    background: var(--bra-btn-hover);
    border-color: var(--bra-border-hover);
  }

  .bra-modo-punto {
    width: 7px;
    height: 7px;
    border-radius: 999px;
    background: var(--bra-dot);
    flex-shrink: 0;
  }

  .bra-chevron {
    font-size: 10px;
    color: var(--bra-icon-muted);
    margin-left: 2px;
  }

  .bra-menu {
    position: absolute;
    right: 0;
    top: calc(100% + 8px);
    z-index: 75;
    width: 280px;
    padding: 6px;
    border: 1px solid var(--bra-border-strong);
    border-radius: 12px;
    background: var(--bra-surface);
    box-shadow: 0 14px 36px rgba(0, 0, 0, 0.36);
    display: flex;
    flex-direction: column;
    gap: 4px;
  }

  .bra-opcion {
    display: flex;
    flex-direction: column;
    gap: 3px;
    width: 100%;
    padding: 9px 11px;
    border: 1px solid transparent;
    border-radius: 9px;
    background: transparent;
    color: var(--bra-text);
    text-align: left;
    cursor: pointer;
  }

  .bra-opcion:hover {
    background: var(--bra-ghost-hover);
  }

  .bra-opcion-activa {
    border-color: var(--bra-sup);
    background: var(--bra-sup-soft);
  }

  .bra-opcion-editor .bra-opcion-cab span {
    color: var(--bra-editor);
  }

  .bra-opcion-editor-activa {
    border-color: var(--bra-editor);
    background: var(--bra-editor-soft);
  }

  .bra-opcion-gobierno .bra-opcion-cab span {
    color: var(--bra-gov);
  }

  .bra-opcion-gobierno-activa {
    border-color: var(--bra-gov);
    background: var(--bra-gov-soft);
  }

  .bra-opcion-cab {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 8px;
  }

  .bra-opcion-cab strong {
    font-size: 12.5px;
    font-weight: 700;
  }

  .bra-opcion-cab span {
    font-size: 10px;
    font-weight: 700;
    color: var(--bra-sup);
  }

  .bra-opcion small {
    font-size: 11px;
    line-height: 1.35;
    color: var(--bra-muted);
  }

  @media (max-width: 767px) {
    .bra-barra {
      height: 50px;
      min-height: 50px;
      gap: 8px;
      padding: 0 2px;
    }
    .bra-btn-rol {
      height: 32px;
      padding: 0 10px;
      font-size: 12.5px;
    }
    .bra-btn-modo {
      height: 32px;
      padding: 0 10px;
      font-size: 12.5px;
    }
  }

  @media print {
    .bra-franja,
    .bra-barra {
      display: none !important;
    }
  }
`;

export const BarraRolesAdministrador = memo(function BarraRolesAdministrador() {
  const rutaActual = usePathname();
  const router = useRouter();
  const { eventoActual } = useEvento();
  const { sesion, estaListo } = useAutenticacion();
  const {
    modoAdministrador,
    cambiarModoAdministrador,
    esModoEditor,
    esModoGobierno,
  } = useModoAdministrador();

  const [menuModoAbierto, setMenuModoAbierto] = useState(false);
  const [rutaOptimista, setRutaOptimista] = useState<string | null>(null);
  const [, iniciarTransicion] = useTransition();
  const menuRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    setRutaOptimista(null);
  }, [rutaActual]);

  useEffect(() => {
    if (!menuModoAbierto) return;
    const manejarTecla = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuModoAbierto(false);
    };
    const manejarClicFuera = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !menuRef.current?.contains(event.target)
      ) {
        setMenuModoAbierto(false);
      }
    };
    document.addEventListener("keydown", manejarTecla);
    document.addEventListener("pointerdown", manejarClicFuera);
    return () => {
      document.removeEventListener("keydown", manejarTecla);
      document.removeEventListener("pointerdown", manejarClicFuera);
    };
  }, [menuModoAbierto]);

  const esDuenio = sesion?.rol === "Duenio";

  const enlacesVisibles = useMemo(
    () => obtenerEnlacesBarraPorModo(modoAdministrador, esDuenio),
    [modoAdministrador, esDuenio]
  );

  const seleccionarModo = useCallback(
    (nuevoModo: ModoAdministrador) => {
      setMenuModoAbierto(false);
      if (nuevoModo === modoAdministrador) return;

      const modoEfectivo: ModoAdministrador =
        nuevoModo === "gobierno" && !esDuenio ? "supervision" : nuevoModo;
      const ultimaRuta = leerUltimaRutaDeRol(modoEfectivo);
      const rutaDestino = resolverRutaDestinoPorModo(
        rutaActual,
        modoEfectivo,
        esDuenio,
        ultimaRuta
      );

      cambiarModoAdministrador(nuevoModo);

      if (rutaDestino && rutaDestino !== rutaActual) {
        setRutaOptimista(rutaDestino);
        iniciarTransicion(() => {
          router.replace(rutaDestino);
        });
      }
    },
    [
      cambiarModoAdministrador,
      esDuenio,
      modoAdministrador,
      router,
      rutaActual,
    ]
  );

  if (
    !estaListo ||
    !sesion ||
    !esRolDirectivo(sesion.rol) ||
    esRutaExcluidaDeModo(rutaActual)
  ) {
    return null;
  }

  const rutaVisual = rutaOptimista ?? rutaActual;

  const etiquetaModoActual = esModoGobierno
    ? "Modo gobierno"
    : esModoEditor
      ? "Modo editor"
      : "Supervisión";

  const etiquetaNavegacion = esModoGobierno
    ? "Roles subordinados en modo gobierno"
    : esModoEditor
      ? "Roles operativos en modo editor"
      : "Navegación de auditoría general y por rol";

  const claseModoBarra = esModoGobierno
    ? "bra-barra-gobierno"
    : esModoEditor
      ? "bra-barra-editor"
      : "bra-barra-supervision";

  const hrefTv = eventoActual?.codigoPublico
    ? `/pantalla-tv/${eventoActual.codigoPublico}`
    : "/pantalla-tv";

  return (
    <div className="bra-franja print:hidden">
      <style>{ESTILOS_BARRA}</style>
      <div className="bra-contenedor">
        <div className={`bra-barra ${claseModoBarra}`}>
          <nav className="bra-roles" aria-label={etiquetaNavegacion}>
            {enlacesVisibles.map(({ ruta, coincidencias, etiqueta, Icono }) => {
              const activo = coincideConRutas(rutaVisual, coincidencias);
              return (
                <Link
                  key={ruta}
                  href={ruta}
                  prefetch={true}
                  aria-current={activo ? "page" : undefined}
                  className={`bra-btn-rol ${activo ? "bra-btn-rol-activo" : ""}`}
                  onClick={(event) => {
                    if (
                      activo ||
                      event.metaKey ||
                      event.ctrlKey ||
                      event.shiftKey ||
                      event.altKey ||
                      event.button !== 0
                    ) {
                      return;
                    }
                    setMenuModoAbierto(false);
                    setRutaOptimista(ruta);
                  }}
                >
                  <Icono className="bra-icono" />
                  <span>{etiqueta}</span>
                </Link>
              );
            })}

            <Link
              href={hrefTv}
              prefetch={false}
              target="_blank"
              rel="noopener noreferrer"
              className="bra-btn-rol bra-btn-rol-tv"
              aria-label="Abrir Pantalla TV en una nueva pestaña"
              title="Abrir pantalla pública del evento"
            >
              <IconoTv className="bra-icono" />
              <span>Pantalla TV</span>
              <span className="bra-flecha-ext" aria-hidden="true">
                ↗
              </span>
            </Link>
          </nav>

          <div className="bra-modo" ref={menuRef}>
            <button
              type="button"
              className="bra-btn-modo"
              aria-haspopup="menu"
              aria-expanded={menuModoAbierto}
              onClick={() => setMenuModoAbierto((prev) => !prev)}
            >
              <span className="bra-modo-punto" aria-hidden="true" />
              <span>{etiquetaModoActual}</span>
              <span className="bra-chevron" aria-hidden="true">
                ▾
              </span>
            </button>

            {menuModoAbierto && (
              <div
                className="bra-menu"
                role="menu"
                aria-label="Seleccionar modo operativo"
              >
                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={modoAdministrador === "supervision"}
                  className={`bra-opcion ${
                    modoAdministrador === "supervision"
                      ? "bra-opcion-activa"
                      : ""
                  }`}
                  onClick={() => seleccionarModo("supervision")}
                >
                  <div className="bra-opcion-cab">
                    <strong>Supervisión</strong>
                    <span>Por defecto</span>
                  </div>
                  <small>
                    Auditoría y reportes en tiempo real de solo lectura por cada
                    rol.
                  </small>
                </button>

                <button
                  type="button"
                  role="menuitemradio"
                  aria-checked={modoAdministrador === "editor"}
                  className={`bra-opcion bra-opcion-editor ${
                    modoAdministrador === "editor"
                      ? "bra-opcion-editor-activa"
                      : ""
                  }`}
                  onClick={() => seleccionarModo("editor")}
                >
                  <div className="bra-opcion-cab">
                    <strong>Modo editor</strong>
                    <span>Rol activo</span>
                  </div>
                  <small>
                    {esDuenio
                      ? "Opera directamente dentro del rol con huella hecha por el Dueño."
                      : "Opera directamente dentro del rol con huella hecha por el Admin."}
                  </small>
                </button>

                {esDuenio && (
                  <button
                    type="button"
                    role="menuitemradio"
                    aria-checked={modoAdministrador === "gobierno"}
                    className={`bra-opcion bra-opcion-gobierno ${
                      modoAdministrador === "gobierno"
                        ? "bra-opcion-gobierno-activa"
                        : ""
                    }`}
                    onClick={() => seleccionarModo("gobierno")}
                  >
                    <div className="bra-opcion-cab">
                      <strong>Modo gobierno</strong>
                      <span>Solo Dueño</span>
                    </div>
                    <small>
                      Congela puestos en vivo, revoca accesos al instante y
                      blinda el evento con motivo obligatorio.
                    </small>
                  </button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
});
