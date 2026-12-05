"use client";

import React, { useEffect } from "react";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { RolUsuario, esRolDirectivo } from "@/types/gallera";
import { useEvento } from "@/contexto/EventoContexto";
import {
  useAutenticacion,
  obtenerRutaPorRol,
} from "@/contexto/AutenticacionContexto";
import { useModoAdministrador } from "@/contexto/ModoAdministradorContexto";
import {
  AuditoriaTiempoRealRol,
  type RolAuditoriaOperativa,
} from "@/componentes/supervision/AuditoriaTiempoRealRol";
import { PanelGobiernoRol } from "@/componentes/supervision/PanelGobiernoRol";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";

interface ProtectorRutaPropiedades {
  rolesPermitidos: RolUsuario[];
  children: React.ReactNode;
  tituloModulo?: string;
  permitirOperacionAdministrador?: boolean;
  soloLecturaAdministrador?: boolean;
  requiereEventoActivo?: boolean;
  permitirEventoFinalizado?: boolean;
}

const ROLES_AUDITORIA_OPERATIVA = new Set<RolUsuario>([
  "Taquilla",
  "MesaInscripcionBalanza",
  "OperadorEmparejamientosPactos",
  "JuezPelea",
  "OperadorApuestas",
  "Tesorero",
]);

const RUTAS_SOLO_LECTURA_PUBLICA = [
  "/ranking",
  "/campeones",
  "/presentacion",
  "/pantalla-tv",
];

