"use client";

import React from "react";
import "@/app/estilosPortada.css";
import { GuardiaPortadaPublica } from "./GuardiaPortadaPublica";
import { BarraPortadaPublica } from "./BarraPortadaPublica";
import { HeroPortada } from "./HeroPortada";
import { ExploradorRolesPortada } from "./ExploradorRolesPortada";
import { PlanesColiseoPortada } from "./PlanesColiseoPortada";
import { DispositivosPortada } from "./DispositivosPortada";
import { PreguntasFrecuentesPortada } from "./PreguntasFrecuentesPortada";
import { PiePortadaPublica } from "./PiePortadaPublica";

export function PortadaColiseo() {
  return (
    <GuardiaPortadaPublica>
      <div className="portada-coliseo">
        <BarraPortadaPublica />
        <HeroPortada />
        <ExploradorRolesPortada />
        <PlanesColiseoPortada />
        <DispositivosPortada />
        <PreguntasFrecuentesPortada />
        <PiePortadaPublica />
      </div>
    </GuardiaPortadaPublica>
  );
}
