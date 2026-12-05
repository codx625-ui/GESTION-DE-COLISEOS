import {
  ActaFinalEvento,
  AperturaCajaTesoreria,
  AuditoriaEvento,
  AporteApuesta,
  CorteCajaTesoreria,
  DatosTvEnVivo,
  DatosTvPublico,
  DetalleInvitacionPublica,
  ElegibilidadGallo,
  ElementoLeaderboard,
  EmpresaColiseo,
  EstadoCajaTesoreriaResumen,
  EstadoEvento,
  EstadoGobiernoEmpresa,
  EstadoUsuarioComun,
  ConfiguracionContactoPlataforma,
  EventoGallera,
  GalloCombate,
  HistorialTesoreriaPaginado,
  PeleaCombate,
  PeticionAceptarInvitacion,
  PeticionAclararCorteCaja,
  PeticionAbrirCajaTesoreria,
  PeticionActualizarEmpresa,
  PeticionActualizarMiPerfil,
  PeticionActualizarUsuario,
  PeticionActualizarSolicitudDuenio,
  PeticionActualizarContactoPlataforma,
  PeticionAsignarDuenioPlataforma,
  PeticionBlindarEvento,
  PeticionCambiarMiClave,
  PeticionCongelarPuesto,
  PeticionCorregirMovimientoTesoreria,
  PeticionCrearUsuario,
  OpcionColiseoAcceso,
  PeticionLogin,
  PeticionPactoLibre,
  PeticionRecuperarClave,
  PeticionConciliarApuestasTesoreria,
  PeticionAnularAporteApuesta,
  PeticionAnularPactoApuesta,
  PeticionRegistrarAporteApuesta,
  PeticionRegistrarPactoDirecto,
  PeticionRegistrarPactoDuenios,
  PeticionRegistrarPactoGrupal,
  PeticionConfirmarCustodiaPacto,
  PeticionReingresoGallo,
  PactoApuesta,
  PeticionRegistrarCorteCaja,
  PeticionRegistrarGalpon,
  PeticionRegistrarPagoInscripcion,
  PagoInscripcion,
  ResumenPagosInscripcion,
  PeticionSincronizarClerk,
  PeticionVentaTaquilla,
  PreviaCorteCaja,
  ReingresoGallo,
  MovimientoTesoreria,
  ReporteConsolidadoTesoreria,
  ResumenApuestasEvento,
  ResumenApuestasEventoLigero,
  ResumenApuestasPelea,
  ResumenBusquedaApostadores,
  ResumenCajaApuestas,
  ResumenTesoreria,
  RespuestaCodigoRecuperacion,
  RespuestaCrearUsuarioConInvitacion,
  ResultadoConciliacionLote,
  ResultadoEntregaLoteApuestas,
  ResultadoLiquidacionApuestas,
  TipoMovimientoTesoreria,
  TotalesSistemaLectura,
  PremioEspecial,
  RespuestaLogin,
  RespuestaSincronizarClerk,
  ResumenLiquidacionFinanciera,
  ResumenTaquilla,
  RolUsuario,
  TipoPelea,
  Galpon,
  UsuarioSistema,
  VentanaApuestasEstado,
  VentaTaquilla,
  esRolDirectivo,
  ResumenPersonasPlataforma,
  ListadoPersonasPlataformaPaginado,
  PersonaRegistradaPlataforma,
  DuenioResumenPlataforma,
  PeticionActualizarPersonaPlataforma,
  PeticionSuspenderPersonaPlataforma,
  PeticionCambiarEstadoActivoPersona,
  PeticionRestablecerClavePersonaPlataforma,
  PeticionRechazarSolicitudDuenio,
  HistorialBitacoraPlataformaPaginado,
  ListadoDueniosPlataforma,
  ListadoUsuariosComunesPlataforma,
  ResumenPortadaPublica,
  PreviaDepuracionEmpresa,
  ActaDepuracionDatos,
  ResumenSugerenciasPlataforma,
} from "@/types/gallera";
import { obtenerModoAdministradorActual } from "@/contexto/ModoAdministradorContexto";

export const URL_BASE_API_CRUDA =
  process.env.NEXT_PUBLIC_API_URL || "http://localhost:5269/api";

function resolverUrlBaseApi(urlCruda: string): string {
  const limpia = urlCruda.trim().replace(/\/+$/, "");
  if (typeof window !== "undefined" && process.env.NODE_ENV === "production") {
    try {
      const parsed = new URL(limpia);
      const esLocal =
        parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1";
      if (parsed.protocol !== "https:" && !esLocal) {
        throw new Error(
          "La URL pública de la API en producción debe utilizar HTTPS."
        );
      }
    } catch (error) {
      if (error instanceof Error && error.message.includes("HTTPS")) {
        throw error;
      }
    }
  }
  return limpia;
}

export const URL_BASE_API = resolverUrlBaseApi(URL_BASE_API_CRUDA);

export class ErrorApi extends Error {
  readonly estadoHttp: number;
  readonly eventoFinalizado?: boolean;
  readonly cuentaSuspendida?: boolean;
  readonly motivoSuspension?: string;
  readonly whatsappSoporte?: string;
  readonly correoSoporte?: string;
  readonly sesionActivaEnOtroDispositivo?: boolean;
  readonly etiquetaDispositivo?: string;
  readonly accesoRapidoInvalido?: boolean;
  readonly requiereSeleccionColiseo?: boolean;
  readonly coliseosDisponibles?: OpcionColiseoAcceso[];

  constructor(
    mensaje: string,
    estadoHttp: number,
    eventoFinalizado: boolean = false,
    extra?: {
      cuentaSuspendida?: boolean;
      motivoSuspension?: string;
      whatsappSoporte?: string;
      correoSoporte?: string;
      sesionActivaEnOtroDispositivo?: boolean;
      etiquetaDispositivo?: string;
      accesoRapidoInvalido?: boolean;
      requiereSeleccionColiseo?: boolean;
      coliseosDisponibles?: OpcionColiseoAcceso[];
    }
  ) {
    super(mensaje);
    this.name = "ErrorApi";
    this.estadoHttp = estadoHttp;
    this.eventoFinalizado = eventoFinalizado;
    this.cuentaSuspendida = extra?.cuentaSuspendida;
    this.motivoSuspension = extra?.motivoSuspension;
    this.whatsappSoporte = extra?.whatsappSoporte;
    this.correoSoporte = extra?.correoSoporte;
    this.sesionActivaEnOtroDispositivo = extra?.sesionActivaEnOtroDispositivo;
    this.etiquetaDispositivo = extra?.etiquetaDispositivo;
    this.accesoRapidoInvalido = extra?.accesoRapidoInvalido;
    this.requiereSeleccionColiseo = extra?.requiereSeleccionColiseo;
    this.coliseosDisponibles = extra?.coliseosDisponibles;
  }
}

