"use client";

import React, { createContext, useCallback, useContext, useMemo } from "react";
import {
  ClerkProvider,
  useAuth,
  useClerk,
  useSignIn,
  useSignUp,
  useUser,
} from "@clerk/nextjs";
import { esES } from "@clerk/localizations";
import { APARIENCIA_AUTENTICACION_CLERK } from "@/componentes/autenticacion/aparienciaClerk";

export interface UsuarioClerkResumen {
  id: string;
  nombreCompleto: string;
  correo: string | null;
  fotoUrl: string | null;
}

export type ProveedorOAuthClerk = "oauth_google" | "oauth_github";

export type ResultadoIngresoClerk =
  | { estado: "completado"; tokenClerk: string | null }
  | { estado: "requiere_codigo_correo"; correoDestino?: string }
  | { estado: "error"; codigo?: string; mensaje: string };

export interface ContextoClerkGalleraTipo {
  clerkHabilitado: boolean;
  estaCargado: boolean;
  estaAutenticadoClerk: boolean;
  usuarioClerk: UsuarioClerkResumen | null;
  iniciarConGoogle: (
    modo?: "ingreso" | "registro",
    rutaDestino?: string
  ) => Promise<void>;
  iniciarConProveedorOAuth: (
    proveedor: ProveedorOAuthClerk,
    modo?: "ingreso" | "registro",
    rutaDestino?: string
  ) => Promise<void>;
  iniciarConCorreoYClaveClerk: (
    correo: string,
    clave: string
  ) => Promise<ResultadoIngresoClerk>;
  verificarCodigoIngresoClerk: (
    codigo: string
  ) => Promise<ResultadoIngresoClerk>;
  enviarCodigoRecuperacionClerk: (
    correo: string
  ) => Promise<{ exito: boolean; mensaje: string }>;
  confirmarRecuperacionClaveClerk: (
    codigo: string,
    nuevaClave: string
  ) => Promise<ResultadoIngresoClerk>;
  abrirPerfilUsuarioClerk: () => void;
  obtenerTokenClerk: () => Promise<string | null>;
  cerrarSesionClerk: () => Promise<void>;
}

const LLAVE_PUBLICA_CLERK = (
  process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY ?? ""
).trim();

// Completa en español neutro los textos y errores que @clerk/localizations (esES) deja vacíos
const LOCALIZACION_CLERK_ES = {
  ...esES,
  formFieldInputPlaceholder__emailAddress: "correo@ejemplo.com",
  formFieldInputPlaceholder__password: "Ingresa tu contraseña",
  signIn: {
    ...esES.signIn,
    start: {
      ...esES.signIn?.start,
      title: "Iniciar sesión",
      titleCombined: "Iniciar sesión",
      subtitle: "Ingresa con tu cuenta para acceder a tu coliseo.",
      subtitleCombined: "Ingresa con tu cuenta para acceder a tu coliseo.",
      actionText: "¿Aún no tienes cuenta?",
      actionLink: "Crear cuenta",
    },
    password: {
      ...esES.signIn?.password,
      title: "Ingresa tu contraseña",
      subtitle: "Confirma tu clave para continuar a tu coliseo.",
      actionLink: "Usar otro método de acceso",
    },
    emailCode: {
      ...esES.signIn?.emailCode,
      title: "Verifica tu correo",
      subtitle: "Ingresa el código de 6 dígitos enviado a tu bandeja.",
    },
  },
  signUp: {
    ...esES.signUp,
    start: {
      ...esES.signUp?.start,
      title: "Crear cuenta",
      titleCombined: "Crear cuenta",
      subtitle: "Regístrate para configurar y administrar tu coliseo.",
      subtitleCombined: "Regístrate para configurar y administrar tu coliseo.",
      actionText: "¿Ya tienes una cuenta?",
      actionLink: "Iniciar sesión",
    },
    continue: {
      ...esES.signUp?.continue,
      title: "Completa tus datos",
      subtitle: "Solo falta un paso para activar tu cuenta.",
      actionText: "¿Ya tienes una cuenta?",
      actionLink: "Iniciar sesión",
    },
    emailCode: {
      ...esES.signUp?.emailCode,
      title: "Confirma tu correo",
      subtitle: "Ingresa el código enviado a tu correo electrónico.",
    },
  },
  unstable__errors: {
    ...esES.unstable__errors,
    oauth_access_denied:
      "No autorizaste el acceso con la cuenta seleccionada. Inténtalo nuevamente o usa otro método.",
    action_blocked:
      "Esta acción fue bloqueada temporalmente por seguridad. Inténtalo más tarde.",
    external_account_not_found:
      "No se encontró una cuenta vinculada a este proveedor externo.",
    form_new_password_matches_current:
      "La nueva contraseña debe ser diferente a la contraseña actual.",
    form_param_type_invalid: "El dato ingresado no tiene un formato válido.",
    form_param_type_invalid__email_address:
      "Ingresa una dirección de correo electrónico válida.",
    form_password_length_too_short:
      "La contraseña debe tener al menos 15 caracteres.",
    form_password_compromised__sign_in:
      "Por seguridad, debes actualizar tu contraseña antes de continuar.",
    form_password_matches_identifier:
      "La contraseña no puede ser igual a tu correo o usuario.",
    form_password_untrusted__sign_in:
      "No se pudo verificar la seguridad de la contraseña. Intenta con otro método.",
    signup_rate_limit_exceeded:
      "Se alcanzó el límite temporal de intentos de registro. Espera unos minutos.",
    something_went_wrong:
      "Ocurrió un problema al procesar tu solicitud. Inténtalo nuevamente.",
    ticket_expired_code: "El enlace o código de acceso ha expirado.",
    ticket_invalid_code: "El enlace o código de acceso no es válido.",
    too_many_requests:
      "Demasiados intentos seguidos. Espera unos segundos antes de reintentar.",
    too_many_unverified_identifications:
      "Tienes demasiadas verificaciones pendientes. Inténtalo más tarde.",
  },
};

