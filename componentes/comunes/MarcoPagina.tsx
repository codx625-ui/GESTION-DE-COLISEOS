"use client";

import { ReactNode, useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";
import { useModoAdministrador } from "@/contexto/ModoAdministradorContexto";
import {
  esRutaExcluidaDeModo,
  esRutaPermitidaEnModo,
  leerUltimaRutaDeRol,
  resolverRutaDestinoPorModo,
} from "@/servicios/navegacionModos";
import { esRolDirectivo } from "@/types/gallera";

export function MarcoPagina({ children }: { children: ReactNode }) {
  const rutaActual = usePathname();
  const router = useRouter();
  const { sesion, estaListo } = useAutenticacion();
  const { modoAdministrador, modoListo } = useModoAdministrador();

  const esPantallaTv =
    rutaActual === "/pantalla-tv" ||
    Boolean(rutaActual?.startsWith("/pantalla-tv/"));
  const esPortadaPublica = rutaActual === "/";
  const esPaginaUsuarioComun =
    rutaActual === "/usuario-comun" ||
    Boolean(rutaActual?.startsWith("/usuario-comun/"));
  const esPantallaLimpiarBd =
    rutaActual === "/limpiar-bd" ||
    Boolean(rutaActual?.startsWith("/limpiar-bd/"));
  const esDirectivo = Boolean(estaListo && sesion && esRolDirectivo(sesion.rol));
  const esDuenio = sesion?.rol === "Duenio";
  const rutaExcluida = esRutaExcluidaDeModo(rutaActual);

  const rutaCompatible =
    !esDirectivo ||
    rutaExcluida ||
    (modoListo &&
      esRutaPermitidaEnModo(rutaActual, modoAdministrador, esDuenio));

  useEffect(() => {
    if (!esDirectivo || !modoListo || rutaExcluida) return;

    if (!esRutaPermitidaEnModo(rutaActual, modoAdministrador, esDuenio)) {
      const ultimaRuta = leerUltimaRutaDeRol(modoAdministrador);
      const rutaDestino = resolverRutaDestinoPorModo(
        rutaActual,
        modoAdministrador,
        esDuenio,
        ultimaRuta
      );
      if (rutaDestino && rutaDestino !== rutaActual) {
        router.replace(rutaDestino);
      }
    }
  }, [
    esDirectivo,
    modoListo,
    rutaExcluida,
    rutaActual,
    modoAdministrador,
    esDuenio,
    router,
  ]);

  if (
    esPantallaTv ||
    esPortadaPublica ||
    esPantallaLimpiarBd ||
    esPaginaUsuarioComun
  ) {
    return <>{children}</>;
  }

  const esperandoSincronizacionModo =
    esDirectivo && !rutaExcluida && (!modoListo || !rutaCompatible);

  return (
    <div className="marco-pagina">
      {esperandoSincronizacionModo ? (
        <EsqueletoCarga
          variante="tablero"
          mensaje="Cambiando al puesto de trabajo..."
        />
      ) : (
        children
      )}
    </div>
  );
}