function generarClaveIdempotencia(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `idemp-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 14)}`;
}

export function obtenerTokenSesion(): string | null {
  if (typeof window === "undefined") return null;

  const sesionGuardada =
    localStorage.getItem("sesion_usuario_gallera") ||
    sessionStorage.getItem("sesion_usuario_gallera");
  if (!sesionGuardada) return null;

  try {
    const sesion = JSON.parse(sesionGuardada) as { token?: unknown };
    return typeof sesion.token === "string" ? sesion.token : null;
  } catch {
    return null;
  }
}

function obtenerRolSesionActual(): RolUsuario | null {
  if (typeof window === "undefined") return null;
  const sesionGuardada =
    localStorage.getItem("sesion_usuario_gallera") ||
    sessionStorage.getItem("sesion_usuario_gallera");
  if (!sesionGuardada) return null;

  try {
    const sesion = JSON.parse(sesionGuardada) as { rol?: unknown };
    return typeof sesion.rol === "string" ? (sesion.rol as RolUsuario) : null;
  } catch {
    return null;
  }
}

function esRutaOperativaProtegida(ruta: string): boolean {
  const normalizada = ruta.toLowerCase();
  return (
    normalizada.startsWith("/taquilla") ||
    normalizada.startsWith("/galpones") ||
    normalizada.startsWith("/gallos") ||
    normalizada.startsWith("/pagos-inscripcion") ||
    normalizada.startsWith("/cotejo") ||
    normalizada.startsWith("/peleas") ||
    normalizada.startsWith("/apuestas") ||
    normalizada.startsWith("/liquidacion") ||
    normalizada.startsWith("/tesoreria")
  );
}

export const NOMBRE_EVENTO_CONEXION_API = "coliseo:conexion-api";
export const NOMBRE_EVENTO_SESION_EXPIRADA = "coliseo:sesion-expirada";

export interface DetalleEventoConexionApi {
  conectado: boolean;
  mensaje?: string;
}

export function esErrorConexionApi(mensaje?: string | null): boolean {
  if (!mensaje) return false;
  const texto = mensaje.toLowerCase();
  return (
    texto.includes("no se pudo conectar con el servidor") ||
    texto.includes("sin conexión con la api") ||
    texto.includes("failed to fetch") ||
    texto.includes("networkerror")
  );
}

export function notificarEstadoConexionApi(
  conectado: boolean,
  mensaje?: string
) {
  if (typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<DetalleEventoConexionApi>(NOMBRE_EVENTO_CONEXION_API, {
      detail: { conectado, mensaje },
    })
  );
}

async function peticion<T>(ruta: string, opciones?: RequestInit): Promise<T> {
  const metodo = (opciones?.method || "GET").toUpperCase();
  const rolSesion = obtenerRolSesionActual();
  const modoAdmin = esRolDirectivo(rolSesion)
    ? obtenerModoAdministradorActual()
    : null;

  if (
    (modoAdmin === "supervision" || modoAdmin === "gobierno") &&
    metodo !== "GET" &&
    metodo !== "HEAD" &&
    esRutaOperativaProtegida(ruta)
  ) {
    throw new ErrorApi(
      modoAdmin === "gobierno"
        ? "El panel está en Modo gobierno. Cambia a Modo editor para operar dentro de un rol."
        : "El panel está en modo Supervisión (solo lectura). Cambia a Modo editor para realizar cambios.",
      403
    );
  }

  const url = `${URL_BASE_API}${ruta}`;
  let respuesta: Response;
  try {
    const token = obtenerTokenSesion();
    respuesta = await fetch(url, {
      ...opciones,
      headers: {
        "Content-Type": "application/json",
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...(modoAdmin ? { "X-Modo-Administrador": modoAdmin } : {}),
        ...(opciones?.headers || {}),
      },
    });
    notificarEstadoConexionApi(true);
  } catch {
    const mensajeConexion =
      "No se pudo conectar con el servidor. Verifique su conexión a internet e intente nuevamente.";
    notificarEstadoConexionApi(false, mensajeConexion);
    throw new Error(mensajeConexion);
  }

  if (!respuesta.ok) {
    const esRutaAutenticacionPublica =
      ruta.startsWith("/autenticacion/login") ||
      ruta.startsWith("/autenticacion/cerrar-sesion") ||
      ruta.startsWith("/autenticacion/acceso-rapido/iniciar") ||
      ruta.startsWith("/autenticacion/acceso-rapido/revocar") ||
      ruta.startsWith("/autenticacion/clerk-sincronizar") ||
      ruta.startsWith("/autenticacion/recuperar-clave") ||
      ruta.startsWith("/autenticacion/invitacion") ||
      ruta.startsWith("/autenticacion/aceptar-invitacion");

    if (respuesta.status === 401 && !esRutaAutenticacionPublica) {
      try {
        localStorage.removeItem("sesion_usuario_gallera");
        sessionStorage.removeItem("sesion_usuario_gallera");
      } catch {
        // Ignorar errores de almacenamiento
      }
      if (typeof window !== "undefined") {
        window.dispatchEvent(new CustomEvent(NOMBRE_EVENTO_SESION_EXPIRADA));
      }
      throw new ErrorApi("La sesión expiró. Vuelva a iniciar sesión.", 401);
    }

    if (respuesta.status === 429) {
      const esperaSegundos = respuesta.headers.get("Retry-After");
      const detalleEspera =
        esperaSegundos && /^\d+$/.test(esperaSegundos)
          ? ` Espere ${esperaSegundos} segundos antes de reintentar.`
          : " Espere unos segundos antes de reintentar.";
      throw new ErrorApi(
        `Demasiadas solicitudes consecutivas.${detalleEspera}`,
        429
      );
    }

    let mensajeError = `Error en la solicitud: ${respuesta.status}`;
    let cuentaSuspendida = false;
    let motivoSuspension: string | undefined;
    let whatsappSoporte: string | undefined;
    let correoSoporte: string | undefined;
    let sesionActivaEnOtroDispositivo = false;
    let etiquetaDispositivo: string | undefined;
    let accesoRapidoInvalido = false;
    let requiereSeleccionColiseo = false;
    let coliseosDisponibles: OpcionColiseoAcceso[] | undefined;
    const cuerpoError = await respuesta.text();
    if (cuerpoError) {
      let contenidoError: unknown;
      let esJson = true;
      try {
        contenidoError = JSON.parse(cuerpoError);
      } catch (error: unknown) {
        if (!(error instanceof SyntaxError)) throw error;
        const primeraLinea = cuerpoError.split(/\r?\n/, 1)[0].trim();
        const pareceTrazaOTecnico =
          primeraLinea.startsWith("<") ||
          /[a-zA-Z]:\\|\/(Users|home|var|app)\/|System\.|Exception:| at\s+/.test(
            primeraLinea
          );
        mensajeError =
          !pareceTrazaOTecnico && primeraLinea.length > 0 && primeraLinea.length <= 220
            ? primeraLinea
            : mensajeError;
        esJson = false;
      }

      if (esJson && typeof contenidoError === "string") {
        mensajeError = contenidoError;
      } else if (
        esJson &&
        contenidoError &&
        typeof contenidoError === "object"
      ) {
        const datosError = contenidoError as {
          mensaje?: unknown;
          title?: unknown;
          cuentaSuspendida?: unknown;
          motivo?: unknown;
          whatsappSoporte?: unknown;
          correoSoporte?: unknown;
          sesionActivaEnOtroDispositivo?: unknown;
          etiquetaDispositivo?: unknown;
          accesoRapidoInvalido?: unknown;
          requiereSeleccionColiseo?: unknown;
          coliseos?: unknown;
          errors?: Record<string, unknown>;
        };
        if (datosError.requiereSeleccionColiseo === true && Array.isArray(datosError.coliseos)) {
          requiereSeleccionColiseo = true;
          coliseosDisponibles = datosError.coliseos
            .filter(
              (item): item is Record<string, unknown> =>
                Boolean(item) && typeof item === "object"
            )
            .map((item) => ({
              codigoColiseo:
                typeof item.codigoColiseo === "string" ? item.codigoColiseo : "",
              nombreEmpresa:
                typeof item.nombreEmpresa === "string" ? item.nombreEmpresa : "",
              ciudad: typeof item.ciudad === "string" ? item.ciudad : "",
              rolEtiqueta:
                typeof item.rolEtiqueta === "string" ? item.rolEtiqueta : "",
            }))
            .filter((item) => Boolean(item.codigoColiseo));
        }
        if (datosError.cuentaSuspendida === true) {
          cuentaSuspendida = true;
          if (typeof datosError.motivo === "string" && datosError.motivo.trim()) {
            motivoSuspension = datosError.motivo.trim();
          }
          if (
            typeof datosError.whatsappSoporte === "string" &&
            datosError.whatsappSoporte.trim()
          ) {
            whatsappSoporte = datosError.whatsappSoporte.trim();
          }
          if (
            typeof datosError.correoSoporte === "string" &&
            datosError.correoSoporte.trim()
          ) {
            correoSoporte = datosError.correoSoporte.trim();
          }
        }
        if (datosError.sesionActivaEnOtroDispositivo === true) {
          sesionActivaEnOtroDispositivo = true;
          if (
            typeof datosError.etiquetaDispositivo === "string" &&
            datosError.etiquetaDispositivo.trim()
          ) {
            etiquetaDispositivo = datosError.etiquetaDispositivo.trim();
          }
        }
        if (datosError.accesoRapidoInvalido === true) {
          accesoRapidoInvalido = true;
        }
        if (typeof datosError.mensaje === "string") {
          mensajeError = datosError.mensaje;
        } else if (datosError.errors && typeof datosError.errors === "object") {
          const detalles = Object.entries(datosError.errors)
            .flatMap(([campo, errores]) =>
              Array.isArray(errores)
                ? errores.map((detalle) => `${campo}: ${String(detalle)}`)
                : [`${campo}: ${String(errores)}`]
            )
            .join(" ");
          mensajeError =
            detalles ||
            (typeof datosError.title === "string" ? datosError.title : mensajeError);
        } else if (typeof datosError.title === "string") {
          mensajeError = datosError.title;
        }
      }
    }
    const esEventoFinalizado = respuesta.status === 410;
    throw new ErrorApi(mensajeError, respuesta.status, esEventoFinalizado, {
      cuentaSuspendida,
      motivoSuspension,
      whatsappSoporte,
      correoSoporte,
      sesionActivaEnOtroDispositivo,
      etiquetaDispositivo,
      accesoRapidoInvalido,
      requiereSeleccionColiseo,
      coliseosDisponibles,
    });
  }

  // Las operaciones sin contenido devuelven null; los consumidores void lo ignoran.
  if (respuesta.status === 204) {
    return null as T;
  }

  return (await respuesta.json()) as T;
}

