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
  "/tv",
];

export function ProtectorRuta({
  rolesPermitidos,
  children,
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

  if (esModoGobiernoDuenio && rolOperativo) {
    return <PanelGobiernoRol rol={rolOperativo} />;
  }

  if (esModoAuditoriaSupervision && rolOperativo) {
    return <AuditoriaTiempoRealRol rol={rolOperativo} />;
  }

  if (
    requiereEventoActivo &&
    !permitirEventoFinalizado &&
    (!eventoActual || eventoActual.estado === "Finalizado")
  ) {
    return (
      <div className="pr-bloqueo">
        <h2>Puesto de trabajo no habilitado</h2>
        <p>
          {eventoActual
            ? "El evento seleccionado ya fue cerrado. Selecciona o crea un evento vigente para operar este módulo."
            : "Debe existir un evento activo antes de habilitar los puestos de trabajo."}
        </p>
        {esAdministrador && (
          <div className="pr-bloqueo-acciones">
            <Link
              href="/configuracion"
              className="pr-bloqueo-enlace"
              onClick={() => cambiarModoAdministrador("supervision")}
            >
              Ir a Eventos y tarifas
            </Link>
            <Link
              href="/panel"
              className="pr-bloqueo-enlace-sec"
              onClick={() => cambiarModoAdministrador("supervision")}
            >
              Volver al panel
            </Link>
          </div>
        )}
        <style>{`
          .pr-bloqueo {
            padding: 24px;
            border: 1px solid #854d0e;
            border-radius: 16px;
            background: #271b08;
            color: #fef3c7;
          }
          body[data-tema="claro"] .pr-bloqueo {
            border-color: #f0cf8b;
            background: #fffbeb;
            color: #78350f;
          }
          .pr-bloqueo h2 { margin: 0; font-size: 16px; font-weight: 700; }
          .pr-bloqueo p { margin: 8px 0 0; font-size: 13px; opacity: 0.92; }
          .pr-bloqueo-acciones {
            display: flex;
            flex-wrap: wrap;
            gap: 8px;
            margin-top: 16px;
          }
          .pr-bloqueo-enlace,
          .pr-bloqueo-enlace-sec {
            display: inline-flex;
            align-items: center;
            min-height: 38px;
            padding: 0 14px;
            border-radius: 10px;
            font-size: 13px;
            font-weight: 600;
            text-decoration: none;
          }
          .pr-bloqueo-enlace {
            background: #d2b47c;
            color: #111317;
          }
          body[data-tema="claro"] .pr-bloqueo-enlace {
            background: #1b5a87;
            color: #ffffff;
          }
          .pr-bloqueo-enlace-sec {
            border: 1px solid currentColor;
            color: inherit;
          }
        `}</style>
      </div>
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
