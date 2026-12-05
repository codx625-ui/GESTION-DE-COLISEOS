export type EstadoEvento =
  | "Configuracion"
  | "InscripcionAbierta"
  | "InscripcionCerrada"
  | "EnProgreso"
  | "Finalizado";

export type EstadoSanitarioGallo = "Aprobado" | "Observado" | "Rechazado";

export type EstadoPelea =
  | "Programada"
  | "EnRuedo"
  | "Pausada"
  | "Finalizada"
  | "Descalificada";

export type ResultadoPelea =
  | "Pendiente"
  | "VictoriaRoja"
  | "VictoriaAzul"
  | "Tablas"
  | "DescalificacionRoja"
  | "DescalificacionAzul"
  | "DobleDescalificacion";

export type MotivoFinalizacionPelea =
  | "Pendiente"
  | "LimiteTiempo"
  | "Nocaut"
  | "Abandono"
  | "Descalificacion"
  | "PactoFinalizado";

export type RolUsuario =
  | "PropietarioPlataforma"
  | "Duenio"
  | "Administrador"
  | "Tesorero"
  | "JuezPelea"
  | "OperadorEmparejamientosPactos"
  | "MesaInscripcionBalanza"
  | "OperadorApuestas"
  | "Taquilla"
  | "UsuarioComun";

export const NIVEL_JERARQUICO_ROL: Record<RolUsuario, number> = {
  PropietarioPlataforma: -1,
  Duenio: 0,
  Administrador: 1,
  Tesorero: 2,
  JuezPelea: 3,
  OperadorEmparejamientosPactos: 4,
  MesaInscripcionBalanza: 5,
  OperadorApuestas: 6,
  Taquilla: 7,
  UsuarioComun: 90,
};

export const ROLES_ORDENADOS_JERARQUIA: readonly RolUsuario[] = [
  "Duenio",
  "Administrador",
  "Tesorero",
  "JuezPelea",
  "OperadorEmparejamientosPactos",
  "MesaInscripcionBalanza",
  "OperadorApuestas",
  "Taquilla",
];

export const ROLES_SUBORDINADOS_EMPRESA: readonly RolUsuario[] = [
  "Administrador",
  "Tesorero",
  "JuezPelea",
  "OperadorEmparejamientosPactos",
  "MesaInscripcionBalanza",
  "OperadorApuestas",
  "Taquilla",
];

export function esRolDirectivo(rol?: RolUsuario | null): boolean {
  return rol === "Duenio" || rol === "Administrador";
}

export function esRolPropietarioPlataforma(rol?: RolUsuario | null): boolean {
  return rol === "PropietarioPlataforma";
}

/**
 * Roles de gestión o plataforma cuya sesión se cierra automáticamente
 * si navegan fuera de su panel hacia la página web pública (/).
 */
export function esRolConCierreAutomaticoEnPortada(
  rol?: RolUsuario | null
): boolean {
  return (
    rol === "PropietarioPlataforma" ||
    rol === "Duenio" ||
    rol === "Administrador"
  );
}

/**
 * Roles operativos a los que se les prohíbe salir hacia la página pública (/)
 * mientras exista un evento iniciado en su coliseo.
 */
export function esRolOperativoBloqueadoEnEvento(
  rol?: RolUsuario | null
): boolean {
  return Boolean(rol) &&
    rol !== "UsuarioComun" &&
    !esRolConCierreAutomaticoEnPortada(rol);
}

/**
 * Determina si un estado de evento corresponde a un evento ya iniciado en operación.
 */
export function esEstadoEventoIniciado(
  estado?: EstadoEvento | null
): boolean {
  return (
    estado === "InscripcionAbierta" ||
    estado === "InscripcionCerrada" ||
    estado === "EnProgreso"
  );
}

export type TipoPelea = "TorneoOficial" | "PactadaLibre";
export type TipoMovimientoTesoreria = "Ingreso" | "Egreso";

export interface EventoGallera {
  id: number;
  empresaId?: number;
  numeroEvento?: number;
  codigoPublico?: string;
  nombre: string;
  fecha: string;
  ubicacion?: string;
  puntosVictoria: number;
  puntosEmpate: number;
  puntosDerrota: number;
  tiempoLimiteSegundos: number;
  toleranciaPesoGramos: number;
  tarifaInscripcionSoles: number;
  precioEntradaTaquillaSoles: number;
  precioEntradaNinoSoles: number;
  /** S/ 0 = zona no disponible en este evento */
  precioEntradaEstandarSoles: number;
  /** S/ 0 = zona no disponible en este evento */
  precioEntradaBalconSoles: number;
  porcentajeComisionApuesta: number;
  porcentajeComisionEmpate: number;
  porcentajePozoPremios: number;
  duracionVentanaApuestasSegundos?: number;
  abrirVentanaApuestasAlIniciar?: boolean;
  cantidadEntradasVendidas: number;
  estado: EstadoEvento;
  blindadoPorDuenio?: boolean;
  fechaCierre?: string;
  tvPublicaRevocada?: boolean;
  fechaRevocacionTv?: string | null;
  observaciones?: string;
}

export interface Galpon {
  id: number;
  eventoId: number;
  nombreGalpon: string;
  nombreDuenio: string;
  documentoIdentidad?: string;
  telefono?: string;
  ciudad: string;
  pais: string;
  suspendida?: boolean;
  motivoSuspension?: string | null;
  fechaSuspension?: string | null;
  fechaRegistro: string;
  gallos?: GalloCombate[];
}

export interface PeticionGalloInicial {
  numeroAnillo: string;
  pesoGramos: number;
  colorPluma: string;
  tipoArma: string;
  estadoSanitario: EstadoSanitarioGallo;
  motivoObservacion?: string;
}

export type MetodoPagoInscripcion = "Efectivo" | "Yape" | "Plin" | "Tarjeta";

export interface PeticionPagoInicialInscripcion {
  cantidadGallos: number;
  metodoPago: MetodoPagoInscripcion;
  numeroComprobante?: string;
  observaciones?: string;
  claveIdempotencia?: string;
}

export interface PeticionRegistrarGalpon {
  eventoId: number;
  nombreGalpon: string;
  nombreDuenio: string;
  documentoIdentidad: string;
  telefono: string;
  ciudad: string;
  pais: string;
  gallosIniciales: PeticionGalloInicial[];
  pagoInicial: PeticionPagoInicialInscripcion;
}

export interface PeticionRegistrarPagoInscripcion {
  eventoId: number;
  galponId: number;
  cantidadGallos: number;
  metodoPago: MetodoPagoInscripcion;
  numeroComprobante?: string;
  observaciones?: string;
  claveIdempotencia?: string;
  galloPorRegistrar?: PeticionGalloInicial;
}

export interface PagoInscripcion {
  id: number;
  eventoId: number;
  galponId: number;
  codigoTicket: string;
  cantidadGallos: number;
  tarifaUnitariaSoles: number;
  totalSoles: number;
  metodoPago: string;
  numeroComprobante?: string | null;
  nombrePagador: string;
  observaciones?: string | null;
  fechaPago: string;
  nombreUsuarioCobrador: string;
  nombreGalpon: string;
  nombreDuenio: string;
  documentoIdentidad?: string | null;
  telefono?: string | null;
  ciudad: string;
  pais: string;
  anillosGallos: string[];
}

export interface ResumenPagosInscripcion {
  eventoId: number;
  tarifaInscripcionSoles: number;
  totalPagos: number;
  totalGallosPagados: number;
  totalRecaudadoSoles: number;
  recaudacionPorMetodo: Record<string, number>;
  pagos: PagoInscripcion[];
}