export const apiGallera = {
  // Autenticación y RBAC
  iniciarSesion: (credenciales: PeticionLogin) =>
    peticion<RespuestaLogin>("/autenticacion/login", {
      method: "POST",
      body: JSON.stringify(credenciales),
    }),
  cerrarSesionServidor: () =>
    peticion<{ mensaje: string }>("/autenticacion/cerrar-sesion", {
      method: "POST",
    }),
  obtenerEstadoUsuarioComun: () =>
    peticion<EstadoUsuarioComun>("/autenticacion/mi-estado-plataforma"),
  actualizarSolicitudDuenio: (datos: PeticionActualizarSolicitudDuenio) =>
    peticion<EstadoUsuarioComun>("/autenticacion/mi-solicitud-duenio", {
      method: "PUT",
      body: JSON.stringify(datos),
    }),
  registrarAccesoRapido: (datos: {
    dispositivoId: string;
    etiquetaDispositivo?: string;
  }) =>
    peticion<{ tokenAccesoRapido: string; fechaExpiracionUtc: string }>(
      "/autenticacion/acceso-rapido/registrar",
      {
        method: "POST",
        body: JSON.stringify(datos),
      }
    ),
  iniciarSesionRapida: (datos: {
    dispositivoId: string;
    tokenAccesoRapido: string;
    etiquetaDispositivo?: string;
  }) =>
    peticion<RespuestaLogin>("/autenticacion/acceso-rapido/iniciar", {
      method: "POST",
      body: JSON.stringify(datos),
    }),
  revocarAccesoRapido: (datos: {
    dispositivoId: string;
    tokenAccesoRapido: string;
  }) =>
    peticion<{ mensaje: string }>("/autenticacion/acceso-rapido/revocar", {
      method: "POST",
      body: JSON.stringify(datos),
    }),
  cerrarSesionesUsuario: (id: number) =>
    peticion<{ mensaje: string }>(`/usuarios/${id}/cerrar-sesiones`, {
      method: "POST",
    }),
  obtenerRoles: () =>
    peticion<Array<{ valor: number; clave: RolUsuario; nombre: string }>>(
      "/autenticacion/roles"
    ),

  // Empresa y Usuarios del Sistema
  sincronizarConClerk: (datos: PeticionSincronizarClerk) =>
    peticion<RespuestaSincronizarClerk>("/autenticacion/clerk-sincronizar", {
      method: "POST",
      body: JSON.stringify(datos),
    }),
  obtenerEmpresaActual: () => peticion<EmpresaColiseo>("/empresa/actual"),
  actualizarEmpresaActual: (datos: PeticionActualizarEmpresa) =>
    peticion<EmpresaColiseo>("/empresa/actual", {
      method: "PUT",
      body: JSON.stringify(datos),
    }),
  obtenerUsuarios: () => peticion<UsuarioSistema[]>("/usuarios"),
  obtenerAuditoriaEvento: (eventoId: number, rol?: RolUsuario, pagina: number = 1) =>
    peticion<AuditoriaEvento>(
      `/auditoria/eventos/${eventoId}?pagina=${pagina}${rol ? `&rol=${encodeURIComponent(rol)}` : ""}`
    ),
  crearUsuario: (datos: PeticionCrearUsuario) =>
    peticion<RespuestaCrearUsuarioConInvitacion>("/usuarios", {
      method: "POST",
      body: JSON.stringify(datos),
    }),
  reenviarInvitacionUsuario: (id: number) =>
    peticion<{ mensaje: string; exitoso: boolean }>(`/usuarios/${id}/reenviar-invitacion`, {
      method: "POST",
    }),
  probarConfiguracionCorreo: () =>
    peticion<{ mensaje: string; exitoso: boolean }>("/usuarios/probar-correo", {
      method: "POST",
    }),
  obtenerDetalleInvitacion: (token: string) =>
    peticion<DetalleInvitacionPublica>(`/autenticacion/invitacion/${encodeURIComponent(token)}`),
  aceptarInvitacion: (datos: PeticionAceptarInvitacion) =>
    peticion<RespuestaLogin>("/autenticacion/aceptar-invitacion", {
      method: "POST",
      body: JSON.stringify(datos),
    }),
  actualizarUsuario: (id: number, datos: PeticionActualizarUsuario) =>
    peticion<UsuarioSistema>(`/usuarios/${id}`, {
      method: "PUT",
      body: JSON.stringify(datos),
    }),
  restablecerClaveUsuario: (id: number, nuevaClave: string) =>
    peticion<{ mensaje: string }>(`/usuarios/${id}/clave`, {
      method: "PUT",
      body: JSON.stringify({ nuevaClave }),
    }),
  cambiarEstadoUsuario: (id: number, activo: boolean) =>
    peticion<{ mensaje: string }>(`/usuarios/${id}/estado`, {
      method: "PUT",
      body: JSON.stringify(activo),
    }),

  // Cuenta personal y recuperación de contraseña
  obtenerMiPerfil: () => peticion<UsuarioSistema>("/usuarios/mi-perfil"),
  actualizarMiPerfil: (datos: PeticionActualizarMiPerfil) =>
    peticion<UsuarioSistema>("/usuarios/mi-perfil", {
      method: "PUT",
      body: JSON.stringify(datos),
    }),
  cambiarMiClave: (datos: PeticionCambiarMiClave) =>
    peticion<{ mensaje: string }>("/usuarios/mi-clave", {
      method: "PUT",
      body: JSON.stringify(datos),
    }),
  generarMiCodigoRecuperacion: () =>
    peticion<RespuestaCodigoRecuperacion>("/usuarios/mi-codigo-recuperacion", {
      method: "POST",
    }),
  recuperarClaveConCodigo: (datos: PeticionRecuperarClave) =>
    peticion<{ mensaje: string }>("/autenticacion/recuperar-clave", {
      method: "POST",
      body: JSON.stringify(datos),
    }),

  // Modo Gobierno (exclusivo Dueño)
  obtenerEstadoGobierno: (eventoId?: number | null) =>
    peticion<EstadoGobiernoEmpresa>(
      `/gobierno/estado${eventoId ? `?eventoId=${eventoId}` : ""}`
    ),
  congelarPuestoGobierno: (
    datos: PeticionCongelarPuesto,
    eventoId?: number | null
  ) =>
    peticion<EstadoGobiernoEmpresa>(
      `/gobierno/puestos/congelar${eventoId ? `?eventoId=${eventoId}` : ""}`,
      {
        method: "PUT",
        body: JSON.stringify(datos),
      }
    ),
  blindarEventoGobierno: (eventoId: number, datos: PeticionBlindarEvento) =>
    peticion<EstadoGobiernoEmpresa>(`/gobierno/eventos/${eventoId}/blindar`, {
      method: "PUT",
      body: JSON.stringify(datos),
    }),

  // Taquilla y Control de Entradas
  obtenerResumenTaquilla: (eventoId: number) =>
    peticion<ResumenTaquilla>(`/taquilla?eventoId=${eventoId}`),
  registrarVentaTaquilla: (
    datos: PeticionVentaTaquilla & { claveIdempotencia?: string }
  ) =>
    peticion<VentaTaquilla>("/taquilla", {
      method: "POST",
      body: JSON.stringify({
        ...datos,
        claveIdempotencia: datos.claveIdempotencia || generarClaveIdempotencia(),
      }),
    }),
  // Pantalla TV Coliseo (Transmisión)
  obtenerDatosTvEnVivo: (eventoId: number) =>
    peticion<DatosTvEnVivo>(`/tv/en-vivo/${eventoId}`),
  obtenerDatosTvPublicos: async (codigoPublico: string): Promise<DatosTvPublico> => {
    const url = `${URL_BASE_API}/tv/publico/${encodeURIComponent(codigoPublico)}`;
    const respuesta = await fetch(url, {
      method: "GET",
      headers: {
        Accept: "application/json",
      },
      cache: "no-store",
    });

    if (!respuesta.ok) {
      let mensajeError = `Error ${respuesta.status}`;
      let esEventoFinalizado = respuesta.status === 410;
      try {
        const datos = await respuesta.json();
        if (datos && typeof datos.mensaje === "string") {
          mensajeError = datos.mensaje;
        }
        if (datos && datos.eventoFinalizado) {
          esEventoFinalizado = true;
        }
      } catch {
        // Fallback al status text
      }
      throw new ErrorApi(mensajeError, respuesta.status, esEventoFinalizado);
    }

    return (await respuesta.json()) as DatosTvPublico;
  },

  // Eventos
  obtenerEventos: () => peticion<EventoGallera[]>("/eventos"),
  obtenerEventoPorId: (id: number) => peticion<EventoGallera>(`/eventos/${id}`),
  crearEvento: (datos: {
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
    precioEntradaEstandarSoles?: number;
    precioEntradaBalconSoles?: number;
    porcentajeComisionApuesta: number;
    porcentajeComisionEmpate: number;
    porcentajePozoPremios: number;
    duracionVentanaApuestasSegundos?: number;
    abrirVentanaApuestasAlIniciar?: boolean;
  }) => peticion<EventoGallera>("/eventos", { method: "POST", body: JSON.stringify(datos) }),
  actualizarEvento: (id: number, evento: EventoGallera) =>
    peticion<void>(`/eventos/${id}`, { method: "PUT", body: JSON.stringify(evento) }),
  actualizarTarifasTaquilla: (
    id: number,
    tarifas: {
      precioEntradaTaquillaSoles: number;
      precioEntradaNinoSoles: number;
      precioEntradaEstandarSoles?: number;
      precioEntradaBalconSoles?: number;
    }
  ) =>
    peticion<void>(`/eventos/${id}/tarifas-taquilla`, {
      method: "PUT",
      body: JSON.stringify(tarifas),
    }),
  cambiarEstadoEvento: (id: number, estado: EstadoEvento) =>
    peticion<EventoGallera>(`/eventos/${id}/estado`, {
      method: "PUT",
      body: JSON.stringify({ estado }),
    }),
  cerrarEvento: (id: number) =>
    peticion<{ mensaje: string; fechaCierre: string }>(`/eventos/${id}/cerrar`, { method: "POST" }),
  obtenerActaFinal: (id: number) => peticion<ActaFinalEvento>(`/eventos/${id}/acta`),
  obtenerLiquidacion: (id: number) =>
    peticion<ResumenLiquidacionFinanciera>(`/eventos/${id}/liquidacion`),
  obtenerEstadoCajaTesoreria: (eventoId: number) =>
    peticion<EstadoCajaTesoreriaResumen>(`/tesoreria/eventos/${eventoId}/caja`),
  abrirCajaTesoreria: (eventoId: number, datos: PeticionAbrirCajaTesoreria) =>
    peticion<AperturaCajaTesoreria>(`/tesoreria/eventos/${eventoId}/aperturas`, {
      method: "POST",
      body: JSON.stringify(datos),
    }),
  obtenerResumenTesoreria: (eventoId: number) =>
    peticion<ResumenTesoreria>(`/tesoreria/eventos/${eventoId}/movimientos`),
  registrarMovimientoTesoreria: (
    eventoId: number,
    datos: {
      tipo: TipoMovimientoTesoreria;
      categoria: string;
      concepto: string;
      montoSoles: number;
      metodoPago: string;
      numeroComprobante?: string;
      claveIdempotencia?: string;
    }
  ) =>
    peticion<ResumenTesoreria["movimientos"][number]>(
      `/tesoreria/eventos/${eventoId}/movimientos`,
      {
        method: "POST",
        body: JSON.stringify({
          ...datos,
          claveIdempotencia: datos.claveIdempotencia || generarClaveIdempotencia(),
        }),
      }
    ),
  anularMovimientoTesoreria: (
    eventoId: number,
    movimientoId: number,
    motivo: string,
    claveIdempotencia?: string
  ) =>
    peticion<MovimientoTesoreria>(
      `/tesoreria/eventos/${eventoId}/movimientos/${movimientoId}/anular`,
      {
        method: "POST",
        body: JSON.stringify({
          motivo,
          claveIdempotencia: claveIdempotencia || generarClaveIdempotencia(),
        }),
      }
    ),
  corregirMovimientoTesoreria: (
    eventoId: number,
    movimientoId: number,
    datos: PeticionCorregirMovimientoTesoreria
  ) =>
    peticion<MovimientoTesoreria>(
      `/tesoreria/eventos/${eventoId}/movimientos/${movimientoId}/corregir`,
      {
        method: "POST",
        body: JSON.stringify({
          ...datos,
          claveIdempotencia: datos.claveIdempotencia || generarClaveIdempotencia(),
        }),
      }
    ),
  obtenerCortesCaja: (eventoId: number) =>
    peticion<CorteCajaTesoreria[]>(`/tesoreria/eventos/${eventoId}/cortes`),
  obtenerPreviaCorteCaja: (eventoId: number) =>
    peticion<PreviaCorteCaja>(`/tesoreria/eventos/${eventoId}/cortes/previa`),
  registrarCorteCaja: (eventoId: number, datos: PeticionRegistrarCorteCaja) =>
    peticion<CorteCajaTesoreria>(`/tesoreria/eventos/${eventoId}/cortes`, {
      method: "POST",
      body: JSON.stringify({
        ...datos,
        claveIdempotencia: datos.claveIdempotencia || generarClaveIdempotencia(),
      }),
    }),
  registrarAclaracionCorteCaja: (
    eventoId: number,
    corteId: number,
    datos: PeticionAclararCorteCaja
  ) =>
    peticion<CorteCajaTesoreria>(
      `/tesoreria/eventos/${eventoId}/cortes/${corteId}/aclarar`,
      {
        method: "POST",
        body: JSON.stringify({
          ...datos,
          claveIdempotencia: datos.claveIdempotencia || generarClaveIdempotencia(),
        }),
      }
    ),
  obtenerTotalesSistemaTesoreria: (eventoId: number) =>
    peticion<TotalesSistemaLectura>(
      `/tesoreria/eventos/${eventoId}/totales-sistema`
    ),
  obtenerHistorialTesoreria: (
    eventoId: number,
    filtros?: {
      tipoAccion?: string;
      responsable?: string;
      busqueda?: string;
      pagina?: number;
      tamanoPagina?: number;
    }
  ) => {
    const params = new URLSearchParams();
    if (filtros?.tipoAccion) params.set("tipoAccion", filtros.tipoAccion);
    if (filtros?.responsable) params.set("responsable", filtros.responsable);
    if (filtros?.busqueda) params.set("busqueda", filtros.busqueda);
    if (filtros?.pagina) params.set("pagina", String(filtros.pagina));
    if (filtros?.tamanoPagina) params.set("tamanoPagina", String(filtros.tamanoPagina));
    const consulta = params.toString();
    return peticion<HistorialTesoreriaPaginado>(
      `/tesoreria/eventos/${eventoId}/historial${consulta ? `?${consulta}` : ""}`
    );
  },
  obtenerReporteTesoreria: (eventoId: number) =>
    peticion<ReporteConsolidadoTesoreria>(
      `/tesoreria/eventos/${eventoId}/reporte`
    ),
  inicializarEjemplo: () => peticion<{ mensaje: string }>("/eventos/inicializar-ejemplo", { method: "POST" }),

  // Galpones
  obtenerGalpones: (eventoId?: number) =>
    peticion<Galpon[]>(`/galpones${eventoId ? `?eventoId=${eventoId}` : ""}`),
  registrarGalpon: (datos: PeticionRegistrarGalpon) =>
    peticion<Galpon>("/galpones", {
      method: "POST",
      body: JSON.stringify(
        datos.pagoInicial
          ? {
              ...datos,
              pagoInicial: {
                ...datos.pagoInicial,
                claveIdempotencia:
                  datos.pagoInicial.claveIdempotencia || generarClaveIdempotencia(),
              },
            }
          : datos
      ),
    }),
  cambiarSuspensionGalpon: (
    id: number,
    datos: { suspendida: boolean; motivo?: string }
  ) =>
    peticion<Galpon>(`/galpones/${id}/suspension`, {
      method: "PUT",
      body: JSON.stringify(datos),
    }),
  eliminarGalpon: (id: number) => peticion<void>(`/galpones/${id}`, { method: "DELETE" }),

  // Pagos de Inscripción (exclusivo Mesa de Inscripción y Balanza / Directivos en modo editor)
  obtenerResumenPagosInscripcion: (eventoId: number) =>
    peticion<ResumenPagosInscripcion>(`/pagos-inscripcion?eventoId=${eventoId}`),
  registrarPagoInscripcion: (datos: PeticionRegistrarPagoInscripcion) =>
    peticion<PagoInscripcion>("/pagos-inscripcion", {
      method: "POST",
      body: JSON.stringify({
        ...datos,
        claveIdempotencia: datos.claveIdempotencia || generarClaveIdempotencia(),
      }),
    }),

  // Gallos
  obtenerGallos: (
    eventoId?: number,
    galponId?: number,
    opciones?: { respuestaLigera?: boolean }
  ) => {
    const params = new URLSearchParams();
    if (eventoId) params.append("eventoId", eventoId.toString());
    if (galponId) params.append("galponId", galponId.toString());
    if (opciones?.respuestaLigera) params.append("respuestaLigera", "true");
    const query = params.toString();
    return peticion<GalloCombate[]>(`/gallos${query ? `?${query}` : ""}`);
  },
  registrarGallo: (datos: {
    eventoId: number;
    galponId: number;
    numeroAnillo: string;
    pesoGramos: number;
    colorPluma: string;
    tipoArma: string;
    estadoSanitario: string;
    motivoObservacion?: string;
  }) => peticion<GalloCombate>("/gallos", { method: "POST", body: JSON.stringify(datos) }),
  eliminarGallo: (id: number) => peticion<void>(`/gallos/${id}`, { method: "DELETE" }),

  // Cotejo y programa de combates
  registrarPactoManual: (datos: {
    eventoId: number;
    galloRojoId: number;
    galloAzulId: number;
    observacionPacto?: string;
  }) => peticion<PeleaCombate>("/cotejo/pacto-manual", { method: "POST", body: JSON.stringify(datos) }),
  registrarPactoLibre: (datos: PeticionPactoLibre) =>
    peticion<PeleaCombate>("/peleas/pactada-libre", {
      method: "POST",
      body: JSON.stringify(datos),
    }),
  obtenerLeaderboard: (eventoId: number) =>
    peticion<ElementoLeaderboard[]>(`/cotejo/leaderboard/${eventoId}`),
  obtenerPeleaMasRapida: (eventoId: number) =>
    peticion<PremioEspecial | null>(`/cotejo/pelea-mas-rapida/${eventoId}`),

  // Apuestas entre participantes
  obtenerResumenApuestas: (eventoId: number) =>
    peticion<ResumenApuestasEvento>(`/apuestas/eventos/${eventoId}`),
  obtenerResumenLigeroApuestas: (eventoId: number) =>
    peticion<ResumenApuestasEventoLigero>(
      `/apuestas/eventos/${eventoId}/resumen-ligero`
    ),
  obtenerApuestasPelea: (eventoId: number, peleaId: number) =>
    peticion<ResumenApuestasPelea>(
      `/apuestas/eventos/${eventoId}/peleas/${peleaId}`
    ),
  buscarApostadoresApuestas: (eventoId: number, termino: string = "") =>
    peticion<ResumenBusquedaApostadores>(
      `/apuestas/eventos/${eventoId}/apostadores${
        termino.trim()
          ? `?termino=${encodeURIComponent(termino.trim())}`
          : ""
      }`
    ),
  obtenerCajaApuestas: (eventoId: number) =>
    peticion<ResumenCajaApuestas>(`/apuestas/eventos/${eventoId}/caja`),
  abrirVentanaApuestas: (
    eventoId: number,
    peleaId: number,
    duracionSegundos?: number
  ) =>
    peticion<VentanaApuestasEstado>(
      `/apuestas/eventos/${eventoId}/peleas/${peleaId}/ventana/abrir`,
      {
        method: "POST",
        body: JSON.stringify(
          duracionSegundos ? { duracionSegundos } : {}
        ),
      }
    ),
  cerrarVentanaApuestas: (
    eventoId: number,
    peleaId: number,
    motivo?: string
  ) =>
    peticion<VentanaApuestasEstado>(
      `/apuestas/eventos/${eventoId}/peleas/${peleaId}/ventana/cerrar`,
      {
        method: "POST",
        body: JSON.stringify(motivo ? { motivo } : {}),
      }
    ),
  obtenerElegibilidadGallos: (eventoId: number) =>
    peticion<ElegibilidadGallo[]>(`/gallos/elegibilidad?eventoId=${eventoId}`),
  reingresarGallo: (galloId: number, datos: PeticionReingresoGallo) =>
    peticion<ReingresoGallo>(`/gallos/${galloId}/reingresar`, {
      method: "POST",
      body: JSON.stringify(datos),
    }),
  registrarAporteApuesta: (
    eventoId: number,
    peleaId: number,
    datos: PeticionRegistrarAporteApuesta
  ) =>
    peticion<AporteApuesta>(
      `/apuestas/eventos/${eventoId}/peleas/${peleaId}/aportes`,
      {
        method: "POST",
        body: JSON.stringify({
          eventoId,
          peleaId,
          ...datos,
          claveIdempotencia: datos.claveIdempotencia || generarClaveIdempotencia(),
        }),
      }
    ),
  registrarPactoDirectoApuesta: (
    eventoId: number,
    peleaId: number,
    datos: PeticionRegistrarPactoDirecto
  ) =>
    peticion<PactoApuesta>(
      `/apuestas/eventos/${eventoId}/peleas/${peleaId}/pactos-directos`,
      {
        method: "POST",
        body: JSON.stringify({
          ...datos,
          claveIdempotencia: datos.claveIdempotencia || generarClaveIdempotencia(),
        }),
      }
    ),
  registrarPactoDueniosApuesta: (
    eventoId: number,
    datos: PeticionRegistrarPactoDuenios
  ) =>
    peticion<PactoApuesta>(`/apuestas/eventos/${eventoId}/pactos-duenios`, {
      method: "POST",
      body: JSON.stringify(datos),
    }),
  confirmarCustodiaPactoApuesta: (
    eventoId: number,
    pactoId: number,
    datos: PeticionConfirmarCustodiaPacto
  ) =>
    peticion<PactoApuesta>(
      `/apuestas/eventos/${eventoId}/pactos/${pactoId}/confirmar-custodia`,
      {
        method: "POST",
        body: JSON.stringify(datos),
      }
    ),
  registrarPactoGrupalApuesta: (
    eventoId: number,
    peleaId: number,
    datos: PeticionRegistrarPactoGrupal
  ) =>
    peticion<PactoApuesta>(
      `/apuestas/eventos/${eventoId}/peleas/${peleaId}/pactos-grupales`,
      {
        method: "POST",
        body: JSON.stringify({
          ...datos,
          claveIdempotencia: datos.claveIdempotencia || generarClaveIdempotencia(),
        }),
      }
    ),
  anularPactoApuesta: (
    eventoId: number,
    peleaId: number,
    pactoId: number,
    datos: PeticionAnularPactoApuesta = {}
  ) =>
    peticion<PactoApuesta>(
      `/apuestas/eventos/${eventoId}/peleas/${peleaId}/pactos/${pactoId}/anular`,
      { method: "POST", body: JSON.stringify(datos) }
    ),
  liquidarApuestasPelea: (eventoId: number, peleaId: number) =>
    peticion<ResultadoLiquidacionApuestas>(
      `/apuestas/eventos/${eventoId}/peleas/${peleaId}/liquidar`,
      { method: "POST" }
    ),
  anularAporteApuesta: (
    eventoId: number,
    peleaId: number,
    aporteId: number,
    datos: PeticionAnularAporteApuesta = {}
  ) =>
    peticion<AporteApuesta>(
      `/apuestas/eventos/${eventoId}/peleas/${peleaId}/aportes/${aporteId}/anular`,
      { method: "POST", body: JSON.stringify(datos) }
    ),
  devolverSinCalceAporte: (
    eventoId: number,
    peleaId: number,
    aporteId: number
  ) =>
    peticion<AporteApuesta>(
      `/apuestas/eventos/${eventoId}/peleas/${peleaId}/aportes/${aporteId}/devolver-sin-calce`,
      { method: "POST" }
    ),
  marcarAporteApuestaPagado: (
    eventoId: number,
    peleaId: number,
    aporteId: number
  ) =>
    peticion<AporteApuesta>(
      `/apuestas/eventos/${eventoId}/peleas/${peleaId}/aportes/${aporteId}/marcar-pagado`,
      { method: "POST" }
    ),
  entregarLoteApuestas: (eventoId: number, aporteIds: number[]) =>
    peticion<ResultadoEntregaLoteApuestas>(
      `/apuestas/eventos/${eventoId}/entregas-lote`,
      { method: "POST", body: JSON.stringify({ aporteIds }) }
    ),
  conciliarApuestasTesoreria: (
    eventoId: number,
    peleaId: number,
    datos: PeticionConciliarApuestasTesoreria
  ) =>
    peticion<MovimientoTesoreria>(
      `/apuestas/eventos/${eventoId}/peleas/${peleaId}/conciliar-tesoreria`,
      { method: "POST", body: JSON.stringify(datos) }
    ),
  conciliarPendientesTesoreria: (
    eventoId: number,
    datos: PeticionConciliarApuestasTesoreria
  ) =>
    peticion<ResultadoConciliacionLote>(
      `/apuestas/eventos/${eventoId}/conciliar-pendientes`,
      { method: "POST", body: JSON.stringify(datos) }
    ),

  // Peleas y Ruedo
  obtenerPeleas: (
    eventoId?: number,
    tipoPelea?: TipoPelea,
    opciones?: { respuestaLigera?: boolean }
  ) => {
    const params = new URLSearchParams();
    if (eventoId) params.append("eventoId", eventoId.toString());
    if (tipoPelea) params.append("tipoPelea", tipoPelea);
    if (opciones?.respuestaLigera) params.append("respuestaLigera", "true");
    const query = params.toString();
    return peticion<PeleaCombate[]>(`/peleas${query ? `?${query}` : ""}`);
  },
  intercambiarEsquinasPelea: (id: number) =>
    peticion<PeleaCombate>(`/peleas/${id}/intercambiar-esquinas`, {
      method: "POST",
    }),
  reordenarPeleasProgramadas: (eventoId: number, ordenPeleaIds: number[]) =>
    peticion<PeleaCombate[]>(`/peleas/reordenar/${eventoId}`, {
      method: "PUT",
      body: JSON.stringify({ ordenPeleaIds }),
    }),
  anularPeleaProgramada: (id: number) =>
    peticion<void>(`/peleas/${id}`, {
      method: "DELETE",
    }),
  obtenerPeleaPorId: (id: number) => peticion<PeleaCombate>(`/peleas/${id}`),
  actualizarReloj: (
    id: number,
    nuevoEstado: string,
    segundos: number,
    versionRegistro?: number
  ) =>
    peticion<PeleaCombate>(`/peleas/${id}/reloj`, {
      method: "POST",
      body: JSON.stringify({
        nuevoEstado,
        segundosTranscurridos: segundos,
        versionRegistro,
      }),
    }),
  configurarTiempoPelea: (
    id: number,
    datos: {
      sinLimiteTiempo: boolean;
      minutosLimite?: number;
      versionRegistro?: number;
    }
  ) =>
    peticion<PeleaCombate>(`/peleas/${id}/configurar-tiempo`, {
      method: "PUT",
      body: JSON.stringify(datos),
    }),
  iniciarCierreApuestasPelea: (id: number, duracionSegundos?: number) =>
    peticion<PeleaCombate>(`/peleas/${id}/iniciar-cierre-apuestas`, {
      method: "POST",
      body: JSON.stringify(
        duracionSegundos ? { duracionSegundos } : {}
      ),
    }),
  registrarDictamen: (
    id: number,
    datos: {
      resultado: string;
      galloGanadorId?: number;
      duracionSegundos: number;
      motivoFin: string;
      notasJuez?: string;
      versionRegistro?: number;
    }
  ) =>
    peticion<PeleaCombate>(`/peleas/${id}/dictamen`, {
      method: "POST",
      body: JSON.stringify(datos),
    }),

  // Panel de Administración del Propietario de la Plataforma (solo padrón de personas)
  obtenerContactoSoportePlataforma: () =>
    peticion<ConfiguracionContactoPlataforma>(
      "/administracion-plataforma/contacto-soporte"
    ),
  actualizarContactoSoportePlataforma: (
    datos: PeticionActualizarContactoPlataforma
  ) =>
    peticion<ConfiguracionContactoPlataforma>(
      "/administracion-plataforma/contacto-soporte",
      {
        method: "PUT",
        body: JSON.stringify(datos),
      }
    ),
  obtenerResumenPlataforma: () =>
    peticion<ResumenPersonasPlataforma>("/administracion-plataforma/resumen"),
  obtenerPersonasPlataforma: (filtros?: {
    busqueda?: string;
    categoria?: string;
    estado?: string;
    proveedor?: string;
    pagina?: number;
    tamanoPagina?: number;
  }) => {
    const params = new URLSearchParams();
    if (filtros?.busqueda) params.set("busqueda", filtros.busqueda);
    if (filtros?.categoria) params.set("categoria", filtros.categoria);
    if (filtros?.estado) params.set("estado", filtros.estado);
    if (filtros?.proveedor) params.set("proveedor", filtros.proveedor);
    params.set("pagina", String(filtros?.pagina ?? 1));
    params.set("tamanoPagina", String(filtros?.tamanoPagina ?? 20));
    return peticion<ListadoPersonasPlataformaPaginado>(
      `/administracion-plataforma/personas?${params.toString()}`
    );
  },
  obtenerPersonaPlataformaPorId: (id: number) =>
    peticion<PersonaRegistradaPlataforma>(
      `/administracion-plataforma/personas/${id}`
    ),
  actualizarDatosPersonaPlataforma: (
    id: number,
    datos: PeticionActualizarPersonaPlataforma
  ) =>
    peticion<PersonaRegistradaPlataforma>(
      `/administracion-plataforma/personas/${id}`,
      {
        method: "PUT",
        body: JSON.stringify(datos),
      }
    ),
  suspenderPersonaPlataforma: (
    id: number,
    datos: PeticionSuspenderPersonaPlataforma
  ) =>
    peticion<PersonaRegistradaPlataforma>(
      `/administracion-plataforma/personas/${id}/suspender`,
      {
        method: "PUT",
        body: JSON.stringify(datos),
      }
    ),
  cambiarEstadoActivoPersonaPlataforma: (
    id: number,
    datos: PeticionCambiarEstadoActivoPersona
  ) =>
    peticion<PersonaRegistradaPlataforma>(
      `/administracion-plataforma/personas/${id}/estado`,
      {
        method: "PUT",
        body: JSON.stringify(datos),
      }
    ),
  restablecerClavePersonaPlataforma: (
    id: number,
    datos: PeticionRestablecerClavePersonaPlataforma
  ) =>
    peticion<{ mensaje: string }>(
      `/administracion-plataforma/personas/${id}/clave`,
      {
        method: "PUT",
        body: JSON.stringify(datos),
      }
    ),
  generarCodigoRecuperacionPersonaPlataforma: (id: number) =>
    peticion<RespuestaCodigoRecuperacion>(
      `/administracion-plataforma/personas/${id}/codigo-recuperacion`,
      {
        method: "POST",
      }
    ),
  cerrarSesionesPersonaPlataforma: (id: number, motivo?: string) =>
    peticion<PersonaRegistradaPlataforma>(
      `/administracion-plataforma/personas/${id}/cerrar-sesiones`,
      {
        method: "POST",
        body: JSON.stringify({
          suspendido: false,
          motivo:
            motivo ||
            "Cierre forzado de sesiones activas desde el panel del propietario.",
        }),
      }
    ),
  obtenerBitacoraPlataforma: (filtros?: {
    usuarioAfectadoId?: number;
    busqueda?: string;
    pagina?: number;
    tamanoPagina?: number;
  }) => {
    const params = new URLSearchParams();
    if (filtros?.usuarioAfectadoId) {
      params.set("usuarioAfectadoId", String(filtros.usuarioAfectadoId));
    }
    if (filtros?.busqueda) params.set("busqueda", filtros.busqueda);
    params.set("pagina", String(filtros?.pagina ?? 1));
    params.set("tamanoPagina", String(filtros?.tamanoPagina ?? 20));
    return peticion<HistorialBitacoraPlataformaPaginado>(
      `/administracion-plataforma/bitacora?${params.toString()}`
    );
  },

  obtenerDueniosPlataforma: (filtros?: {
    busqueda?: string;
    estado?: string;
  }) => {
    const params = new URLSearchParams();
    if (filtros?.busqueda) params.set("busqueda", filtros.busqueda);
    if (filtros?.estado) params.set("estado", filtros.estado);
    const query = params.toString();
    return peticion<ListadoDueniosPlataforma>(
      `/administracion-plataforma/duenios${query ? `?${query}` : ""}`
    );
  },
  obtenerUsuariosComunesPlataforma: (filtros?: {
    busqueda?: string;
    estado?: string;
    pagina?: number;
    tamanoPagina?: number;
  }) => {
    const params = new URLSearchParams();
    if (filtros?.busqueda) params.set("busqueda", filtros.busqueda);
    if (filtros?.estado) params.set("estado", filtros.estado);
    params.set("pagina", String(filtros?.pagina ?? 1));
    params.set("tamanoPagina", String(filtros?.tamanoPagina ?? 20));
    return peticion<ListadoUsuariosComunesPlataforma>(
      `/administracion-plataforma/usuarios-comunes?${params.toString()}`
    );
  },
  asignarDuenioPlataforma: (
    id: number,
    datos: PeticionAsignarDuenioPlataforma
  ) =>
    peticion<DuenioResumenPlataforma>(
      `/administracion-plataforma/usuarios-comunes/${id}/asignar-duenio`,
      {
        method: "POST",
        body: JSON.stringify(datos),
      }
    ),
  rechazarSolicitudDuenioPlataforma: (
    id: number,
    datos: PeticionRechazarSolicitudDuenio
  ) =>
    peticion<{ mensaje: string }>(
      `/administracion-plataforma/usuarios-comunes/${id}/rechazar-solicitud`,
      {
        method: "POST",
        body: JSON.stringify(datos),
      }
    ),

  obtenerResumenPortadaPublica: async (): Promise<ResumenPortadaPublica | null> => {
    const controlador = new AbortController();
    const temporizador = setTimeout(() => controlador.abort(), 4000);
    try {
      const respuesta = await fetch(`${URL_BASE_API}/portada/resumen`, {
        method: "GET",
        cache: "no-store",
        signal: controlador.signal,
      });
      if (!respuesta.ok) return null;
      return (await respuesta.json()) as ResumenPortadaPublica;
    } catch {
      return null;
    } finally {
      clearTimeout(temporizador);
    }
  },

  obtenerPreviaDepuracionEmpresa: () =>
    peticion<PreviaDepuracionEmpresa>("/empresa/depuracion/previa"),

  ejecutarDepuracionEmpresa: (datos: {
    modo: "ConservarUltimosDos" | "BlanqueoEventosCerrados";
    textoConfirmacion: string;
    motivo?: string;
  }) =>
    peticion<ActaDepuracionDatos>("/empresa/depuracion/ejecutar", {
      method: "POST",
      body: JSON.stringify(datos),
    }),

  obtenerActasDepuracionEmpresa: () =>
    peticion<ActaDepuracionDatos[]>("/empresa/depuracion/actas"),

  obtenerSugerenciasDepuracionPlataforma: () =>
    peticion<ResumenSugerenciasPlataforma>(
      "/administracion-plataforma/depuracion/sugerencias"
    ),

  ejecutarDepuracionPlataforma: (datos: {
    usuarioIdsEliminar: number[];
    empresaIdsEliminar: number[];
    empresaIdsRecortarADosEventos: number[];
    textoConfirmacion: string;
    motivo?: string;
  }) =>
    peticion<ActaDepuracionDatos>(
      "/administracion-plataforma/depuracion/ejecutar",
      {
        method: "POST",
        body: JSON.stringify(datos),
      }
    ),

  obtenerActasDepuracionPlataforma: () =>
    peticion<ActaDepuracionDatos[]>(
      "/administracion-plataforma/depuracion/actas"
    ),
};
