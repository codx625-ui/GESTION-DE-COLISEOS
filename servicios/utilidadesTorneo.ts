import { URL_BASE_API } from "@/servicios/apiServicio";
import type {
  EstadoEvento,
  EstadoPelea,
  EstadoSanitarioGallo,
  GalloCombate,
  MotivoFinalizacionPelea,
  PeleaCombate,
  ResultadoPelea,
  TipoPelea,
} from "@/types/gallera";

export const ETIQUETAS_ESTADO_EVENTO: Record<EstadoEvento, string> = {
  Configuracion: "Configuración",
  InscripcionAbierta: "Inscripción abierta",
  InscripcionCerrada: "Inscripción cerrada",
  EnProgreso: "En progreso",
  Finalizado: "Finalizado",
};

export const ETIQUETAS_ESTADO_PELEA: Record<EstadoPelea, string> = {
  Programada: "Programada",
  EnRuedo: "En ruedo",
  Pausada: "Pausada",
  Finalizada: "Finalizada",
  Descalificada: "Descalificada",
};

export const ETIQUETAS_RESULTADO_PELEA: Record<ResultadoPelea, string> = {
  Pendiente: "Pendiente",
  VictoriaRoja: "Victoria Roja",
  VictoriaAzul: "Victoria Azul",
  Tablas: "Empate (Tablas)",
  DescalificacionRoja: "Descalif. Roja (Gana Azul)",
  DescalificacionAzul: "Descalif. Azul (Gana Roja)",
  DobleDescalificacion: "Doble descalificación",
};

export const ETIQUETAS_MOTIVO_FIN: Record<MotivoFinalizacionPelea, string> = {
  Pendiente: "Pendiente",
  LimiteTiempo: "Límite de tiempo",
  Nocaut: "Nocaut",
  Abandono: "Abandono / Huida",
  Descalificacion: "Descalificación",
  PactoFinalizado: "Pacto finalizado",
};

export const ETIQUETAS_TIPO_PELEA: Record<TipoPelea, string> = {
  TorneoOficial: "Campeonato oficial",
  PactadaLibre: "Desafío libre",
};

export const ETIQUETAS_ESTADO_SANITARIO: Record<EstadoSanitarioGallo, string> = {
  Aprobado: "Aprobado",
  Observado: "Observado",
  Rechazado: "Rechazado",
};

const ORIGEN_BACKEND = URL_BASE_API.replace(/\/api\/?$/, "");

const FORMATO_MONEDA_PERU = new Intl.NumberFormat("es-PE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const FORMATO_FECHA_PERU = new Intl.DateTimeFormat("es-PE", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "America/Lima",
});

const FORMATO_HORA_PERU = new Intl.DateTimeFormat("es-PE", {
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
  timeZone: "America/Lima",
});

/**
 * Resuelve URLs relativas de foto de galpon (/api/galpones/{id}/foto?v=...) al origen del backend.
 */
export function resolverUrlFoto(fotoUrl?: string | null): string | null {
  if (!fotoUrl) return null;
  const limpia = fotoUrl.trim();
  if (!limpia) return null;

  if (
    limpia.startsWith("data:") ||
    limpia.startsWith("http://") ||
    limpia.startsWith("https://") ||
    limpia.startsWith("blob:")
  ) {
    return limpia;
  }

  if (limpia.startsWith("/api/") || limpia === "/api") {
    return `${ORIGEN_BACKEND}${limpia}`;
  }

  if (limpia.startsWith("/")) {
    return `${URL_BASE_API}${limpia}`;
  }

  return `${URL_BASE_API}/${limpia}`;
}

export const REGEX_CELULAR_PERU = /^9\d{8}$/;

/**
 * Sanitiza la entrada de un celular peruano (+51): máximo 9 dígitos comenzando siempre con 9.
 * Si se pega un número con prefijo internacional 51/+51 seguido de 9, retira el código de país.
 */