export interface GalloCombate {
  id: number;
  eventoId: number;
  galponId: number;
  numeroAnillo: string;
  pesoGramos: number;
  colorPluma: string;
  tipoArma: string;
  estadoSanitario: EstadoSanitarioGallo;
  motivoObservacion?: string;
  casillaJaula: string;
  fechaPesaje: string;
  participacionesPermitidas?: number;
  estadoParticipacion?: EstadoElegibilidadGallo;
  galpon?: Galpon;
}

export interface PeleaCombate {
  id: number;
  eventoId: number;
  numeroPelea: number;
  galloRojoId: number;
  galloAzulId: number;
  diferenciaPesoGramos: number;
  esPactoManual: boolean;
  tipoPelea?: TipoPelea;
  motivoPactoLibre?: string;
  montoApuestaPactadaSoles?: number;
  estado: EstadoPelea;
  resultado: ResultadoPelea;
  galloGanadorId?: number;
  galponGanadoraId?: number;
  duracionSegundos: number;
  sinLimiteTiempo?: boolean;
  tiempoLimitePersonalizadoSegundos?: number | null;
  motivoFin: MotivoFinalizacionPelea;
  notasJuez?: string;
  fechaInicio?: string;
  fechaInicioReloj?: string;
  fechaFinalizacion?: string;
  versionRegistro?: number;
  nombreJuezDictamen?: string;
  fechaDictamen?: string;
  ventanaApuestas?: VentanaApuestasEstado | null;
  galloRojo?: GalloCombate;
  galloAzul?: GalloCombate;
}

export interface ElementoLeaderboard {
  posicion: number;
  galponId: number;
  nombreGalpon: string;
  nombreDuenio: string;
  ciudad: string;
  pais: string;
  peleasDisputadas: number;
  peleasGanadas: number;
  peleasEmpatadas: number;
  peleasPerdidas: number;
  puntosTotales: number;
  tiempoTotalVictoriaSegundos: number;
  tiempoTotalVictoriaFormateado: string;
  empateTecnico?: boolean;
}

export interface PremioEspecial {
  titulo: string;
  descripcion: string;
  peleaId: number;
  numeroPelea: number;
  nombreGalponGanadora: string;
  nombreDuenio: string;
  duracionSegundos: number;
  duracionFormateada: string;
  motivoFin: string;
  motivoFinEtiqueta?: string;
}

export interface ResumenLiquidacionFinanciera {
  totalGallosRegistrados: number;
  tarifaInscripcionSoles: number;
  totalRecaudadoInscripcionesSoles: number;
  totalEntradasTaquillaVendidas: number;
  totalBoletosAdultoTaquilla?: number;
  totalNinosTaquilla?: number;
  precioEntradaTaquillaSoles: number;
  precioEntradaNinoSoles?: number;
  totalRecaudadoAdultosSoles?: number;
  totalRecaudadoNinosSoles?: number;
  totalRecaudadoTaquillaSoles: number;
  totalGeneralRecaudadoSoles: number;
  porcentajePozoPremios: number;
  pozoPremiosSoles: number;
  balanceNetoOrganizacionSoles: number;
  totalComisionApuestasSoles: number;
  totalEgresosTesoreriaSoles: number;
  resultadoNetoTesoreriaSoles: number;
}

export type EstadoCajaTesoreria = "SinAbrir" | "Abierta" | "Cerrada";

export type NaturalezaMovimientoTesoreria =
  | "RegistroOriginal"
  | "Anulacion"
  | "Correccion";

export type EstadoVigenciaMovimientoTesoreria =
  | "Vigente"
  | "Anulado"
  | "Reemplazado"
  | "RegistroAnulacion";

export type OrigenMovimientoTesoreria = "CajaPropia" | "SistemaApuestas";

export type TipoCorteCajaTesoreria = "Parcial" | "Cierre" | "Aclaracion";

export interface DesgloseMetodoTesoreria {
  metodoPago: string;
  esEfectivo: boolean;
  ingresosSoles: number;
  egresosSoles: number;
  netoSoles: number;
  cantidadMovimientos: number;
}

export interface DesgloseCategoriaTesoreria {
  tipo: TipoMovimientoTesoreria;
  categoria: string;
  totalSoles: number;
  cantidadMovimientos: number;
}

export interface AperturaCajaTesoreria {
  id: number;
  eventoId: number;
  fondoInicialEfectivoSoles: number;
  observaciones?: string;
  usuarioResponsableId: number;
  nombreUsuarioResponsable: string;
  nombreCompletoResponsable: string;
  rolResponsable: string;
  fechaApertura: string;
}

export interface PeticionAbrirCajaTesoreria {
  fondoInicialEfectivoSoles: number;
  observaciones?: string;
  claveIdempotencia?: string;
}

export interface EstadoCajaTesoreriaResumen {
  eventoId: number;
  estadoCaja: EstadoCajaTesoreria;
  aperturaActiva?: AperturaCajaTesoreria | null;
  ultimaApertura?: AperturaCajaTesoreria | null;
  ultimoCorte?: CorteCajaTesoreria | null;
  fondoInicialEfectivoSoles: number;
  efectivoEsperadoCajaSoles: number;
  saldoDigitalSoles: number;
  saldoTotalCajaSoles: number;
  aperturas: AperturaCajaTesoreria[];
}

export interface MovimientoTesoreria {
  id: number;
  eventoId: number;
  tipo: TipoMovimientoTesoreria;
  naturaleza?: NaturalezaMovimientoTesoreria;
  estadoVigencia?: EstadoVigenciaMovimientoTesoreria;
  origen?: OrigenMovimientoTesoreria;
  movimientoOrigenId?: number | null;
  aperturaCajaId?: number | null;
  raizCadenaId?: number;
  movimientoReemplazoId?: number | null;
  movimientoAnulacionId?: number | null;
  puedeAnularOCorregir?: boolean;
  categoria: string;
  concepto: string;
  montoSoles: number;
  metodoPago: string;
  numeroComprobante?: string;
  usuarioResponsableId?: number | null;
  nombreUsuarioResponsable: string;
  rolResponsable?: string | null;
  fechaRegistro: string;
  claveIdempotencia?: string;
  motivoAjuste?: string | null;
  anulado?: boolean;
  fechaAnulacion?: string;
  usuarioAnulacion?: string;
  motivoAnulacion?: string;
}

export interface PeticionCorregirMovimientoTesoreria {
  tipo: TipoMovimientoTesoreria;
  categoria: string;
  concepto: string;
  montoSoles: number;
  metodoPago: string;
  numeroComprobante?: string;
  motivo: string;
  claveIdempotencia?: string;
}

export interface ResumenTesoreria {
  eventoId: number;
  estadoCaja?: EstadoCajaTesoreria;
  aperturaActiva?: AperturaCajaTesoreria | null;
  fondoInicialEfectivoSoles?: number;
  totalIngresosSoles: number;
  totalIngresosPropiosCajaSoles?: number;
  totalEgresosSoles: number;
  saldoDisponibleSoles: number;
  efectivoEsperadoCajaSoles?: number;
  ingresosEfectivoVigentesSoles?: number;
  egresosEfectivoVigentesSoles?: number;
  saldoDigitalSoles?: number;
  totalAnuladoSoles: number;
  totalReemplazadoSoles?: number;
  cantidadVigentes?: number;
  cantidadAnulados?: number;
  cantidadCorregidos?: number;
  totalRecaudadoTaquillaSoles: number;
  totalComisionApuestasConciliadaSoles: number;
  totalComisionApuestasPendienteSoles: number;
  desglosePorMetodo?: DesgloseMetodoTesoreria[];
  desglosePorCategoria?: DesgloseCategoriaTesoreria[];
  movimientos: MovimientoTesoreria[];
}