export function ProtectorRuta({
  rolesPermitidos,
  children,
  tituloModulo,
  permitirOperacionAdministrador = false,
  soloLecturaAdministrador = false,
  requiereEventoActivo = false,
  permitirEventoFinalizado = false,
}: ProtectorRutaPropiedades) {
  const { sesion, estaListo, cargando, tienePermiso } = useAutenticacion();
  const { eventoActual, cargando: cargandoEvento } = useEvento();
  const { modoAdministrador, cambiarModoAdministrador } = useModoAdministrador();
  const router = useRouter();
  const rutaActual = usePathname();

  const autorizado = sesion !== null && tienePermiso(rolesPermitidos);
  const esAdministrador = esRolDirectivo(sesion?.rol);

  const rolOperativo = rolesPermitidos.find((rol) =>
    ROLES_AUDITORIA_OPERATIVA.has(rol)
  ) as RolAuditoriaOperativa | undefined;

  const esRutaSoloVisualizacion = RUTAS_SOLO_LECTURA_PUBLICA.some(
    (ruta) => rutaActual === ruta || rutaActual.startsWith(`${ruta}/`)
  );

  const esDuenio = sesion?.rol === "Duenio";
  const esModoAuditoriaSupervision =
    esAdministrador &&
    !permitirOperacionAdministrador &&
    !soloLecturaAdministrador &&
    Boolean(rolOperativo) &&
    !esRutaSoloVisualizacion &&
    modoAdministrador === "supervision";

  const esModoGobiernoDuenio =
    esDuenio &&
    !permitirOperacionAdministrador &&
    !soloLecturaAdministrador &&
    Boolean(rolOperativo) &&
    !esRutaSoloVisualizacion &&
    modoAdministrador === "gobierno";

  useEffect(() => {
    if (!estaListo || cargando) return;

    if (!sesion) {
      router.replace("/login");
    } else if (!autorizado) {
      router.replace(obtenerRutaPorRol(sesion.rol));
    }
  }, [estaListo, cargando, sesion, autorizado, router]);

  if (!estaListo || cargando) {
    return (
      <EsqueletoCarga
        variante="tablero"
        mensaje="Verificando credenciales de acceso..."
      />
    );
  }

  if (!sesion || !autorizado) return null;

  if (requiereEventoActivo && cargandoEvento) {
    return (
      <EsqueletoCarga
        variante="operativo"
        mensaje="Verificando el evento asignado..."
      />
    );
  }

  const bloquearPorEvento =
    requiereEventoActivo &&
    (!eventoActual ||
      (!permitirEventoFinalizado && eventoActual.estado === "Finalizado"));

  if (esModoGobiernoDuenio && rolOperativo && !bloquearPorEvento) {
    return <PanelGobiernoRol rol={rolOperativo} />;
  }

  if (esModoAuditoriaSupervision && rolOperativo && !bloquearPorEvento) {
    return <AuditoriaTiempoRealRol rol={rolOperativo} />;
  }

  if (bloquearPorEvento) {
    const etiquetaEstado = eventoActual ? "Evento finalizado" : "Sin evento activo";
    const textoKicker = tituloModulo
      ? `${tituloModulo} · ${etiquetaEstado}`
      : etiquetaEstado;

    return (
      <section className="pr-poster" aria-live="polite">
        <div className="pr-poster-contenido">
          <div className="pr-poster-kicker">
            <span className="pr-poster-linea" aria-hidden="true" />
            <span className="pr-poster-kicker-texto" title={textoKicker}>
              {textoKicker}
            </span>
            <span className="pr-poster-linea" aria-hidden="true" />
          </div>

          <h2 className="pr-poster-titulo">
            Puesto de trabajo{" "}
            <span className="pr-poster-acento">no habilitado</span>
          </h2>

          <div className="pr-poster-ornamento" aria-hidden="true">
            <span className="pr-poster-ornamento-trazo" />
            <span className="pr-poster-ornamento-rombo" />
            <span className="pr-poster-ornamento-trazo" />
          </div>

          <p className="pr-poster-descripcion">
            {eventoActual
              ? "El evento seleccionado ya fue cerrado. Selecciona o crea un evento vigente para operar este módulo."
              : "Debe existir un evento activo antes de habilitar los puestos de trabajo."}
          </p>

          {esAdministrador && (
            <div className="pr-poster-acciones">
              <Link
                href="/panel"
                className="pr-poster-btn pr-poster-btn-secundario"
                onClick={() => cambiarModoAdministrador("supervision")}
              >
                Volver al panel
              </Link>
            </div>
          )}
        </div>

        <style>{`
          .pr-poster {
            container-type: inline-size;
            container-name: pr-poster;
            box-sizing: border-box;
            width: 100%;
            max-width: 100%;
            min-height: 0;
            display: flex;
            align-items: center;
            justify-content: center;
            padding: clamp(20px, 5vh, 48px) 16px;
            background: transparent;
            overflow-wrap: anywhere;
          }

          .pr-poster *,
          .pr-poster *::before,
          .pr-poster *::after {
            box-sizing: border-box;
          }

          .pr-poster-contenido {
            width: 100%;
            max-width: 520px;
            min-width: 0;
            display: flex;
            flex-direction: column;
            align-items: center;
            text-align: center;
          }

          /* ---------- Kicker ---------- */
          .pr-poster-kicker {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 10px;
            max-width: 100%;
            min-width: 0;
            margin-bottom: clamp(10px, 2.4cqi, 16px);
            font-size: clamp(0.625rem, 0.58rem + 0.35cqi, 0.72rem);
            font-weight: 700;
            letter-spacing: 0.16em;
            text-transform: uppercase;
            color: #d2b47c;
          }

          body[data-tema="claro"] .pr-poster-kicker {
            color: #b4690e;
          }

          .pr-poster-kicker-texto {
            min-width: 0;
            overflow: hidden;
            white-space: nowrap;
            text-overflow: ellipsis;
          }

          .pr-poster-linea {
            flex: 0 0 clamp(12px, 4cqi, 28px);
            height: 1px;
            background: currentColor;
            opacity: 0.45;
          }

          /* ---------- Título ---------- */
          .pr-poster-titulo {
            margin: 0;
            max-width: 100%;
            font-size: clamp(1.3rem, 0.95rem + 3cqi, 2rem);
            font-weight: 700;
            line-height: 1.18;
            letter-spacing: -0.02em;
            color: #f8fafc;
            text-wrap: balance;
          }

          body[data-tema="claro"] .pr-poster-titulo {
            color: #0f172a;
          }

          .pr-poster-acento {
            color: #d2b47c;
            font-weight: 400;
          }

          body[data-tema="claro"] .pr-poster-acento {
            color: #c27803;
          }

          /* ---------- Ornamento ---------- */
          .pr-poster-ornamento {
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            width: 100%;
            max-width: 110px;
            margin: clamp(12px, 3cqi, 18px) 0;
            color: #d2b47c;
          }

          body[data-tema="claro"] .pr-poster-ornamento {
            color: #d9971f;
          }

          .pr-poster-ornamento-trazo {
            flex: 1;
            height: 1px;
            background: linear-gradient(90deg, transparent, currentColor, transparent);
            opacity: 0.55;
          }

          .pr-poster-ornamento-rombo {
            flex: 0 0 auto;
            width: 5px;
            height: 5px;
            transform: rotate(45deg);
            background: currentColor;
            opacity: 0.85;
          }

          /* ---------- Descripción ---------- */
          .pr-poster-descripcion {
            margin: 0;
            max-width: 46ch;
            font-size: clamp(0.85rem, 0.8rem + 0.3cqi, 0.95rem);
            line-height: 1.55;
            color: rgba(241, 245, 249, 0.72);
            text-wrap: pretty;
          }

          body[data-tema="claro"] .pr-poster-descripcion {
            color: #475569;
          }

          /* ---------- Acciones ---------- */
          .pr-poster-acciones {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: center;
            gap: 10px 12px;
            width: 100%;
            margin-top: clamp(16px, 4cqi, 24px);
          }

          .pr-poster-btn {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
            min-height: 40px;
            max-width: 100%;
            padding: 0 18px;
            border-radius: 999px;
            font-size: 0.85rem;
            font-weight: 600;
            line-height: 1.2;
            text-decoration: none;
            white-space: nowrap;
            transition: transform 160ms ease, opacity 160ms ease,
              background-color 160ms ease, color 160ms ease,
              border-color 160ms ease;
          }

          .pr-poster-btn:focus-visible {
            outline: 2px solid #d2b47c;
            outline-offset: 3px;
          }

          body[data-tema="claro"] .pr-poster-btn:focus-visible {
            outline-color: #1b5a87;
          }

          .pr-poster-btn-secundario {
            color: rgba(241, 245, 249, 0.85);
            border: 1px solid rgba(210, 180, 124, 0.38);
            background: transparent;
          }

          .pr-poster-btn-secundario:hover {
            border-color: #d2b47c;
            color: #ffffff;
          }

          body[data-tema="claro"] .pr-poster-btn-secundario {
            color: #334155;
            border-color: #cbd5e1;
          }

          body[data-tema="claro"] .pr-poster-btn-secundario:hover {
            border-color: #1b5a87;
            color: #1b5a87;
          }

          /* ---------- Contenedor angosto (móvil / sidebar abierto) ---------- */
          @container pr-poster (max-width: 400px) {
            .pr-poster-linea {
              display: none;
            }

            .pr-poster-kicker {
              letter-spacing: 0.12em;
            }

            .pr-poster-acciones {
              flex-direction: column;
              align-items: stretch;
              gap: 8px;
            }

            .pr-poster-btn {
              width: 100%;
            }
          }

          /* ---------- Poca altura (landscape móvil, ventanas bajas) ---------- */
          @media (max-height: 540px) {
            .pr-poster {
              padding-block: 12px;
            }

            .pr-poster-kicker {
              margin-bottom: 8px;
            }

            .pr-poster-titulo {
              font-size: clamp(1.15rem, 0.9rem + 2cqi, 1.5rem);
            }

            .pr-poster-ornamento {
              display: none;
            }

            .pr-poster-descripcion {
              margin-top: 8px;
              line-height: 1.45;
            }

            .pr-poster-acciones {
              flex-direction: row;
              align-items: center;
              margin-top: 12px;
            }

            .pr-poster-btn {
              width: auto;
              min-height: 36px;
            }
          }

          @media (prefers-reduced-motion: reduce) {
            .pr-poster-btn {
              transition: none;
            }
          }
        `}</style>
      </section>
    );
  }

  if (!esAdministrador) {
    return sesion.rol === "OperadorEmparejamientosPactos" ? (
      <div className="pantalla-operador">{children}</div>
    ) : (
      <>{children}</>
    );
  }

  return (
    <div className="pr-admin-envoltura">
      {children}
      <style>{`
        .pr-admin-envoltura {
          display: flex;
          flex-direction: column;
          min-height: 0;
          width: 100%;
        }
      `}</style>
    </div>
  );
}
