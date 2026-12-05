import {
  IconoEscudo,
  IconoTrofeo,
  IconoTv,
} from "@/componentes/comunes/Iconos";

export type EtapaModulo = "preparacion" | "evento" | "cierre";
export type NivelModulo = "gobierno" | "complementario";

export interface EnlaceModulo {
  ruta: string;
  etiqueta: string;
  puesto: string;
  rolCorto: string;
  nivel: NivelModulo;
  externa?: boolean;
}

export interface GrupoModulo {
  id: string;
  numero: string;
  titulo: string;
  etapa: EtapaModulo;
  descripcion: string;
  Icono: React.ComponentType<{ className?: string }>;
  enlaces: readonly EnlaceModulo[];
}

/**
 * Módulos complementarios y de gobierno que NO aparecen en la barra rápida de roles.
 * Evita cualquier duplicación con General, Equipo y roles, Taquilla, Inscripción y balanza,
 * Emparejamientos, Juez de ruedo, Apuestas y Tesorería.
 */
export const gruposModulos: readonly GrupoModulo[] = [
  {
    id: "administracion",
    numero: "01",
    titulo: "Configuración del torneo",
    etapa: "preparacion",
    descripcion: "Creación de eventos, tarifas de taquilla y estado operativo.",
    Icono: IconoEscudo,
    enlaces: [
      {
        ruta: "/configuracion",
        etiqueta: "Eventos y tarifas",
        puesto: "Parámetros, entradas y fase operativa",
        rolCorto: "Gobierno",
        nivel: "gobierno",
      },
    ],
  },
  {
    id: "presentacion",
    numero: "02",
    titulo: "Presentación y pantalla TV",
    etapa: "evento",
    descripcion: "Presentación de esquinas y transmisión externa para el coliseo.",
    Icono: IconoTv,
    enlaces: [
      {
        ruta: "/presentacion",
        etiqueta: "Presentación cara a cara",
        puesto: "Ficha previa al combate",
        rolCorto: "Presentación",
        nivel: "complementario",
      },
      {
        ruta: "/pantalla-tv",
        etiqueta: "Pantalla TV en vivo",
        puesto: "Proyección en pantalla externa",
        rolCorto: "Público",
        nivel: "complementario",
        externa: true,
      },
    ],
  },
  {
    id: "resultados",
    numero: "03",
    titulo: "Resultados y podio",
    etapa: "cierre",
    descripcion: "Tabla de posiciones en vivo, campeones y premios.",
    Icono: IconoTrofeo,
    enlaces: [
      {
        ruta: "/ranking",
        etiqueta: "Posiciones del torneo",
        puesto: "Tabla general y factor tiempo",
        rolCorto: "Ranking",
        nivel: "complementario",
      },
      {
        ruta: "/campeones",
        etiqueta: "Campeones y premios",
        puesto: "Podio y pelea más rápida",
        rolCorto: "Campeones",
        nivel: "complementario",
      },
    ],
  },
  {
    id: "control-cierre",
    numero: "04",
    titulo: "Auditoría y cierre legal",
    etapa: "cierre",
    descripcion: "Trazabilidad de operaciones y emisión del acta oficial.",
    Icono: IconoEscudo,
    enlaces: [
      {
        ruta: "/acta",
        etiqueta: "Acta oficial y cierre",
        puesto: "Documento legal y bloqueo",
        rolCorto: "Legal",
        nivel: "gobierno",
      },
    ],
  },
];