export interface CorteCajaTesoreria {
  id: number;
  eventoId: number;
  tipoCorte?: TipoCorteCajaTesoreria;
  aperturaCajaId?: number | null;
  corteOrigenId?: number | null;
  saldoInicialSoles: number;
  ingresosEfectivoPeriodoSoles?: number;
  egresosEfectivoPeriodoSoles?: number;
  saldoSistemaSoles: number;
  efectivoContadoSoles: number;
  diferenciaSoles: number;
  totalDigitalPeriodoSoles?: number;
  cantidadMovimientosPeriodo?: number;
  desgloseMetodos?: DesgloseMetodoTesoreria[];
  desgloseDenominaciones?: Record<string, number> | null;
  observaciones?: string;
  usuarioResponsableId?: number | null;
  nombreUsuarioResponsable: string;
  rolResponsable?: string | null;
  fechaCorte: string;
}

export interface PeticionRegistrarCorteCaja {
  tipoCorte?: TipoCorteCajaTesoreria;
  efectivoContadoSoles: number;
  observaciones?: string;
  desgloseDenominaciones?: Record<string, number>;
  claveIdempotencia?: string;
}

export interface PeticionAclararCorteCaja {
  observaciones: string;
  efectivoRecontadoSoles?: number;
  claveIdempotencia?: string;
}

export interface PreviaCorteCaja {
  eventoId: number;
  estadoCaja: EstadoCajaTesoreria;
  aperturaCajaId?: number | null;
  fechaInicioPeriodo?: string | null;
  saldoInicialEfectivoSoles: number;
  ingresosEfectivoPeriodoSoles: number;
  egresosEfectivoPeriodoSoles: number;
  efectivoEsperadoSoles: number;
  totalDigitalPeriodoSoles: number;
  cantidadMovimientosPeriodo: number;
  desglosePorMetodoPeriodo: DesgloseMetodoTesoreria[];
}

export interface BitacoraTesoreriaRegistro {
  id: number;
  eventoId: number;
  aperturaCajaId?: number | null;
  tipoAccion: string;
  entidadAfectada: string;
  entidadId: number;
  entidadOrigenId?: number | null;
  montoSoles: number;
  metodoPago?: string | null;
  detalle: string;
  usuarioResponsableId: number;
  nombreUsuarioResponsable: string;
  nombreCompletoResponsable: string;
  rolResponsable: string;
  fechaRegistro: string;
}

export interface HistorialTesoreriaPaginado {
  eventoId: number;
  pagina: number;
  tamanoPagina: number;
  totalRegistros: number;
  totalPaginas: number;
  registros: BitacoraTesoreriaRegistro[];
}

export interface DesgloseTaquillaZonaLectura {
  tipoEntrada: string;
  cantidadBoletos: number;
  totalSoles: number;
}

export interface DesgloseTaquillaMetodoLectura {
  metodoPago: string;
  cantidadVentas: number;
  totalSoles: number;
}

export interface TotalesTaquillaLectura {
  cantidadVentas: number;
  totalBoletosVendidos: number;
  totalBoletosAdulto: number;
  totalNinos: number;
  totalRecaudadoAdultosSoles: number;
  totalRecaudadoNinosSoles: number;
  totalRecaudadoSoles: number;
  porZona: DesgloseTaquillaZonaLectura[];
  porMetodo: DesgloseTaquillaMetodoLectura[];
}

export interface TotalesInscripcionesLectura {
  totalGalponesRegistradas: number;
  totalGalponesActivas: number;
  totalGalponesSuspendidas: number;
  totalGallosRegistrados: number;
  totalGallosAprobados: number;
  tarifaInscripcionSoles: number;
  totalRecaudadoInscripcionesSoles: number;
  porcentajePozoPremios: number;
  pozoPremiosEstimadoSoles: number;
}

export interface ComisionPeleaLectura {
  peleaId: number;
  numeroPelea: number;
  nombreGalponRoja: string;
  nombreGalponAzul: string;
  totalAportadoSoles: number;
  comisionRetenidaSoles: number;
  conciliadaConTesoreria: boolean;
}

export interface TotalesApuestasLectura {
  totalAportesVigentes: number;
  totalAportadoSoles: number;
  pozoCasadoTotalSoles: number;
  totalPremiosPagadosSoles: number;
  totalDevolucionesSoles: number;
  totalPendienteEntregaSoles: number;
  totalComisionRetenidaSoles: number;
  totalComisionConciliadaSoles: number;
  totalComisionPendienteSoles: number;
  detallePeleas: ComisionPeleaLectura[];
}

export interface TotalesSistemaLectura {
  eventoId: number;
  nombreEvento: string;
  estadoEvento: EstadoEvento;
  fechaConsulta: string;
  taquilla: TotalesTaquillaLectura;
  inscripciones: TotalesInscripcionesLectura;
  apuestas: TotalesApuestasLectura;
  totalBrutoSistemaSoles: number;
  balanceNetoReferencialSoles: number;
}

export interface ReporteConsolidadoTesoreria {
  eventoId: number;
  numeroEvento: number;
  nombreEvento: string;
  fechaEvento: string;
  estadoEvento: EstadoEvento;
  nombreEmpresa: string;
  fechaGeneracion: string;
  generadoPor: string;
  estadoCaja: EstadoCajaTesoreriaResumen;
  resumenCaja: ResumenTesoreria;
  totalesSistema: TotalesSistemaLectura;
  cortes: CorteCajaTesoreria[];
  diferenciaAcumuladaCortesSoles: number;
  totalAccionesHistorial: number;
}

export interface ActaFinalEvento {
  evento: EventoGallera;
  cuadroHonor: ElementoLeaderboard[];
  peleaMasRapida?: PremioEspecial;
  historialPeleas: PeleaCombate[];
  peleasPactadasLibres?: PeleaCombate[];
  liquidacion: ResumenLiquidacionFinanciera;
  fechaEmision: string;
}

export interface ResultadoCotejo {
  peleasGeneradas: PeleaCombate[];
  gallosSinPareja: GalloCombate[];
  totalGallosEmparejados: number;
  totalPeleas: number;
  toleranciaAplicadaGramos: number;
  motivosSinPareja?: Record<number, string>;
}

export interface EventoActualizacionTorneo {
  eventoId: number;
  peleaId?: number;
  tipoEvento: string;
  fechaUtc: string;
}

// RBAC y Autenticación
export interface EmpresaColiseo {
  id: number;
  codigoAcceso: string;
  nombreComercial: string;
  razonSocial?: string;
  ruc?: string;
  ciudad: string;
  direccion?: string;
  telefono?: string;
  correoContacto?: string;
  activa: boolean;
  fechaRegistro: string;
  totalEventos: number;
  totalUsuariosActivos: number;
}

export interface PeticionActualizarEmpresa {
  nombreComercial: string;
  razonSocial?: string;
  ruc?: string;
  ciudad: string;
  direccion?: string;
  telefono?: string;
  correoContacto?: string;
}

export interface UsuarioSistema {
  id: number;
  empresaId?: number;
  eventoId?: number | null;
  nombreEvento?: string | null;
  origenRegistro?: string | null;
  fechaVinculacionClerk?: string | null;
  nombreUsuario: string;
  nombreCompleto: string;
  documentoIdentidad?: string;
  telefono?: string;
  correoElectronico?: string;
  fotoPerfilUrl?: string | null;
  proveedorAutenticacion?: string;
  rol: RolUsuario;
  nivelJerarquico?: number;
  rolEtiqueta?: string;
  activo: boolean;
  fechaCreacion: string;
  ultimoAcceso?: string;
  tieneCodigoRecuperacionVigente?: boolean;
  estadoInvitacion?: string;
  fechaUltimoEnvioInvitacion?: string;
  invitacionPendiente?: boolean;
}

export interface PeticionActualizarMiPerfil {
  nombreCompleto: string;
  documentoIdentidad?: string;
  telefono?: string;
  correoElectronico?: string;
}

