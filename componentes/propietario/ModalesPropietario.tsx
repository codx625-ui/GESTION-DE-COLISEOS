"use client";

import React, { useState } from "react";
import type {
  PersonaRegistradaPlataforma,
  RespuestaCodigoRecuperacion,
} from "@/types/gallera";
import { normalizarEntradaCelularPeru } from "@/servicios/utilidadesTorneo";
import {
  IconoAlerta,
  IconoCandado,
  IconoOjo,
  IconoOjoCerrado,
} from "@/componentes/comunes/Iconos";

type PestanaSeguridad = "clave" | "codigo" | "sesiones";

interface PropiedadesModalEditar {
  persona: PersonaRegistradaPlataforma;
  formulario: {
    nombreCompleto: string;
    documentoIdentidad: string;
    telefono: string;
    correoElectronico: string;
    motivo: string;
  };
  alCambiarFormulario: (
    actualizador: (prev: {
      nombreCompleto: string;
      documentoIdentidad: string;
      telefono: string;
      correoElectronico: string;
      motivo: string;
    }) => {
      nombreCompleto: string;
      documentoIdentidad: string;
      telefono: string;
      correoElectronico: string;
      motivo: string;
    }
  ) => void;
  guardando: boolean;
  error: string | null;
  alCerrar: () => void;
  alGuardar: (e: React.FormEvent) => void;
}

export function ModalEditarPersonaPlataforma({
  persona,
  formulario,
  alCambiarFormulario,
  guardando,
  error,
  alCerrar,
  alGuardar,
}: PropiedadesModalEditar) {
  return (
    <div
      className="ppp-modal-fondo"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !guardando) {
          alCerrar();
        }
      }}
    >
      <div
        className="ppp-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ppp-modal-editar-titulo"
      >
        <header className="ppp-modal-cabecera">
          <div>
            <span className="ppp-modal-subtitulo">
              IDENTIDAD · @{persona.nombreUsuario}
            </span>
            <h2 id="ppp-modal-editar-titulo">Editar datos</h2>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            disabled={guardando}
            aria-label="Cerrar modal"
            className="ppp-modal-cerrar"
          >
            ×
          </button>
        </header>

        <form onSubmit={alGuardar} style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
          <div className="ppp-modal-cuerpo">
            {error && (
              <div className="ppp-banner ppp-banner-error" role="alert">
                <IconoAlerta className="ppp-icono" />
                <span>{error}</span>
              </div>
            )}

            <label className="ppp-campo">
              <span>Nombre completo *</span>
              <input
                type="text"
                required
                minLength={2}
                maxLength={120}
                value={formulario.nombreCompleto}
                onChange={(e) =>
                  alCambiarFormulario((prev) => ({
                    ...prev,
                    nombreCompleto: e.target.value,
                  }))
                }
              />
            </label>

            <div className="ppp-grid-2">
              <label className="ppp-campo">
                <span>DNI (8 dígitos) o RUC (11)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={11}
                  placeholder="Ej. 45891234"
                  value={formulario.documentoIdentidad}
                  onChange={(e) =>
                    alCambiarFormulario((prev) => ({
                      ...prev,
                      documentoIdentidad: e.target.value.replace(/\D/g, ""),
                    }))
                  }
                />
              </label>

              <label className="ppp-campo">
                <span>Celular Perú (+51)</span>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={9}
                  pattern="9[0-9]{8}"
                  title="Celular peruano de 9 dígitos que inicie con 9"
                  placeholder="9XXXXXXXX"
                  value={formulario.telefono}
                  onChange={(e) =>
                    alCambiarFormulario((prev) => ({
                      ...prev,
                      telefono: normalizarEntradaCelularPeru(
                        e.target.value,
                        prev.telefono
                      ),
                    }))
                  }
                />
              </label>
            </div>

            <label className="ppp-campo">
              <span>Correo electrónico</span>
              <input
                type="email"
                maxLength={150}
                placeholder="persona@correo.com"
                value={formulario.correoElectronico}
                onChange={(e) =>
                  alCambiarFormulario((prev) => ({
                    ...prev,
                    correoElectronico: e.target.value,
                  }))
                }
              />
            </label>

            <label className="ppp-campo">
              <span>Motivo (para bitácora)</span>
              <input
                type="text"
                maxLength={300}
                placeholder="Ej. Corrección de DNI o celular"
                value={formulario.motivo}
                onChange={(e) =>
                  alCambiarFormulario((prev) => ({
                    ...prev,
                    motivo: e.target.value,
                  }))
                }
              />
            </label>
          </div>

          <footer className="ppp-modal-pie">
            <button
              type="button"
              onClick={alCerrar}
              disabled={guardando}
              className="ppp-btn-secundario"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className="ppp-btn-primario"
            >
              {guardando ? "Guardando..." : "Guardar"}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}

