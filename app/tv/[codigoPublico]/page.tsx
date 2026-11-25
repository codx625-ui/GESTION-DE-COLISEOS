import type { Metadata } from "next";
import { PantallaTvPublica } from "@/componentes/tv/PantallaTvPublica";

interface PropiedadesPaginaTvPublica {
  params: Promise<{ codigoPublico: string }>;
}

export const metadata: Metadata = {
  title: "Pantalla Oficial en Vivo | Coliseo Gallero",
  description: "Transmisión oficial de tiempos, peleas y clasificación en tiempo real.",
  robots: {
    index: false,
    follow: false,
  },
};

export default async function PaginaTvPublica({
  params,
}: PropiedadesPaginaTvPublica) {
  const parametros = await params;
  return <PantallaTvPublica codigoPublico={parametros.codigoPublico} />;
}
