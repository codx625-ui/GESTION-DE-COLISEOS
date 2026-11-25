import type {
  AporteApuesta,
  EmparejamientoApuesta,
  LadoApuesta,
  ResumenApuestasPelea,
} from "@/types/gallera";

export const METODOS_PAGO_APUESTAS = [
  "Efectivo",
  "Yape o Plin",
  "Transferencia",
  "Tarjeta",
] as const;

export const MONTOS_RAPIDOS_APUESTAS = [10, 20, 50, 100, 200, 500] as const;

export interface EstadoAccionFormularioPacto {
  deshabilitado: boolean;
  etiquetaRegistrar: string;
  tituloAyuda?: string;
}

export interface MensajeContextualApuesta {
  tipo: "aviso" | "error" | "exito";
  texto: string;
  etiquetaAccion?: string;
  alEjecutarAccion?: () => void;
}

export function formatearSoles(valor: number): string {
  return new Intl.NumberFormat("es-PE", {
    style: "currency",
    currency: "PEN",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(valor ?? 0);
}

export function formatearFechaHoraLima(valor?: string | null): string {
  if (!valor) return "—";
  try {
    return new Intl.DateTimeFormat("es-PE", {
      timeZone: "America/Lima",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(valor));
  } catch {
    return valor;
  }
}

export function formatearHoraCortaLima(valor?: string | null): string {
  if (!valor) return "—";
  try {
    return new Intl.DateTimeFormat("es-PE", {
      timeZone: "America/Lima",
      hour: "2-digit",
      minute: "2-digit",
    }).format(new Date(valor));
  } catch {
    return valor;
  }
}

export function normalizarTextoBusqueda(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/\s+/g, " ")
    .toLowerCase()
    .trim();
}

export function esMismaPersonaCliente(
  nombreA?: string | null,
  dniA?: string | null,
  nombreB?: string | null,
  dniB?: string | null
): boolean {
  const docA = (dniA ?? "").trim();
  const docB = (dniB ?? "").trim();
  if (docA.length > 0 && docB.length > 0) {
    return docA === docB;
  }
  const nA = normalizarTextoBusqueda(nombreA ?? "");
  const nB = normalizarTextoBusqueda(nombreB ?? "");
  return nA.length > 0 && nA === nB;
}

export function obtenerMontoRojoCalce(emp: EmparejamientoApuesta): number {
  return emp.montoRojoSoles && emp.montoRojoSoles > 0
    ? emp.montoRojoSoles
    : emp.montoEmparejadoSoles;
}

export function obtenerMontoAzulCalce(emp: EmparejamientoApuesta): number {
  return emp.montoAzulSoles && emp.montoAzulSoles > 0
    ? emp.montoAzulSoles
    : emp.montoEmparejadoSoles;
}

export function obtenerPozoCalce(emp: EmparejamientoApuesta): number {
  if (emp.pozoCalceSoles && emp.pozoCalceSoles > 0) {
    return emp.pozoCalceSoles;
  }
  return obtenerMontoRojoCalce(emp) + obtenerMontoAzulCalce(emp);
}

export function obtenerPozoPelea(pelea: {
  pozoCasadoTotalSoles?: number;
  totalEmparejadoSoles: number;
}): number {
  if (typeof pelea.pozoCasadoTotalSoles === "number") {
    return pelea.pozoCasadoTotalSoles;
  }
  return pelea.totalEmparejadoSoles * 2;
}

export function obtenerMensajeErrorApi(error: unknown): string {
  if (!(error instanceof Error)) {
    return "Ocurrió un error al comunicarse con el servidor.";
  }
  return (
    error.message.split(/\r?\n/, 1)[0].trim() ||
    "Ocurrió un error inesperado."
  );
}

export function generarClaveIdempotencia(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID().replace(/-/g, "");
  }
  return `${Date.now().toString(36)}${Math.random().toString(36).slice(2, 14)}`;
}

export interface SimulacionCalceFifo {
  montoIngresado: number;
  montoCalzadoInmediato: number;
  montoEnEspera: number;
  cantidadContrapartesCubiertas: number;
  nombresContrapartesCubiertas: string[];
  premioProyectadoSiGana: number;
  gananciaNetaProyectada: number;
  comisionProyectada: number;
}

export function simularCalceFifoCliente(
  pelea: ResumenApuestasPelea,
  lado: LadoApuesta,
  montoSoles: number,
  opciones?: {
    nombreApostador?: string;
    documentoIdentidad?: string;
    aporteContraparteId?: number | null;
    soloContraAporteElegido?: boolean;
  }
): SimulacionCalceFifo {
  if (!Number.isFinite(montoSoles) || montoSoles <= 0) {
    return {
      montoIngresado: 0,
      montoCalzadoInmediato: 0,
      montoEnEspera: 0,
      cantidadContrapartesCubiertas: 0,
      nombresContrapartesCubiertas: [],
      premioProyectadoSiGana: 0,
      gananciaNetaProyectada: 0,
      comisionProyectada: 0,
    };
  }

  let colaContraria: AporteApuesta[] = (
    lado === "Rojo" ? pelea.aportesAzules : pelea.aportesRojos
  )
    .filter(
      (a) =>
        (a.estado === "Pendiente" || a.estado === "EmparejadoParcial") &&
        a.montoPendienteSoles > 0
    )
    .slice()
    .sort((a, b) => {
      const diffTiempo =
        new Date(a.fechaRegistro).getTime() -
        new Date(b.fechaRegistro).getTime();
      return diffTiempo !== 0 ? diffTiempo : a.id - b.id;
    });

  if (opciones?.aporteContraparteId) {
    const preferido = colaContraria.find(
      (a) => a.id === opciones.aporteContraparteId
    );
    if (opciones.soloContraAporteElegido) {
      colaContraria = preferido ? [preferido] : [];
    } else if (preferido) {
      colaContraria = [
        preferido,
        ...colaContraria.filter((a) => a.id !== preferido.id),
      ];
    }
  }

  let restante = Math.round(montoSoles * 100) / 100;
  let calzadoTotal = 0;
  let contrapartes = 0;
  let comisionAcumulada = 0;
  let premioAcumulado = 0;
  const nombresCubiertos: string[] = [];

  for (const contrario of colaContraria) {
    if (restante <= 0) break;

    if (
      opciones?.nombreApostador &&
      esMismaPersonaCliente(
        opciones.nombreApostador,
        opciones.documentoIdentidad,
        contrario.nombreApostador,
        contrario.documentoIdentidad
      )
    ) {
      continue;
    }

    const disponible = Math.round(contrario.montoPendienteSoles * 100) / 100;
    if (disponible <= 0) continue;

    const tramo = Math.round(Math.min(restante, disponible) * 100) / 100;
    if (tramo > 0) {
      const pozoTramo = tramo * 2;
      const comisionTramo =
        Math.round(pozoTramo * (pelea.porcentajeComisionApuesta / 100) * 100) /
        100;
      const premioTramo = pozoTramo - comisionTramo;

      calzadoTotal = Math.round((calzadoTotal + tramo) * 100) / 100;
      comisionAcumulada =
        Math.round((comisionAcumulada + comisionTramo) * 100) / 100;
      premioAcumulado = Math.round((premioAcumulado + premioTramo) * 100) / 100;
      contrapartes += 1;
      if (!nombresCubiertos.includes(contrario.nombreApostador)) {
        nombresCubiertos.push(contrario.nombreApostador);
      }
      restante = Math.round((restante - tramo) * 100) / 100;
    }
  }

  return {
    montoIngresado: Math.round(montoSoles * 100) / 100,
    montoCalzadoInmediato: calzadoTotal,
    montoEnEspera: restante,
    cantidadContrapartesCubiertas: contrapartes,
    nombresContrapartesCubiertas: nombresCubiertos,
    premioProyectadoSiGana: Math.round((premioAcumulado + restante) * 100) / 100,
    gananciaNetaProyectada:
      Math.round((premioAcumulado - calzadoTotal) * 100) / 100,
    comisionProyectada: comisionAcumulada,
  };
}

export interface VistaPreviaLiquidacion {
  pozoCasadoTotal: number;
  comisionEstimada: number;
  totalPremios: number;
  totalDevoluciones: number;
  esEmpateOAnulada: boolean;
  esSinCalces: boolean;
  esPeleaSinSuelta: boolean;
}

export function calcularVistaPreviaLiquidacion(
  pelea: ResumenApuestasPelea
): VistaPreviaLiquidacion {
  const aportesVigentes = [...pelea.aportesRojos, ...pelea.aportesAzules].filter(
    (a) => a.estado !== "Cancelado"
  );
  const emparejamientosVigentes = pelea.emparejamientos.filter(
    (e) => e.estado !== "Anulado"
  );
  const pozoCasadoTotal = obtenerPozoPelea(pelea);
  const esSinCalces = pozoCasadoTotal <= 0;
  const esPeleaSinSuelta = Boolean(pelea.esPeleaSinSuelta);
  const esEmpateOAnulada =
    pelea.resultadoOficial === "Tablas" ||
    pelea.resultadoOficial === "DobleDescalificacion";

  if (esSinCalces || esPeleaSinSuelta) {
    const totalDevoluciones = aportesVigentes.reduce(
      (acc, a) => acc + a.montoAportadoSoles,
      0
    );
    return {
      pozoCasadoTotal,
      comisionEstimada: 0,
      totalPremios: 0,
      totalDevoluciones: Math.round(totalDevoluciones * 100) / 100,
      esEmpateOAnulada,
      esSinCalces,
      esPeleaSinSuelta,
    };
  }

  if (esEmpateOAnulada) {
    const pctEmpate = pelea.porcentajeComisionEmpate;
    const comisionTotal = emparejamientosVigentes.reduce((acc, emp) => {
      const cRojo =
        Math.round(obtenerMontoRojoCalce(emp) * (pctEmpate / 100) * 100) / 100;
      const cAzul =
        Math.round(obtenerMontoAzulCalce(emp) * (pctEmpate / 100) * 100) / 100;
      return acc + cRojo + cAzul;
    }, 0);
    const totalAportado = aportesVigentes.reduce(
      (acc, a) => acc + a.montoAportadoSoles,
      0
    );
    return {
      pozoCasadoTotal,
      comisionEstimada: Math.round(comisionTotal * 100) / 100,
      totalPremios: 0,
      totalDevoluciones: Math.max(
        0,
        Math.round((totalAportado - comisionTotal) * 100) / 100
      ),
      esEmpateOAnulada: true,
      esSinCalces: false,
      esPeleaSinSuelta: false,
    };
  }

  const pctNormal = pelea.porcentajeComisionApuesta;
  const comisionTotal = emparejamientosVigentes.reduce((acc, emp) => {
    const pozo = obtenerPozoCalce(emp);
    return acc + Math.round(pozo * (pctNormal / 100) * 100) / 100;
  }, 0);
  const totalRemanentes = aportesVigentes.reduce(
    (acc, a) => acc + Math.max(0, a.montoAportadoSoles - a.montoEmparejadoSoles),
    0
  );

  return {
    pozoCasadoTotal,
    comisionEstimada: Math.round(comisionTotal * 100) / 100,
    totalPremios: Math.max(
      0,
      Math.round((pozoCasadoTotal - comisionTotal) * 100) / 100
    ),
    totalDevoluciones: Math.round(totalRemanentes * 100) / 100,
    esEmpateOAnulada: false,
    esSinCalces: false,
    esPeleaSinSuelta: false,
  };
}
