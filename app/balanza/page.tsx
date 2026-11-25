"use client";

import "../estilosInscripcionExpress.css";
import "../estilosPaginaInscripcionBalanza.css";
import "../estilosPesajeFiltroSanitario.css";
import { PaginaInscripcionBalanza } from "@/componentes/etapa1/PaginaInscripcionBalanza";

export default function PaginaBalanza() {
  return <PaginaInscripcionBalanza vistaInicial="balanza" />;
}