export interface PeticionCambiarMiClave {
  claveActual: string;
  nuevaClave: string;
}

export interface RespuestaCodigoRecuperacion {
  codigoRecuperacion: string;
  expiraUtc: string;
  mensaje: string;
}

export interface PeticionRecuperarClave {
  codigoColiseo?: string;
  nombreUsuario: string;
  codigoRecuperacion: string;
  nuevaClave: string;
}

export interface PeticionCongelarPuesto {
  rol: RolUsuario;
  congelado: boolean;
  motivo: string;
}

export interface PeticionBlindarEvento {
  blindado: boolean;
  motivo: string;
}

export interface EstadoGobiernoEmpresa {
  puestosCongelados: RolUsuario[];
  eventoId?: number | null;
  nombreEvento?: string | null;
  estadoEvento?: EstadoEvento | null;
  eventoBlindadoPorDuenio: boolean;
  personalSubordinado: UsuarioSistema[];
  intervencionesRecientes: RegistroAuditoria[];
}

export interface RespuestaLogin {
  token: string;
  id: number;
  empresaId?: number;
  nombreEmpresa?: string;
  codigoColiseo?: string;
  nombreUsuario: string;
  nombreCompleto: string;
  correoElectronico?: string | null;
  fotoPerfilUrl?: string | null;
  proveedorAutenticacion?: string;
  rol: RolUsuario;
  nivelJerarquico?: number;
  rolEtiqueta: string;
}

export interface EstadoUsuarioComun {
  id: number;
  nombreUsuario: string;
  nombreCompleto: string;
  correoElectronico?: string | null;
  documentoIdentidad?: string | null;
  telefono?: string | null;
  rol: string;
  rolEtiqueta: string;
  esUsuarioComun: boolean;
  quiereSerDuenio: boolean;
  notaSolicitudDuenio?: string | null;
  fechaSolicitudDuenioUtc?: string | null;
  nombreComercialSolicitudDuenio?: string | null;
  ciudadSolicitudDuenio?: string | null;
  rucSolicitudDuenio?: string | null;
  telefonoEmpresaSolicitudDuenio?: string | null;
  motivoRechazoSolicitudDuenio?: string | null;
  whatsappSoporte?: string | null;
  correoSoporte?: string | null;
}

export interface PeticionActualizarSolicitudDuenio {
  documentoIdentidad: string;
  telefono: string;
  nombreComercial: string;
  ciudad: string;
  ruc?: string;
  telefonoEmpresa?: string;
  notaSolicitudDuenio?: string;
}

export interface ConfiguracionContactoPlataforma {
  telefonoWhatsapp: string | null;
  correoSoporte: string | null;
  actualizadoUtc: string | null;
}

export interface PeticionActualizarContactoPlataforma {
  telefonoWhatsapp: string;
  correoSoporte: string;
}

export interface OpcionColiseoAcceso {
  codigoColiseo: string;
  nombreEmpresa: string;
  ciudad: string;
  rolEtiqueta: string;
}

export interface PeticionLogin {
  codigoColiseo?: string;
  nombreUsuario: string;
  clave: string;
  dispositivoId?: string;
  etiquetaDispositivo?: string;
}

export interface PeticionSincronizarClerk {
  tokenClerk: string;
  tokenInvitacion?: string;
  codigoColiseo?: string;
  dispositivoId?: string;
  etiquetaDispositivo?: string;
  nombreComercial?: string;
  razonSocial?: string;
  ruc?: string;
  ciudad?: string;
  direccion?: string;
  telefonoEmpresa?: string;
  nombreCompletoDuenio?: string;
  documentoIdentidadDuenio?: string;
  telefonoDuenio?: string;
  correoRespaldo?: string;
  fotoPerfilUrlRespaldo?: string;
}

export interface RespuestaSincronizarClerk {
  requiereCompletarEmpresa: boolean;
  esUsuarioNuevo?: boolean;
  clerkUsuarioId?: string;
  correoDetectado?: string;
  nombreDetectado?: string;
  fotoPerfilUrl?: string;
  sesion?: RespuestaLogin;
}

export interface ResumenAuditoriaRol {
  rol: RolUsuario;
  cantidadAcciones: number;
  cantidadPorAdministrador?: number;
  cantidadPorDuenio?: number;
  montoTotalOperacionesSoles: number;
  ultimaActividad?: string;
}

export interface RegistroAuditoria {
  id: number;
  usuarioSistemaId: number;
  nombreUsuario: string;
  nombreCompleto: string;
  rol: RolUsuario;
  hechoPorAdministrador?: boolean;
  hechoPorDuenio?: boolean;
  eventoId?: number;
  modulo: string;
  accion: string;
  metodoHttp: string;
  ruta: string;
  registroId?: number;
  montoRegistradoSoles: number;
  codigoRespuesta: number;
  fechaRegistro: string;
}

export interface AuditoriaEvento {
  eventoId: number;
  pagina: number;
  tamanoPagina: number;
  cantidadTotalRegistros: number;
  resumenPorRol: ResumenAuditoriaRol[];
  registros: RegistroAuditoria[];
}

export interface PeticionCrearUsuario {
  nombreUsuario: string;
  nombreCompleto: string;
  clave: string;
  rol: RolUsuario;
  eventoId?: number | null;
  documentoIdentidad?: string;
  telefono?: string;
  correoElectronico?: string;
  enviarInvitacionCorreo?: boolean;
}

export interface DetalleInvitacionPublica {
  nombreColiseo: string;
  codigoColiseo: string;
  eventoId?: number | null;
  nombreEvento?: string | null;
  rolEtiqueta: string;
  nombreUsuario: string;
  nombreCompleto: string;
  fechaExpiracion: string;
  estaVigente: boolean;
}

export interface PeticionAceptarInvitacion {
  token: string;
  nuevaClave: string;
  dispositivoId?: string;
  etiquetaDispositivo?: string;
}

export interface RespuestaCrearUsuarioConInvitacion {
  usuario: UsuarioSistema;
  invitacionEnviada: boolean;
  errorCorreo?: string | null;
}

export interface PeticionActualizarUsuario {
  nombreCompleto: string;
  rol: RolUsuario;
  eventoId?: number | null;
  documentoIdentidad?: string;
  telefono?: string;
  correoElectronico?: string;
}

// Taquilla y Control de Entradas
export interface VentaTaquilla {
  id: number;
  eventoId: number;
  tipoEntrada: string;
  cantidadBoletos: number;
  cantidadNinos: number;
  precioUnitarioSoles: number;
  precioUnitarioNinoSoles: number;
  totalSoles: number;
  metodoPago: string;
  numeroComprobante?: string;
  nombreComprador?: string | null;
  fechaVenta: string;
  nombreUsuarioTaquillero: string;
}

export interface ResumenTaquilla {
  eventoId: number;
  totalBoletosVendidos: number;
  totalRecaudadoSoles: number;
  boletosPorTipo: Record<string, number>;
  recaudacionPorMetodo: Record<string, number>;
  ventas?: VentaTaquilla[];
  ultimasVentas?: VentaTaquilla[];
}

export type LadoApuesta = "Rojo" | "Azul";
export type EstadoAporteApuesta =
  | "Pendiente"
  | "EmparejadoParcial"
  | "EmparejadoTotal"
  | "Liquidado"
  | "Reembolsado"
  | "Cancelado";

export type ModalidadApuesta = "BolsaFifo" | "PactoDirecto" | "PactoGrupal";
export type EstadoPactoApuesta =
  | "PendienteCustodia"
  | "Vigente"
  | "Liquidado"
  | "Anulado";
