import type {
  BitacoraTesoreriaRegistro,
  CorteCajaTesoreria,
  EstadoCajaTesoreria,
  EstadoVigenciaMovimientoTesoreria,
  MovimientoTesoreria,
  TipoCorteCajaTesoreria,
  ReporteConsolidadoTesoreria,
} from "@/types/gallera";

export const CATEGORIAS_INGRESO_TESORERIA = [
  "Entrega de fondos",
  "Aporte de organizacion",
  "Otro ingreso",
] as const;

export const CATEGORIAS_EGRESO_TESORERIA = [
  "Pago a proveedor",
  "Pago de servicio",
  "Pago de personal",
  "Otro egreso",
] as const;

export const METODOS_PAGO_TESORERIA = [
  "Efectivo",
  "Yape o Plin",
  "Transferencia",
  "Tarjeta",
  "Otro",
] as const;

export const DENOMINACIONES_PERU = [
  { clave: "200", etiqueta: "Billete S/ 200", valor: 200 },
  { clave: "100", etiqueta: "Billete S/ 100", valor: 100 },
  { clave: "50", etiqueta: "Billete S/ 50", valor: 50 },
  { clave: "20", etiqueta: "Billete S/ 20", valor: 20 },
  { clave: "10", etiqueta: "Billete S/ 10", valor: 10 },
  { clave: "5", etiqueta: "Moneda S/ 5", valor: 5 },
  { clave: "2", etiqueta: "Moneda S/ 2", valor: 2 },
  { clave: "1", etiqueta: "Moneda S/ 1", valor: 1 },
  { clave: "0.50", etiqueta: "Moneda S/ 0.50", valor: 0.5 },
  { clave: "0.20", etiqueta: "Moneda S/ 0.20", valor: 0.2 },
  { clave: "0.10", etiqueta: "Moneda S/ 0.10", valor: 0.1 },
] as const;

export const ETIQUETAS_ESTADO_CAJA: Record<EstadoCajaTesoreria, string> = {
  SinAbrir: "Sin abrir",
  Abierta: "Caja abierta",
  Cerrada: "Caja cerrada",
};

export const ETIQUETAS_ESTADO_VIGENCIA: Record<
  EstadoVigenciaMovimientoTesoreria,
  string
> = {
  Vigente: "Vigente",
  Anulado: "Anulado",
  Reemplazado: "Corregido",
  RegistroAnulacion: "Asiento de anulación",
};

export const ETIQUETAS_TIPO_CORTE: Record<TipoCorteCajaTesoreria, string> = {
  Parcial: "Corte parcial",
  Cierre: "Corte de cierre",
  Aclaracion: "Aclaración",
};

export const ETIQUETAS_ACCION_BITACORA: Record<string, string> = {
  AperturaCaja: "Apertura de caja",
  Ingreso: "Ingreso registrado",
  Egreso: "Egreso registrado",
  CorreccionMovimiento: "Corrección de movimiento",
  AnulacionMovimiento: "Anulación de movimiento",
  CorteParcial: "Corte parcial",
  CorteCierre: "Corte de cierre",
  AclaracionCorte: "Aclaración de corte",
};

const FORMATO_SOLES = new Intl.NumberFormat("es-PE", {
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
});

const FORMATO_FECHA_LIMA = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
});

const FORMATO_HORA_LIMA = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
  hour12: false,
});

const FORMATO_FECHA_HORA_CORTA = new Intl.DateTimeFormat("es-PE", {
  timeZone: "America/Lima",
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function formatearSolesTesoreria(monto?: number | null): string {
  const valor =
    typeof monto === "number" && Number.isFinite(monto) ? monto : 0;
  return `S/ ${FORMATO_SOLES.format(valor)}`;
}

export function formatearFechaLimaTesoreria(fechaIso?: string | null): string {
  if (!fechaIso) return "--/--/----";
  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) return "--/--/----";
  return FORMATO_FECHA_LIMA.format(fecha);
}

export function formatearHoraLimaTesoreria(fechaIso?: string | null): string {
  if (!fechaIso) return "--:--:--";
  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) return "--:--:--";
  return FORMATO_HORA_LIMA.format(fecha);
}

export function formatearFechaHoraLimaTesoreria(
  fechaIso?: string | null
): string {
  if (!fechaIso) return "--/--/---- --:--";
  const fecha = new Date(fechaIso);
  if (Number.isNaN(fecha.getTime())) return "--/--/---- --:--";
  return FORMATO_FECHA_HORA_CORTA.format(fecha);
}

export function generarClaveIdempotenciaTesoreria(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `tes-${Date.now()}-${Math.random().toString(16).slice(2, 10)}`;
}

