"use client";

import React from "react";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { PanelGobiernoRol } from "@/componentes/supervision/PanelGobiernoRol";

export default function PaginaGobiernoAdministrador() {
  return (
    <ProtectorRuta
      rolesPermitidos={["Duenio"]}
      tituloModulo="Gobierno del Administrador y Blindaje del Evento"
      permitirOperacionAdministrador
    >
      <PanelGobiernoRol rol="Administrador" />
    </ProtectorRuta>
  );
}