interface PropiedadesModalSeguridad {
  persona: PersonaRegistradaPlataforma;
  nuevaClave: string;
  alCambiarNuevaClave: (valor: string) => void;
  mostrarNuevaClave: boolean;
  alAlternarMostrarClave: () => void;
  alGenerarClaveTemporal: () => void;
  codigoRecuperacion: RespuestaCodigoRecuperacion | null;
  codigoCopiado: boolean;
  guardando: boolean;
  error: string | null;
  alCerrar: () => void;
  alGuardarClave: (e: React.FormEvent) => void;
  alGenerarCodigo: () => void;
  alCopiarCodigo: (codigo: string) => void;
  alCerrarSesiones: () => void;
}

export function ModalSeguridadPersonaPlataforma({
  persona,
  nuevaClave,
  alCambiarNuevaClave,
  mostrarNuevaClave,
  alAlternarMostrarClave,
  alGenerarClaveTemporal,
  codigoRecuperacion,
  codigoCopiado,
  guardando,
  error,
  alCerrar,
  alGuardarClave,
  alGenerarCodigo,
  alCopiarCodigo,
  alCerrarSesiones,
}: PropiedadesModalSeguridad) {
  const [pestanaSeguridad, setPestanaSeguridad] =
    useState<PestanaSeguridad>("clave");

  return (
    <div
      className="ppp-modal-fondo"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !guardando) {
          alCerrar();
        }
      }}
    >
      <div
        className="ppp-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ppp-modal-seguridad-titulo"
      >
        <header className="ppp-modal-cabecera">
          <div>
            <span className="ppp-modal-subtitulo">
              SEGURIDAD · @{persona.nombreUsuario}
            </span>
            <h2 id="ppp-modal-seguridad-titulo">{persona.nombreCompleto}</h2>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            disabled={guardando}
            aria-label="Cerrar modal"
            className="ppp-modal-cerrar"
          >
            ×
          </button>
        </header>

        <div className="ppp-modal-cuerpo">
          {error && (
            <div className="ppp-banner ppp-banner-error" role="alert">
              <IconoAlerta className="ppp-icono" />
              <span>{error}</span>
            </div>
          )}

          <div
            className="ppp-modal-pestanas"
            role="tablist"
            aria-label="Opciones de seguridad"
          >
            <button
              type="button"
              role="tab"
              aria-selected={pestanaSeguridad === "clave"}
              onClick={() => setPestanaSeguridad("clave")}
              className={`ppp-modal-pestana ${
                pestanaSeguridad === "clave" ? "ppp-modal-pestana-activa" : ""
              }`}
            >
              Contraseña
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pestanaSeguridad === "codigo"}
              onClick={() => setPestanaSeguridad("codigo")}
              className={`ppp-modal-pestana ${
                pestanaSeguridad === "codigo" ? "ppp-modal-pestana-activa" : ""
              }`}
            >
              Código
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={pestanaSeguridad === "sesiones"}
              onClick={() => setPestanaSeguridad("sesiones")}
              className={`ppp-modal-pestana ${
                pestanaSeguridad === "sesiones"
                  ? "ppp-modal-pestana-activa"
                  : ""
              }`}
            >
              Sesiones
            </button>
          </div>

          {pestanaSeguridad === "clave" && (
            <form onSubmit={alGuardarClave} className="ppp-caja-seccion">
              <div className="ppp-seccion-titulo">
                <IconoCandado className="ppp-icono-sm" />
                <strong>Asignar nueva contraseña local</strong>
              </div>
              <p className="ppp-texto-ayuda">
                Asigna una nueva contraseña y cierra las sesiones previas.
              </p>

              <div className="ppp-input-grupo">
                <input
                  type={mostrarNuevaClave ? "text" : "password"}
                  minLength={6}
                  required
                  value={nuevaClave}
                  onChange={(e) => alCambiarNuevaClave(e.target.value)}
                  placeholder="Mínimo 6 caracteres"
                />
                <button
                  type="button"
                  onClick={alAlternarMostrarClave}
                  className="ppp-btn-icono"
                  aria-label="Mostrar u ocultar contraseña"
                >
                  {mostrarNuevaClave ? (
                    <IconoOjoCerrado className="ppp-icono-sm" />
                  ) : (
                    <IconoOjo className="ppp-icono-sm" />
                  )}
                </button>
                <button
                  type="button"
                  onClick={alGenerarClaveTemporal}
                  className="ppp-btn-secundario"
                >
                  Generar
                </button>
              </div>

              <div className="ppp-fila-derecha">
                <button
                  type="submit"
                  disabled={guardando || nuevaClave.trim().length < 6}
                  className="ppp-btn-primario"
                >
                  {guardando ? "Actualizando..." : "Actualizar contraseña"}
                </button>
              </div>
            </form>
          )}

          {pestanaSeguridad === "codigo" && (
            <div className="ppp-caja-seccion">
              <strong>Código de recuperación (REC-XXXX-XXXX)</strong>
              <p className="ppp-texto-ayuda">
                Genera un código de respaldo válido por 30 días para recuperar
                el acceso.
              </p>

              {codigoRecuperacion && (
                <div className="ppp-codigo-caja">
                  <div>
                    <small>Código generado:</small>
                    <strong className="ppp-codigo-texto">
                      {codigoRecuperacion.codigoRecuperacion}
                    </strong>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      alCopiarCodigo(codigoRecuperacion.codigoRecuperacion)
                    }
                    className="ppp-btn-primario"
                  >
                    {codigoCopiado ? "Copiado" : "Copiar"}
                  </button>
                </div>
              )}

              <div className="ppp-fila-derecha">
                <button
                  type="button"
                  disabled={guardando}
                  onClick={alGenerarCodigo}
                  className="ppp-btn-secundario"
                >
                  {guardando ? "Generando..." : "Generar código"}
                </button>
              </div>
            </div>
          )}

          {pestanaSeguridad === "sesiones" && (
            <div className="ppp-caja-seccion">
              <strong>Cerrar sesiones activas</strong>
              <p className="ppp-texto-ayuda">
                Invalida los tokens vigentes en todos los dispositivos (sesión
                actual: v{persona.versionSesion}).
              </p>

              <div className="ppp-fila-derecha">
                <button
                  type="button"
                  disabled={guardando}
                  onClick={alCerrarSesiones}
                  className="ppp-btn-peligro-suave"
                >
                  {guardando ? "Cerrando..." : "Cerrar todas las sesiones"}
                </button>
              </div>
            </div>
          )}
        </div>

        <footer className="ppp-modal-pie">
          <button
            type="button"
            onClick={alCerrar}
            className="ppp-btn-secundario"
          >
            Cerrar
          </button>
        </footer>
      </div>
    </div>
  );
}

