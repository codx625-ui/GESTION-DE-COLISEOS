"use client";

import React, { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { apiGallera } from "@/servicios/apiServicio";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import {
  REGEX_CELULAR_PERU,
  normalizarEntradaCelularPeru,
} from "@/servicios/utilidadesTorneo";
import {
  NIVEL_JERARQUICO_ROL,
  ROLES_SUBORDINADOS_EMPRESA,
  type EventoGallera,
  type RolUsuario,
  type UsuarioSistema,
} from "@/types/gallera";
import {
  IconoAlerta,
  IconoUsuarios,
} from "@/componentes/comunes/Iconos";

const ETIQUETA_ROL_COMPLETA: Record<RolUsuario, string> = {
  PropietarioPlataforma: "Propietario de Plataforma",
  Duenio: "Dueño",
  Administrador: "Administrador",
  Tesorero: "Tesorería",
  JuezPelea: "Juez de pelea",
  OperadorEmparejamientosPactos: "Emparejamientos y pactos",
  MesaInscripcionBalanza: "Inscripción y balanza",
  OperadorApuestas: "Apuestas",
  Taquilla: "Taquilla",
};

interface InvitacionGenerada {
  correo: string;
  nombreCompleto: string;
  nombreUsuario: string;
  clave: string;
  rol: RolUsuario;
}

function escaparRegExp(texto: string) {
  return texto.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function resaltarCoincidencia(texto: string, consulta: string) {
  const q = consulta.trim();
  if (!q) return texto;
  const regex = new RegExp(`(${escaparRegExp(q)})`, "gi");
  const partes = texto.split(regex);
  return partes.map((parte, i) =>
    parte.toLowerCase() === q.toLowerCase() ? (
      <mark key={i} className="eqp-marca">
        {parte}
      </mark>
    ) : (
      <React.Fragment key={i}>{parte}</React.Fragment>
    )
  );
}

function generarClaveTemporal() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZabcdefghjkmnpqrstuvwxyz23456789";
  const bytes = new Uint32Array(10);
  crypto.getRandomValues(bytes);
  let resultado = "";
  for (let i = 0; i < bytes.length; i++) {
    resultado += chars.charAt(bytes[i] % chars.length);
  }
  return resultado;
}

function sugerirUsuario(nombre: string, correo: string) {
  const baseCorreo = correo.split("@")[0]?.trim() ?? "";
  const fuente = baseCorreo || nombre;
  const limpio = fuente
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ".")
    .replace(/^\.+|\.+$/g, "");
  return limpio.slice(0, 18) || `user${Math.floor(100 + Math.random() * 900)}`;
}

function etiquetaOrigenRegistro(origen?: string | null) {
  switch (origen) {
    case "InvitacionClerk":
      return "Invitado por Clerk";
    case "InvitacionCorreo":
      return "Invitado por correo";
    case "Manual":
      return "Registro manual";
    default:
      return null;
  }
}