export type EstadoVentanaApuestas =
  | "SinAbrir"
  | "Abierta"
  | "CuentaRegresivaCierre"
  | "CerradaPorTiempo"
  | "CerradaManual"
  | "CerradaPorInicioPelea";
export type CategoriaApuesta = "VentanaPublica" | "PactoDuenios";
export type EstadoElegibilidadGallo =
  | "Disponible"
  | "Programado"
  | "EnPelea"
  | "YaParticipo"
  | "HabilitadoReingreso"
  | "NoApto";

export interface VentanaApuestasEstado {
  id?: number | null;
  eventoId: number;
  peleaId?: number | null;
  numeroPelea?: number | null;
  nombreGalponRoja?: string | null;
  nombreGalponAzul?: string | null;
  estado: EstadoVentanaApuestas;
  estadoEtiqueta: string;
  duracionSegundos: number;
  fechaInicioUtc?: string | null;
  fechaFinProgramadaUtc?: string | null;
  fechaCierreRealUtc?: string | null;
  segundosRestantes: number;
  estaAbiertaVigente: boolean;
  enCuentaRegresiva?: boolean;
  sinLimiteTiempo?: boolean;
  pagosBloqueados: boolean;
  nombreUsuarioApertura?: string | null;
  nombreUsuarioCuentaRegresiva?: string | null;
  nombreUsuarioCierre?: string | null;
  motivoCierre?: string | null;
}

export interface VentanaApuestasTvPublica {
  estado: EstadoVentanaApuestas;
  estadoEtiqueta: string;
  peleaId?: number | null;
  numeroPelea?: number | null;
  nombreGalponRoja?: string | null;
  nombreGalponAzul?: string | null;
  duracionSegundos: number;
  fechaInicioUtc?: string | null;
  fechaFinProgramadaUtc?: string | null;
  segundosRestantes: number;
  enCuentaRegresiva?: boolean;
  sinLimiteTiempo?: boolean;
  pagosBloqueados: boolean;
  mensajeEstado: string;
}

export interface ElegibilidadGallo {
  galloId: number;
  galponId: number;
  numeroAnillo: string;
  casillaJaula: string;
  pesoGramos: number;
  colorPluma: string;
  tipoArma: string;
  nombreGalpon: string;
  nombreDuenio: string;
  documentoIdentidadDuenio?: string | null;
  telefonoDuenio?: string | null;
  estado: EstadoElegibilidadGallo;
  estadoEtiqueta: string;
  puedeCrearNuevaPelea: boolean;
  puedePactarEnPeleaProgramada: boolean;
  puedeReingresar: boolean;
  cantidadParticipacionesCompletadas: number;
  participacionesPermitidas: number;
  peleaProgramadaId?: number | null;
  peleaProgramadaNumero?: number | null;
  peleaEnCursoId?: number | null;
  peleaEnCursoNumero?: number | null;
  ultimaPeleaFinalizadaNumero?: number | null;
  motivo: string;
  motivoBloqueo?: string | null;
  estadoParticipacion?: EstadoElegibilidadGallo;
  estadoParticipacionEtiqueta?: string;
  reingresosCount?: number;
}

export interface PeticionReingresoGallo {
  pesoVerificadoGramos?: number;
  motivo: string;
}

export interface ReingresoGallo {
  id: number;
  eventoId: number;
  galloId: number;
  galponId: number;
  numeroAnillo: string;
  nombreGalpon: string;
  numeroParticipacionAutorizada: number;
  pesoVerificadoGramos: number;
  motivo: string;
  nombreUsuarioAutorizador: string;
  fechaAutorizacionUtc: string;
}

export interface PeticionRegistrarPactoDuenios {
  peleaId?: number | null;
  galloRojoId?: number;
  galloAzulId?: number;
  galponRojaId?: number;
  galponAzulId?: number;
  montoRojoSoles: number;
  montoAzulSoles: number;
  esGabela?: boolean;
  metodoPagoRojo: string;
  numeroComprobanteRojo?: string;
  metodoPagoAzul: string;
  numeroComprobanteAzul?: string;
  motivoPacto?: string;
  claveIdempotencia?: string;
  notas?: string;
}

export interface PeticionConfirmarCustodiaPacto {
  metodoPagoRojo: string;
  numeroComprobanteRojo?: string;
  metodoPagoAzul: string;
  numeroComprobanteAzul?: string;
  notas?: string;
}

export interface AporteApuesta {
  id: number;
  eventoId: number;
  peleaId: number;
  numeroPelea: number;
  pactoApuestaId?: number | null;
  codigoPacto?: string | null;
  modalidadRegistro?: ModalidadApuesta;
  modalidadRegistroEtiqueta?: string;
  categoriaApuesta?: CategoriaApuesta;
  galponId?: number | null;
  ventaTaquillaId?: number | null;
  lado: LadoApuesta;
  ladoEtiqueta: string;
  nombreApostador: string;
  documentoIdentidad?: string;
  telefono?: string;
  montoAportadoSoles: number;
  montoEmparejadoSoles: number;
  montoPendienteSoles: number;
  montoReembolsadoSoles: number;
  montoReembolsoAnticipadoEntregadoSoles: number;
  montoPremioPagadoSoles: number;
  montoComisionCobradaSoles: number;
  estado: EstadoAporteApuesta;
  estadoEtiqueta: string;
  metodoPago: string;
  numeroComprobante?: string;
  claveIdempotencia?: string;
  nombreUsuarioOperador: string;
  fechaRegistro: string;
  fechaLiquidacion?: string;
  fechaReembolsoAnticipado?: string;
  usuarioReembolsoAnticipado?: string;
  montoNetoEntregableSoles: number;
  montoPendienteEntregaSoles: number;
  entregado: boolean;
  fechaEntrega?: string;
  usuarioEntrega?: string;
  notas?: string;
  nombresContrapartes?: string[];
}

export interface PeticionAnularAporteApuesta {
  motivo?: string;
}

export interface PeticionRegistrarAporteApuesta {
  lado: LadoApuesta;
  nombreApostador: string;
  documentoIdentidad?: string;
  telefono?: string;
  montoSoles: number;
  metodoPago: string;
  numeroComprobante?: string;
  claveIdempotencia?: string;
  notas?: string;
  aporteContraparteId?: number;
  soloContraAporteElegido?: boolean;
  galponId?: number | null;
  ventaTaquillaId?: number | null;
}

export interface PeticionParticipantePacto {
  nombreApostador: string;
  documentoIdentidad?: string;
  telefono?: string;
  montoSoles: number;
  metodoPago: string;
  numeroComprobante?: string;
  notas?: string;
  galponId?: number | null;
  ventaTaquillaId?: number | null;
}

export interface PeticionRegistrarPactoDirecto {
  rojo: PeticionParticipantePacto;
  azul: PeticionParticipantePacto;
  esGabela?: boolean;
  claveIdempotencia?: string;
  notas?: string;
}

export interface PeticionRegistrarPactoGrupal {
  participantesRojo: PeticionParticipantePacto[];
  participantesAzul: PeticionParticipantePacto[];
  claveIdempotencia?: string;
  notas?: string;
}

export interface PeticionAnularPactoApuesta {
  motivo?: string;
}

export interface PeticionConciliarApuestasTesoreria {
  metodoPago: string;
  numeroComprobante?: string;
  observaciones?: string;
}

export interface EmparejamientoApuesta {
  id: number;
  eventoId: number;
  peleaId: number;
  pactoApuestaId?: number | null;
  codigoPacto?: string | null;
  modalidad?: ModalidadApuesta;
  modalidadEtiqueta?: string;
  aporteRojoId: number;
  nombreApostadorRojo: string;
  aporteAzulId: number;
  nombreApostadorAzul: string;
  montoEmparejadoSoles: number;
  montoRojoSoles?: number;
  montoAzulSoles?: number;
  pozoCalceSoles?: number;
  esGabela?: boolean;
  fechaEmparejamiento: string;
  estado: string;
  estadoEtiqueta: string;
  montoComisionSoles: number;
  fechaLiquidacion?: string;
}