export function esLlaveClerkConfigurada(
  llave: string = LLAVE_PUBLICA_CLERK
): boolean {
  if (!llave) return false;
  if (!llave.startsWith("pk_test_") && !llave.startsWith("pk_live_")) {
    return false;
  }
  const sufijo = llave.replace(/^pk_(test|live)_/, "");
  return (
    sufijo.length > 12 &&
    !sufijo.toUpperCase().includes("REEMPLAZAR") &&
    !sufijo.toUpperCase().includes("TU_LLAVE")
  );
}

const MENSAJE_FALTA_LLAVE_CLERK =
  "El acceso con Google y correo mediante Clerk no está disponible en este momento.";

function traducirErrorClerk(
  error: { code?: string; message?: string; longMessage?: string } | null | undefined,
  respaldo: string
): { codigo?: string; mensaje: string } {
  const codigo = error?.code;
  switch (codigo) {
    case "form_identifier_not_found":
      return {
        codigo,
        mensaje: "No encontramos una cuenta con ese correo electrónico.",
      };
    case "form_password_incorrect":
      return {
        codigo,
        mensaje: "Correo o contraseña incorrectos.",
      };
    case "form_param_format_invalid":
      return {
        codigo,
        mensaje: "Ingresa una dirección de correo electrónico válida.",
      };
    case "form_password_pwned":
    case "form_password_compromised__sign_in":
      return {
        codigo,
        mensaje:
          "Por seguridad, debes restablecer o usar otra contraseña menos común antes de continuar.",
      };
    case "form_password_length_too_short":
      return {
        codigo,
        mensaje: "La contraseña debe tener al menos 15 caracteres.",
      };
    case "form_code_incorrect":
      return {
        codigo,
        mensaje: "El código ingresado no es correcto.",
      };
    case "verification_expired":
      return {
        codigo,
        mensaje: "El código ha expirado. Solicita uno nuevo.",
      };
    case "too_many_requests":
      return {
        codigo,
        mensaje:
          "Demasiados intentos seguidos. Espera unos segundos antes de reintentar.",
      };
    default:
      return {
        codigo,
        mensaje: error?.longMessage || error?.message || respaldo,
      };
  }
}

const VALOR_DESHABILITADO: ContextoClerkGalleraTipo = {
  clerkHabilitado: false,
  estaCargado: true,
  estaAutenticadoClerk: false,
  usuarioClerk: null,
  iniciarConGoogle: async () => {
    throw new Error(MENSAJE_FALTA_LLAVE_CLERK);
  },
  iniciarConProveedorOAuth: async () => {
    throw new Error(MENSAJE_FALTA_LLAVE_CLERK);
  },
  iniciarConCorreoYClaveClerk: async () => ({
    estado: "error",
    mensaje: MENSAJE_FALTA_LLAVE_CLERK,
  }),
  verificarCodigoIngresoClerk: async () => ({
    estado: "error",
    mensaje: MENSAJE_FALTA_LLAVE_CLERK,
  }),
  enviarCodigoRecuperacionClerk: async () => ({
    exito: false,
    mensaje: MENSAJE_FALTA_LLAVE_CLERK,
  }),
  confirmarRecuperacionClaveClerk: async () => ({
    estado: "error",
    mensaje: MENSAJE_FALTA_LLAVE_CLERK,
  }),
  abrirPerfilUsuarioClerk: () => {},
  obtenerTokenClerk: async () => null,
  cerrarSesionClerk: async () => {},
};

