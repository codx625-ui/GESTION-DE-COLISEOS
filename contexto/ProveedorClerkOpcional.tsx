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

export interface UsuarioClerkResumen {
  id: string;
  nombreCompleto: string;
  correo: string | null;
  fotoUrl: string | null;
}

export interface ContextoClerkGalleraTipo {
  clerkHabilitado: boolean;
  estaCargado: boolean;
  estaAutenticadoClerk: boolean;
  usuarioClerk: UsuarioClerkResumen | null;
  iniciarConGoogle: (
    modo?: "ingreso" | "registro",
    rutaDestino?: string
  ) => Promise<void>;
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
  formFieldInputPlaceholder__emailAddress_username: "correo@ejemplo.com o usuario",
  formFieldInputPlaceholder__phoneNumber: "999 888 777",
  formFieldInputPlaceholder__password: "Ingresa tu contraseña",
  signIn: {
    ...esES.signIn,
    start: {
      ...esES.signIn?.start,
      title: "Ingresa o crea tu cuenta",
      titleCombined: "Ingresa o crea tu cuenta",
      subtitle: "Accede a tu panel o registra tu coliseo en un solo paso.",
      subtitleCombined: "Accede a tu panel o registra tu coliseo en un solo paso.",
      actionText: "¿Aún no tienes cuenta?",
      actionLink: "Crear cuenta",
      actionLink__use_phone: "Usar teléfono",
      actionLink__use_email: "Usar correo",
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
    phoneCode: {
      ...esES.signIn?.phoneCode,
      title: "Verifica tu celular",
      subtitle: "Ingresa el código enviado por mensaje a tu teléfono.",
    },
  },
  signUp: {
    ...esES.signUp,
    start: {
      ...esES.signUp?.start,
      title: "Completa tu registro",
      titleCombined: "Completa tu registro",
      subtitle: "Configura tu acceso para administrar tu coliseo.",
      subtitleCombined: "Configura tu acceso para administrar tu coliseo.",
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
    phoneCode: {
      ...esES.signUp?.phoneCode,
      title: "Confirma tu celular",
      subtitle: "Ingresa el código enviado a tu número telefónico.",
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
    form_param_type_invalid__phone_number:
      "Ingresa un número de celular válido.",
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
  "Para utilizar Google y Clerk, agrega tu llave NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY en frontend/.env.local y reinicia el servidor.";

const VALOR_DESHABILITADO: ContextoClerkGalleraTipo = {
  clerkHabilitado: false,
  estaCargado: true,
  estaAutenticadoClerk: false,
  usuarioClerk: null,
  iniciarConGoogle: async () => {
    throw new Error(MENSAJE_FALTA_LLAVE_CLERK);
  },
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

  const iniciarConGoogle = useCallback(
    async (
      modo: "ingreso" | "registro" = "ingreso",
      rutaDestino: string = "/sso-callback?completado=1"
    ): Promise<void> => {
      const urlFinal = rutaDestino || "/sso-callback?completado=1";
      const urlCallback = "/sso-callback";

      const proveedor = modo === "registro" ? signUp : signIn;
      if (!proveedor) {
        throw new Error(
          "No se pudo cargar el acceso de Google. Inténtalo nuevamente."
        );
      }

      if (isSignedIn) {
        try {
          await signOut();
        } catch {
          // Continuar con el intento de autenticación
        }
      }

      const { error } = await proveedor.sso({
        strategy: "oauth_google",
        redirectUrl: urlFinal,
        redirectCallbackUrl: urlCallback,
      });
      if (error) {
        throw new Error(
          error.longMessage ||
            error.message ||
            `No se pudo iniciar ${modo === "registro" ? "el registro" : "la autenticación"} con Google en Clerk.`
        );
      }
    },
    [isSignedIn, signIn, signOut, signUp]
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
      abrirPerfilUsuarioClerk,
      obtenerTokenClerk,
      cerrarSesionClerk,
    }),
    [
      estaCargado,
      estaAutenticadoClerk,
      usuarioClerk,
      iniciarConGoogle,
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
