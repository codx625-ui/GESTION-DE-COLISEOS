"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { RespuestaLogin, RolUsuario } from "@/types/gallera";
import {
  apiGallera,
  ErrorApi,
  NOMBRE_EVENTO_SESION_EXPIRADA,
} from "@/servicios/apiServicio";
import { useClerkGallera } from "@/contexto/ProveedorClerkOpcional";
import { limpiarUltimasRutasDeRol } from "@/servicios/navegacionModos";
import {
  AccesoRapidoGuardado,
  construirClaveCuenta,
  eliminarAccesoRapidoLocal,
  fueOfertaRechazadaEnEstaSesion,
  guardarAccesoRapidoLocal,
  marcarOfertaRechazadaEnEstaSesion,
  obtenerEtiquetaDispositivo,
  obtenerOGenerarDispositivoId,
  tieneAccesoRapidoGuardadoParaSesion,
} from "@/servicios/dispositivoServicio";

// Información pública de cada puesto ordenada jerárquicamente (de mayor a menor poder)
export interface InformacionCuentaPuesto {
  usuario: string;
  nombre: string;
  rol: RolUsuario;
  nivel: number;
  etiqueta: string;
  rutaPrincipal: string;
  descripcion: string;
}

export const CLAVE_CODIGO_COLISEO_RECORDADO = "codigo_coliseo_recordado";
export const CLAVE_TOKEN_INVITACION_PENDIENTE = "token_invitacion_pendiente_gallera";

export const CUENTAS_OFICIALES_COLISEO: Record<
  RolUsuario,
  InformacionCuentaPuesto
> = {
  PropietarioPlataforma: {
    usuario: "propietario",
    nombre: "Propietario de la Plataforma",
    rol: "PropietarioPlataforma",
    nivel: -1,
    etiqueta: "Propietario de Plataforma",
    rutaPrincipal: "/propietario",
    descripcion:
      "Administra el padrón global de personas registradas sin acceso a ninguna empresa.",
  },
  UsuarioComun: {
    usuario: "usuario",
    nombre: "Usuario común",
    rol: "UsuarioComun",
    nivel: 90,
    etiqueta: "Usuario común",
    rutaPrincipal: "/usuario-comun",
    descripcion:
      "Consulta el estado de su cuenta y solicita la aprobación para administrar un coliseo.",
  },
  Duenio: {
    usuario: "duenio",
    nombre: "Dueño del Coliseo",
    rol: "Duenio",
    nivel: 0,
    etiqueta: "Dueño",
    rutaPrincipal: "/panel",
    descripcion:
      "Máxima autoridad de la empresa: designa roles, configura y supervisa todo.",
  },
  Administrador: {
    usuario: "admin",
    nombre: "Administrador de Plataforma",
    rol: "Administrador",
    nivel: 1,
    etiqueta: "Administrador",
    rutaPrincipal: "/panel",
    descripcion: "Crea torneos y supervisa todas las áreas de la empresa.",
  },
  Tesorero: {
    usuario: "tesoreria",
    nombre: "Tesorero",
    rol: "Tesorero",
    nivel: 2,
    etiqueta: "Tesorería",
    rutaPrincipal: "/tesoreria",
    descripcion:
      "Registra ingresos y pagos del evento, y consulta saldo y auditoría financiera.",
  },
  JuezPelea: {
    usuario: "juez",
    nombre: "Juez de Pelea 1",
    rol: "JuezPelea",
    nivel: 3,
    etiqueta: "Juez de Pelea",
    rutaPrincipal: "/juez-de-ruedo",
    descripcion:
      "Puesto de juez asignado para el control y dictamen oficial de peleas.",
  },
  OperadorEmparejamientosPactos: {
    usuario: "operador",
    nombre: "Operador de Emparejamientos y Pactos",
    rol: "OperadorEmparejamientosPactos",
    nivel: 4,
    etiqueta: "Emparejamientos y Pactos",
    rutaPrincipal: "/emparejamientos",
    descripcion:
      "Gestiona cotejos, pactos, programación de combates, presentación, TV y posiciones.",
  },
  MesaInscripcionBalanza: {
    usuario: "mesa",
    nombre: "Operador de Inscripción y Balanza",
    rol: "MesaInscripcionBalanza",
    nivel: 5,
    etiqueta: "Inscripción y Balanza",
    rutaPrincipal: "/inscripcion-y-balanza",
    descripcion:
      "Registra galpones y gallos, y gestiona pesaje y control sanitario.",
  },
  OperadorApuestas: {
    usuario: "apuestas",
    nombre: "Operador de Apuestas",
    rol: "OperadorApuestas",
    nivel: 6,
    etiqueta: "Apuestas",
    rutaPrincipal: "/apuestas",
    descripcion:
      "Registra aportes, resultados y liquidaciones de apuestas entre participantes.",
  },
  Taquilla: {
    usuario: "taquilla",
    nombre: "Control Puerta y Taquilla",
    rol: "Taquilla",
    nivel: 7,
    etiqueta: "Taquilla",
    rutaPrincipal: "/taquilla",
    descripcion:
      "Venta de boletos en Soles (S/), control de aforo y caja chica del coliseo.",
  },
};

