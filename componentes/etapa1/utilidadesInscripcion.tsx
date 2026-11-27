import React from "react";
import {
  EstadoSanitarioGallo,
  GalloCombate,
  Galpon,
  MetodoPagoInscripcion,
  PagoInscripcion,
} from "@/types/gallera";

export const MAXIMO_GALLOS_POR_PERSONA = 8;

export const METODOS_PAGO_INSCRIPCION: readonly MetodoPagoInscripcion[] = [
  "Efectivo",
  "Yape",
  "Plin",
  "Tarjeta",
];

export interface BorradorDuenio {
  nombreGalpon: string;
  nombreDuenio: string;
  documentoIdentidad: string;
  telefono: string;
  ciudad: string;
  pais: string;
  fotoUrl?: string;
}

export interface BorradorPrimerGallo {
  numeroAnillo: string;
  pesoGramos: number;
  colorPluma: string;
  tipoArma: string;
  estadoSanitario: EstadoSanitarioGallo;
  motivoObservacion?: string;
}

const formateadorMonedaPeru = new Intl.NumberFormat("es-PE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const formateadorFechaLima = new Intl.DateTimeFormat("es-PE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  timeZone: "America/Lima",
});

export function formatearSolesInscripcion(monto: number): string {
  const valor = Number.isFinite(monto) ? monto : 0;
  return `S/ ${formateadorMonedaPeru.format(valor)}`;
}

export function formatearFechaPagoInscripcion(fechaIso: string): string {
  const fecha = new Date(fechaIso);
  return Number.isNaN(fecha.getTime())
    ? fechaIso
    : formateadorFechaLima.format(fecha);
}

export const COLORES_PLUMA = [
  "Giro",
  "Giro Real",
  "Cenizo",
  "Carmelo",
  "Marañón",
  "Canagüey",
  "Pardo",
  "Moro",
  "Negro",
  "Pinto",
  "Joco",
] as const;

export const TIPOS_ARMA = [
  "Carey",
  "Plástico Reglamentario",
  "Fibra de Vidrio",
  "Espuela Natural",
  "Acrílico",
] as const;

export function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

export function extraerTerminos(consulta: string): string[] {
  const limpio = normalizarTexto(consulta.trim());
  if (!limpio) return [];
  return Array.from(new Set(limpio.split(/\s+/).filter(Boolean)));
}

export function resaltarCoincidencia(
  texto: string,
  consulta: string,
  claseMarca: string = "ie-match"
): React.ReactNode {
  const terminos = extraerTerminos(consulta);
  if (terminos.length === 0 || !texto) return texto;

  const caracteres = Array.from(texto.normalize("NFC"));
  const mapaOriginal: number[] = [];
  let normalizado = "";

  caracteres.forEach((car, idx) => {
    const norm = normalizarTexto(car);
    for (let i = 0; i < norm.length; i++) {
      mapaOriginal.push(idx);
    }
    normalizado += norm;
  });

  const marcado = new Array<boolean>(caracteres.length).fill(false);
  let huboCoincidencia = false;

  for (const termino of terminos) {
    let cursor = 0;
    let indice = normalizado.indexOf(termino, cursor);
    while (indice !== -1) {
      huboCoincidencia = true;
      for (let k = indice; k < indice + termino.length; k++) {
        const origIdx = mapaOriginal[k];
        if (origIdx !== undefined) marcado[origIdx] = true;
      }
      cursor = indice + 1;
      indice = normalizado.indexOf(termino, cursor);
    }
  }

  if (!huboCoincidencia) return texto;

  const partes: React.ReactNode[] = [];
  let i = 0;
  while (i < caracteres.length) {
    const activo = marcado[i];
    let j = i + 1;
    while (j < caracteres.length && marcado[j] === activo) {
      j++;
    }
    const fragmento = caracteres.slice(i, j).join("");
    partes.push(
      activo ? (
        <mark key={`${i}-${j}`} className={claseMarca}>
          {fragmento}
        </mark>
      ) : (
        <React.Fragment key={`${i}-${j}`}>{fragmento}</React.Fragment>
      )
    );
    i = j;
  }

  return partes;
}

const PALETAS_AVATAR: [string, string][] = [
  ["#c8a25a", "#8a6830"],
  ["#3b6ea5", "#1e3a5f"],
  ["#2e8b6e", "#195341"],
  ["#6d5cae", "#3f326b"],
  ["#b55d4c", "#733529"],
  ["#2d7d8a", "#194b54"],
  ["#9c7a3c", "#5e461d"],
  ["#4b6584", "#2c3e50"],
];

