import type { Metadata } from "next";
import { Barlow_Condensed, DM_Sans, Inter } from "next/font/google";
import "./estilosGenerados.css";
import "./globals.css";
import { ProveedorEvento } from "@/contexto/EventoContexto";
import { ProveedorMensajesCabecera } from "@/contexto/MensajesCabeceraContexto";
import { ProveedorClerkOpcional } from "@/contexto/ProveedorClerkOpcional";
import { ProveedorAutenticacion } from "@/contexto/AutenticacionContexto";
import { ProveedorModoAdministrador } from "@/contexto/ModoAdministradorContexto";
import { ProveedorAccionPerfil } from "@/contexto/AccionPerfilContexto";
import { ProveedorPulsoOperativo } from "@/contexto/PulsoOperativoContexto";
import { ProveedorTema } from "@/contexto/TemaContexto";
import { BarraNavegacionSuperior } from "@/componentes/BarraNavegacionSuperior";
import { BarraRolesAdministrador } from "@/componentes/BarraRolesAdministrador";
import { AvisoGuardarAccesoRapido } from "@/componentes/autenticacion/AvisoGuardarAccesoRapido";
import { MarcoPagina } from "@/componentes/comunes/MarcoPagina";

const inter = Inter({
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
  variable: "--fuente-inter",
  display: "swap",
});
const dmSans = DM_Sans({
  subsets: ["latin"],
  weight: ["700"],
  variable: "--fuente-dm-sans",
  display: "swap",
});
const barlowCondensed = Barlow_Condensed({
  subsets: ["latin"],
  weight: ["700", "800"],
  variable: "--fuente-display",
  display: "swap",
});

export const metadata: Metadata = {
  title: "COLISEO PRO | Gestión Gallera y Transmisión en Vivo",
  description:
    "Plataforma peruana de gestión integral para coliseos galleros: eventos en vivo, inscripción y balanza, cotejo inteligente, consola de ruedo, pantalla TV pública y tesorería auditable.",
  icons: {
    icon: [
      { url: "/icon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    shortcut: "/icon.svg",
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" data-tema="claro" className="h-full antialiased">
      <body data-tema="claro" className={`${inter.variable} ${dmSans.variable} ${barlowCondensed.variable} tema-claro tema-operativo min-h-full flex flex-col bg-[#eef2f9] text-slate-900 font-sans selection:bg-amber-500 selection:text-zinc-950`}>
        <ProveedorClerkOpcional>
          <ProveedorAutenticacion>
            <ProveedorModoAdministrador>
              <ProveedorEvento>
                <ProveedorMensajesCabecera>
                  <ProveedorAccionPerfil>
                    <ProveedorPulsoOperativo>
                      <ProveedorTema>
                        <BarraNavegacionSuperior />
                        <BarraRolesAdministrador />
                        <main className="aplicacion-principal">
                          <MarcoPagina>{children}</MarcoPagina>
                        </main>
                        <AvisoGuardarAccesoRapido />
                        {/* Contenedor oficial global para Smart CAPTCHA de Clerk */}
                        <div id="clerk-captcha" />
                      </ProveedorTema>
                    </ProveedorPulsoOperativo>
                  </ProveedorAccionPerfil>
                </ProveedorMensajesCabecera>
              </ProveedorEvento>
            </ProveedorModoAdministrador>
          </ProveedorAutenticacion>
        </ProveedorClerkOpcional>
      </body>
    </html>
  );
}