// Convierte roles heredados o renombrados al modelo actual
export function convertirRolAlModeloActual(rol: unknown): RolUsuario | null {
  switch (rol) {
    case "PropietarioPlataforma":
    case "UsuarioComun":
    case "Duenio":
    case "Administrador":
    case "Tesorero":
    case "JuezPelea":
    case "OperadorEmparejamientosPactos":
    case "MesaInscripcionBalanza":
    case "OperadorApuestas":
    case "Taquilla":
      return rol;
    case "MesaInscripcion":
    case "JuezBalanza":
      return "MesaInscripcionBalanza";
    case "JuezRuedo":
      return "JuezPelea";
    case "VisorTv":
    case "OperadorCotejo":
    case "Presentador":
    case "OperadorRanking":
    case "CoordinadorCampeones":
      return "OperadorEmparejamientosPactos";
    default:
      return null;
  }
}

export function obtenerRutaPorRol(rol: RolUsuario): string {
  const cuenta = CUENTAS_OFICIALES_COLISEO[rol];
  return cuenta ? cuenta.rutaPrincipal : "/panel";
}

// ─── Interfaz del contexto ────────────────────────────────────────────────────

export interface OpcionesCierreSesion {
  redirigir?: boolean;
}

interface ContextoAutenticacionTipo {
  sesion: RespuestaLogin | null;
  estaListo: boolean;
  cargando: boolean;
  ofrecerGuardarAccesoRapido: boolean;
  guardandoAccesoRapido: boolean;
  iniciarSesion: (
    nombreUsuario: string,
    clave: string,
    recordar?: boolean,
    codigoColiseo?: string
  ) => Promise<RespuestaLogin>;
  iniciarSesionRapida: (
    perfil: AccesoRapidoGuardado
  ) => Promise<RespuestaLogin>;
  aceptarGuardarAccesoRapido: () => Promise<boolean>;
  rechazarGuardarAccesoRapido: () => void;
  aplicarSesion: (datos: RespuestaLogin, recordar?: boolean) => void;
  actualizarDatosSesionLocal: (cambios: Partial<RespuestaLogin>) => void;
  cerrarSesion: (opciones?: OpcionesCierreSesion) => void;
  tienePermiso: (rolesPermitidos: RolUsuario[]) => boolean;
}

const AutenticacionContexto = createContext<
  ContextoAutenticacionTipo | undefined
>(undefined);

const CLAVE_LOCAL_STORAGE = "sesion_usuario_gallera";

// ─── Proveedor ────────────────────────────────────────────────────────────────

