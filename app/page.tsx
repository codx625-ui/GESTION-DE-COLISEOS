import type { Metadata } from "next";
import { PortadaColiseo } from "@/componentes/portada/PortadaColiseo";

export const metadata: Metadata = {
  title: "COLISEO PRO | Gestión Gallera y Transmisión en Vivo",
  description:
    "Primera plataforma peruana de gestión integral de coliseos galleros: eventos en vivo, taquilla, inscripción y balanza, cotejo inteligente, ruedo, apuestas, tesorería y pantalla TV pública.",
};

export default function PaginaInicioPortada() {
  return <PortadaColiseo />;
}