export function generarAvatar(nombre: string): string {
  const limpio = nombre.trim() || "?";
  const iniciales = limpio
    .split(/\s+/)
    .slice(0, 2)
    .map((p) => p.charAt(0).toUpperCase())
    .join("")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

  let hash = 0;
  for (let i = 0; i < limpio.length; i++) {
    hash = (hash * 31 + limpio.charCodeAt(i)) >>> 0;
  }
  const [c1, c2] = PALETAS_AVATAR[hash % PALETAS_AVATAR.length];

  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 128 128">` +
    `<defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1">` +
    `<stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/>` +
    `</linearGradient></defs>` +
    `<rect width="128" height="128" fill="url(#g)"/>` +
    `<text x="64" y="64" dy=".35em" text-anchor="middle" ` +
    `font-family="Arial,Helvetica,sans-serif" font-size="50" font-weight="700" fill="#ffffff">${iniciales}</text>` +
    `</svg>`;

  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
}

export function contarGallosDePersonaPorDni(
  documentoIdentidad: string | undefined,
  galpones: Galpon[],
  gallos: GalloCombate[]
): number {
  const dni = documentoIdentidad?.trim();
  if (!dni) return 0;
  const idsGalponesPersona = new Set(
    galpones
      .filter((t) => t.documentoIdentidad?.trim() === dni)
      .map((t) => t.id)
  );
  if (idsGalponesPersona.size === 0) return 0;
  return gallos.filter((g) => idsGalponesPersona.has(g.galponId)).length;
}

export function obtenerConteoGallosGalpon(
  galpon: Galpon,
  galpones: Galpon[],
  gallos: GalloCombate[]
): { enGalpon: number; enPersona: number; restantes: number } {
  const enGalpon = gallos.filter((g) => g.galponId === galpon.id).length;
  const enPersona = galpon.documentoIdentidad?.trim()
    ? Math.max(
        enGalpon,
        contarGallosDePersonaPorDni(galpon.documentoIdentidad, galpones, gallos)
      )
    : enGalpon;
  const usados = Math.max(enGalpon, enPersona);
  return {
    enGalpon,
    enPersona,
    restantes: Math.max(0, MAXIMO_GALLOS_POR_PERSONA - usados),
  };
}

export function contarGallosPagadosDePersonaPorDni(
  documentoIdentidad: string | undefined,
  galpones: Galpon[],
  pagos: PagoInscripcion[]
): number {
  const dni = documentoIdentidad?.trim();
  if (!dni) return 0;
  const idsGalponesPersona = new Set(
    galpones
      .filter((t) => t.documentoIdentidad?.trim() === dni)
      .map((t) => t.id)
  );
  if (idsGalponesPersona.size === 0) return 0;
  return pagos
    .filter((p) => idsGalponesPersona.has(p.galponId))
    .reduce((acum, p) => acum + p.cantidadGallos, 0);
}

export function obtenerResumenPagosGalpon(
  galpon: Galpon,
  galpones: Galpon[],
  gallos: GalloCombate[],
  pagos: PagoInscripcion[]
): {
  gallosInscritos: number;
  gallosPagadosGalpon: number;
  gallosPagadosPersona: number;
  pendientesPago: number;
  cupoRestantePago: number;
  totalPagadoSoles: number;
  pagosGalpon: PagoInscripcion[];
} {
  const gallosInscritos = gallos.filter((g) => g.galponId === galpon.id).length;
  const pagosGalpon = pagos.filter((p) => p.galponId === galpon.id);
  const gallosPagadosGalpon = pagosGalpon.reduce(
    (acum, p) => acum + p.cantidadGallos,
    0
  );
  const gallosPagadosPersona = galpon.documentoIdentidad?.trim()
    ? Math.max(
        gallosPagadosGalpon,
        contarGallosPagadosDePersonaPorDni(
          galpon.documentoIdentidad,
          galpones,
          pagos
        )
      )
    : gallosPagadosGalpon;
  const totalPagadoSoles = pagosGalpon.reduce(
    (acum, p) => acum + p.totalSoles,
    0
  );
  const pendientesPago = Math.max(0, gallosInscritos - gallosPagadosGalpon);
  const cupoRestantePago = Math.max(
    0,
    MAXIMO_GALLOS_POR_PERSONA - Math.max(gallosPagadosGalpon, gallosPagadosPersona)
  );

  return {
    gallosInscritos,
    gallosPagadosGalpon,
    gallosPagadosPersona,
    pendientesPago,
    cupoRestantePago,
    totalPagadoSoles,
    pagosGalpon,
  };
}