export interface PactoApuesta {
  id: number;
  eventoId: number;
  peleaId: number;
  numeroPelea: number;
  codigoPacto: string;
  modalidad: ModalidadApuesta;
  modalidadEtiqueta: string;
  categoriaApuesta?: CategoriaApuesta;
  galponRojaId?: number | null;
  galponAzulId?: number | null;
  galloRojoId?: number | null;
  galloAzulId?: number | null;
  nombreGalponRoja?: string | null;
  nombreGalponAzul?: string | null;
  nombreDuenioRojo?: string | null;
  nombreDuenioAzul?: string | null;
  numeroAnilloRojo?: string | null;
  numeroAnilloAzul?: string | null;
  esGabela: boolean;
  montoRojoSoles?: number;
  montoAzulSoles?: number;
  montoTotalRojoSoles: number;
  montoTotalAzulSoles: number;
  pozoTotalSoles: number;
  estado: EstadoPactoApuesta;
  estadoEtiqueta: string;
  nombreUsuarioOperador: string;
  fechaRegistro: string;
  fechaAnulacion?: string;
  usuarioAnulacion?: string;
  motivoAnulacion?: string;
  notas?: string;
  aportesRojos: AporteApuesta[];
  aportesAzules: AporteApuesta[];
  emparejamientos: EmparejamientoApuesta[];
}

export interface ResultadoLiquidacionApuestas {
  peleaId: number;
  numeroPelea: number;
  resultadoOficial: string;
  mensajeResultado: string;
  totalEmparejadoSoles: number;
  comisionRetenidaSoles: number;
  totalPremiosSoles: number;
  totalDevolucionesSoles: number;
  aportesLiquidados: AporteApuesta[];
}

export interface ResumenApuestasPelea {
  peleaId: number;
  numeroPelea: number;
  galloRojoId: number;
  nombreGalloRojo: string;
  nombreGalponRoja: string;
  galloAzulId: number;
  nombreGalloAzul: string;
  nombreGalponAzul: string;
  estadoPelea: string;
  estadoPeleaEtiqueta: string;
  resultadoOficial: string;
  resultadoOficialEtiqueta: string;
  estaFinalizada: boolean;
  estaLiquidada: boolean;
  esPeleaSinSuelta?: boolean;
  totalAportadoRojoSoles: number;
  totalAportadoAzulSoles: number;
  totalAportadoGeneralSoles: number;
  totalEmparejadoSoles: number;
  pozoCasadoTotalSoles?: number;
  pendienteRojoSoles: number;
  pendienteAzulSoles: number;
  porcentajeComisionApuesta: number;
  porcentajeComisionEmpate: number;
  comisionEstimadaSoles: number;
  comisionRetenidaSoles: number;
  totalPremiosPagadosSoles: number;
  totalDevolucionesSoles: number;
  cantidadAportesVigentes: number;
  cantidadAportesAnulados: number;
  cantidadPendientesEntrega: number;
  conciliadaConTesoreria: boolean;
  ventanaApuestas?: VentanaApuestasEstado | null;
  estadoVentanaApuestas?: EstadoVentanaApuestas;
  estadoVentanaApuestasEtiqueta?: string;
  registrosPublicosHabilitados?: boolean;
  pagosBloqueados?: boolean;
  motivoBloqueoPagos?: string | null;
  anilloRojo?: string | null;
  anilloAzul?: string | null;
  pendientesEntregaCount?: number;
  aportesRojos: AporteApuesta[];
  aportesAzules: AporteApuesta[];
  emparejamientos: EmparejamientoApuesta[];
  pactos?: PactoApuesta[];
}

export interface ResumenApuestasEvento {
  eventoId: number;
  nombreEvento: string;
  porcentajeComisionApuesta: number;
  porcentajeComisionEmpate: number;
  totalAportesCount: number;
  totalAportadoSoles: number;
  totalEmparejadoSoles: number;
  pozoCasadoTotalSoles?: number;
  totalComisionRetenidaSoles: number;
  totalComisionPendienteConciliarSoles: number;
  totalPremiosPagadosSoles: number;
  totalDevolucionesSoles: number;
  totalPendientesEntregaCount: number;
  totalPendienteEntregaSoles: number;
  peleas: ResumenApuestasPelea[];
}

export type ResumenPeleaApuestasLigero = Omit<
  ResumenApuestasPelea,
  "aportesRojos" | "aportesAzules" | "emparejamientos" | "pactos"
> & {
  estadoVentanaApuestas?: EstadoVentanaApuestas;
  estadoVentanaApuestasEtiqueta?: string;
  ventanaApuestasFinUtc?: string | null;
};

export interface ResumenApuestasEventoLigero {
  eventoId: number;
  nombreEvento: string;
  porcentajeComisionApuesta: number;
  porcentajeComisionEmpate: number;
  totalAportesCount: number;
  totalAportadoSoles: number;
  totalEmparejadoSoles: number;
  pozoCasadoTotalSoles?: number;
  totalComisionRetenidaSoles: number;
  totalComisionPendienteConciliarSoles: number;
  totalPremiosPagadosSoles: number;
  totalDevolucionesSoles: number;
  totalPendientesEntregaCount: number;
  totalPendienteEntregaSoles: number;
  duracionVentanaApuestasSegundos?: number;
  abrirVentanaApuestasAlIniciar?: boolean;
  ventanaActivaEvento?: VentanaApuestasEstado | null;
  pagosBloqueados?: boolean;
  motivoBloqueoPagos?: string | null;
  pactosPendientesCustodia?: PactoApuesta[];
  peleas: ResumenPeleaApuestasLigero[];
}

export interface ResultadoEntregaLoteApuestas {
  cantidadEntregada: number;
  montoTotalEntregadoSoles: number;
  aportesActualizados: AporteApuesta[];
}

export interface ResultadoConciliacionLote {
  cantidadPeleasConciliadas: number;
  montoTotalConciliadoSoles: number;
  movimientosGenerados: MovimientoTesoreria[];
}

export interface ApostadorFrecuente {
  nombreApostador: string;
  documentoIdentidad?: string;
  telefono?: string;
  galponId?: number | null;
  ventaTaquillaId?: number | null;
  origen?: string;
  origenes?: string[];
  detalleOrigen?: string | null;
  cantidadAportes: number;
  totalApostadoSoles: number;
  totalPendienteEntregaSoles: number;
  ultimoAporte: string;
}

export interface CobroApostadorAporte {
  aporteId: number;
  peleaId: number;
  numeroPelea: number;
  nombreGalponRoja: string;
  nombreGalponAzul: string;
  estadoPelea: string;
  estadoPeleaEtiqueta: string;
  resultadoOficial: string;
  resultadoOficialEtiqueta: string;
  lado: LadoApuesta;
  nombreApostador: string;
  documentoIdentidad?: string;
  telefono?: string;
  montoAportadoSoles: number;
  montoEmparejadoSoles: number;
  montoPremioPagadoSoles: number;
  montoReembolsadoSoles: number;
  montoReembolsoAnticipadoEntregadoSoles: number;
  montoPendienteEntregaSoles: number;
  montoRemanenteSinCalceSoles: number;
  estado: EstadoAporteApuesta;
  estadoEtiqueta: string;
  entregado: boolean;
  fechaRegistro: string;
  fechaEntrega?: string;
}

export interface ResumenBusquedaApostadores {
  apostadores: ApostadorFrecuente[];
  aportesCoincidentes: CobroApostadorAporte[];
}