interface PropiedadesModalEstado {
  persona: PersonaRegistradaPlataforma;
  modoAccion: "suspender" | "reactivarPlataforma" | "desactivar" | "activar";
  motivo: string;
  alCambiarMotivo: (valor: string) => void;
  guardando: boolean;
  error: string | null;
  alCerrar: () => void;
  alConfirmar: (e: React.FormEvent) => void;
}

export function ModalEstadoPersonaPlataforma({
  persona,
  modoAccion,
  motivo,
  alCambiarMotivo,
  guardando,
  error,
  alCerrar,
  alConfirmar,
}: PropiedadesModalEstado) {
  const esRestriccion = modoAccion === "suspender" || modoAccion === "desactivar";
  const tituloAccion =
    modoAccion === "suspender"
      ? `Suspender a ${persona.nombreCompleto}`
      : modoAccion === "desactivar"
        ? `Desactivar a ${persona.nombreCompleto}`
        : modoAccion === "activar"
          ? `Activar a ${persona.nombreCompleto}`
          : `Reactivar a ${persona.nombreCompleto}`;
  const etiquetaBoton =
    modoAccion === "suspender"
      ? "Suspender"
      : modoAccion === "desactivar"
        ? "Desactivar"
        : modoAccion === "activar"
          ? "Activar"
          : "Reactivar";

  return (
    <div
      className="ppp-modal-fondo"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget && !guardando) {
          alCerrar();
        }
      }}
    >
      <div
        className="ppp-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="ppp-modal-estado-titulo"
      >
        <header className="ppp-modal-cabecera">
          <div>
            <span className="ppp-modal-subtitulo">CONTROL DE ACCESO</span>
            <h2 id="ppp-modal-estado-titulo">{tituloAccion}</h2>
          </div>
          <button
            type="button"
            onClick={alCerrar}
            disabled={guardando}
            aria-label="Cerrar modal"
            className="ppp-modal-cerrar"
          >
            ×
          </button>
        </header>

        <form onSubmit={alConfirmar} style={{ display: "flex", flexDirection: "column", minHeight: 0, flex: 1 }}>
          <div className="ppp-modal-cuerpo">
            {error && (
              <div className="ppp-banner ppp-banner-error" role="alert">
                <IconoAlerta className="ppp-icono" />
                <span>{error}</span>
              </div>
            )}

            <div className="ppp-aviso-caja">
              {modoAccion === "suspender" ? (
                <p>
                  Se cerrará la sesión de{" "}
                  <strong>@{persona.nombreUsuario}</strong> y quedará bloqueado
                  en toda la plataforma hasta reactivarlo.
                </p>
              ) : modoAccion === "desactivar" ? (
                <p>
                  La cuenta de <strong>@{persona.nombreUsuario}</strong> quedará
                  desactivada y no podrá iniciar sesión hasta volver a activarla.
                </p>
              ) : (
                <p>
                  <strong>@{persona.nombreUsuario}</strong> recuperará su acceso
                  normal a la plataforma.
                </p>
              )}
            </div>

            <label className="ppp-campo">
              <span>Motivo obligatorio (mínimo 5 caracteres) *</span>
              <textarea
                required
                minLength={5}
                maxLength={300}
                rows={3}
                value={motivo}
                onChange={(e) => alCambiarMotivo(e.target.value)}
                placeholder={
                  esRestriccion
                    ? "Ej. Restricción preventiva por seguridad"
                    : "Ej. Identidad verificada"
                }
              />
            </label>
          </div>

          <footer className="ppp-modal-pie">
            <button
              type="button"
              onClick={alCerrar}
              disabled={guardando}
              className="ppp-btn-secundario"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={guardando}
              className={esRestriccion ? "ppp-btn-peligro" : "ppp-btn-primario"}
            >
              {guardando ? "Procesando..." : etiquetaBoton}
            </button>
          </footer>
        </form>
      </div>
    </div>
  );
}
