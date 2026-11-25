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
      localization={esES}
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