export interface CajaApuestasMetodo {
  metodoPago: string;
  cantidadAportes: number;
  totalRecaudadoSoles: number;
}

export interface ResumenCajaApuestas {
  eventoId: number;
  totalRecaudadoSoles: number;
  totalReembolsosAnticipadosSoles: number;
  totalEntregasFinalesPagadasSoles: number;
  totalSalidasEntregadasSoles: number;
  totalComisionesRetenidasSoles: number;
  totalComisionesConciliadasSoles: number;
  totalComisionesPendientesConciliarSoles: number;
  saldoCustodiaEnJuegoSoles: number;
  totalPendienteEntregaGanadoresSoles: number;
  saldoNetoEnCajaApuestasSoles: number;
  ingresosPorMetodo: CajaApuestasMetodo[];
}

export interface EventoActualizacionApuestas {
  eventoId: number;
  peleaId?: number;
  tipoEvento: string;
  fechaUtc: string;
}

export type TipoZonaEntrada = 'General' | 'Estandar' | 'Balcon';

export interface PeticionVentaTaquilla {
  eventoId: number;
  tipoEntrada: TipoZonaEntrada;
  cantidadBoletos: number;
  cantidadNinos: number;
  metodoPago: string;
  numeroComprobante?: string;
  nombreComprador: string;
}

// Pantalla TV Coliseo
export interface DatosTvEnVivo {
  evento: EventoGallera;
  peleaActual?: PeleaCombate;
  peleaSiguiente?: PeleaCombate;
  peleaEnPreparacion?: PeleaCombate;
  ultimaPeleaFinalizada?: PeleaCombate;
  ventanaApuestas?: VentanaApuestasEstado | null;
  topLeaderboard: ElementoLeaderboard[];
  totalPeleasTorneo: number;
  totalPeleasFinalizadas: number;
  totalPeleasPactadasLibres: number;
}

export interface EventoTvPublico {
  id?: number;
  nombre: string;
  codigoPublico: string;
  estado: EstadoEvento;
  tiempoLimiteSegundos: number;
}

export interface GalponTvPublica {
  nombreGalpon: string;
  nombreDuenio: string;
  ciudad: string;
  pais: string;
}

export interface GalloTvPublico {
  numeroAnillo: string;
  casillaJaula: string;
  pesoGramos: number;
  colorPluma: string;
  tipoArma: string;
  galpon?: GalponTvPublica | null;
}

export interface PeleaTvPublica {
  id: number;
  numeroPelea: number;
  estado: EstadoPelea;
  tipoPelea: TipoPelea;
  resultado: ResultadoPelea;
  motivoFin: MotivoFinalizacionPelea;
  duracionSegundos: number;
  sinLimiteTiempo?: boolean;
  tiempoLimitePersonalizadoSegundos?: number | null;
  fechaFinalizacion?: string | null;
  montoApuestaPactadaSoles?: number | null;
  galloRojo?: GalloTvPublico | null;
  galloAzul?: GalloTvPublico | null;
}

export interface ElementoRankingTvPublico {
  posicion: number;
  galponId: number;
  nombreGalpon: string;
  nombreDuenio?: string;
  ciudad?: string;
  pais?: string;
  peleasDisputadas?: number;
  peleasGanadas?: number;
  peleasEmpatadas?: number;
  peleasPerdidas?: number;
  puntosTotales: number;
  tiempoTotalVictoriaSegundos?: number;
  tiempoTotalVictoriaFormateado: string;
  esEmpateTecnico?: boolean;
}

export interface PeleaMasRapidaTvPublica {
  numeroPelea: number;
  nombreGalpon: string;
  nombreDuenio?: string;
  duracionSegundos: number;
  duracionFormateada: string;
  motivoFinEtiqueta?: string;
  empatesAdicionales?: number[];
}

export interface DatosTvPublico {
  evento: EventoTvPublico;
  estadoEvento?: EstadoEvento;
  hayPeleaEnEjecucion: boolean;
  peleaActual?: PeleaTvPublica | null;
  peleaSiguiente?: PeleaTvPublica | null;
  peleaEnPreparacion?: PeleaTvPublica | null;
  ultimaPeleaFinalizada?: PeleaTvPublica | null;
  ventanaApuestas?: VentanaApuestasTvPublica | null;
  topLeaderboard: ElementoRankingTvPublico[];
  peleaMasRapida?: PeleaMasRapidaTvPublica | null;
  totalPeleasTorneo: number;
  totalPeleasFinalizadas: number;
  totalPeleasOficiales?: number;
  peleasOficialesConcluidas?: number;
}

// Petición Pacto Libre Extra-Torneo
export interface PeticionPactoLibre {
  eventoId: number;
  galloRojoId: number;
  galloAzulId: number;
  motivoPactoLibre: string;
  montoApuestaPactadaSoles?: number;
}

// ============================================================================
// Panel de Administración del Propietario de la Plataforma (Cero acceso a empresas)
// ============================================================================

export interface ResumenPersonasPlataforma {
  totalPersonasRegistradas: number;
  totalTitularesRegistrados: number;
  totalPersonalOperativo: number;
  totalPersonasActivas: number;
  totalSuspendidasPorPlataforma: number;
  totalInactivas: number;
  totalAutenticacionClerk: number;
  totalAutenticacionLocal: number;
  totalInvitacionesPendientes: number;
  totalActivasUltimas24Horas: number;
  totalNuevasUltimos30Dias: number;
  whatsappSoporte?: string | null;
  correoSoporte?: string | null;
  fechaConsulta: string;
}

export interface PersonaRegistradaPlataforma {
  id: number;
  nombreUsuario: string;
  nombreCompleto: string;
  documentoIdentidad?: string | null;
  telefono?: string | null;
  correoElectronico?: string | null;
  fotoPerfilUrl?: string | null;
  proveedorAutenticacion: string;
  tieneVinculoClerk: boolean;
  categoriaPersona: "Titular" | "Operador";
  rol: RolUsuario;
  rolEtiqueta: string;
  nivelJerarquico: number;
  origenRegistro: string;
  activo: boolean;
  suspendidoPorPlataforma: boolean;
  motivoSuspensionPlataforma?: string | null;
  fechaSuspensionPlataforma?: string | null;
  tieneCodigoRecuperacionVigente: boolean;
  estadoInvitacion?: string | null;
  invitacionPendiente: boolean;
  fechaUltimoEnvioInvitacion?: string | null;
  fechaRegistro: string;
  ultimoAcceso?: string | null;
  versionSesion: number;
}

export interface ListadoPersonasPlataformaPaginado {
  pagina: number;
  tamanoPagina: number;
  totalRegistros: number;
  totalPaginas: number;
  personas: PersonaRegistradaPlataforma[];
}

export interface PeticionActualizarPersonaPlataforma {
  nombreCompleto: string;
  documentoIdentidad?: string;
  telefono?: string;
  correoElectronico?: string;
  motivo?: string;
}

export interface PeticionSuspenderPersonaPlataforma {
  suspendido: boolean;
  motivo: string;
}

export interface PeticionCambiarEstadoActivoPersona {
  activo: boolean;
  motivo: string;
}

export interface PeticionRestablecerClavePersonaPlataforma {
  nuevaClave: string;
  motivo?: string;
}

export interface BitacoraPlataformaRegistro {
  id: number;
  propietarioId: number;
  nombreUsuarioPropietario: string;
  nombreCompletoPropietario: string;
  usuarioAfectadoId?: number | null;
  nombreUsuarioAfectado: string;
  nombrePersonaAfectada: string;
  tipoAccion: string;
  motivo: string;
  detalle?: string | null;
  fechaRegistro: string;
}

export interface HistorialBitacoraPlataformaPaginado {
  pagina: number;
  tamanoPagina: number;
  totalRegistros: number;
  totalPaginas: number;
  registros: BitacoraPlataformaRegistro[];
}

