"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useMemo,
  useState,
} from "react";

export type TonoPulsoOperativo =
  | "apuestas"
  | "pagos"
  | "ruedo"
  | "pausada"
  | "neutro";

export interface DatosPulsoOperativo {
  mensajeCentro: string;
  detalleCentro?: string | null;
  tonoCentro: TonoPulsoOperativo;
  etiquetaActividadDerecha: string;
  tonoActividadDerecha: TonoPulsoOperativo;
  pulsoEnVivo?: boolean;
}

interface ValorContextoPulsoOperativo {
  pulsoOperativo: DatosPulsoOperativo | null;
  establecerPulsoOperativo: (datos: DatosPulsoOperativo | null) => void;
}

const PulsoOperativoContexto = createContext<ValorContextoPulsoOperativo>({
  pulsoOperativo: null,
  establecerPulsoOperativo: () => {},
});

export function ProveedorPulsoOperativo({
  children,
}: {
  children: React.ReactNode;
}) {
  const [pulsoOperativo, setPulsoOperativo] =
    useState<DatosPulsoOperativo | null>(null);

  const establecerPulsoOperativo = useCallback(
    (datos: DatosPulsoOperativo | null) => {
      setPulsoOperativo(datos);
    },
    []
  );

  const valor = useMemo(
    () => ({ pulsoOperativo, establecerPulsoOperativo }),
    [pulsoOperativo, establecerPulsoOperativo]
  );

  return (
    <PulsoOperativoContexto.Provider value={valor}>
      {children}
    </PulsoOperativoContexto.Provider>
  );
}

export function usePulsoOperativo(): ValorContextoPulsoOperativo {
  return useContext(PulsoOperativoContexto);
}