function sanitizarCeldaCsv(valor: string | number | null | undefined): string {
  const texto = String(valor ?? "");
  const textoSeguro = /^[\t\r ]*[=+\-@]/.test(texto) ? `'${texto}` : texto;
  return `"${textoSeguro.replace(/"/g, '""')}"`;
}

function descargarArchivoCsv(nombreArchivo: string, filas: string[][]): void {
  const contenido = filas
    .map((fila) => fila.map((celda) => sanitizarCeldaCsv(celda)).join(";"))
    .join("\r\n");

  const blob = new Blob([`\uFEFF${contenido}`], {
    type: "text/csv;charset=utf-8;",
  });
  const url = URL.createObjectURL(blob);
  const enlace = document.createElement("a");
  enlace.href = url;
  enlace.download = nombreArchivo;
  document.body.appendChild(enlace);
  enlace.click();
  document.body.removeChild(enlace);
  URL.revokeObjectURL(url);
}

export function exportarCsvMovimientosTesoreria(
  eventoId: number,
  movimientos: MovimientoTesoreria[]
): void {
  if (movimientos.length === 0) return;

  const filas: string[][] = [
    [
      "ID",
      "Fecha (Lima)",
      "Hora (Lima)",
      "Naturaleza",
      "Referencia origen",
      "Origen",
      "Tipo",
      "Categoría",
      "Concepto",
      "Medio de pago",
      "Comprobante",
      "Monto (S/)",
      "Estado",
      "Responsable",
      "Rol",
      "Motivo de ajuste o anulación",
      "Anulado por",
      "Fecha anulación (Lima)",
    ],
    ...movimientos.map((m) => [
      String(m.id),
      formatearFechaLimaTesoreria(m.fechaRegistro),
      formatearHoraLimaTesoreria(m.fechaRegistro),
      m.naturaleza ?? "RegistroOriginal",
      m.movimientoOrigenId ? `#${m.movimientoOrigenId}` : "",
      m.origen === "SistemaApuestas" ? "Sistema (Apuestas)" : "Caja propia",
      m.tipo,
      m.categoria,
      m.concepto,
      m.metodoPago,
      m.numeroComprobante ?? "",
      m.montoSoles.toFixed(2),
      m.estadoVigencia
        ? ETIQUETAS_ESTADO_VIGENCIA[m.estadoVigencia]
        : m.anulado
          ? "Anulado"
          : "Vigente",
      m.nombreUsuarioResponsable,
      m.rolResponsable ?? "",
      m.motivoAjuste ?? m.motivoAnulacion ?? "",
      m.usuarioAnulacion ?? "",
      m.fechaAnulacion ? formatearFechaHoraLimaTesoreria(m.fechaAnulacion) : "",
    ]),
  ];

  descargarArchivoCsv(`tesoreria-movimientos-evento-${eventoId}.csv`, filas);
}

export function agruparIngresosPropiosPorRolTesoreria(
  movimientos: MovimientoTesoreria[]
): { rol: string; totalSoles: number; cantidad: number }[] {
  const totales = new Map<string, { totalSoles: number; cantidad: number }>();

  for (const movimiento of movimientos) {
    const estado =
      movimiento.estadoVigencia ??
      (movimiento.anulado ? "Anulado" : "Vigente");
    if (
      movimiento.tipo !== "Ingreso" ||
      movimiento.origen === "SistemaApuestas" ||
      estado !== "Vigente"
    ) {
      continue;
    }

    const rol = movimiento.rolResponsable?.trim() || "Rol no identificado";
    const actual = totales.get(rol) ?? { totalSoles: 0, cantidad: 0 };
    actual.totalSoles += movimiento.montoSoles;
    actual.cantidad += 1;
    totales.set(rol, actual);
  }

  return Array.from(totales, ([rol, total]) => ({
    rol,
    totalSoles: Math.round(total.totalSoles * 100) / 100,
    cantidad: total.cantidad,
  })).sort((a, b) => b.totalSoles - a.totalSoles);
}