export interface DuenioResumenPlataforma {
  usuarioId: number;
  empresaId: number;
  nombreCompleto: string;
  nombreUsuario: string;
  correoElectronico?: string | null;
  telefono?: string | null;
  nombreColiseo: string;
  ciudad: string;
  cantidadPersonasEmpresa: number;
  cantidadOperadoresEmpresa: number;
  activo: boolean;
  suspendidoPorPlataforma: boolean;
  motivoSuspensionPlataforma?: string | null;
  fechaSuspensionPlataforma?: string | null;
  fechaRegistro: string;
  ultimoAcceso?: string | null;
}

export interface ListadoDueniosPlataforma {
  totalDuenios: number;
  totalPersonasEnEmpresas: number;
  totalDueniosSuspendidos: number;
  whatsappSoporte?: string | null;
  correoSoporte?: string | null;
  duenios: DuenioResumenPlataforma[];
}

export interface UsuarioComunResumenPlataforma {
  id: number;
  nombreUsuario: string;
  nombreCompleto: string;
  correoElectronico?: string | null;
  telefono?: string | null;
  documentoIdentidad?: string | null;
  proveedorAutenticacion: string;
  quiereSerDuenio: boolean;
  notaSolicitudDuenio?: string | null;
  fechaSolicitudDuenioUtc?: string | null;
  nombreComercialSolicitudDuenio?: string | null;
  ciudadSolicitudDuenio?: string | null;
  rucSolicitudDuenio?: string | null;
  telefonoEmpresaSolicitudDuenio?: string | null;
  motivoRechazoSolicitudDuenio?: string | null;
  activo: boolean;
  suspendidoPorPlataforma: boolean;
  fechaRegistro: string;
  ultimoAcceso?: string | null;
}

export interface ListadoUsuariosComunesPlataforma {
  totalUsuariosComunes: number;
  totalSolicitantes: number;
  pagina: number;
  tamanoPagina: number;
  totalPaginas: number;
  whatsappSoporte?: string | null;
  correoSoporte?: string | null;
  usuarios: UsuarioComunResumenPlataforma[];
}

export interface PeticionAsignarDuenioPlataforma {
  nombreComercial: string;
  ciudad: string;
  ruc?: string;
  telefonoEmpresa?: string;
}

export interface PeticionRechazarSolicitudDuenio {
  motivo: string;
}

export interface EventoPortadaPublica {
  nombre: string;
  nombreColiseo: string;
  ciudad: string;
  ubicacion?: string | null;
  fecha: string;
  estado: EstadoEvento;
  totalGalpones: number;
  totalPeleas: number;
  peleasFinalizadas: number;
  codigoPublicoTv?: string | null;
}

export interface PeleaPortadaPublica {
  numeroPelea: number;
  estado: EstadoPelea;
  galponRojo: string;
  galponAzul: string;
  anilloRojo: string;
  anilloAzul: string;
  codigoPublicoTv?: string | null;
}

export interface ResumenPortadaPublica {
  fechaConsultaUtc: string;
  totalColiseosActivos: number;
  totalEventosActivos: number;
  totalPeleasRegistradas: number;
  eventoDestacadoEnVivo?: EventoPortadaPublica | null;
  peleaDestacadaEnVivo?: PeleaPortadaPublica | null;
  eventosCartelera: EventoPortadaPublica[];
}

export interface EventoResumenDepuracion {
  id: number;
  numeroEvento: number;
  nombre: string;
  fecha: string;
  estado: string;
  empresaNombre: string;
}

export interface UsuarioEliminadoDepuracion {
  usuarioId: number;
  nombreUsuario: string;
  nombreCompleto: string;
  rolEtiqueta: string;
  nombreEmpresa: string;
  motivo: string;
}

export interface EmpresaEliminadaDepuracion {
  empresaId: number;
  nombreComercial: string;
  codigoColiseo: string;
  motivo: string;
}

export interface DesgloseTablasDepuracion {
  eventos: number;
  galpones: number;
  gallos: number;
  peleas: number;
  dictamenes: number;
  reingresos: number;
  ventasTaquilla: number;
  ventanasApuesta: number;
  pactosApuesta: number;
  aportesApuesta: number;
  emparejamientosApuesta: number;
  aperturasCaja: number;
  movimientosTesoreria: number;
  cortesCaja: number;
  bitacoraTesoreria: number;
  registrosAuditoria: number;
  usuarios: number;
  empresas: number;
}

export interface DetalleActaDepuracion {
  eventosEliminados: EventoResumenDepuracion[];
  eventosConservados: EventoResumenDepuracion[];
  usuariosEliminados: UsuarioEliminadoDepuracion[];
  empresasEliminadas: EmpresaEliminadaDepuracion[];
  desglose: DesgloseTablasDepuracion;
}

export interface ActaDepuracionDatos {
  id: number;
  codigoActa: string;
  ambito: "Empresa" | "Plataforma" | string;
  tipoOperacion: string;
  tipoOperacionEtiqueta: string;
  empresaId?: number | null;
  nombreEmpresa: string;
  codigoColiseo: string;
  rucEmpresa?: string | null;
  ejecutadoPorUsuario: string;
  ejecutadoPorNombre: string;
  ejecutadoPorRol: string;
  motivo: string;
  fechaEjecucionUtc: string;
  totalEventosAntes: number;
  totalEventosEliminados: number;
  totalEventosConservados: number;
  totalUsuariosEliminados: number;
  totalEmpresasEliminadas: number;
  totalRegistrosEliminados: number;
  totalTaquillaEliminadaSoles: number;
  totalComisionesEliminadasSoles: number;
  totalMovimientosNetoSoles: number;
  huellaSha256: string;
  detalle: DetalleActaDepuracion;
}

export interface PreviaDepuracionEmpresa {
  empresaId: number;
  nombreEmpresa: string;
  codigoColiseo: string;
  limiteEventosPermitidos: number;
  totalEventosActuales: number;
  eventosExcedentes: number;
  excedeLimite: boolean;
  eventosConservar: EventoResumenDepuracion[];
  eventosEliminarPorRetencion: EventoResumenDepuracion[];
  eventosCerradosEliminables: EventoResumenDepuracion[];
  conteoEstimadoRetencion: DesgloseTablasDepuracion;
  totalRegistrosEstimadosRetencion: number;
  totalTaquillaEliminableSoles: number;
  totalComisionesEliminablesSoles: number;
}

export interface SugerenciaCuentaInexistente {
  usuarioId: number;
  nombreCompleto: string;
  nombreUsuario: string;
  correoElectronico?: string | null;
  rolEtiqueta: string;
  empresaId: number;
  nombreEmpresa: string;
  codigoColiseo: string;
  razonSugerencia: string;
  razonEtiqueta: string;
  ultimoAcceso?: string | null;
  diasSinActividad: number;
  eliminableDirectamente: boolean;
}

export interface SugerenciaEmpresaDepuracion {
  empresaId: number;
  nombreComercial: string;
  codigoColiseo: string;
  ciudad: string;
  activa: boolean;
  totalEventos: number;
  eventosExcedentesSobreDos: number;
  totalUsuarios: number;
  diasSinActividad: number;
  esEmpresaAbandonada: boolean;
  razonSugerencia: string;
}

export interface ResumenSugerenciasPlataforma {
  limiteEventosPorEmpresa: number;
  diasUmbralInactividad: number;
  totalSugerenciasPendientes: number;
  fechaConsulta: string;
  cuentasSugeridasEliminar: SugerenciaCuentaInexistente[];
  empresasAbandonadasSugeridas: SugerenciaEmpresaDepuracion[];
  empresasConExcesoEventos: SugerenciaEmpresaDepuracion[];
}
