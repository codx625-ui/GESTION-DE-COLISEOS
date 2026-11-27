"use client";

import React, { useState } from "react";
import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { ModalBlanqueoEmpresa } from "@/componentes/depuracion/ModalBlanqueoEmpresa";
import { useEvento } from "@/contexto/EventoContexto";
import type { ActaDepuracionDatos } from "@/types/gallera";

const ModalHojaReporteDepuracion = dynamic(
  () =>
    import("@/componentes/depuracion/ModalHojaReporteDepuracion").then(
      (mod) => mod.ModalHojaReporteDepuracion
    ),
  { ssr: false }
);

export default function PaginaLimpiarBaseDatos() {
  const router = useRouter();
  const { recargarEventos } = useEvento();
  const [aviso, setAviso] = useState<string | null>(null);
  const [actaReporteVisible, setActaReporteVisible] =
    useState<ActaDepuracionDatos | null>(null);

  return (
    <ProtectorRuta
      rolesPermitidos={["Duenio"]}
      tituloModulo="Limpieza de eventos"
      permitirOperacionAdministrador
    >
      <div className="flex min-h-dvh w-full flex-col items-center justify-center p-4">
        {aviso && (
          <div
            role="status"
            className="mb-3 flex w-full max-w-[580px] items-center justify-between gap-3 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-4 py-2.5 text-xs font-semibold text-emerald-400"
          >
            <span>{aviso}</span>
            <button
              type="button"
              onClick={() => setAviso(null)}
              aria-label="Cerrar aviso"
              className="cursor-pointer border-0 bg-transparent px-1 text-base leading-none text-current opacity-75 hover:opacity-100"
            >
              ×
            </button>
          </div>
        )}

        <ModalBlanqueoEmpresa
          abierto
          comoPagina
          etiquetaCerrar="Volver"
          alCerrar={() => router.push("/equipo")}
          alCompletarDepuracion={(acta) => {
            setActaReporteVisible(acta);
            setAviso(
              `Limpieza completada (${acta.codigoActa}): se conservaron ${acta.totalEventosConservados} evento(s).`
            );
            void recargarEventos();
          }}
          alVerActa={(acta) => setActaReporteVisible(acta)}
        />

        {actaReporteVisible && (
          <ModalHojaReporteDepuracion
            acta={actaReporteVisible}
            alCerrar={() => setActaReporteVisible(null)}
          />
        )}
      </div>
    </ProtectorRuta>
  );
}