export function exportarCsvFuentesIngresoTesoreria(
  reporte: ReporteConsolidadoTesoreria
): void {
  const { totalesSistema, resumenCaja } = reporte;
  const filas: string[][] = [
    ["Evento", String(reporte.numeroEvento), reporte.nombreEvento],
    [
      "Fecha de consulta (Lima)",
      formatearFechaHoraLimaTesoreria(totalesSistema.fechaConsulta),
    ],
    [],
    [
      "Fuente o rol",
      "Detalle",
      "Monto (S/)",
      "Clasificación",
      "Disponible para egresos",
    ],
    [
      "Taquilla",
      "Ventas registradas",
      totalesSistema.taquilla.totalRecaudadoSoles.toFixed(2),
      "Solo lectura; requiere conciliación con caja propia",
      "No",
    ],
    [
      "Inscripciones",
      "Estimado por gallos registrados y tarifa",
      totalesSistema.inscripciones.totalRecaudadoInscripcionesSoles.toFixed(2),
      "Referencial; no confirma pago recibido",
      "No",
    ],
    [
      "Apuestas",
      "Aportes vigentes",
      totalesSistema.apuestas.totalAportadoSoles.toFixed(2),
      "Fondo restringido",
      "No",
    ],
    [
      "Apuestas",
      "Premios y devoluciones pendientes",
      totalesSistema.apuestas.totalPendienteEntregaSoles.toFixed(2),
      "Fondo restringido",
      "No",
    ],
    [
      "Apuestas",
      "Comisiones retenidas",
      totalesSistema.apuestas.totalComisionRetenidaSoles.toFixed(2),
      "Solo lectura; excluida del saldo propio",
      "No",
    ],
    ...agruparIngresosPropiosPorRolTesoreria(resumenCaja.movimientos).map(
      (ingreso) => [
        ingreso.rol,
        `Ingresos propios vigentes (${ingreso.cantidad})`,
        ingreso.totalSoles.toFixed(2),
        "Caja propia",
        "Sí",
      ]
    ),
  ];

  descargarArchivoCsv(
    `tesoreria-ingresos-origen-evento-${reporte.eventoId}.csv`,
    filas
  );
}

export function exportarCsvCortesTesoreria(
  eventoId: number,
  cortes: CorteCajaTesoreria[]
): void {
  if (cortes.length === 0) return;

  const filas: string[][] = [
    [
      "ID Corte",
      "Tipo de corte",
      "Corte origen",
      "Fecha (Lima)",
      "Hora (Lima)",
      "Saldo inicial efectivo (S/)",
      "Ingresos efectivo periodo (S/)",
      "Egresos efectivo periodo (S/)",
      "Efectivo esperado (S/)",
      "Efectivo contado (S/)",
      "Diferencia (S/)",
      "Resultado",
      "Medios digitales periodo (S/)",
      "Movimientos en periodo",
      "Responsable",
      "Rol",
      "Observaciones",
    ],
    ...cortes.map((c) => [
      String(c.id),
      c.tipoCorte ? ETIQUETAS_TIPO_CORTE[c.tipoCorte] : "Corte parcial",
      c.corteOrigenId ? `#${c.corteOrigenId}` : "",
      formatearFechaLimaTesoreria(c.fechaCorte),
      formatearHoraLimaTesoreria(c.fechaCorte),
      c.saldoInicialSoles.toFixed(2),
      (c.ingresosEfectivoPeriodoSoles ?? 0).toFixed(2),
      (c.egresosEfectivoPeriodoSoles ?? 0).toFixed(2),
      c.saldoSistemaSoles.toFixed(2),
      c.efectivoContadoSoles.toFixed(2),
      c.diferenciaSoles.toFixed(2),
      c.diferenciaSoles === 0
        ? "Cuadra"
        : c.diferenciaSoles > 0
          ? "Sobrante"
          : "Faltante",
      (c.totalDigitalPeriodoSoles ?? 0).toFixed(2),
      String(c.cantidadMovimientosPeriodo ?? 0),
      c.nombreUsuarioResponsable,
      c.rolResponsable ?? "",
      c.observaciones ?? "",
    ]),
  ];

  descargarArchivoCsv(`tesoreria-cortes-evento-${eventoId}.csv`, filas);
}

export function exportarCsvHistorialTesoreria(
  eventoId: number,
  registros: BitacoraTesoreriaRegistro[]
): void {
  if (registros.length === 0) return;

  const filas: string[][] = [
    [
      "ID",
      "Fecha (Lima)",
      "Hora (Lima)",
      "Acción",
      "Entidad",
      "ID Registro",
      "ID Referencia",
      "Monto (S/)",
      "Medio de pago",
      "Responsable",
      "Usuario",
      "Rol",
      "Detalle",
    ],
    ...registros.map((r) => [
      String(r.id),
      formatearFechaLimaTesoreria(r.fechaRegistro),
      formatearHoraLimaTesoreria(r.fechaRegistro),
      ETIQUETAS_ACCION_BITACORA[r.tipoAccion] ?? r.tipoAccion,
      r.entidadAfectada,
      String(r.entidadId),
      r.entidadOrigenId ? `#${r.entidadOrigenId}` : "",
      r.montoSoles.toFixed(2),
      r.metodoPago ?? "",
      r.nombreCompletoResponsable,
      r.nombreUsuarioResponsable,
      r.rolResponsable,
      r.detalle,
    ]),
  ];

  descargarArchivoCsv(`tesoreria-historial-evento-${eventoId}.csv`, filas);
}
