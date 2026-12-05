import type { Metadata } from "next";
import { PantallaTvPublica } from "@/componentes/tv/PantallaTvPublica";

export const metadata: Metadata = {
  title: "Pantalla TV Oficial en Vivo | Coliseo Gallero",
  description: "Transmisión oficial de tiempos, combates y clasificación en tiempo real.",
  robots: {
    index: false,
    follow: false,
  },
};

export default function PaginaTvPrincipal() {
  return <PantallaTvPublica codigoPublico="activo" />;
}