export function normalizarEntradaCelularPeru(
  entrada: string,
  valorPrevio: string = ""
): string {
  let digitos = entrada.replace(/\D/g, "");
  if (digitos.length === 0) {
    return "";
  }

  if (digitos.startsWith("519") && digitos.length >= 11) {
    digitos = digitos.slice(2);
  }

  if (!digitos.startsWith("9")) {
    if (valorPrevio.startsWith("9") && digitos.endsWith(valorPrevio)) {
      return valorPrevio.slice(0, 9);
    }
    return "";
  }

  return digitos.slice(0, 9);
}

/**
 * Da formato mm:ss a una duración expresada en segundos.
 */
export function formatearDuracion(segundos: number): string {
  const limpio = Number.isFinite(segundos) ? Math.max(0, Math.floor(segundos)) : 0;
  const minutos = Math.floor(limpio / 60);
  const restoSegundos = limpio % 60;
  return `${minutos.toString().padStart(2, "0")}:${restoSegundos
    .toString()
    .padStart(2, "0")}`;
}

/**
 * Formatea montos en soles peruanos con separador de miles: S/ 1,250.00.
 */
export function formatearSoles(monto?: number | null): string {
  const valor = typeof monto === "number" && Number.isFinite(monto) ? monto : 0;
  return `S/ ${FORMATO_MONEDA_PERU.format(valor)}`;
}

/**
 * Formatea fechas ISO en dd/mm/aaaa usando zona horaria de Lima (UTC-5).
 */
export function formatearFechaLima(fechaIso?: string | null): string {
  if (!fechaIso) return "--/--/----";
  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) return "--/--/----";
  return FORMATO_FECHA_PERU.format(fecha);
}

/**
 * Formatea horas en HH:mm:ss usando zona horaria de Lima (UTC-5).
 */
export function formatearHoraLima(fecha?: Date | string | null): string {
  if (!fecha) return "--:--:--";
  const instancia = fecha instanceof Date ? fecha : new Date(fecha);
  if (Number.isNaN(instancia.getTime())) return "--:--:--";
  return FORMATO_HORA_PERU.format(instancia);
}

/**
 * Normaliza cadenas para búsqueda insensible a tildes y mayúsculas.
 */
export function normalizarTextoBusqueda(texto?: string | null): string {
  if (!texto) return "";
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .trim();
}

/**
 * Extrae el mensaje legible de errores desconocidos.
 */
export function obtenerMensajeError(
  error: unknown,
  respaldo: string = "Ocurrió un error al procesar la solicitud."
): string {
  if (error instanceof Error && error.message.trim()) {
    return error.message;
  }
  return respaldo;
}

/**
 * Indica si dos gallos pertenecen a la misma galpon o mismo titular por DNI.
 */
export function esMismoDuenioOGalpon(
  primero?: GalloCombate | null,
  segundo?: GalloCombate | null
): boolean {
  if (!primero || !segundo) return false;
  if (primero.galponId === segundo.galponId) return true;

  const docA = primero.galpon?.documentoIdentidad?.trim();
  const docB = segundo.galpon?.documentoIdentidad?.trim();
  if (docA && docB) {
    return docA.toLowerCase() === docB.toLowerCase();
  }
  return false;
}

export const esMismoDuenioOTraba = esMismoDuenioOGalpon;

/**
 * Determina el resultado visual normalizado de un combate finalizado o descalificado.
 */
export function obtenerGanadorVisual(
  pelea: Pick<PeleaCombate, "estado" | "resultado">
): "roja" | "azul" | "tablas" | "doble_dq" | null {
  if (pelea.estado !== "Finalizada" && pelea.estado !== "Descalificada") {
    return null;
  }

  switch (pelea.resultado) {
    case "VictoriaRoja":
    case "DescalificacionAzul":
      return "roja";
    case "VictoriaAzul":
    case "DescalificacionRoja":
      return "azul";
    case "Tablas":
      return "tablas";
    case "DobleDescalificacion":
      return "doble_dq";
    default:
      return null;
  }
}

/**
 * Calcula las iniciales de una galpon para el avatar de respaldo.
 */
export function obtenerInicialGalpon(nombreGalpon?: string | null): string {
  const limpio = nombreGalpon?.trim();
  if (!limpio) return "T";
  return limpio.charAt(0).toUpperCase();
}