const ContextoClerkGallera =
  createContext<ContextoClerkGalleraTipo>(VALOR_DESHABILITADO);

function PuenteClerkActivo({ children }: { children: React.ReactNode }) {
  const { isLoaded: authCargado, isSignedIn, getToken, signOut } = useAuth();
  const { isLoaded: usuarioCargado, user } = useUser();
  const { signIn } = useSignIn();
  const { signUp } = useSignUp();
  const clerk = useClerk();

  const estaCargado = Boolean(authCargado && (!isSignedIn || usuarioCargado));
  const estaAutenticadoClerk = Boolean(authCargado && isSignedIn);

  const usuarioClerk = useMemo<UsuarioClerkResumen | null>(() => {
    if (!estaAutenticadoClerk || !usuarioCargado || !user) return null;

    const correoPrincipal =
      user.primaryEmailAddress?.emailAddress ??
      user.emailAddresses?.[0]?.emailAddress ??
      null;

    const nombreArmado =
      user.fullName?.trim() ||
      [user.firstName, user.lastName].filter(Boolean).join(" ").trim() ||
      (correoPrincipal
        ? correoPrincipal.split("@")[0]
        : "Propietario de Coliseo");

    return {
      id: user.id,
      nombreCompleto: nombreArmado,
      correo: correoPrincipal,
      fotoUrl: user.imageUrl ?? null,
    };
  }, [estaAutenticadoClerk, usuarioCargado, user]);

  const obtenerTokenClerk = useCallback(async (): Promise<string | null> => {
    if (!authCargado || !isSignedIn) return null;
    try {
      return await getToken();
    } catch {
      return null;
    }
  }, [authCargado, isSignedIn, getToken]);

  // Obtiene un JWT de Clerk recién emitido justo después de finalize(), antes del siguiente render
  const obtenerTokenRecienteAsync = useCallback(async (): Promise<string | null> => {
    try {
      const tokenDirecto = await clerk.session?.getToken();
      if (tokenDirecto) return tokenDirecto;
    } catch {
      // Continuar con el respaldo de useAuth
    }
    try {
      return await getToken();
    } catch {
      return null;
    }
  }, [clerk, getToken]);

  const iniciarConProveedorOAuth = useCallback(
    async (
      proveedorOAuth: ProveedorOAuthClerk,
      modo: "ingreso" | "registro" = "ingreso",
      rutaDestino: string = "/sso-callback?completado=1"
    ): Promise<void> => {
      const urlFinal = rutaDestino || "/sso-callback?completado=1";
      const urlCallback = "/sso-callback";
      const etiquetaProveedor =
        proveedorOAuth === "oauth_github" ? "GitHub" : "Google";

      const gestor = modo === "registro" ? signUp : signIn;
      if (!gestor) {
        throw new Error(
          `No se pudo cargar el acceso con ${etiquetaProveedor}. Inténtalo nuevamente.`
        );
      }

      if (isSignedIn) {
        try {
          await signOut();
        } catch {
          // Continuar con el intento de autenticación
        }
      }

      const { error } = await gestor.sso({
        strategy: proveedorOAuth,
        redirectUrl: urlFinal,
        redirectCallbackUrl: urlCallback,
      });
      if (error) {
        throw new Error(
          error.longMessage ||
            error.message ||
            `No se pudo iniciar ${modo === "registro" ? "el registro" : "la autenticación"} con ${etiquetaProveedor}.`
        );
      }
    },
    [isSignedIn, signIn, signOut, signUp]
  );

  const iniciarConGoogle = useCallback(
    async (
      modo: "ingreso" | "registro" = "ingreso",
      rutaDestino: string = "/sso-callback?completado=1"
    ): Promise<void> => {
      await iniciarConProveedorOAuth("oauth_google", modo, rutaDestino);
    },
    [iniciarConProveedorOAuth]
  );

  const iniciarConCorreoYClaveClerk = useCallback(
    async (correo: string, clave: string): Promise<ResultadoIngresoClerk> => {
      if (!signIn) {
        return {
          estado: "error",
          mensaje: "El servicio de acceso aún está cargando. Intenta nuevamente.",
        };
      }

      const correoLimpio = correo.trim().toLowerCase();
      if (isSignedIn) {
        try {
          await signOut();
        } catch {
          // Continuar limpiando el estado local de inicio
        }
      }

      await signIn.reset();
      const { error } = await signIn.password({
        emailAddress: correoLimpio,
        password: clave,
      });
      if (error) {
        return {
          estado: "error",
          ...traducirErrorClerk(error, "Correo o contraseña incorrectos."),
        };
      }

      if (signIn.status === "complete") {
        const fin = await signIn.finalize();
        if (fin.error) {
          return {
            estado: "error",
            ...traducirErrorClerk(
              fin.error,
              "No se pudo activar tu sesión en Clerk."
            ),
          };
        }
        const tokenClerk = await obtenerTokenRecienteAsync();
        return { estado: "completado", tokenClerk };
      }

      if (
        signIn.status === "needs_client_trust" ||
        signIn.status === "needs_second_factor"
      ) {
        if (signIn.secondFactorVerification?.status !== "unverified") {
          const envioMfa = await signIn.mfa.sendEmailCode();
          if (envioMfa.error) {
            return {
              estado: "error",
              ...traducirErrorClerk(
                envioMfa.error,
                "No se pudo enviar el código de verificación a tu correo."
              ),
            };
          }
        }
        return {
          estado: "requiere_codigo_correo",
          correoDestino: correoLimpio,
        };
      }

      if (signIn.status === "needs_first_factor") {
        const envioCodigo = await signIn.emailCode.sendCode({
          emailAddress: correoLimpio,
        });
        if (envioCodigo.error) {
          return {
            estado: "error",
            ...traducirErrorClerk(
              envioCodigo.error,
              "No se pudo enviar el código de verificación a tu correo."
            ),
          };
        }
        return {
          estado: "requiere_codigo_correo",
          correoDestino: correoLimpio,
        };
      }

      return {
        estado: "error",
        mensaje: "No se pudo completar la validación de la cuenta.",
      };
    },
    [isSignedIn, obtenerTokenRecienteAsync, signIn, signOut]
  );

  const verificarCodigoIngresoClerk = useCallback(
    async (codigo: string): Promise<ResultadoIngresoClerk> => {
      if (!signIn) {
        return {
          estado: "error",
          mensaje: "La sesión de verificación expiró. Vuelve a intentar.",
        };
      }

      const codigoLimpio = codigo.trim();
      const requiereSegundoFactor =
        signIn.status === "needs_client_trust" ||
        signIn.status === "needs_second_factor";

      const resultadoVerificacion = requiereSegundoFactor
        ? await signIn.mfa.verifyEmailCode({ code: codigoLimpio })
        : await signIn.emailCode.verifyCode({ code: codigoLimpio });

      if (resultadoVerificacion.error) {
        return {
          estado: "error",
          ...traducirErrorClerk(
            resultadoVerificacion.error,
            "El código ingresado no es válido o expiró."
          ),
        };
      }

      if (signIn.status === "complete") {
        const fin = await signIn.finalize();
        if (fin.error) {
          return {
            estado: "error",
            ...traducirErrorClerk(
              fin.error,
              "No se pudo finalizar tu inicio de sesión."
            ),
          };
        }
        const tokenClerk = await obtenerTokenRecienteAsync();
        return { estado: "completado", tokenClerk };
      }

      return {
        estado: "error",
        mensaje: "Aún faltan validaciones para completar tu acceso.",
      };
    },
    [obtenerTokenRecienteAsync, signIn]
  );

  const enviarCodigoRecuperacionClerk = useCallback(
    async (correo: string): Promise<{ exito: boolean; mensaje: string }> => {
      if (!signIn) {
        return {
          exito: false,
          mensaje: "El servicio de recuperación aún está cargando.",
        };
      }

      if (isSignedIn) {
        try {
          await signOut();
        } catch {
          // Continuar con la recuperación de contraseña
        }
      }

      await signIn.reset();
      const creacion = await signIn.create({
        identifier: correo.trim().toLowerCase(),
      });
      if (creacion.error) {
        return {
          exito: false,
          mensaje: traducirErrorClerk(
            creacion.error,
            "No encontramos una cuenta con ese correo electrónico."
          ).mensaje,
        };
      }

      const envio = await signIn.resetPasswordEmailCode.sendCode();
      if (envio.error) {
        return {
          exito: false,
          mensaje: traducirErrorClerk(
            envio.error,
            "No se pudo enviar el código de recuperación a ese correo."
          ).mensaje,
        };
      }

      return {
        exito: true,
        mensaje: "Te enviamos un código de 6 dígitos a tu correo electrónico.",
      };
    },
    [isSignedIn, signIn, signOut]
  );

  const confirmarRecuperacionClaveClerk = useCallback(
    async (
      codigo: string,
      nuevaClave: string
    ): Promise<ResultadoIngresoClerk> => {
      if (!signIn) {
        return {
          estado: "error",
          mensaje: "La sesión de recuperación expiró. Solicita un nuevo código.",
        };
      }

      const verif = await signIn.resetPasswordEmailCode.verifyCode({
        code: codigo.trim(),
      });
      if (verif.error) {
        return {
          estado: "error",
          ...traducirErrorClerk(
            verif.error,
            "El código de verificación es incorrecto o expiró."
          ),
        };
      }

      const cambio = await signIn.resetPasswordEmailCode.submitPassword({
        password: nuevaClave,
        signOutOfOtherSessions: true,
      });
      if (cambio.error) {
        return {
          estado: "error",
          ...traducirErrorClerk(
            cambio.error,
            "No se pudo guardar la nueva contraseña."
          ),
        };
      }

      if (signIn.status === "complete") {
        const fin = await signIn.finalize();
        if (fin.error) {
          return {
            estado: "error",
            ...traducirErrorClerk(
              fin.error,
              "Se actualizó tu contraseña, pero debes volver a iniciar sesión."
            ),
          };
        }
        const tokenClerk = await obtenerTokenRecienteAsync();
        return { estado: "completado", tokenClerk };
      }

      return {
        estado: "error",
        mensaje:
          "Contraseña actualizada. Ahora inicia sesión con tu nueva clave.",
      };
    },
    [obtenerTokenRecienteAsync, signIn]
  );

  const abrirPerfilUsuarioClerk = useCallback(() => {
    clerk.openUserProfile();
  }, [clerk]);

  const cerrarSesionClerk = useCallback(async () => {
    if (!isSignedIn) return;
    try {
      await signOut();
    } catch {
      // Ignorar errores de red al cerrar sesión externa
    }
  }, [isSignedIn, signOut]);

  const valor = useMemo<ContextoClerkGalleraTipo>(
    () => ({
      clerkHabilitado: true,
      estaCargado,
      estaAutenticadoClerk,
      usuarioClerk,
      iniciarConGoogle,
      iniciarConProveedorOAuth,
      iniciarConCorreoYClaveClerk,
      verificarCodigoIngresoClerk,
      enviarCodigoRecuperacionClerk,
      confirmarRecuperacionClaveClerk,
      abrirPerfilUsuarioClerk,
      obtenerTokenClerk,
      cerrarSesionClerk,
    }),
    [
      estaCargado,
      estaAutenticadoClerk,
      usuarioClerk,
      iniciarConGoogle,
      iniciarConProveedorOAuth,
      iniciarConCorreoYClaveClerk,
      verificarCodigoIngresoClerk,
      enviarCodigoRecuperacionClerk,
      confirmarRecuperacionClaveClerk,
      abrirPerfilUsuarioClerk,
      obtenerTokenClerk,
      cerrarSesionClerk,
    ]
  );

  return (
    <ContextoClerkGallera.Provider value={valor}>
      {children}
    </ContextoClerkGallera.Provider>
  );
}

export function ProveedorClerkOpcional({
  children,
}: {
  children: React.ReactNode;
}) {
  const habilitado = esLlaveClerkConfigurada(LLAVE_PUBLICA_CLERK);

  if (!habilitado) {
    return (
      <ContextoClerkGallera.Provider value={VALOR_DESHABILITADO}>
        {children}
      </ContextoClerkGallera.Provider>
    );
  }

  return (
    <ClerkProvider
      publishableKey={LLAVE_PUBLICA_CLERK}
      localization={LOCALIZACION_CLERK_ES}
      appearance={APARIENCIA_AUTENTICACION_CLERK}
      signInFallbackRedirectUrl="/sso-callback?completado=1"
      signUpFallbackRedirectUrl="/sso-callback?completado=1"
    >
      <PuenteClerkActivo>{children}</PuenteClerkActivo>
    </ClerkProvider>
  );
}

export function useClerkGallera(): ContextoClerkGalleraTipo {
  return useContext(ContextoClerkGallera);
}