export function ProveedorAutenticacion({
  children,
}: {
  children: React.ReactNode;
}) {
  const router = useRouter();
  const { cerrarSesionClerk } = useClerkGallera();
  const [sesion, setSesion] = useState<RespuestaLogin | null>(null);
  const [estaListo, setEstaListo] = useState<boolean>(false);
  const [cargando, setCargando] = useState<boolean>(false);
  const [ofrecerGuardarAccesoRapido, setOfrecerGuardarAccesoRapido] =
    useState<boolean>(false);
  const [guardandoAccesoRapido, setGuardandoAccesoRapido] =
    useState<boolean>(false);

  const evaluarOfertaAccesoRapido = useCallback(
    (sesionEvaluada: RespuestaLogin | null) => {
      if (!sesionEvaluada) {
        setOfrecerGuardarAccesoRapido(false);
        return;
      }
      const clave = construirClaveCuenta(
        sesionEvaluada.empresaId,
        sesionEvaluada.id
      );
      const yaGuardado = tieneAccesoRapidoGuardadoParaSesion(sesionEvaluada);
      const yaRechazado = fueOfertaRechazadaEnEstaSesion(clave);
      setOfrecerGuardarAccesoRapido(!yaGuardado && !yaRechazado);
    },
    []
  );

  // Carga la sesión guardada en almacenamiento local al iniciar
  useEffect(() => {
    let cancelado = false;
    Promise.resolve().then(() => {
      if (cancelado) return;
      try {
        const guardada =
          localStorage.getItem(CLAVE_LOCAL_STORAGE) ||
          sessionStorage.getItem(CLAVE_LOCAL_STORAGE);

        if (guardada) {
          const parsed = JSON.parse(guardada) as Partial<RespuestaLogin>;
          const rolActual = convertirRolAlModeloActual(parsed.rol);
          if (
            parsed &&
            rolActual &&
            typeof parsed.id === "number" &&
            typeof parsed.nombreUsuario === "string" &&
            typeof parsed.nombreCompleto === "string" &&
            typeof parsed.rolEtiqueta === "string" &&
            typeof parsed.token === "string" &&
            parsed.token.startsWith("v1.")
          ) {
            setSesion({
              id: parsed.id,
              empresaId:
                typeof parsed.empresaId === "number" ? parsed.empresaId : undefined,
              nombreEmpresa:
                typeof parsed.nombreEmpresa === "string"
                  ? parsed.nombreEmpresa
                  : undefined,
              codigoColiseo:
                typeof parsed.codigoColiseo === "string"
                  ? parsed.codigoColiseo
                  : undefined,
              nombreUsuario: parsed.nombreUsuario,
              nombreCompleto: parsed.nombreCompleto,
              correoElectronico:
                typeof parsed.correoElectronico === "string"
                  ? parsed.correoElectronico
                  : null,
              fotoPerfilUrl:
                typeof parsed.fotoPerfilUrl === "string"
                  ? parsed.fotoPerfilUrl
                  : null,
              proveedorAutenticacion:
                typeof parsed.proveedorAutenticacion === "string"
                  ? parsed.proveedorAutenticacion
                  : undefined,
              rol: rolActual,
              nivelJerarquico: CUENTAS_OFICIALES_COLISEO[rolActual].nivel,
              rolEtiqueta: CUENTAS_OFICIALES_COLISEO[rolActual].etiqueta,
              token: parsed.token,
            });
          } else {
            localStorage.removeItem(CLAVE_LOCAL_STORAGE);
            sessionStorage.removeItem(CLAVE_LOCAL_STORAGE);
            setSesion(null);
          }
        } else {
          setSesion(null);
        }
      } catch {
        localStorage.removeItem(CLAVE_LOCAL_STORAGE);
        sessionStorage.removeItem(CLAVE_LOCAL_STORAGE);
        setSesion(null);
      } finally {
        setEstaListo(true);
      }
    });

    return () => {
      cancelado = true;
    };
  }, []);

  // Reacciona ante expiración de sesión (401) cerrando Clerk y redirigiendo sin bucles
  useEffect(() => {
    if (typeof window === "undefined") return;
    const manejarSesionExpirada = () => {
      setSesion(null);
      try {
        localStorage.removeItem(CLAVE_LOCAL_STORAGE);
        sessionStorage.removeItem(CLAVE_LOCAL_STORAGE);
        sessionStorage.removeItem(CLAVE_TOKEN_INVITACION_PENDIENTE);
        sessionStorage.removeItem("gallera_estado_inscripcion_balanza_v1");
        localStorage.removeItem("gallera_evento_seleccionado");
      } catch {
        // Ignorar errores de almacenamiento
      }
      void Promise.resolve(cerrarSesionClerk()).finally(() => {
        if (!window.location.pathname.startsWith("/login")) {
          window.location.replace("/login?expirada=1");
        }
      });
    };

    window.addEventListener(NOMBRE_EVENTO_SESION_EXPIRADA, manejarSesionExpirada);
    return () => {
      window.removeEventListener(
        NOMBRE_EVENTO_SESION_EXPIRADA,
        manejarSesionExpirada
      );
    };
  }, [cerrarSesionClerk]);

  // Persiste la sesión en el almacenamiento adecuado según la preferencia
  const persistirSesion = useCallback(
    (datos: RespuestaLogin, recordar: boolean) => {
      if (recordar) {
        sessionStorage.removeItem(CLAVE_LOCAL_STORAGE);
        localStorage.setItem(CLAVE_LOCAL_STORAGE, JSON.stringify(datos));
      } else {
        localStorage.removeItem(CLAVE_LOCAL_STORAGE);
        sessionStorage.setItem(CLAVE_LOCAL_STORAGE, JSON.stringify(datos));
      }

      if (datos.codigoColiseo) {
        try {
          localStorage.setItem(
            CLAVE_CODIGO_COLISEO_RECORDADO,
            datos.codigoColiseo
          );
        } catch {
          // Ignorar errores de almacenamiento
        }
      }
    },
    []
  );

  const aplicarSesion = useCallback(
    (datos: RespuestaLogin, recordar: boolean = false) => {
      const rolActual = convertirRolAlModeloActual(datos.rol);
      if (!rolActual) return;
      const sesionNormalizada: RespuestaLogin = {
        ...datos,
        rol: rolActual,
        nivelJerarquico: CUENTAS_OFICIALES_COLISEO[rolActual].nivel,
        rolEtiqueta: CUENTAS_OFICIALES_COLISEO[rolActual].etiqueta,
      };
      setSesion(sesionNormalizada);
      persistirSesion(sesionNormalizada, recordar);
      evaluarOfertaAccesoRapido(sesionNormalizada);
    },
    [persistirSesion, evaluarOfertaAccesoRapido]
  );

  const actualizarDatosSesionLocal = useCallback(
    (cambios: Partial<RespuestaLogin>) => {
      setSesion((prev) => {
        if (!prev) return prev;
        const actualizada: RespuestaLogin = {
          ...prev,
          ...cambios,
        };
        const usarLocal = Boolean(localStorage.getItem(CLAVE_LOCAL_STORAGE));
        persistirSesion(actualizada, usarLocal);
        return actualizada;
      });
    },
    [persistirSesion]
  );

  const iniciarSesion = useCallback(
    async (
      nombreUsuario: string,
      clave: string,
      recordar: boolean = true,
      codigoColiseo?: string
    ): Promise<RespuestaLogin> => {
      setCargando(true);
      try {
        const codigoLimpio = codigoColiseo?.trim().toUpperCase();
        const respuesta = await apiGallera.iniciarSesion({
          codigoColiseo: codigoLimpio || undefined,
          nombreUsuario: nombreUsuario.trim().toLowerCase(),
          clave,
          dispositivoId: obtenerOGenerarDispositivoId(),
          etiquetaDispositivo: obtenerEtiquetaDispositivo(),
        });

        const rolActual = convertirRolAlModeloActual(respuesta.rol);
        if (!rolActual) {
          throw new Error("El rol asignado a este usuario no está habilitado.");
        }

        const sesionNormalizada: RespuestaLogin = {
          ...respuesta,
          rol: rolActual,
          nivelJerarquico: CUENTAS_OFICIALES_COLISEO[rolActual].nivel,
          rolEtiqueta: CUENTAS_OFICIALES_COLISEO[rolActual].etiqueta,
        };
        setSesion(sesionNormalizada);
        persistirSesion(sesionNormalizada, recordar);
        evaluarOfertaAccesoRapido(sesionNormalizada);
        return sesionNormalizada;
      } catch (err: unknown) {
        if (err instanceof ErrorApi) {
          throw err;
        }
        const mensaje =
          err instanceof Error
            ? err.message
            : "No se pudo validar la sesión con la base de datos.";
        throw new Error(mensaje);
      } finally {
        setCargando(false);
      }
    },
    [persistirSesion, evaluarOfertaAccesoRapido]
  );

  const iniciarSesionRapida = useCallback(
    async (perfil: AccesoRapidoGuardado): Promise<RespuestaLogin> => {
      setCargando(true);
      try {
        const respuesta = await apiGallera.iniciarSesionRapida({
          dispositivoId: obtenerOGenerarDispositivoId(),
          tokenAccesoRapido: perfil.tokenAccesoRapido,
          etiquetaDispositivo: obtenerEtiquetaDispositivo(),
        });

        const rolActual = convertirRolAlModeloActual(respuesta.rol);
        if (!rolActual) {
          throw new Error("El rol asignado a este usuario no está habilitado.");
        }

        const sesionNormalizada: RespuestaLogin = {
          ...respuesta,
          rol: rolActual,
          nivelJerarquico: CUENTAS_OFICIALES_COLISEO[rolActual].nivel,
          rolEtiqueta: CUENTAS_OFICIALES_COLISEO[rolActual].etiqueta,
        };
        setSesion(sesionNormalizada);
        persistirSesion(sesionNormalizada, true);
        setOfrecerGuardarAccesoRapido(false);
        return sesionNormalizada;
      } catch (err: unknown) {
        if (err instanceof ErrorApi && err.accesoRapidoInvalido) {
          eliminarAccesoRapidoLocal(perfil.claveCuenta);
        }
        if (err instanceof ErrorApi) {
          throw err;
        }
        const mensaje =
          err instanceof Error
            ? err.message
            : "No se pudo iniciar sesión rápida en este dispositivo.";
        throw new Error(mensaje);
      } finally {
        setCargando(false);
      }
    },
    [persistirSesion]
  );

  const aceptarGuardarAccesoRapido = useCallback(async (): Promise<boolean> => {
    if (!sesion) return false;
    setGuardandoAccesoRapido(true);
    try {
      const respuesta = await apiGallera.registrarAccesoRapido({
        dispositivoId: obtenerOGenerarDispositivoId(),
        etiquetaDispositivo: obtenerEtiquetaDispositivo(),
      });
      guardarAccesoRapidoLocal(
        sesion,
        respuesta.tokenAccesoRapido,
        respuesta.fechaExpiracionUtc
      );
      setOfrecerGuardarAccesoRapido(false);
      return true;
    } catch {
      return false;
    } finally {
      setGuardandoAccesoRapido(false);
    }
  }, [sesion]);

  const rechazarGuardarAccesoRapido = useCallback(() => {
    if (sesion) {
      marcarOfertaRechazadaEnEstaSesion(
        construirClaveCuenta(sesion.empresaId, sesion.id)
      );
    }
    setOfrecerGuardarAccesoRapido(false);
  }, [sesion]);

  const cerrarSesion = useCallback(
    (opciones?: OpcionesCierreSesion) => {
      const debeRedirigir = opciones?.redirigir !== false;
      // Notifica al servidor antes de borrar el token local para liberar el dispositivo activo.
      void apiGallera.cerrarSesionServidor().catch(() => {});

      setSesion(null);
      setOfrecerGuardarAccesoRapido(false);
      try {
        localStorage.removeItem(CLAVE_LOCAL_STORAGE);
        sessionStorage.removeItem(CLAVE_LOCAL_STORAGE);
        sessionStorage.removeItem(CLAVE_TOKEN_INVITACION_PENDIENTE);
        sessionStorage.removeItem("gallera_estado_inscripcion_balanza_v1");
        localStorage.removeItem("gallera_evento_seleccionado");
      } catch {
        // Ignorar errores de almacenamiento
      }
      limpiarUltimasRutasDeRol();
      void cerrarSesionClerk();
      if (debeRedirigir) {
        router.replace("/");
      }
    },
    [router, cerrarSesionClerk]
  );

  const tienePermiso = useCallback(
    (rolesPermitidos: RolUsuario[]): boolean => {
      if (!sesion) return false;
      if (rolesPermitidos.includes(sesion.rol)) return true;
      if (sesion.rol === "Duenio" && rolesPermitidos.includes("Administrador")) {
        return true;
      }
      return false;
    },
    [sesion]
  );

  return (
    <AutenticacionContexto.Provider
      value={{
        sesion,
        estaListo,
        cargando,
        ofrecerGuardarAccesoRapido,
        guardandoAccesoRapido,
        iniciarSesion,
        iniciarSesionRapida,
        aceptarGuardarAccesoRapido,
        rechazarGuardarAccesoRapido,
        aplicarSesion,
        actualizarDatosSesionLocal,
        cerrarSesion,
        tienePermiso,
      }}
    >
      {children}
    </AutenticacionContexto.Provider>
  );
}

export function useAutenticacion() {
  const contexto = useContext(AutenticacionContexto);
  if (!contexto) {
    throw new Error(
      "useAutenticacion debe ser utilizado dentro de un ProveedorAutenticacion"
    );
  }
  return contexto;
}