export default function PaginaEquipoYEmpresa() {
  const { sesion } = useAutenticacion();

  const [usuarios, setUsuarios] = useState<UsuarioSistema[]>([]);
  const [eventos, setEventos] = useState<EventoGallera[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [invitacionLista, setInvitacionLista] =
    useState<InvitacionGenerada | null>(null);

  const [rolFiltro, setRolFiltro] = useState<RolUsuario | "Todos">("Todos");
  const [busqueda, setBusqueda] = useState("");

  // Modal Crear / Editar Trabajador
  const [modalUsuarioAbierto, setModalUsuarioAbierto] = useState(false);
  const [usuarioEditando, setUsuarioEditando] = useState<UsuarioSistema | null>(
    null
  );
  const [invitarPorCorreo, setInvitarPorCorreo] = useState(false);
  const [mostrarClave, setMostrarClave] = useState(false);
  const [formUsuario, setFormUsuario] = useState({
    nombreUsuario: "",
    nombreCompleto: "",
    clave: "",
    rol: "Administrador" as RolUsuario,
    eventoId: "",
    telefono: "",
    correoElectronico: "",
  });

  // Modal Restablecer Contraseña
  const [usuarioClaveModal, setUsuarioClaveModal] =
    useState<UsuarioSistema | null>(null);
  const [nuevaClave, setNuevaClave] = useState("");
  const [mostrarNuevaClave, setMostrarNuevaClave] = useState(false);

  const [guardando, setGuardando] = useState(false);
  const [errorModal, setErrorModal] = useState<string | null>(null);
  const [accionUsuarioId, setAccionUsuarioId] = useState<number | null>(null);
  const [reenviandoId, setReenviandoId] = useState<number | null>(null);
  const [probandoCorreo, setProbandoCorreo] = useState(false);

  const activarScrollTemporal = useCallback((e: React.UIEvent<HTMLElement>) => {
    const el = e.currentTarget;
    el.classList.add("eqp-scrolling");
    const prev = Number(el.dataset.scrollTimer || "0");
    if (prev) window.clearTimeout(prev);
    const id = window.setTimeout(() => {
      el.classList.remove("eqp-scrolling");
    }, 700);
    el.dataset.scrollTimer = String(id);
  }, []);

  const cargarDatos = useCallback(async () => {
    try {
      const [resUsuarios, resEventos] = await Promise.all([
        apiGallera.obtenerUsuarios(),
        apiGallera.obtenerEventos().catch(() => [] as EventoGallera[]),
      ]);
      setUsuarios(resUsuarios);
      setEventos(resEventos);
      setError(null);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo cargar el equipo y los roles disponibles."
      );
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    if (sesion?.rol !== "Duenio") return;
    let cancelado = false;
    Promise.resolve().then(() => {
      if (!cancelado) {
        void cargarDatos();
      }
    });
    return () => {
      cancelado = true;
    };
  }, [sesion?.rol, cargarDatos]);

  const personalSubordinado = useMemo(
    () =>
      usuarios
        .filter((u) => u.rol !== "Duenio")
        .sort(
          (a, b) =>
            (NIVEL_JERARQUICO_ROL[a.rol] ?? 99) -
              (NIVEL_JERARQUICO_ROL[b.rol] ?? 99) ||
            a.nombreCompleto.localeCompare(b.nombreCompleto, "es")
        ),
    [usuarios]
  );

  const conteoPorRol = useMemo(() => {
    const mapa: Partial<Record<RolUsuario, { activos: number; total: number }>> =
      {};
    for (const rol of ROLES_SUBORDINADOS_EMPRESA) {
      mapa[rol] = { activos: 0, total: 0 };
    }
    for (const u of personalSubordinado) {
      const actual = mapa[u.rol] ?? { activos: 0, total: 0 };
      actual.total += 1;
      if (u.activo) actual.activos += 1;
      mapa[u.rol] = actual;
    }
    return mapa;
  }, [personalSubordinado]);

  const usuariosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return personalSubordinado.filter((u) => {
      if (rolFiltro !== "Todos" && u.rol !== rolFiltro) return false;
      if (!q) return true;
      return (
        u.nombreCompleto.toLowerCase().includes(q) ||
        u.nombreUsuario.toLowerCase().includes(q) ||
        (u.telefono ?? "").includes(q) ||
        (u.correoElectronico ?? "").toLowerCase().includes(q) ||
        ETIQUETA_ROL_COMPLETA[u.rol].toLowerCase().includes(q)
      );
    });
  }, [personalSubordinado, rolFiltro, busqueda]);

  const obtenerEventoPorDefecto = () => {
    const activo = eventos.find((ev) => ev.estado !== "Finalizado");
    return activo ? String(activo.id) : eventos[0] ? String(eventos[0].id) : "";
  };

  const abrirModalCrearUsuario = () => {
    setErrorModal(null);
    setUsuarioEditando(null);
    setInvitarPorCorreo(false);
    setMostrarClave(false);
    setFormUsuario({
      nombreUsuario: "",
      nombreCompleto: "",
      clave: "",
      rol: rolFiltro === "Todos" ? "Administrador" : rolFiltro,
      eventoId: obtenerEventoPorDefecto(),
      telefono: "",
      correoElectronico: "",
    });
    setModalUsuarioAbierto(true);
  };

  const abrirModalEditarUsuario = (usuario: UsuarioSistema) => {
    setErrorModal(null);
    setUsuarioEditando(usuario);
    setInvitarPorCorreo(false);
    setMostrarClave(false);
    setFormUsuario({
      nombreUsuario: usuario.nombreUsuario,
      nombreCompleto: usuario.nombreCompleto,
      clave: "",
      rol: usuario.rol,
      eventoId: usuario.eventoId ? String(usuario.eventoId) : "",
      telefono: usuario.telefono ?? "",
      correoElectronico: usuario.correoElectronico ?? "",
    });
    setModalUsuarioAbierto(true);
  };

  const autogenerarCredenciales = () => {
    setFormUsuario((prev) => ({
      ...prev,
      nombreUsuario:
        prev.nombreUsuario.trim() ||
        sugerirUsuario(prev.nombreCompleto, prev.correoElectronico),
      clave: generarClaveTemporal(),
    }));
    setMostrarClave(true);
  };

  const alternarInvitarPorCorreo = () => {
    setInvitarPorCorreo((prev) => {
      const siguiente = !prev;
      if (siguiente) {
        setFormUsuario((f) => ({
          ...f,
          nombreUsuario:
            f.nombreUsuario ||
            sugerirUsuario(f.nombreCompleto, f.correoElectronico),
          clave: f.clave || generarClaveTemporal(),
        }));
      }
      return siguiente;
    });
  };

  const construirEnlaceCorreo = (inv: InvitacionGenerada) => {
    const asunto = `Invitación al equipo · ${ETIQUETA_ROL_COMPLETA[inv.rol]}`;
    const cuerpo = [
      `Hola ${inv.nombreCompleto},`,
      "",
      `Has sido designado(a) con el rol de ${ETIQUETA_ROL_COMPLETA[inv.rol]}.`,
      "Tus datos de acceso son:",
      `• Usuario: ${inv.nombreUsuario}`,
      "• Contraseña inicial: te la compartiré por un canal privado seguro.",
      "",
      "Ya puedes ingresar al sistema con estos datos.",
    ].join("\n");
    return `mailto:${encodeURIComponent(inv.correo)}?subject=${encodeURIComponent(asunto)}&body=${encodeURIComponent(cuerpo)}`;
  };

  const copiarInvitacion = async (inv: InvitacionGenerada) => {
    const texto = `Invitación (${ETIQUETA_ROL_COMPLETA[inv.rol]}) - ${inv.nombreCompleto}\nCorreo: ${inv.correo}\nUsuario: ${inv.nombreUsuario}\nContraseña: ${inv.clave}`;
    try {
      await navigator.clipboard.writeText(texto);
      setAviso(`Invitación para @${inv.nombreUsuario} copiada al portapapeles.`);
    } catch {
      setError("No se pudo copiar automáticamente al portapapeles.");
    }
  };

  const guardarUsuario = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorModal(null);
    setInvitacionLista(null);

    const correoLimpio = formUsuario.correoElectronico.trim();
    const regexCorreo = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
    if (!usuarioEditando && invitarPorCorreo && !correoLimpio) {
      setErrorModal("Ingresa un correo electrónico para enviar la invitación.");
      return;
    }
    if (correoLimpio && !regexCorreo.test(correoLimpio)) {
      setErrorModal("El correo electrónico ingresado no tiene un formato válido.");
      return;
    }

    const telefonoLimpio = formUsuario.telefono.trim();
    if (telefonoLimpio && !REGEX_CELULAR_PERU.test(telefonoLimpio)) {
      setErrorModal("El número de celular debe tener 9 dígitos e iniciar con 9.");
      return;
    }

    const eventoIdSeleccionado = formUsuario.eventoId
      ? Number(formUsuario.eventoId)
      : null;

    setGuardando(true);
    try {
      if (usuarioEditando) {
        const actualizado = await apiGallera.actualizarUsuario(
          usuarioEditando.id,
          {
            nombreCompleto: formUsuario.nombreCompleto.trim(),
            rol: formUsuario.rol,
            eventoId: eventoIdSeleccionado,
            documentoIdentidad: usuarioEditando.documentoIdentidad || undefined,
            telefono: formUsuario.telefono.trim() || undefined,
            correoElectronico: correoLimpio || undefined,
          }
        );
        setUsuarios((prev) =>
          prev.map((u) => (u.id === actualizado.id ? actualizado : u))
        );
        setAviso(`Trabajador @${actualizado.nombreUsuario} actualizado.`);
      } else {
        const usuarioFinal = (
          formUsuario.nombreUsuario.trim() ||
          sugerirUsuario(formUsuario.nombreCompleto, correoLimpio)
        ).toLowerCase();
        const claveRecortada = formUsuario.clave.trim();
        if (
          !invitarPorCorreo &&
          claveRecortada.length > 0 &&
          (claveRecortada.length < 6 || claveRecortada.length > 128)
        ) {
          setErrorModal("La contraseña debe tener entre 6 y 128 caracteres.");
          setGuardando(false);
          return;
        }
        const claveFinal = claveRecortada || generarClaveTemporal();

        const respuesta = await apiGallera.crearUsuario({
          nombreUsuario: usuarioFinal,
          nombreCompleto: formUsuario.nombreCompleto.trim(),
          clave: claveFinal,
          rol: formUsuario.rol,
          eventoId: eventoIdSeleccionado,
          telefono: formUsuario.telefono.trim() || undefined,
          correoElectronico: correoLimpio || undefined,
          enviarInvitacionCorreo: invitarPorCorreo,
        });
        const creado = respuesta.usuario;
        setUsuarios((prev) => [...prev, creado]);

        if (invitarPorCorreo && correoLimpio) {
          if (respuesta.invitacionEnviada) {
            setAviso(
              `Trabajador @${creado.nombreUsuario} designado. Se envió un correo de activación a ${correoLimpio}.`
            );
          } else {
            setError(
              respuesta.errorCorreo ||
                "El trabajador se registró pero ocurrió un problema al entregar el correo."
            );
            setInvitacionLista({
              correo: correoLimpio,
              nombreCompleto: creado.nombreCompleto,
              nombreUsuario: creado.nombreUsuario,
              clave: claveFinal,
              rol: creado.rol,
            });
          }
        } else {
          setAviso(
            `Trabajador @${creado.nombreUsuario} designado en ${ETIQUETA_ROL_COMPLETA[creado.rol]}.`
          );
        }
      }
      setModalUsuarioAbierto(false);
    } catch (err: unknown) {
      setErrorModal(
        err instanceof Error ? err.message : "No se pudo guardar el usuario."
      );
    } finally {
      setGuardando(false);
    }
  };

  const manejarReenviarInvitacion = async (usuario: UsuarioSistema) => {
    setError(null);
    setAviso(null);
    setReenviandoId(usuario.id);
    try {
      const resp = await apiGallera.reenviarInvitacionUsuario(usuario.id);
      setAviso(resp.mensaje);
      setUsuarios((prev) =>
        prev.map((item) =>
          item.id === usuario.id
            ? {
                ...item,
                estadoInvitacion: "Enviada",
                invitacionPendiente: true,
                fechaUltimoEnvioInvitacion: new Date().toISOString(),
              }
            : item
        )
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al reenviar la invitación por correo."
      );
    } finally {
      setReenviandoId(null);
    }
  };

  const manejarProbarCorreo = async () => {
    setError(null);
    setAviso(null);
    setProbandoCorreo(true);
    try {
      const resp = await apiGallera.probarConfiguracionCorreo();
      setAviso(resp.mensaje);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "Error al probar el envío de correo."
      );
    } finally {
      setProbandoCorreo(false);
    }
  };

  const guardarNuevaClave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!usuarioClaveModal) return;
    if (nuevaClave.length < 6 || nuevaClave.length > 128) {
      setErrorModal("La contraseña debe tener entre 6 y 128 caracteres.");
      return;
    }
    setErrorModal(null);
    setGuardando(true);
    try {
      await apiGallera.restablecerClaveUsuario(
        usuarioClaveModal.id,
        nuevaClave
      );
      setAviso(
        `Contraseña restablecida para @${usuarioClaveModal.nombreUsuario}.`
      );
      setUsuarioClaveModal(null);
      setNuevaClave("");
      setMostrarNuevaClave(false);
    } catch (err: unknown) {
      setErrorModal(
        err instanceof Error ? err.message : "No se pudo cambiar la contraseña."
      );
    } finally {
      setGuardando(false);
    }
  };

  const alternarEstadoUsuario = async (usuario: UsuarioSistema) => {
    setError(null);
    setAviso(null);
    setInvitacionLista(null);
    setAccionUsuarioId(usuario.id);
    try {
      await apiGallera.cambiarEstadoUsuario(usuario.id, !usuario.activo);
      setUsuarios((prev) =>
        prev.map((u) =>
          u.id === usuario.id ? { ...u, activo: !usuario.activo } : u
        )
      );
      setAviso(
        `Cuenta @${usuario.nombreUsuario} ${
          !usuario.activo ? "activada" : "desactivada"
        }.`
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo cambiar el estado del trabajador."
      );
    } finally {
      setAccionUsuarioId(null);
    }
  };

  const liberarSesionUsuario = async (usuario: UsuarioSistema) => {
    setError(null);
    setAviso(null);
    setInvitacionLista(null);
    setAccionUsuarioId(usuario.id);
    try {
      const resp = await apiGallera.cerrarSesionesUsuario(usuario.id);
      setAviso(
        resp.mensaje ||
          `Sesión cerrada y dispositivo liberado para @${usuario.nombreUsuario}.`
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo liberar la sesión del trabajador."
      );
    } finally {
      setAccionUsuarioId(null);
    }
  };

  useSincronizarMensajeCabecera(
    "equipo-mensaje",
    error
      ? {
          tipo: "error",
          texto: error,
          alCerrar: () => setError(null),
        }
      : aviso
        ? {
            tipo: "exito",
            texto: aviso,
            persistente: Boolean(invitacionLista),
            acciones: invitacionLista
              ? [
                  {
                    etiqueta: "Enviar correo",
                    enlaceHref: construirEnlaceCorreo(invitacionLista),
                  },
                  {
                    etiqueta: "Copiar datos",
                    alEjecutar: () => void copiarInvitacion(invitacionLista),
                  },
                ]
              : undefined,
            alCerrar: () => {
              setAviso(null);
              setInvitacionLista(null);
            },
          }
        : null
  );

  return (
    <ProtectorRuta
      rolesPermitidos={["Duenio"]}
      tituloModulo="Empresa y Designación de Roles"
      permitirOperacionAdministrador
    >
      <section className="eqp-pagina" aria-label="Roles disponibles y personal">
        {/* Jerarquía de 7 roles + Tabla de personal */}
        <div className="eqp-grid">
          <aside className="eqp-jerarquia" aria-label="Jerarquía de roles">
            <div className="eqp-panel-cab">
              <h2>Jerarquía de roles</h2>
              <small>Ordenados de mayor a menor poder</small>
            </div>

            <div
              className="eqp-roles-lista eqp-scroll-sutil"
              onScroll={activarScrollTemporal}
            >
              <button
                type="button"
                onClick={() => setRolFiltro("Todos")}
                className={`eqp-rol-item ${
                  rolFiltro === "Todos" ? "eqp-rol-item-activo" : ""
                }`}
              >
                <div className="eqp-rol-txt">
                  <strong>Todos los puestos (1 - 7)</strong>
                  <small>Equipo subordinado completo</small>
                </div>
                <span className="eqp-badge">{personalSubordinado.length}</span>
              </button>

              {ROLES_SUBORDINADOS_EMPRESA.map((rol) => {
                const nivel = NIVEL_JERARQUICO_ROL[rol];
                const datosConteo = conteoPorRol[rol] ?? {
                  activos: 0,
                  total: 0,
                };
                const activo = rolFiltro === rol;
                return (
                  <button
                    key={rol}
                    type="button"
                    onClick={() => setRolFiltro(rol)}
                    className={`eqp-rol-item ${
                      activo ? "eqp-rol-item-activo" : ""
                    }`}
                  >
                    <div className="eqp-rol-txt">
                      <strong>
                        {nivel}. {ETIQUETA_ROL_COMPLETA[rol]}
                      </strong>
                      <small>{datosConteo.activos} activo(s)</small>
                    </div>
                    <span className="eqp-badge">{datosConteo.total}</span>
                  </button>
                );
              })}
            </div>
          </aside>

          <section className="eqp-personal" aria-label="Personal designado">
            <div className="eqp-personal-cab">
              <div className="eqp-personal-tit">
                <h2>
                  {rolFiltro === "Todos"
                    ? "Personal de la empresa"
                    : `${NIVEL_JERARQUICO_ROL[rolFiltro]}. ${ETIQUETA_ROL_COMPLETA[rolFiltro]}`}
                </h2>
                <small>
                  Solo el Dueño designa y administra al Administrador y demás
                  roles.
                </small>
              </div>

              <div className="eqp-personal-controles">
                <div className="eqp-buscador-wrap">
                  <svg
                    className="eqp-buscador-icono"
                    viewBox="0 0 20 20"
                    fill="none"
                    aria-hidden="true"
                  >
                    <path
                      d="M9 15a6 6 0 1 0 0-12 6 6 0 0 0 0 12Zm6.5 1.5L13.3 14.3"
                      stroke="currentColor"
                      strokeWidth="1.7"
                      strokeLinecap="round"
                    />
                  </svg>
                  <input
                    type="text"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    placeholder="Buscar nombre, @usuario o rol..."
                    aria-label="Buscar trabajador"
                    className="eqp-buscador"
                  />
                  {busqueda && (
                    <button
                      type="button"
                      onClick={() => setBusqueda("")}
                      aria-label="Limpiar búsqueda"
                      className="eqp-buscador-limpiar"
                    >
                      ×
                    </button>
                  )}
                </div>

                <button
                  type="button"
                  onClick={manejarProbarCorreo}
                  disabled={probandoCorreo}
                  className="eqp-btn-secundario text-xs"
                  title="Envía un correo de prueba con el proveedor configurado (Clerk, SMTP o Resend) al email del Dueño"
                >
                  {probandoCorreo ? "Probando..." : "Probar correo"}
                </button>

                {sesion?.rol === "Duenio" && (
                  <Link
                    href="/limpiar-bd"
                    className={`eqp-btn-secundario eqp-enlace-btn text-xs ${
                      eventos.length > 2
                        ? "!border-amber-400 !bg-amber-50 !text-amber-900"
                        : ""
                    }`}
                    title="Abrir limpieza de eventos y reportes de respaldo"
                  >
                    <span>Limpiar BD</span>
                    <span className="ml-1 rounded-full bg-slate-200/80 px-1.5 py-0.5 text-[10px] font-bold text-slate-800">
                      {eventos.length}/2
                    </span>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={abrirModalCrearUsuario}
                  className="eqp-btn-primario"
                >
                  + Designar trabajador
                </button>
              </div>
            </div>

            {cargando ? (
              <div className="p-4">
                <EsqueletoCarga
                  variante="tabla"
                  mensaje="Cargando equipo de la empresa..."
                />
              </div>
            ) : usuariosFiltrados.length === 0 ? (
              <div className="eqp-estado">
                <IconoUsuarios className="eqp-svg-lg" />
                <p>
                  {personalSubordinado.length === 0
                    ? "Aún no designas trabajadores. Empieza designando a tu Administrador o a un operador."
                    : "No se encontraron trabajadores con este filtro."}
                </p>
              </div>
            ) : (
              <div
                className="eqp-tabla-scroll eqp-scroll-sutil"
                onScroll={activarScrollTemporal}
              >
                <table className="eqp-tabla">
                  <thead>
                    <tr>
                      <th>Nivel y puesto</th>
                      <th>Trabajador</th>
                      <th>Usuario</th>
                      <th>Estado</th>
                      <th className="eqp-der">Acciones</th>
                    </tr>
                  </thead>
                  <tbody>
                    {usuariosFiltrados.map((u) => (
                      <tr key={u.id}>
                        <td>
                          <strong className="eqp-rol-celda">
                            N.{NIVEL_JERARQUICO_ROL[u.rol]} ·{" "}
                            {resaltarCoincidencia(
                              ETIQUETA_ROL_COMPLETA[u.rol],
                              busqueda
                            )}
                          </strong>
                        </td>
                        <td>
                          <div className="eqp-persona">
                            <strong>
                              {resaltarCoincidencia(u.nombreCompleto, busqueda)}
                            </strong>
                            {(u.telefono || u.correoElectronico) && (
                              <small>
                                {[
                                  u.telefono ? `Tel: ${u.telefono}` : "",
                                  u.correoElectronico ?? "",
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </small>
                            )}
                            {(u.nombreEvento || etiquetaOrigenRegistro(u.origenRegistro)) && (
                              <small>
                                {[
                                  u.nombreEvento ? `Evento: ${u.nombreEvento}` : "General de la empresa",
                                  etiquetaOrigenRegistro(u.origenRegistro) ?? "",
                                ]
                                  .filter(Boolean)
                                  .join(" · ")}
                              </small>
                            )}
                          </div>
                        </td>
                        <td>
                          <span className="eqp-usuario-chip">
                            @{resaltarCoincidencia(u.nombreUsuario, busqueda)}
                          </span>
                        </td>
                        <td>
                          <div className="flex flex-col gap-1">
                            <span
                              className={`eqp-estado-pill ${
                                u.activo ? "eqp-activo" : "eqp-inactivo"
                              }`}
                            >
                              {u.activo ? "Activo" : "Inactivo"}
                            </span>
                            {u.estadoInvitacion && (
                              <div className="flex items-center gap-1.5 flex-wrap">
                                <span
                                  className={`text-[11px] font-medium px-1.5 py-0.5 rounded ${
                                    u.estadoInvitacion === "Aceptada"
                                      ? "bg-emerald-950/70 text-emerald-300 border border-emerald-800/60"
                                      : u.estadoInvitacion === "Enviada"
                                      ? "bg-amber-950/70 text-amber-300 border border-amber-800/60"
                                      : u.estadoInvitacion === "Fallida"
                                      ? "bg-rose-950/70 text-rose-300 border border-rose-800/60"
                                      : "bg-neutral-800 text-neutral-300 border border-neutral-700"
                                  }`}
                                >
                                  {u.estadoInvitacion === "Aceptada" && "Activada"}
                                  {u.estadoInvitacion === "Enviada" && "Invitado"}
                                  {u.estadoInvitacion === "Fallida" && "Fallo envío"}
                                  {u.estadoInvitacion === "Pendiente" && "Pendiente"}
                                  {u.estadoInvitacion === "Expirada" && "Vencida"}
                                  {u.estadoInvitacion === "Revocada" && "Revocada"}
                                </span>
                                {(u.estadoInvitacion === "Enviada" ||
                                  u.estadoInvitacion === "Fallida" ||
                                  u.estadoInvitacion === "Expirada") && (
                                  <button
                                    type="button"
                                    disabled={reenviandoId === u.id}
                                    onClick={() => void manejarReenviarInvitacion(u)}
                                    className="text-[11px] text-[#d4a843] hover:underline disabled:opacity-40"
                                    title="Reenviar invitación al correo"
                                  >
                                    {reenviandoId === u.id ? "Enviando..." : "Reenviar"}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="eqp-der">
                          <div className="eqp-acciones-fila">
                            <button
                              type="button"
                              onClick={() => abrirModalEditarUsuario(u)}
                              className="eqp-btn-fila"
                            >
                              Editar
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                setErrorModal(null);
                                setNuevaClave("");
                                setMostrarNuevaClave(false);
                                setUsuarioClaveModal(u);
                              }}
                              className="eqp-btn-fila"
                            >
                              Clave
                            </button>
                            <button
                              type="button"
                              disabled={accionUsuarioId === u.id}
                              onClick={() => void liberarSesionUsuario(u)}
                              className="eqp-btn-fila disabled:opacity-40"
                              title="Cerrar la sesión activa de este usuario para liberar su dispositivo"
                            >
                              {accionUsuarioId === u.id
                                ? "Procesando..."
                                : "Liberar sesión"}
                            </button>
                            <button
                              type="button"
                              disabled={accionUsuarioId === u.id}
                              onClick={() => alternarEstadoUsuario(u)}
                              className={`eqp-btn-fila disabled:opacity-40 ${
                                u.activo ? "eqp-btn-baja" : "eqp-btn-alta"
                              }`}
                            >
                              {u.activo ? "Desactivar" : "Activar"}
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Modal Crear / Editar Trabajador */}
        {modalUsuarioAbierto && (
          <div
            className="eqp-modal-fondo"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setModalUsuarioAbierto(false);
            }}
          >
            <section
              className="eqp-modal"
              role="dialog"
              aria-modal="true"
              aria-labelledby="modal-usr-titulo"
            >
              <header className="eqp-modal-cab">
                <div className="eqp-modal-cab-izq">
                  <span className="eqp-modal-icono" aria-hidden="true">
                    {usuarioEditando ? (
                      <svg viewBox="0 0 20 20" fill="none">
                        <path
                          d="M13.9 3.6a1.9 1.9 0 0 1 2.7 2.7l-9 9-3.6.9.9-3.6 9-9Z"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 20 20" fill="none">
                        <circle
                          cx="8"
                          cy="6.5"
                          r="3"
                          stroke="currentColor"
                          strokeWidth="1.6"
                        />
                        <path
                          d="M2.8 16c.5-2.7 2.6-4.2 5.2-4.2s4.7 1.5 5.2 4.2M15.5 7v5M13 9.5h5"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                  </span>
                  <div className="eqp-modal-titulos">
                    <h3 id="modal-usr-titulo">
                      {usuarioEditando
                        ? `Editar trabajador @${usuarioEditando.nombreUsuario}`
                        : "Designar trabajador"}
                    </h3>
                    <small>
                      {usuarioEditando
                        ? "Actualiza los datos de contacto y rol"
                        : "Completa los datos o invita directamente por correo"}
                    </small>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar modal de trabajador"
                  onClick={() => setModalUsuarioAbierto(false)}
                  className="eqp-modal-x"
                >
                  ×
                </button>
              </header>

              <form onSubmit={guardarUsuario} className="eqp-modal-form">
                <div
                  className="eqp-modal-cuerpo eqp-scroll-sutil"
                  onScroll={activarScrollTemporal}
                >
                  {errorModal && (
                    <div role="alert" className="eqp-banner eqp-banner-error">
                      <IconoAlerta className="eqp-svg" />
                      <span className="eqp-banner-txt">{errorModal}</span>
                    </div>
                  )}

                  <div className="eqp-form-grid">
                    <label className="eqp-campo eqp-span-2">
                      <span className="eqp-label">
                        Rol en la empresa <em className="eqp-req">*</em>
                      </span>
                      <div className="eqp-input-box eqp-select-box">
                        <svg
                          className="eqp-input-ico"
                          viewBox="0 0 20 20"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M10 2.6 4.2 5v4.6c0 3.7 2.5 6.8 5.8 7.8 3.3-1 5.8-4.1 5.8-7.8V5L10 2.6Z"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <select
                          value={formUsuario.rol}
                          onChange={(e) =>
                            setFormUsuario((p) => ({
                              ...p,
                              rol: e.target.value as RolUsuario,
                            }))
                          }
                        >
                          {ROLES_SUBORDINADOS_EMPRESA.map((rol) => (
                            <option key={rol} value={rol}>
                              Nivel {NIVEL_JERARQUICO_ROL[rol]} ·{" "}
                              {ETIQUETA_ROL_COMPLETA[rol]}
                            </option>
                          ))}
                        </select>
                        <svg
                          className="eqp-select-chev"
                          viewBox="0 0 20 20"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="m6 8 4 4 4-4"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    </label>

                    <label className="eqp-campo eqp-span-2">
                      <span className="eqp-label">
                        Evento asignado{" "}
                        <span className="eqp-opc">(opcional)</span>
                      </span>
                      <div className="eqp-input-box eqp-select-box">
                        <svg
                          className="eqp-input-ico"
                          viewBox="0 0 20 20"
                          fill="none"
                          aria-hidden="true"
                        >
                          <rect
                            x="3.5"
                            y="4.5"
                            width="13"
                            height="12"
                            rx="2"
                            stroke="currentColor"
                            strokeWidth="1.5"
                          />
                          <path
                            d="M3.5 8.5h13M7 3v3M13 3v3"
                            stroke="currentColor"
                            strokeWidth="1.5"
                            strokeLinecap="round"
                          />
                        </svg>
                        <select
                          value={formUsuario.eventoId}
                          onChange={(e) =>
                            setFormUsuario((p) => ({
                              ...p,
                              eventoId: e.target.value,
                            }))
                          }
                        >
                          <option value="">
                            General de la empresa (todos los eventos)
                          </option>
                          {eventos.map((ev) => (
                            <option key={ev.id} value={String(ev.id)}>
                              #{ev.numeroEvento ?? ev.id} · {ev.nombre}
                            </option>
                          ))}
                        </select>
                        <svg
                          className="eqp-select-chev"
                          viewBox="0 0 20 20"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="m6 8 4 4 4-4"
                            stroke="currentColor"
                            strokeWidth="1.7"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </div>
                    </label>

                    <label className="eqp-campo">
                      <span className="eqp-label">
                        Nombres completos <em className="eqp-req">*</em>
                      </span>
                      <div className="eqp-input-box">
                        <input
                          type="text"
                          required
                          maxLength={120}
                          value={formUsuario.nombreCompleto}
                          onChange={(e) =>
                            setFormUsuario((p) => ({
                              ...p,
                              nombreCompleto: e.target.value,
                            }))
                          }
                          placeholder="Ej. Luis Ramírez Vega"
                        />
                      </div>
                    </label>

                    <label className="eqp-campo">
                      <span className="eqp-label">Número de teléfono</span>
                      <div className="eqp-input-box eqp-con-ico">
                        <svg
                          className="eqp-input-ico"
                          viewBox="0 0 20 20"
                          fill="none"
                          aria-hidden="true"
                        >
                          <path
                            d="M5.4 3.5h2.2l1 3-1.4 1.2a9.2 9.2 0 0 0 5.1 5.1l1.2-1.4 3 1v2.2a1.4 1.4 0 0 1-1.5 1.4C8.9 15.6 4.4 11.1 4 5a1.4 1.4 0 0 1 1.4-1.5Z"
                            stroke="currentColor"
                            strokeWidth="1.45"
                            strokeLinejoin="round"
                          />
                        </svg>
                        <input
                          type="tel"
                          inputMode="numeric"
                          maxLength={9}
                          pattern="9[0-9]{8}"
                          title="Celular peruano de 9 dígitos que inicie con 9"
                          value={formUsuario.telefono}
                          onChange={(e) =>
                            setFormUsuario((p) => ({
                              ...p,
                              telefono: normalizarEntradaCelularPeru(
                                e.target.value,
                                p.telefono
                              ),
                            }))
                          }
                          placeholder="9XXXXXXXX (opcional)"
                        />
                      </div>
                    </label>

                    {!usuarioEditando && (
                      <div className="eqp-bloque eqp-span-2">
                        <div className="eqp-bloque-cab">
                          <span className="eqp-bloque-tit">
                            <svg
                              viewBox="0 0 20 20"
                              fill="none"
                              aria-hidden="true"
                            >
                              <path
                                d="M12.5 8.5a3.5 3.5 0 1 1-1.9-3.1l5.9 5.9v2.2h-2.2v-1.5h-1.5v-1.5l-1.2-1.2"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                            CREDENCIALES DE ACCESO
                          </span>
                          <button
                            type="button"
                            onClick={autogenerarCredenciales}
                            className="eqp-link-btn"
                          >
                            <svg
                              viewBox="0 0 20 20"
                              fill="none"
                              aria-hidden="true"
                            >
                              <path
                                d="M10 3l1.3 3.7L15 8l-3.7 1.3L10 13l-1.3-3.7L5 8l3.7-1.3L10 3Zm5.2 9.5.7 1.8 1.8.7-1.8.7-.7 1.8-.7-1.8-1.8-.7 1.8-.7.7-1.8Z"
                                fill="currentColor"
                              />
                            </svg>
                            Autogenerar
                          </button>
                        </div>

                        <div className="eqp-form-grid">
                          <label className="eqp-campo">
                            <span className="eqp-label">
                              Usuario <em className="eqp-req">*</em>
                            </span>
                            <div className="eqp-input-box eqp-con-ico">
                              <span
                                className="eqp-input-ico eqp-ico-texto"
                                aria-hidden="true"
                              >
                                @
                              </span>
                              <input
                                type="text"
                                required={!invitarPorCorreo}
                                maxLength={50}
                                value={formUsuario.nombreUsuario}
                                onChange={(e) =>
                                  setFormUsuario((p) => ({
                                    ...p,
                                    nombreUsuario: e.target.value.replace(
                                      /\s+/g,
                                      ""
                                    ),
                                  }))
                                }
                                placeholder="Ej. lramirez, juez1"
                              />
                            </div>
                          </label>

                          <label className="eqp-campo">
                            <span className="eqp-label">
                              Contraseña <em className="eqp-req">*</em>
                            </span>
                            <div className="eqp-input-box eqp-con-ico eqp-con-accion">
                              <svg
                                className="eqp-input-ico"
                                viewBox="0 0 20 20"
                                fill="none"
                                aria-hidden="true"
                              >
                                <rect
                                  x="4.5"
                                  y="9"
                                  width="11"
                                  height="7.5"
                                  rx="2"
                                  stroke="currentColor"
                                  strokeWidth="1.5"
                                />
                                <path
                                  d="M7 9V6.8a3 3 0 0 1 6 0V9"
                                  stroke="currentColor"
                                  strokeWidth="1.5"
                                  strokeLinecap="round"
                                />
                              </svg>
                              <input
                                type={mostrarClave ? "text" : "password"}
                                required={!invitarPorCorreo}
                                minLength={6}
                                maxLength={128}
                                value={formUsuario.clave}
                                onChange={(e) =>
                                  setFormUsuario((p) => ({
                                    ...p,
                                    clave: e.target.value,
                                  }))
                                }
                                placeholder="Mínimo 6 caracteres"
                              />
                              <button
                                type="button"
                                onClick={() => setMostrarClave((v) => !v)}
                                aria-label={
                                  mostrarClave
                                    ? "Ocultar contraseña"
                                    : "Ver contraseña"
                                }
                                className="eqp-ojo-btn"
                              >
                                {mostrarClave ? (
                                  <svg viewBox="0 0 20 20" fill="none">
                                    <path
                                      d="M3.5 3.5l13 13M8.5 8.5a2.1 2.1 0 0 0 3 3M5.3 5.7C3.7 6.8 2.6 8.3 2 10c1.4 3.4 4.4 5.5 8 5.5 1.5 0 2.9-.4 4.1-1.1M8.3 4.7c.5-.1 1.1-.2 1.7-.2 3.6 0 6.6 2.1 8 5.5-.5 1.2-1.2 2.3-2.1 3.1"
                                      stroke="currentColor"
                                      strokeWidth="1.5"
                                      strokeLinecap="round"
                                    />
                                  </svg>
                                ) : (
                                  <svg viewBox="0 0 20 20" fill="none">
                                    <path
                                      d="M2 10c1.4-3.4 4.4-5.5 8-5.5s6.6 2.1 8 5.5c-1.4 3.4-4.4 5.5-8 5.5S3.4 13.4 2 10Z"
                                      stroke="currentColor"
                                      strokeWidth="1.5"
                                    />
                                    <circle
                                      cx="10"
                                      cy="10"
                                      r="2.2"
                                      stroke="currentColor"
                                      strokeWidth="1.5"
                                    />
                                  </svg>
                                )}
                              </button>
                            </div>
                          </label>
                        </div>
                      </div>
                    )}

                    <div className="eqp-bloque eqp-span-2">
                      <div className="eqp-bloque-cab">
                        <span className="eqp-bloque-tit">
                          <svg
                            viewBox="0 0 20 20"
                            fill="none"
                            aria-hidden="true"
                          >
                            <rect
                              x="3"
                              y="4.8"
                              width="14"
                              height="10.4"
                              rx="2"
                              stroke="currentColor"
                              strokeWidth="1.5"
                            />
                            <path
                              d="m4 6 6 4.4L16 6"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                          CORREO ELECTRÓNICO E INVITACIÓN
                        </span>
                      </div>

                      <label className="eqp-campo">
                        <span className="eqp-label">
                          Correo electrónico{" "}
                          {invitarPorCorreo ? (
                            <em className="eqp-req">*</em>
                          ) : (
                            <span className="eqp-opc">(opcional)</span>
                          )}
                        </span>
                        <div className="eqp-input-box eqp-con-ico">
                          <svg
                            className="eqp-input-ico"
                            viewBox="0 0 20 20"
                            fill="none"
                            aria-hidden="true"
                          >
                            <rect
                              x="3"
                              y="4.8"
                              width="14"
                              height="10.4"
                              rx="2"
                              stroke="currentColor"
                              strokeWidth="1.45"
                            />
                            <path
                              d="m4 6 6 4.4L16 6"
                              stroke="currentColor"
                              strokeWidth="1.45"
                              strokeLinecap="round"
                              strokeLinejoin="round"
                            />
                          </svg>
                          <input
                            type="email"
                            required={invitarPorCorreo}
                            maxLength={150}
                            value={formUsuario.correoElectronico}
                            onChange={(e) =>
                              setFormUsuario((p) => ({
                                ...p,
                                correoElectronico: e.target.value,
                              }))
                            }
                            placeholder="trabajador@correo.com"
                          />
                        </div>
                      </label>

                      {!usuarioEditando && (
                        <div
                          className={`eqp-invitar-card ${
                            invitarPorCorreo ? "eqp-invitar-activo" : ""
                          }`}
                          onClick={alternarInvitarPorCorreo}
                        >
                          <span
                            className="eqp-invitar-ico"
                            aria-hidden="true"
                          >
                            <svg viewBox="0 0 20 20" fill="none">
                              <path
                                d="M16.8 3.6 9.5 10.9m7.3-7.3-4.6 13-2.7-5.7-5.7-2.7 13-4.6Z"
                                stroke="currentColor"
                                strokeWidth="1.5"
                                strokeLinecap="round"
                                strokeLinejoin="round"
                              />
                            </svg>
                          </span>
                          <div className="eqp-invitar-txt">
                            <strong>Enviar invitación por correo</strong>
                            <small>
                              Envía un correo con enlace seguro para que el trabajador
                              active su cuenta y defina su contraseña.
                            </small>
                          </div>
                          <button
                            type="button"
                            role="switch"
                            aria-checked={invitarPorCorreo}
                            aria-label="Enviar invitación por correo"
                            onClick={(e) => {
                              e.stopPropagation();
                              alternarInvitarPorCorreo();
                            }}
                            className={`eqp-switch ${
                              invitarPorCorreo ? "eqp-switch-on" : ""
                            }`}
                          >
                            <span className="eqp-switch-bola" />
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <footer className="eqp-modal-pie">
                  <button
                    type="button"
                    onClick={() => setModalUsuarioAbierto(false)}
                    className="eqp-btn-secundario"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardando}
                    className="eqp-btn-primario eqp-btn-con-ico"
                  >
                    {usuarioEditando ? (
                      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                        <path
                          d="M4.5 3.5h8.8l2.2 2.2v10.8h-11V3.5Zm2.5 0v4h5.5v-4M7 16.5v-5h6v5"
                          stroke="currentColor"
                          strokeWidth="1.6"
                          strokeLinecap="round"
                          strokeLinejoin="round"
                        />
                      </svg>
                    ) : (
                      <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                        <circle
                          cx="8"
                          cy="6.5"
                          r="2.8"
                          stroke="currentColor"
                          strokeWidth="1.7"
                        />
                        <path
                          d="M3 16c.5-2.5 2.4-4 5-4s4.5 1.5 5 4M15.5 7.2v4.6M13.2 9.5h4.6"
                          stroke="currentColor"
                          strokeWidth="1.7"
                          strokeLinecap="round"
                        />
                      </svg>
                    )}
                    {guardando
                      ? "Guardando..."
                      : usuarioEditando
                        ? "Guardar cambios"
                        : invitarPorCorreo
                          ? "Designar e invitar"
                          : "Designar trabajador"}
                  </button>
                </footer>
              </form>
            </section>
          </div>
        )}

        {/* Modal Restablecer Contraseña */}
        {usuarioClaveModal && (
          <div
            className="eqp-modal-fondo"
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setUsuarioClaveModal(null);
            }}
          >
            <section
              className="eqp-modal eqp-modal-corto"
              role="dialog"
              aria-modal="true"
              aria-labelledby="modal-clave-titulo"
            >
              <header className="eqp-modal-cab">
                <div className="eqp-modal-cab-izq">
                  <span className="eqp-modal-icono" aria-hidden="true">
                    <svg viewBox="0 0 20 20" fill="none">
                      <rect
                        x="4.5"
                        y="9"
                        width="11"
                        height="7.5"
                        rx="2"
                        stroke="currentColor"
                        strokeWidth="1.6"
                      />
                      <path
                        d="M7 9V6.8a3 3 0 0 1 6 0V9"
                        stroke="currentColor"
                        strokeWidth="1.6"
                        strokeLinecap="round"
                      />
                    </svg>
                  </span>
                  <div className="eqp-modal-titulos">
                    <h3 id="modal-clave-titulo">
                      Nueva contraseña · @{usuarioClaveModal.nombreUsuario}
                    </h3>
                    <small>Asigna una nueva clave de acceso al trabajador</small>
                  </div>
                </div>
                <button
                  type="button"
                  aria-label="Cerrar modal de contraseña"
                  onClick={() => setUsuarioClaveModal(null)}
                  className="eqp-modal-x"
                >
                  ×
                </button>
              </header>

              <form onSubmit={guardarNuevaClave} className="eqp-modal-form">
                <div
                  className="eqp-modal-cuerpo eqp-scroll-sutil"
                  onScroll={activarScrollTemporal}
                >
                  {errorModal && (
                    <div role="alert" className="eqp-banner eqp-banner-error">
                      <IconoAlerta className="eqp-svg" />
                      <span className="eqp-banner-txt">{errorModal}</span>
                    </div>
                  )}
                  <label className="eqp-campo">
                    <span className="eqp-label">
                      Nueva contraseña (mínimo 6 caracteres){" "}
                      <em className="eqp-req">*</em>
                    </span>
                    <div className="eqp-input-box eqp-con-ico eqp-con-accion">
                      <svg
                        className="eqp-input-ico"
                        viewBox="0 0 20 20"
                        fill="none"
                        aria-hidden="true"
                      >
                        <rect
                          x="4.5"
                          y="9"
                          width="11"
                          height="7.5"
                          rx="2"
                          stroke="currentColor"
                          strokeWidth="1.5"
                        />
                        <path
                          d="M7 9V6.8a3 3 0 0 1 6 0V9"
                          stroke="currentColor"
                          strokeWidth="1.5"
                          strokeLinecap="round"
                        />
                      </svg>
                      <input
                        type={mostrarNuevaClave ? "text" : "password"}
                        required
                        minLength={6}
                        maxLength={128}
                        value={nuevaClave}
                        onChange={(e) => setNuevaClave(e.target.value)}
                        placeholder="Ingresa la nueva contraseña"
                      />
                      <button
                        type="button"
                        onClick={() => setMostrarNuevaClave((v) => !v)}
                        aria-label={
                          mostrarNuevaClave
                            ? "Ocultar contraseña"
                            : "Ver contraseña"
                        }
                        className="eqp-ojo-btn"
                      >
                        {mostrarNuevaClave ? (
                          <svg viewBox="0 0 20 20" fill="none">
                            <path
                              d="M3.5 3.5l13 13M8.5 8.5a2.1 2.1 0 0 0 3 3M5.3 5.7C3.7 6.8 2.6 8.3 2 10c1.4 3.4 4.4 5.5 8 5.5 1.5 0 2.9-.4 4.1-1.1M8.3 4.7c.5-.1 1.1-.2 1.7-.2 3.6 0 6.6 2.1 8 5.5-.5 1.2-1.2 2.3-2.1 3.1"
                              stroke="currentColor"
                              strokeWidth="1.5"
                              strokeLinecap="round"
                            />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 20 20" fill="none">
                            <path
                              d="M2 10c1.4-3.4 4.4-5.5 8-5.5s6.6 2.1 8 5.5c-1.4 3.4-4.4 5.5-8 5.5S3.4 13.4 2 10Z"
                              stroke="currentColor"
                              strokeWidth="1.5"
                            />
                            <circle
                              cx="10"
                              cy="10"
                              r="2.2"
                              stroke="currentColor"
                              strokeWidth="1.5"
                            />
                          </svg>
                        )}
                      </button>
                    </div>
                  </label>
                </div>
                <footer className="eqp-modal-pie">
                  <button
                    type="button"
                    onClick={() => setUsuarioClaveModal(null)}
                    className="eqp-btn-secundario"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    disabled={guardando}
                    className="eqp-btn-primario"
                  >
                    {guardando ? "Actualizando..." : "Actualizar contraseña"}
                  </button>
                </footer>
              </form>
            </section>
          </div>
        )}

        <style>{`
          .eqp-pagina {
            --eq-alto-cabecera: 36px;
            --eq-alto-fila: 58px;
            --eq-max-tabla: calc(
              var(--eq-alto-cabecera) + 6 * var(--eq-alto-fila)
            );
            --eq-bg: #ffffff;
            --eq-bg-suave: #f6f9fc;
            --eq-bg-hover: #eef4f9;
            --eq-modal-bg: #ffffff;
            --eq-modal-card: #f6f9fc;
            --eq-input-bg: #ffffff;
            --eq-border: #e1e8ef;
            --eq-border-fuerte: #c5d3e0;
            --eq-text: #0f1e2b;
            --eq-muted: #5a7082;
            --eq-accent: #1b5a87;
            --eq-accent-hover: #15496e;
            --eq-accent-soft: #e7f1f8;
            --eq-accent-border: rgb(27 90 135 / 26%);
            --eq-accent-text: #ffffff;
            --eq-ok-bg: #ecfdf5;
            --eq-ok-border: #a7f3d0;
            --eq-ok-text: #065f46;
            --eq-err-bg: #fef2f2;
            --eq-err-border: #fecaca;
            --eq-err-text: #991b1b;
            --eq-scroll-thumb: rgb(15 30 43 / 18%);
            --eq-scroll-thumb-hover: rgb(15 30 43 / 34%);

            display: flex;
            flex-direction: column;
            gap: 10px;
            width: 100%;
            height: auto;
            min-height: 0;
            min-width: 0;
            overflow: visible;
            color: var(--eq-text);
          }

          body[data-tema="oscuro"] .eqp-pagina {
            --eq-bg: #16181d;
            --eq-bg-suave: #1d2027;
            --eq-bg-hover: #252932;
            --eq-modal-bg: #15161b;
            --eq-modal-card: #111217;
            --eq-input-bg: #0e0f14;
            --eq-border: #262933;
            --eq-border-fuerte: #363b48;
            --eq-text: #f4f4f5;
            --eq-muted: #8f96a3;
            --eq-accent: #dfbc7a;
            --eq-accent-hover: #d3ae68;
            --eq-accent-soft: rgb(223 188 122 / 14%);
            --eq-accent-border: rgb(223 188 122 / 30%);
            --eq-accent-text: #16140f;
            --eq-ok-bg: #102a20;
            --eq-ok-border: #065f46;
            --eq-ok-text: #6ee7b7;
            --eq-err-bg: #3b171b;
            --eq-err-border: #7f1d1d;
            --eq-err-text: #fecaca;
            --eq-scroll-thumb: rgb(255 255 255 / 14%);
            --eq-scroll-thumb-hover: rgb(255 255 255 / 28%);
          }

          /* Scrollbar sutil: invisible en reposo, aparece solo al hover o desplazamiento */
          .eqp-scroll-sutil::-webkit-scrollbar {
            width: 5px;
            height: 5px;
          }
          .eqp-scroll-sutil::-webkit-scrollbar-button {
            display: none;
            width: 0;
            height: 0;
          }
          .eqp-scroll-sutil::-webkit-scrollbar-track,
          .eqp-scroll-sutil::-webkit-scrollbar-corner {
            background: transparent;
          }
          .eqp-scroll-sutil::-webkit-scrollbar-thumb {
            background: transparent;
            border-radius: 999px;
          }
          .eqp-scroll-sutil:hover::-webkit-scrollbar-thumb,
          .eqp-scroll-sutil.eqp-scrolling::-webkit-scrollbar-thumb {
            background: var(--eq-scroll-thumb);
          }
          .eqp-scroll-sutil::-webkit-scrollbar-thumb:hover {
            background: var(--eq-scroll-thumb-hover);
          }
          @supports not selector(::-webkit-scrollbar) {
            .eqp-scroll-sutil {
              scrollbar-width: thin;
              scrollbar-color: transparent transparent;
            }
            .eqp-scroll-sutil:hover,
            .eqp-scroll-sutil.eqp-scrolling {
              scrollbar-color: var(--eq-scroll-thumb) transparent;
            }
          }

          .eqp-alertas {
            display: flex;
            flex-direction: column;
            gap: 8px;
            flex-shrink: 0;
          }

          .eqp-banner {
            display: flex;
            align-items: center;
            gap: 8px;
            padding: 8px 12px;
            border: 1px solid;
            border-radius: 10px;
            font-size: 12.5px;
            font-weight: 600;
          }
          .eqp-banner-txt { flex: 1; min-width: 0; }
          .eqp-banner-acciones {
            display: flex;
            align-items: center;
            gap: 6px;
            flex-shrink: 0;
          }
          .eqp-banner-btn {
            padding: 4px 10px;
            border-radius: 7px;
            border: 1px solid currentColor;
            background: transparent;
            color: currentColor;
            font-size: 11.5px;
            font-weight: 700;
            text-decoration: none;
            cursor: pointer;
          }
          .eqp-banner-btn:hover { opacity: 0.85; }
          .eqp-banner-x {
            border: none;
            background: transparent;
            color: currentColor;
            font-size: 17px;
            line-height: 1;
            cursor: pointer;
            padding: 0 4px;
            opacity: 0.75;
          }
          .eqp-banner-x:hover { opacity: 1; }
          .eqp-banner-ok {
            background: var(--eq-ok-bg);
            border-color: var(--eq-ok-border);
            color: var(--eq-ok-text);
          }
          .eqp-banner-error {
            background: var(--eq-err-bg);
            border-color: var(--eq-err-border);
            color: var(--eq-err-text);
          }

          .eqp-svg { width: 16px; height: 16px; flex-shrink: 0; }
          .eqp-svg-lg { width: 24px; height: 24px; flex-shrink: 0; opacity: 0.7; }

          .eqp-grid {
            display: grid;
            grid-template-columns: 262px minmax(0, 1fr);
            gap: 12px;
            align-items: stretch;
          }

          .eqp-jerarquia,
          .eqp-personal {
            display: flex;
            flex-direction: column;
            min-width: 0;
            min-height: 0;
            overflow: hidden;
            border: 1px solid var(--eq-border);
            border-radius: 14px;
            background: var(--eq-bg);
          }

          .eqp-jerarquia { padding: 12px; }

          .eqp-panel-cab {
            flex-shrink: 0;
            padding-bottom: 8px;
            margin-bottom: 8px;
            border-bottom: 1px solid var(--eq-border);
          }
          .eqp-panel-cab h2,
          .eqp-personal-cab h2 {
            margin: 0;
            font-size: 14.5px;
            font-weight: 800;
            letter-spacing: -0.01em;
          }
          .eqp-panel-cab small,
          .eqp-personal-cab small {
            display: block;
            margin-top: 2px;
            font-size: 11.5px;
            color: var(--eq-muted);
          }

          .eqp-roles-lista {
            display: flex;
            flex-direction: column;
            gap: 4px;
            flex: 1;
            min-height: 0;
            overflow-y: auto;
            padding-right: 2px;
          }

          .eqp-rol-item {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
            width: 100%;
            padding: 5.5px 10px;
            border: 1px solid transparent;
            border-radius: 9px;
            background: var(--eq-bg-suave);
            color: var(--eq-text);
            text-align: left;
            cursor: pointer;
            transition: background 0.15s ease, border-color 0.15s ease;
            flex-shrink: 0;
          }
          .eqp-rol-item:hover {
            background: var(--eq-bg-hover);
            border-color: var(--eq-border);
          }
          .eqp-rol-txt { min-width: 0; }
          .eqp-rol-item strong {
            display: block;
            font-size: 12px;
            font-weight: 700;
            line-height: 1.3;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .eqp-rol-item small {
            display: block;
            font-size: 10.5px;
            line-height: 1.3;
            color: var(--eq-muted);
          }
          .eqp-rol-item-activo,
          .eqp-rol-item-activo:hover {
            border-color: var(--eq-accent);
            background: var(--eq-accent-soft);
          }
          .eqp-rol-item-activo strong { color: var(--eq-accent); }

          .eqp-badge {
            min-width: 22px;
            height: 20px;
            padding: 0 6px;
            border-radius: 999px;
            background: var(--eq-bg);
            border: 1px solid var(--eq-border);
            font-size: 11px;
            font-weight: 700;
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }

          .eqp-personal { padding: 12px 14px; }

          .eqp-personal-cab {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 10px;
            padding-bottom: 10px;
            margin-bottom: 4px;
            border-bottom: 1px solid var(--eq-border);
            flex-shrink: 0;
          }
          .eqp-personal-tit { min-width: 0; }
          .eqp-personal-controles {
            display: flex;
            align-items: center;
            gap: 8px;
          }

          /* Buscador limpio sin modal desplegable */
          .eqp-buscador-wrap {
            position: relative;
            display: flex;
            align-items: center;
            width: 264px;
          }
          .eqp-buscador-icono {
            position: absolute;
            left: 10px;
            width: 15px;
            height: 15px;
            color: var(--eq-muted);
            pointer-events: none;
          }
          .eqp-buscador {
            width: 100%;
            height: 36px;
            padding: 0 28px 0 32px;
            border: 1px solid var(--eq-border);
            border-radius: 9px;
            background: var(--eq-bg-suave);
            color: var(--eq-text);
            font-size: 12.5px;
            outline: none;
            transition: border-color 0.15s ease;
          }
          .eqp-buscador:focus { border-color: var(--eq-accent); }
          .eqp-buscador-limpiar {
            position: absolute;
            right: 6px;
            width: 22px;
            height: 22px;
            border: none;
            border-radius: 6px;
            background: transparent;
            color: var(--eq-muted);
            font-size: 16px;
            line-height: 1;
            cursor: pointer;
          }
          .eqp-buscador-limpiar:hover {
            color: var(--eq-text);
            background: var(--eq-bg-hover);
          }

          .eqp-marca {
            background: var(--eq-accent-soft);
            color: var(--eq-accent);
            border-radius: 3px;
            padding: 0 2px;
          }

          .eqp-btn-primario,
          .eqp-btn-secundario {
            height: 36px;
            padding: 0 15px;
            border-radius: 10px;
            font-size: 12.5px;
            font-weight: 700;
            cursor: pointer;
            border: 1px solid transparent;
            white-space: nowrap;
            transition: background 0.15s ease, border-color 0.15s ease, opacity 0.15s ease;
          }
          .eqp-btn-con-ico {
            display: inline-flex;
            align-items: center;
            gap: 7px;
          }
          .eqp-btn-con-ico svg {
            width: 15px;
            height: 15px;
            flex-shrink: 0;
          }
          .eqp-btn-primario {
            background: var(--eq-accent);
            color: var(--eq-accent-text);
          }
          .eqp-btn-primario:hover:not(:disabled) {
            background: var(--eq-accent-hover);
          }
          .eqp-btn-primario:disabled {
            opacity: 0.65;
            cursor: not-allowed;
          }
          .eqp-btn-secundario {
            background: transparent;
            border-color: var(--eq-border-fuerte);
            color: var(--eq-text);
          }
          .eqp-enlace-btn {
            display: inline-flex;
            align-items: center;
            text-decoration: none;
          }
          .eqp-btn-secundario:hover {
            background: var(--eq-bg-hover);
          }

          .eqp-estado {
            flex: 0 0 auto;
            height: var(--eq-max-tabla);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 8px;
            padding: 24px 16px;
            text-align: center;
            font-size: 13px;
            color: var(--eq-muted);
          }
          .eqp-estado p { margin: 0; max-width: 380px; }

          /* Tabla de personal: caja fija de 6 filas con desplazamiento interno */
          .eqp-tabla-scroll {
            flex: 0 0 auto;
            height: var(--eq-max-tabla);
            max-height: var(--eq-max-tabla);
            width: 100%;
            overflow: auto;
          }
          .eqp-tabla {
            width: 100%;
            border-collapse: separate;
            border-spacing: 0;
            min-width: 620px;
          }
          .eqp-tabla th,
          .eqp-tabla td {
            padding: 6px 8px;
            border-bottom: 1px solid var(--eq-border);
            text-align: left;
            font-size: 12.5px;
            line-height: 1.25;
            vertical-align: middle;
          }
          .eqp-tabla th {
            position: sticky;
            top: 0;
            z-index: 2;
            height: var(--eq-alto-cabecera);
            padding: 0 8px;
            background: var(--eq-bg);
            font-size: 10.5px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.04em;
            color: var(--eq-muted);
          }
          .eqp-tabla tbody td {
            height: var(--eq-alto-fila);
          }
          .eqp-tabla tbody tr { transition: background 0.12s ease; }
          .eqp-tabla tbody tr:hover { background: var(--eq-bg-suave); }
          .eqp-der { text-align: right !important; }
          .eqp-rol-celda { font-weight: 700; font-size: 12px; }

          .eqp-persona strong { display: block; font-weight: 700; }
          .eqp-persona small { color: var(--eq-muted); font-size: 11px; }

          .eqp-usuario-chip {
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 11.5px;
            padding: 3px 7px;
            border-radius: 6px;
            background: var(--eq-bg-suave);
            border: 1px solid var(--eq-border);
          }

          .eqp-estado-pill {
            display: inline-block;
            padding: 2px 9px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 700;
            border: 1px solid;
          }
          .eqp-activo {
            background: var(--eq-ok-bg);
            border-color: var(--eq-ok-border);
            color: var(--eq-ok-text);
          }
          .eqp-inactivo {
            background: var(--eq-err-bg);
            border-color: var(--eq-err-border);
            color: var(--eq-err-text);
          }

          .eqp-acciones-fila {
            display: inline-flex;
            gap: 5px;
          }
          .eqp-btn-fila {
            padding: 4px 9px;
            border: 1px solid var(--eq-border);
            border-radius: 7px;
            background: var(--eq-bg);
            color: var(--eq-text);
            font-size: 11.5px;
            font-weight: 600;
            cursor: pointer;
            transition: background 0.12s ease, border-color 0.12s ease;
          }
          .eqp-btn-fila:hover {
            background: var(--eq-bg-hover);
            border-color: var(--eq-border-fuerte);
          }
          .eqp-btn-baja { color: var(--eq-err-text); }
          .eqp-btn-alta { color: var(--eq-ok-text); }

          /* ================= MODALES (ESTILO PDF) ================= */
          .eqp-modal-fondo {
            position: fixed;
            inset: 0;
            z-index: 90;
            background: rgb(7 8 13 / 74%);
            backdrop-filter: blur(4px);
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 16px;
          }
          .eqp-modal {
            width: 100%;
            max-width: 516px;
            max-height: min(90dvh, 660px);
            background: var(--eq-modal-bg);
            border: 1px solid var(--eq-border-fuerte);
            border-radius: 18px;
            box-shadow: 0 26px 60px rgb(0 0 0 / 48%);
            display: flex;
            flex-direction: column;
            overflow: hidden;
          }
          .eqp-modal-corto { max-width: 430px; }

          .eqp-modal-cab {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            padding: 18px 22px 16px;
            border-bottom: 1px solid var(--eq-border);
            flex-shrink: 0;
          }
          .eqp-modal-cab-izq {
            display: flex;
            align-items: center;
            gap: 12px;
            min-width: 0;
          }
          .eqp-modal-icono {
            width: 38px;
            height: 38px;
            border-radius: 11px;
            background: var(--eq-accent-soft);
            border: 1px solid var(--eq-accent-border);
            color: var(--eq-accent);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          .eqp-modal-icono svg {
            width: 19px;
            height: 19px;
          }
          .eqp-modal-titulos { min-width: 0; }
          .eqp-modal-cab h3 {
            margin: 0;
            font-size: 16px;
            font-weight: 800;
            letter-spacing: -0.01em;
          }
          .eqp-modal-cab small {
            display: block;
            margin-top: 2px;
            font-size: 12px;
            color: var(--eq-muted);
          }
          .eqp-modal-x {
            width: 32px;
            height: 32px;
            border: 1px solid var(--eq-border);
            border-radius: 9px;
            background: var(--eq-input-bg);
            color: var(--eq-muted);
            font-size: 18px;
            line-height: 1;
            cursor: pointer;
            flex-shrink: 0;
            transition: color 0.15s ease, border-color 0.15s ease, background 0.15s ease;
          }
          .eqp-modal-x:hover {
            color: var(--eq-text);
            border-color: var(--eq-border-fuerte);
            background: var(--eq-bg-hover);
          }

          .eqp-modal-form {
            display: flex;
            flex-direction: column;
            min-height: 0;
            flex: 1;
            overflow: hidden;
          }
          .eqp-modal-cuerpo {
            padding: 18px 22px;
            overflow-y: auto;
            flex: 1;
            min-height: 0;
            display: flex;
            flex-direction: column;
            gap: 14px;
          }
          .eqp-modal-cuerpo-sin-scroll {
            overflow-y: hidden;
          }

          .eqp-form-grid {
            display: grid;
            grid-template-columns: repeat(2, minmax(0, 1fr));
            gap: 14px 12px;
          }
          .eqp-span-2 { grid-column: span 2; }

          .eqp-campo {
            display: flex;
            flex-direction: column;
            gap: 6px;
            min-width: 0;
          }
          .eqp-label {
            font-size: 12px;
            font-weight: 600;
            color: var(--eq-muted);
          }
          .eqp-req {
            font-style: normal;
            color: var(--eq-accent);
            font-weight: 700;
          }
          .eqp-opc {
            font-weight: 500;
            opacity: 0.78;
          }

          .eqp-input-box {
            position: relative;
            display: flex;
            align-items: center;
          }
          .eqp-input-box input,
          .eqp-input-box select {
            width: 100%;
            height: 40px;
            padding: 0 12px;
            border: 1px solid var(--eq-border);
            border-radius: 10px;
            background: var(--eq-input-bg);
            color: var(--eq-text);
            font-size: 13px;
            outline: none;
            transition: border-color 0.15s ease, box-shadow 0.15s ease;
          }
          .eqp-input-box input::placeholder {
            color: var(--eq-muted);
            opacity: 0.7;
          }
          .eqp-input-box input:focus,
          .eqp-input-box select:focus {
            border-color: var(--eq-accent);
            box-shadow: 0 0 0 2px var(--eq-accent-soft);
          }

          .eqp-con-ico input,
          .eqp-select-box select {
            padding-left: 34px;
          }
          .eqp-select-box select {
            appearance: none;
            padding-right: 34px;
            cursor: pointer;
          }
          .eqp-con-accion input {
            padding-right: 36px;
          }

          .eqp-input-ico {
            position: absolute;
            left: 11px;
            width: 15px;
            height: 15px;
            color: var(--eq-muted);
            pointer-events: none;
            display: inline-flex;
            align-items: center;
            justify-content: center;
          }
          .eqp-ico-texto {
            font-size: 13.5px;
            font-weight: 700;
            line-height: 1;
          }
          .eqp-select-chev {
            position: absolute;
            right: 11px;
            width: 15px;
            height: 15px;
            color: var(--eq-muted);
            pointer-events: none;
          }
          .eqp-ojo-btn {
            position: absolute;
            right: 6px;
            width: 28px;
            height: 28px;
            border: none;
            border-radius: 7px;
            background: transparent;
            color: var(--eq-muted);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
          }
          .eqp-ojo-btn svg {
            width: 16px;
            height: 16px;
          }
          .eqp-ojo-btn:hover {
            color: var(--eq-text);
            background: var(--eq-bg-hover);
          }

          .eqp-bloque {
            display: flex;
            flex-direction: column;
            gap: 11px;
            padding: 13px 14px;
            border: 1px solid var(--eq-border);
            border-radius: 13px;
            background: var(--eq-modal-card);
          }
          .eqp-bloque-cab {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 8px;
          }
          .eqp-bloque-tit {
            display: inline-flex;
            align-items: center;
            gap: 7px;
            font-size: 10.5px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.06em;
            color: var(--eq-muted);
          }
          .eqp-bloque-tit svg {
            width: 14px;
            height: 14px;
            opacity: 0.85;
          }
          .eqp-link-btn {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            border: none;
            background: transparent;
            color: var(--eq-accent);
            font-size: 11.5px;
            font-weight: 700;
            cursor: pointer;
            padding: 2px 4px;
            border-radius: 6px;
          }
          .eqp-link-btn svg {
            width: 13px;
            height: 13px;
          }
          .eqp-link-btn:hover {
            background: var(--eq-accent-soft);
          }

          /* Tarjeta de invitación por correo con switch (como en el PDF) */
          .eqp-invitar-card {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 11px 12px;
            border-radius: 11px;
            border: 1px dashed var(--eq-border-fuerte);
            background: var(--eq-input-bg);
            cursor: pointer;
            transition: border-color 0.15s ease, background 0.15s ease;
          }
          .eqp-invitar-card:hover {
            border-color: var(--eq-accent-border);
          }
          .eqp-invitar-activo {
            border-color: var(--eq-accent);
            background: var(--eq-accent-soft);
          }
          .eqp-invitar-ico {
            width: 34px;
            height: 34px;
            border-radius: 999px;
            background: var(--eq-accent-soft);
            border: 1px solid var(--eq-accent-border);
            color: var(--eq-accent);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          .eqp-invitar-ico svg {
            width: 16px;
            height: 16px;
          }
          .eqp-invitar-txt {
            flex: 1;
            min-width: 0;
          }
          .eqp-invitar-txt strong {
            display: block;
            font-size: 12.5px;
            font-weight: 700;
          }
          .eqp-invitar-txt small {
            display: block;
            margin-top: 2px;
            font-size: 11px;
            line-height: 1.35;
            color: var(--eq-muted);
          }

          .eqp-switch {
            position: relative;
            width: 40px;
            height: 22px;
            border-radius: 999px;
            border: 1px solid var(--eq-border-fuerte);
            background: var(--eq-bg-suave);
            padding: 0;
            cursor: pointer;
            flex-shrink: 0;
            transition: background 0.18s ease, border-color 0.18s ease;
          }
          .eqp-switch-bola {
            position: absolute;
            top: 2px;
            left: 2px;
            width: 16px;
            height: 16px;
            border-radius: 999px;
            background: var(--eq-muted);
            transition: transform 0.18s ease, background 0.18s ease;
          }
          .eqp-switch-on {
            background: var(--eq-accent);
            border-color: var(--eq-accent);
          }
          .eqp-switch-on .eqp-switch-bola {
            transform: translateX(18px);
            background: var(--eq-accent-text);
          }

          .eqp-modal-pie {
            display: flex;
            justify-content: flex-end;
            align-items: center;
            gap: 10px;
            padding: 14px 22px;
            border-top: 1px solid var(--eq-border);
            background: var(--eq-modal-bg);
            flex-shrink: 0;
          }
          .eqp-modal-pie .eqp-btn-primario,
          .eqp-modal-pie .eqp-btn-secundario {
            height: 38px;
            padding: 0 16px;
          }

          @media (max-width: 900px) {
            .eqp-grid {
              grid-template-columns: 1fr;
              grid-template-rows: auto minmax(0, 1fr);
            }
            .eqp-jerarquia {
              height: auto;
              padding: 10px 12px;
            }
            .eqp-panel-cab { display: none; }
            .eqp-roles-lista {
              flex-direction: row;
              overflow-x: auto;
              overflow-y: hidden;
              padding-bottom: 2px;
            }
            .eqp-rol-item {
              width: auto;
              padding: 6px 10px;
            }
            .eqp-rol-item small { display: none; }
          }

          @media (max-width: 639px) {
            .eqp-form-grid { grid-template-columns: 1fr; }
            .eqp-span-2 { grid-column: span 1; }
            .eqp-personal-controles {
              width: 100%;
              flex-wrap: wrap;
            }
            .eqp-buscador-wrap {
              flex: 1;
              width: auto;
              min-width: 180px;
            }
          }
        `}</style>
      </section>
    </ProtectorRuta>
  );
}