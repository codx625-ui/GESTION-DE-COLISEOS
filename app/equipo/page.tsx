"use client";

import React, {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { createPortal } from "react-dom";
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
  UsuarioComun: "Usuario común",
};

type TonoInvitacion = "ok" | "envio" | "error" | "neutro";

const UI_ESTADO_INVITACION: Record<
  string,
  { etiqueta: string; tono: TonoInvitacion }
> = {
  Aceptada: { etiqueta: "Activada", tono: "ok" },
  Enviada: { etiqueta: "Invitado", tono: "envio" },
  Fallida: { etiqueta: "Fallo envío", tono: "error" },
  Pendiente: { etiqueta: "Pendiente", tono: "neutro" },
  Expirada: { etiqueta: "Vencida", tono: "neutro" },
  Revocada: { etiqueta: "Revocada", tono: "neutro" },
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

  // Menú contextual de acciones por fila (⋮)
  const [menuUsuarioId, setMenuUsuarioId] = useState<number | null>(null);
  const menuRef = useRef<HTMLDivElement | null>(null);
  const disparadorMenuRef = useRef<HTMLButtonElement | null>(null);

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

  // Cierre de modales con Escape (no interrumpe un guardado en curso)
  useEffect(() => {
    if (!modalUsuarioAbierto && !usuarioClaveModal) return;
    const alPresionarTecla = (e: KeyboardEvent) => {
      if (e.key !== "Escape" || guardando) return;
      setModalUsuarioAbierto(false);
      setUsuarioClaveModal(null);
    };
    document.addEventListener("keydown", alPresionarTecla);
    return () => document.removeEventListener("keydown", alPresionarTecla);
  }, [modalUsuarioAbierto, usuarioClaveModal, guardando]);

  const cerrarMenu = useCallback((devolverFoco = false) => {
    setMenuUsuarioId(null);
    if (devolverFoco) disparadorMenuRef.current?.focus();
  }, []);

  const alternarMenu = (
    e: React.MouseEvent<HTMLButtonElement>,
    idUsuario: number
  ) => {
    if (menuUsuarioId === idUsuario) {
      cerrarMenu();
      return;
    }
    disparadorMenuRef.current = e.currentTarget;
    setMenuUsuarioId(idUsuario);
  };

  const ejecutarDesdeMenu = (accion: () => void) => {
    cerrarMenu();
    accion();
  };

  // Posiciona el menú junto al disparador (arriba si no hay espacio abajo) antes del pintado
  useLayoutEffect(() => {
    if (menuUsuarioId === null) return;
    const menu = menuRef.current;
    const disparador = disparadorMenuRef.current;
    if (!menu || !disparador) return;

    const margen = 8;
    const separacion = 6;
    const rect = disparador.getBoundingClientRect();
    const ancho = menu.offsetWidth;
    const alto = menu.offsetHeight;
    const anchoVentana = window.innerWidth;
    const altoVentana = window.innerHeight;

    let top = rect.bottom + separacion;
    if (top + alto > altoVentana - margen) {
      top = Math.max(margen, rect.top - alto - separacion);
    }
    const left = Math.min(
      Math.max(margen, rect.right - ancho),
      anchoVentana - ancho - margen
    );

    menu.style.top = `${Math.round(top)}px`;
    menu.style.left = `${Math.round(left)}px`;
    menu.dataset.listo = "true";
    menu
      .querySelector<HTMLButtonElement>('[role="menuitem"]:not(:disabled)')
      ?.focus({ preventScroll: true });
  }, [menuUsuarioId]);

  // Cierre por clic fuera, scroll, resize y navegación por teclado
  useEffect(() => {
    if (menuUsuarioId === null) return;

    const alPresionarFuera = (e: MouseEvent | TouchEvent) => {
      const objetivo = e.target as Node;
      if (
        menuRef.current?.contains(objetivo) ||
        disparadorMenuRef.current?.contains(objetivo)
      ) {
        return;
      }
      cerrarMenu();
    };

    const alPresionarTecla = (e: KeyboardEvent) => {
      const menu = menuRef.current;
      if (!menu) return;
      if (e.key === "Escape") {
        e.preventDefault();
        cerrarMenu(true);
        return;
      }
      if (e.key === "Tab") {
        cerrarMenu();
        return;
      }
      if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(e.key)) return;

      const items = Array.from(
        menu.querySelectorAll<HTMLButtonElement>(
          '[role="menuitem"]:not(:disabled)'
        )
      );
      if (items.length === 0) return;
      e.preventDefault();

      const actual = items.indexOf(document.activeElement as HTMLButtonElement);
      let siguiente = 0;
      if (e.key === "ArrowDown") {
        siguiente = actual < 0 ? 0 : (actual + 1) % items.length;
      } else if (e.key === "ArrowUp") {
        siguiente =
          actual < 0
            ? items.length - 1
            : (actual - 1 + items.length) % items.length;
      } else if (e.key === "End") {
        siguiente = items.length - 1;
      }
      items[siguiente].focus();
    };

    const alDesplazar = (e: Event) => {
      if (menuRef.current?.contains(e.target as Node)) return;
      cerrarMenu();
    };

    const alRedimensionar = () => cerrarMenu();

    document.addEventListener("mousedown", alPresionarFuera);
    document.addEventListener("touchstart", alPresionarFuera, {
      passive: true,
    });
    document.addEventListener("keydown", alPresionarTecla);
    window.addEventListener("scroll", alDesplazar, true);
    window.addEventListener("resize", alRedimensionar);

    return () => {
      document.removeEventListener("mousedown", alPresionarFuera);
      document.removeEventListener("touchstart", alPresionarFuera);
      document.removeEventListener("keydown", alPresionarTecla);
      window.removeEventListener("scroll", alDesplazar, true);
      window.removeEventListener("resize", alRedimensionar);
    };
  }, [menuUsuarioId, cerrarMenu]);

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

  const usuarioMenu =
    menuUsuarioId !== null
      ? usuarios.find((u) => u.id === menuUsuarioId) ?? null
      : null;
  const menuProcesando =
    usuarioMenu !== null && accionUsuarioId === usuarioMenu.id;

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
                aria-pressed={rolFiltro === "Todos"}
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
                    aria-pressed={activo}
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
                    onKeyDown={(e) => {
                      if (e.key === "Escape" && busqueda) setBusqueda("");
                    }}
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

                {sesion?.rol === "Duenio" && (
                  <Link
                    href="/limpiar-bd"
                    className={`eqp-btn-secundario eqp-enlace-btn eqp-btn-bd ${
                      eventos.length > 2 ? "eqp-btn-bd-alerta" : ""
                    }`}
                    title="Abrir limpieza de eventos y reportes de respaldo"
                  >
                    <span>Limpiar BD</span>
                    <span className="eqp-bd-contador">{eventos.length}/2</span>
                  </Link>
                )}

                <button
                  type="button"
                  onClick={abrirModalCrearUsuario}
                  className="eqp-btn-primario eqp-btn-designar"
                >
                  + Designar trabajador
                </button>
              </div>
            </div>

            {cargando ? (
              <div className="eqp-cargando">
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
                    {usuariosFiltrados.map((u) => {
                      const uiInvitacion = u.estadoInvitacion
                        ? UI_ESTADO_INVITACION[u.estadoInvitacion]
                        : undefined;
                      const puedeReenviar =
                        u.estadoInvitacion === "Enviada" ||
                        u.estadoInvitacion === "Fallida" ||
                        u.estadoInvitacion === "Expirada";
                      const origen = etiquetaOrigenRegistro(u.origenRegistro);

                      return (
                        <tr key={u.id}>
                          <td className="eqp-td-rol">
                            <strong className="eqp-rol-celda">
                              N.{NIVEL_JERARQUICO_ROL[u.rol]} ·{" "}
                              {resaltarCoincidencia(
                                ETIQUETA_ROL_COMPLETA[u.rol],
                                busqueda
                              )}
                            </strong>
                          </td>
                          <td className="eqp-td-persona">
                            <div className="eqp-persona">
                              <strong>
                                {resaltarCoincidencia(
                                  u.nombreCompleto,
                                  busqueda
                                )}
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
                              {(u.nombreEvento || origen) && (
                                <small>
                                  {[
                                    u.nombreEvento
                                      ? `Evento: ${u.nombreEvento}`
                                      : "General de la empresa",
                                    origen ?? "",
                                  ]
                                    .filter(Boolean)
                                    .join(" · ")}
                                </small>
                              )}
                            </div>
                          </td>
                          <td className="eqp-td-usuario">
                            <span className="eqp-usuario-chip">
                              @{resaltarCoincidencia(u.nombreUsuario, busqueda)}
                            </span>
                          </td>
                          <td className="eqp-td-estado">
                            <div className="eqp-estado-celda">
                              <span
                                className={`eqp-estado-pill ${
                                  u.activo ? "eqp-activo" : "eqp-inactivo"
                                }`}
                              >
                                {u.activo ? "Activo" : "Inactivo"}
                              </span>
                              {uiInvitacion && (
                                <div className="eqp-invitacion-fila">
                                  <span
                                    className="eqp-inv"
                                    data-tono={uiInvitacion.tono}
                                  >
                                    {uiInvitacion.etiqueta}
                                  </span>
                                  {puedeReenviar && (
                                    <button
                                      type="button"
                                      disabled={reenviandoId === u.id}
                                      onClick={() =>
                                        void manejarReenviarInvitacion(u)
                                      }
                                      className="eqp-inv-reenviar"
                                      title="Reenviar invitación al correo"
                                    >
                                      {reenviandoId === u.id
                                        ? "Enviando..."
                                        : "Reenviar"}
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>
                          </td>
                          <td className="eqp-der eqp-td-acciones">
                            <button
                              type="button"
                              className={`eqp-kebab ${
                                menuUsuarioId === u.id
                                  ? "eqp-kebab-abierto"
                                  : ""
                              }`}
                              aria-haspopup="menu"
                              aria-expanded={menuUsuarioId === u.id}
                              aria-controls={
                                menuUsuarioId === u.id
                                  ? "eqp-menu-acciones"
                                  : undefined
                              }
                              aria-label={`Acciones para @${u.nombreUsuario}`}
                              title="Más acciones"
                              onClick={(e) => alternarMenu(e, u.id)}
                            >
                              {accionUsuarioId === u.id ? (
                                <span
                                  className="eqp-kebab-spinner"
                                  aria-hidden="true"
                                />
                              ) : (
                                <svg
                                  viewBox="0 0 20 20"
                                  fill="currentColor"
                                  aria-hidden="true"
                                >
                                  <circle cx="10" cy="4.5" r="1.6" />
                                  <circle cx="10" cy="10" r="1.6" />
                                  <circle cx="10" cy="15.5" r="1.6" />
                                </svg>
                              )}
                            </button>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>

        {/* Menú contextual de acciones (portal: evita recortes por el scroll de la tabla) */}
        {usuarioMenu &&
          typeof document !== "undefined" &&
          createPortal(
            <div
              ref={menuRef}
              id="eqp-menu-acciones"
              role="menu"
              aria-label={`Acciones para @${usuarioMenu.nombreUsuario}`}
              className="eqp-menu"
            >
              <div className="eqp-menu-cab">
                <strong>{usuarioMenu.nombreCompleto}</strong>
                <small>
                  @{usuarioMenu.nombreUsuario} ·{" "}
                  {ETIQUETA_ROL_COMPLETA[usuarioMenu.rol]}
                </small>
              </div>

              <button
                type="button"
                role="menuitem"
                className="eqp-menu-item"
                onClick={() =>
                  ejecutarDesdeMenu(() => abrirModalEditarUsuario(usuarioMenu))
                }
              >
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M13.9 3.6a1.9 1.9 0 0 1 2.7 2.7l-9 9-3.6.9.9-3.6 9-9Z"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Editar datos</span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="eqp-menu-item"
                onClick={() =>
                  ejecutarDesdeMenu(() => {
                    setErrorModal(null);
                    setNuevaClave("");
                    setMostrarNuevaClave(false);
                    setUsuarioClaveModal(usuarioMenu);
                  })
                }
              >
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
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
                <span>Cambiar contraseña</span>
              </button>

              <button
                type="button"
                role="menuitem"
                className="eqp-menu-item"
                disabled={menuProcesando}
                title="Cerrar la sesión activa de este usuario para liberar su dispositivo"
                onClick={() =>
                  ejecutarDesdeMenu(() => void liberarSesionUsuario(usuarioMenu))
                }
              >
                <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                  <path
                    d="M8 4.5H5.5a1.5 1.5 0 0 0-1.5 1.5v8a1.5 1.5 0 0 0 1.5 1.5H8M12.5 13.5 16 10l-3.5-3.5M16 10H8"
                    stroke="currentColor"
                    strokeWidth="1.6"
                    strokeLinecap="round"
                    strokeLinejoin="round"
                  />
                </svg>
                <span>Liberar sesión</span>
              </button>

              <div role="separator" className="eqp-menu-sep" />

              <button
                type="button"
                role="menuitem"
                className="eqp-menu-item"
                data-tono={usuarioMenu.activo ? "peligro" : "exito"}
                disabled={menuProcesando}
                onClick={() =>
                  ejecutarDesdeMenu(() => void alternarEstadoUsuario(usuarioMenu))
                }
              >
                {usuarioMenu.activo ? (
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <circle
                      cx="10"
                      cy="10"
                      r="6.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                    <path
                      d="M5.4 14.6 14.6 5.4"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                    />
                  </svg>
                ) : (
                  <svg viewBox="0 0 20 20" fill="none" aria-hidden="true">
                    <circle
                      cx="10"
                      cy="10"
                      r="6.5"
                      stroke="currentColor"
                      strokeWidth="1.6"
                    />
                    <path
                      d="m7.2 10.2 1.9 1.9 3.8-4"
                      stroke="currentColor"
                      strokeWidth="1.6"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                )}
                <span>
                  {usuarioMenu.activo ? "Desactivar cuenta" : "Activar cuenta"}
                </span>
              </button>
            </div>,
            document.body
          )}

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
                          autoComplete="name"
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
                            Credenciales de acceso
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
                                autoComplete="off"
                                autoCapitalize="none"
                                spellCheck={false}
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
                                autoComplete="new-password"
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
                          Correo electrónico e invitación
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
                            autoComplete="email"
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
                              Envía un correo con enlace seguro para que el
                              trabajador active su cuenta y defina su
                              contraseña.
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
                        autoComplete="new-password"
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
          .eqp-pagina,
          .eqp-menu {
            --eq-alto-cabecera: 38px;
            --eq-alto-fila: 60px;
            --eq-max-tabla: calc(
              var(--eq-alto-cabecera) + 6 * var(--eq-alto-fila)
            );
            --eq-bg: #ffffff;
            --eq-bg-suave: #f8fafc;
            --eq-bg-hover: #f1f5f9;
            --eq-modal-bg: #ffffff;
            --eq-modal-card: #f8fafc;
            --eq-input-bg: #ffffff;
            --eq-border: #e2e8f0;
            --eq-border-fuerte: #d0dae7;
            --eq-text: #111827;
            --eq-muted: #64748b;
            --eq-accent: #172042;
            --eq-accent-hover: #101733;
            --eq-accent-soft: rgba(23, 32, 66, 0.07);
            --eq-accent-border: rgba(23, 32, 66, 0.22);
            --eq-accent-text: #ffffff;
            --eq-ok-bg: #ecfdf3;
            --eq-ok-border: #bbf7d0;
            --eq-ok-text: #047857;
            --eq-warn-bg: #fffbeb;
            --eq-warn-border: #fde68a;
            --eq-warn-text: #92400e;
            --eq-err-bg: #fef2f2;
            --eq-err-border: #fecaca;
            --eq-err-text: #b91c1c;
            --eq-scroll-thumb: rgb(15 23 42 / 18%);
            --eq-scroll-thumb-hover: rgb(15 23 42 / 34%);
            --eq-sombra: 0 1px 2px rgba(15, 23, 42, 0.04),
              0 4px 16px rgba(15, 23, 42, 0.04);
          }

          .eqp-pagina {
            display: flex;
            flex-direction: column;
            gap: 12px;
            width: 100%;
            height: auto;
            min-height: 0;
            min-width: 0;
            overflow: visible;
            color: var(--eq-text);
            color-scheme: light;
            word-break: normal;
          }

          .eqp-pagina *,
          .eqp-pagina *::before,
          .eqp-pagina *::after {
            box-sizing: border-box;
          }

          .eqp-pagina :is(button, a):focus-visible,
          .eqp-modal-fondo :is(button, a):focus-visible {
            outline: 2px solid var(--eq-accent);
            outline-offset: 2px;
          }

          /* Scrollbar sutil: invisible en reposo, aparece al hover o desplazamiento */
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

          /* Banner de error del modal */
          .eqp-banner {
            display: flex;
            align-items: flex-start;
            gap: 8px;
            padding: 9px 12px;
            border: 1px solid;
            border-radius: 10px;
            font-size: 12.5px;
            font-weight: 600;
            line-height: 1.4;
          }
          .eqp-banner .eqp-svg { margin-top: 1px; }
          .eqp-banner-txt { flex: 1; min-width: 0; }
          .eqp-banner-error {
            background: var(--eq-err-bg);
            border-color: var(--eq-err-border);
            color: var(--eq-err-text);
          }

          .eqp-svg { width: 16px; height: 16px; flex-shrink: 0; }
          .eqp-svg-lg {
            width: 26px;
            height: 26px;
            flex-shrink: 0;
            color: var(--eq-accent);
            opacity: 0.55;
          }

          /* ================= LAYOUT ================= */
          .eqp-grid {
            display: grid;
            grid-template-columns: 264px minmax(0, 1fr);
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
            box-shadow: var(--eq-sombra);
          }

          .eqp-jerarquia { padding: 14px 12px 12px; }

          .eqp-panel-cab {
            flex-shrink: 0;
            padding: 0 4px 10px;
            margin-bottom: 8px;
            border-bottom: 1px solid var(--eq-border);
          }
          .eqp-panel-cab h2,
          .eqp-personal-cab h2 {
            margin: 0;
            font-size: 14.5px;
            font-weight: 800;
            line-height: 1.3;
            letter-spacing: -0.01em;
            color: var(--eq-accent);
          }
          .eqp-panel-cab small,
          .eqp-personal-cab small {
            display: block;
            margin-top: 2px;
            font-size: 11.5px;
            line-height: 1.4;
            color: var(--eq-muted);
          }

          /* ================= JERARQUÍA ================= */
          .eqp-roles-lista {
            display: flex;
            flex-direction: column;
            gap: 3px;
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
            min-height: 44px;
            padding: 6px 10px;
            border: 1px solid transparent;
            border-radius: 9px;
            background: transparent;
            color: var(--eq-text);
            text-align: left;
            cursor: pointer;
            transition: background 0.15s ease, border-color 0.15s ease;
            flex-shrink: 0;
          }
          .eqp-rol-item:hover {
            background: var(--eq-bg-suave);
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
            border-color: var(--eq-accent-border);
            background: var(--eq-accent-soft);
          }
          .eqp-rol-item-activo strong { color: var(--eq-accent); }

          .eqp-badge {
            min-width: 22px;
            height: 20px;
            padding: 0 6px;
            border-radius: 999px;
            background: var(--eq-bg-suave);
            border: 1px solid var(--eq-border);
            font-size: 11px;
            font-weight: 700;
            font-variant-numeric: tabular-nums;
            color: var(--eq-muted);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          .eqp-rol-item-activo .eqp-badge {
            background: var(--eq-accent);
            border-color: var(--eq-accent);
            color: var(--eq-accent-text);
          }

          /* ================= PERSONAL ================= */
          .eqp-personal {
            container-type: inline-size;
            container-name: eqp-personal;
            padding: 14px 16px;
          }

          .eqp-personal-cab {
            display: flex;
            flex-wrap: wrap;
            align-items: center;
            justify-content: space-between;
            gap: 10px 16px;
            padding-bottom: 12px;
            margin-bottom: 4px;
            border-bottom: 1px solid var(--eq-border);
            flex-shrink: 0;
          }
          .eqp-personal-tit {
            min-width: 0;
            flex: 1 1 220px;
          }
          .eqp-personal-controles {
            display: flex;
            align-items: center;
            gap: 8px;
            flex-wrap: wrap;
            justify-content: flex-end;
          }

          .eqp-buscador-wrap {
            position: relative;
            display: flex;
            align-items: center;
            width: 264px;
            max-width: 100%;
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
            padding: 0 30px 0 32px;
            border: 1px solid var(--eq-border-fuerte);
            border-radius: 9px;
            background: var(--eq-bg);
            color: var(--eq-text);
            font-size: 12.5px;
            outline: none;
            transition: border-color 0.15s ease, box-shadow 0.15s ease;
          }
          .eqp-buscador::placeholder { color: var(--eq-muted); }
          .eqp-buscador:focus {
            border-color: var(--eq-accent);
            box-shadow: 0 0 0 2px var(--eq-accent-soft);
          }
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
            background: rgba(29, 53, 107, 0.14);
            color: inherit;
            border-radius: 3px;
            padding: 0 2px;
          }

          /* ================= BOTONES ================= */
          .eqp-btn-primario,
          .eqp-btn-secundario {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            gap: 6px;
            height: 36px;
            padding: 0 14px;
            border-radius: 9px;
            font-size: 12.5px;
            font-weight: 700;
            cursor: pointer;
            border: 1px solid transparent;
            white-space: nowrap;
            text-decoration: none;
            transition: background 0.15s ease, border-color 0.15s ease,
              opacity 0.15s ease, color 0.15s ease;
          }
          .eqp-btn-con-ico svg {
            width: 15px;
            height: 15px;
            flex-shrink: 0;
          }
          .eqp-btn-primario {
            background: linear-gradient(135deg, #1b244a 0%, #131a38 100%);
            color: var(--eq-accent-text);
            box-shadow: 0 2px 6px rgba(19, 26, 56, 0.2);
          }
          .eqp-btn-primario:hover:not(:disabled) { opacity: 0.92; }
          .eqp-btn-primario:disabled {
            opacity: 0.6;
            cursor: not-allowed;
          }
          .eqp-btn-secundario {
            background: var(--eq-bg);
            border-color: var(--eq-border-fuerte);
            color: var(--eq-text);
          }
          .eqp-btn-secundario:hover {
            background: var(--eq-bg-suave);
            border-color: var(--eq-accent-border);
          }
          .eqp-enlace-btn { text-decoration: none; }

          .eqp-bd-contador {
            display: inline-flex;
            align-items: center;
            height: 18px;
            padding: 0 6px;
            border-radius: 999px;
            background: var(--eq-bg-hover);
            color: var(--eq-muted);
            font-size: 10.5px;
            font-weight: 700;
            font-variant-numeric: tabular-nums;
          }
          .eqp-btn-bd-alerta {
            background: var(--eq-warn-bg);
            border-color: var(--eq-warn-border);
            color: var(--eq-warn-text);
          }
          .eqp-btn-bd-alerta:hover {
            background: #fef3c7;
            border-color: #fcd34d;
          }
          .eqp-btn-bd-alerta .eqp-bd-contador {
            background: rgba(146, 64, 14, 0.12);
            color: var(--eq-warn-text);
          }

          /* ================= ESTADOS ================= */
          .eqp-cargando { padding: 12px 0 0; }

          .eqp-estado {
            flex: 0 0 auto;
            height: var(--eq-max-tabla);
            display: flex;
            flex-direction: column;
            align-items: center;
            justify-content: center;
            gap: 10px;
            padding: 24px 16px;
            text-align: center;
            font-size: 13px;
            line-height: 1.55;
            color: var(--eq-muted);
          }
          .eqp-estado p {
            margin: 0;
            max-width: 40ch;
            text-wrap: pretty;
          }

          /* ================= TABLA ================= */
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
            padding: 8px 10px;
            border-bottom: 1px solid var(--eq-border);
            text-align: left;
            font-size: 12.5px;
            line-height: 1.3;
            vertical-align: middle;
          }
          .eqp-tabla th {
            position: sticky;
            top: 0;
            z-index: 2;
            height: var(--eq-alto-cabecera);
            padding: 0 10px;
            background: var(--eq-bg);
            font-size: 10.5px;
            font-weight: 700;
            text-transform: uppercase;
            letter-spacing: 0.05em;
            color: var(--eq-muted);
            white-space: nowrap;
          }
          .eqp-tabla tbody td { height: var(--eq-alto-fila); }
          .eqp-tabla tbody tr { transition: background 0.12s ease; }
          .eqp-tabla tbody tr:hover { background: var(--eq-bg-suave); }
          .eqp-tabla tbody tr:last-child td { border-bottom: 0; }
          .eqp-der { text-align: right !important; }

          .eqp-rol-celda {
            font-weight: 700;
            font-size: 12px;
            color: var(--eq-accent);
            white-space: nowrap;
          }

          .eqp-persona {
            display: flex;
            flex-direction: column;
            gap: 1px;
            min-width: 0;
          }
          .eqp-persona strong {
            font-weight: 700;
            color: var(--eq-text);
          }
          .eqp-persona small {
            color: var(--eq-muted);
            font-size: 11px;
            overflow-wrap: anywhere;
          }

          .eqp-usuario-chip {
            display: inline-block;
            max-width: 100%;
            font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
            font-size: 11.5px;
            padding: 2px 7px;
            border-radius: 6px;
            background: var(--eq-bg-suave);
            border: 1px solid var(--eq-border);
            color: var(--eq-text);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
            vertical-align: middle;
          }

          .eqp-estado-celda {
            display: flex;
            flex-direction: column;
            align-items: flex-start;
            gap: 4px;
          }
          .eqp-estado-pill {
            display: inline-flex;
            align-items: center;
            gap: 5px;
            padding: 2px 9px 2px 8px;
            border-radius: 999px;
            font-size: 11px;
            font-weight: 700;
            border: 1px solid;
            white-space: nowrap;
          }
          .eqp-estado-pill::before {
            content: "";
            width: 6px;
            height: 6px;
            border-radius: 50%;
            background: currentColor;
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

          .eqp-invitacion-fila {
            display: flex;
            align-items: center;
            flex-wrap: wrap;
            gap: 6px;
          }
          .eqp-inv {
            padding: 1px 6px;
            border: 1px solid var(--eq-border);
            border-radius: 5px;
            background: var(--eq-bg-suave);
            color: var(--eq-muted);
            font-size: 10.5px;
            font-weight: 600;
            white-space: nowrap;
          }
          .eqp-inv[data-tono="ok"] {
            background: var(--eq-ok-bg);
            border-color: var(--eq-ok-border);
            color: var(--eq-ok-text);
          }
          .eqp-inv[data-tono="envio"] {
            background: var(--eq-warn-bg);
            border-color: var(--eq-warn-border);
            color: var(--eq-warn-text);
          }
          .eqp-inv[data-tono="error"] {
            background: var(--eq-err-bg);
            border-color: var(--eq-err-border);
            color: var(--eq-err-text);
          }
          .eqp-inv-reenviar {
            padding: 0;
            border: 0;
            background: transparent;
            color: var(--eq-accent);
            font-size: 11px;
            font-weight: 700;
            cursor: pointer;
          }
          .eqp-inv-reenviar:hover:not(:disabled) { text-decoration: underline; }
          .eqp-inv-reenviar:disabled {
            opacity: 0.45;
            cursor: not-allowed;
          }

          /* ================= ACCIONES: KEBAB + MENÚ ================= */
          .eqp-td-acciones {
            width: 1%;
            white-space: nowrap;
          }
          .eqp-kebab {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            width: 32px;
            height: 32px;
            padding: 0;
            border: 1px solid transparent;
            border-radius: 8px;
            background: transparent;
            color: var(--eq-muted);
            cursor: pointer;
            transition: background 0.12s ease, color 0.12s ease,
              border-color 0.12s ease;
          }
          .eqp-kebab svg {
            width: 18px;
            height: 18px;
          }
          .eqp-kebab:hover {
            background: var(--eq-bg-hover);
            color: var(--eq-text);
          }
          .eqp-kebab-abierto,
          .eqp-kebab-abierto:hover {
            background: var(--eq-accent-soft);
            border-color: var(--eq-accent-border);
            color: var(--eq-accent);
          }
          .eqp-kebab-spinner {
            width: 14px;
            height: 14px;
            border: 2px solid var(--eq-border-fuerte);
            border-top-color: var(--eq-accent);
            border-radius: 50%;
            animation: eqp-girar 0.7s linear infinite;
          }
          @keyframes eqp-girar {
            to { transform: rotate(360deg); }
          }

          .eqp-menu {
            position: fixed;
            top: 0;
            left: 0;
            z-index: 80;
            width: 236px;
            max-width: calc(100vw - 16px);
            display: flex;
            flex-direction: column;
            gap: 1px;
            padding: 6px;
            border: 1px solid var(--eq-border);
            border-radius: 12px;
            background: var(--eq-bg);
            color: var(--eq-text);
            color-scheme: light;
            word-break: normal;
            box-shadow: 0 14px 34px rgba(15, 23, 42, 0.14),
              0 2px 6px rgba(15, 23, 42, 0.06);
            animation: eqp-menu-in 0.12s ease-out;
          }
          .eqp-menu *,
          .eqp-menu *::before,
          .eqp-menu *::after {
            box-sizing: border-box;
          }
          .eqp-menu:not([data-listo]) { visibility: hidden; }
          @keyframes eqp-menu-in {
            from { opacity: 0; transform: translateY(-3px) scale(0.98); }
            to { opacity: 1; transform: none; }
          }
          .eqp-menu-cab {
            min-width: 0;
            padding: 6px 8px 9px;
            margin-bottom: 4px;
            border-bottom: 1px solid var(--eq-border);
          }
          .eqp-menu-cab strong,
          .eqp-menu-cab small {
            display: block;
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
          }
          .eqp-menu-cab strong {
            font-size: 12.5px;
            font-weight: 700;
            color: var(--eq-accent);
          }
          .eqp-menu-cab small {
            margin-top: 1px;
            font-size: 11px;
            color: var(--eq-muted);
          }
          .eqp-menu-item {
            display: flex;
            align-items: center;
            gap: 9px;
            width: 100%;
            height: 34px;
            padding: 0 9px;
            border: 0;
            border-radius: 7px;
            background: transparent;
            color: var(--eq-text);
            font: inherit;
            font-size: 12.5px;
            font-weight: 600;
            text-align: left;
            cursor: pointer;
            transition: background 0.1s ease;
          }
          .eqp-menu-item svg {
            width: 16px;
            height: 16px;
            flex-shrink: 0;
            color: var(--eq-muted);
          }
          .eqp-menu-item:hover:not(:disabled),
          .eqp-menu-item:focus-visible {
            background: var(--eq-bg-hover);
            outline: none;
          }
          .eqp-menu-item:disabled {
            opacity: 0.45;
            cursor: not-allowed;
          }
          .eqp-menu-item[data-tono="peligro"],
          .eqp-menu-item[data-tono="peligro"] svg {
            color: var(--eq-err-text);
          }
          .eqp-menu-item[data-tono="peligro"]:hover:not(:disabled),
          .eqp-menu-item[data-tono="peligro"]:focus-visible {
            background: var(--eq-err-bg);
          }
          .eqp-menu-item[data-tono="exito"],
          .eqp-menu-item[data-tono="exito"] svg {
            color: var(--eq-ok-text);
          }
          .eqp-menu-item[data-tono="exito"]:hover:not(:disabled),
          .eqp-menu-item[data-tono="exito"]:focus-visible {
            background: var(--eq-ok-bg);
          }
          .eqp-menu-sep {
            height: 1px;
            margin: 4px 2px;
            background: var(--eq-border);
          }

          /* ================= MODALES ================= */
          .eqp-modal-fondo {
            position: fixed;
            inset: 0;
            z-index: 90;
            background: rgb(7 8 13 / 62%);
            backdrop-filter: blur(4px);
            display: flex;
            align-items: center;
            justify-content: center;
            padding: 16px;
            animation: eqp-fondo-in 0.16s ease-out;
          }
          .eqp-modal {
            width: 100%;
            max-width: 520px;
            max-height: min(calc(100dvh - 32px), 680px);
            background: var(--eq-modal-bg);
            border: 1px solid var(--eq-border);
            border-radius: 16px;
            box-shadow: 0 24px 56px rgb(0 0 0 / 32%);
            display: flex;
            flex-direction: column;
            overflow: hidden;
            color: var(--eq-text);
            animation: eqp-modal-in 0.18s ease-out;
          }
          .eqp-modal *,
          .eqp-modal *::before,
          .eqp-modal *::after {
            box-sizing: border-box;
          }
          .eqp-modal-corto { max-width: 430px; }

          @keyframes eqp-fondo-in {
            from { opacity: 0; }
            to { opacity: 1; }
          }
          @keyframes eqp-modal-in {
            from { opacity: 0; transform: translateY(6px) scale(0.985); }
            to { opacity: 1; transform: none; }
          }

          .eqp-modal-cab {
            display: flex;
            align-items: center;
            justify-content: space-between;
            gap: 12px;
            padding: 16px 20px 14px;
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
            width: 36px;
            height: 36px;
            border-radius: 10px;
            background: var(--eq-accent-soft);
            border: 1px solid var(--eq-accent-border);
            color: var(--eq-accent);
            display: inline-flex;
            align-items: center;
            justify-content: center;
            flex-shrink: 0;
          }
          .eqp-modal-icono svg {
            width: 18px;
            height: 18px;
          }
          .eqp-modal-titulos { min-width: 0; }
          .eqp-modal-cab h3 {
            margin: 0;
            font-size: 15.5px;
            font-weight: 800;
            letter-spacing: -0.01em;
            color: var(--eq-accent);
            white-space: nowrap;
            overflow: hidden;
            text-overflow: ellipsis;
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
            transition: color 0.15s ease, border-color 0.15s ease,
              background 0.15s ease;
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
            padding: 18px 20px;
            overflow-y: auto;
            overscroll-behavior: contain;
            flex: 1;
            min-height: 0;
            display: flex;
            flex-direction: column;
            gap: 14px;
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
            color: var(--eq-err-text);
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
            border: 1px solid var(--eq-border-fuerte);
            border-radius: 10px;
            background: var(--eq-input-bg);
            color: var(--eq-text);
            font-size: 13px;
            outline: none;
            transition: border-color 0.15s ease, box-shadow 0.15s ease;
          }
          .eqp-input-box input::placeholder {
            color: var(--eq-muted);
            opacity: 0.75;
          }
          .eqp-input-box input:focus,
          .eqp-input-box select:focus {
            border-color: var(--eq-accent);
            box-shadow: 0 0 0 3px var(--eq-accent-soft);
          }

          .eqp-con-ico input,
          .eqp-select-box select {
            padding-left: 34px;
          }
          .eqp-select-box select {
            appearance: none;
            padding-right: 34px;
            cursor: pointer;
            text-overflow: ellipsis;
          }
          .eqp-con-accion input { padding-right: 38px; }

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
          .eqp-ojo-btn svg { width: 16px; height: 16px; }
          .eqp-ojo-btn:hover {
            color: var(--eq-text);
            background: var(--eq-bg-hover);
          }

          .eqp-bloque {
            display: flex;
            flex-direction: column;
            gap: 12px;
            padding: 14px;
            border: 1px solid var(--eq-border);
            border-radius: 12px;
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
            padding: 3px 6px;
            border-radius: 6px;
          }
          .eqp-link-btn svg { width: 13px; height: 13px; }
          .eqp-link-btn:hover { background: var(--eq-accent-soft); }

          /* Tarjeta de invitación por correo con switch */
          .eqp-invitar-card {
            display: flex;
            align-items: center;
            gap: 12px;
            padding: 11px 12px;
            border-radius: 11px;
            border: 1px solid var(--eq-border);
            background: var(--eq-input-bg);
            cursor: pointer;
            transition: border-color 0.15s ease, background 0.15s ease;
          }
          .eqp-invitar-card:hover { border-color: var(--eq-accent-border); }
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
          .eqp-invitar-ico svg { width: 16px; height: 16px; }
          .eqp-invitar-txt { flex: 1; min-width: 0; }
          .eqp-invitar-txt strong {
            display: block;
            font-size: 12.5px;
            font-weight: 700;
          }
          .eqp-invitar-txt small {
            display: block;
            margin-top: 2px;
            font-size: 11px;
            line-height: 1.4;
            color: var(--eq-muted);
          }

          .eqp-switch {
            position: relative;
            width: 40px;
            height: 22px;
            border-radius: 999px;
            border: 1px solid var(--eq-border-fuerte);
            background: var(--eq-bg-hover);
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
            background: #ffffff;
            box-shadow: 0 1px 2px rgba(15, 23, 42, 0.25);
            transition: transform 0.18s ease;
          }
          .eqp-switch-on {
            background: var(--eq-accent);
            border-color: var(--eq-accent);
          }
          .eqp-switch-on .eqp-switch-bola { transform: translateX(18px); }

          .eqp-modal-pie {
            display: flex;
            justify-content: flex-end;
            align-items: center;
            gap: 10px;
            padding: 14px 20px;
            border-top: 1px solid var(--eq-border);
            background: var(--eq-modal-bg);
            flex-shrink: 0;
          }
          .eqp-modal-pie .eqp-btn-primario,
          .eqp-modal-pie .eqp-btn-secundario {
            height: 38px;
            padding: 0 16px;
          }

          /* ================= TABLA → TARJETAS (contenedor angosto) ================= */
          @container eqp-personal (max-width: 720px) {
            .eqp-personal-controles {
              width: 100%;
              justify-content: stretch;
            }
            .eqp-buscador-wrap {
              flex: 1 1 100%;
              width: auto;
            }
            .eqp-btn-bd,
            .eqp-btn-designar {
              flex: 1 1 0;
            }

            .eqp-tabla-scroll {
              height: auto;
              max-height: min(68dvh, 640px);
              overflow-x: hidden;
              padding-top: 8px;
            }
            .eqp-tabla { min-width: 0; }
            .eqp-tabla thead {
              position: absolute;
              width: 1px;
              height: 1px;
              overflow: hidden;
              clip-path: inset(50%);
            }
            .eqp-tabla tbody { display: flex; flex-direction: column; gap: 8px; }
            .eqp-tabla tbody tr {
              display: grid;
              grid-template-columns: minmax(0, 1fr) auto auto;
              grid-template-areas:
                "rol estado acciones"
                "persona persona persona"
                "usuario usuario usuario";
              gap: 8px 10px;
              padding: 12px;
              border: 1px solid var(--eq-border);
              border-radius: 12px;
              background: var(--eq-bg);
            }
            .eqp-tabla tbody tr:hover { background: var(--eq-bg); }
            .eqp-tabla tbody td {
              display: block;
              height: auto;
              padding: 0;
              border: 0;
              min-width: 0;
            }
            .eqp-td-rol { grid-area: rol; align-self: center; }
            .eqp-td-estado { grid-area: estado; }
            .eqp-td-persona { grid-area: persona; }
            .eqp-td-usuario { grid-area: usuario; }
            .eqp-td-acciones {
              grid-area: acciones;
              align-self: start;
              width: auto;
              margin: -4px -4px 0 0;
            }
            .eqp-rol-celda { white-space: normal; }
            .eqp-estado-celda { align-items: flex-end; }
            .eqp-invitacion-fila { justify-content: flex-end; }
            .eqp-estado {
              height: auto;
              min-height: 220px;
            }
          }

          /* ================= RESPONSIVO DE PÁGINA ================= */
          @media (max-width: 900px) {
            .eqp-grid { grid-template-columns: minmax(0, 1fr); }
            .eqp-jerarquia { padding: 8px; }
            .eqp-panel-cab { display: none; }
            .eqp-roles-lista {
              flex-direction: row;
              gap: 6px;
              overflow-x: auto;
              overflow-y: hidden;
              padding: 0;
              scroll-snap-type: x proximity;
              scrollbar-width: none;
            }
            .eqp-roles-lista::-webkit-scrollbar { display: none; }
            .eqp-rol-item {
              width: auto;
              min-height: 36px;
              padding: 0 6px 0 12px;
              border-color: var(--eq-border);
              border-radius: 999px;
              scroll-snap-align: start;
            }
            .eqp-rol-item small { display: none; }
          }

          @media (max-width: 639px) {
            .eqp-personal { padding: 12px; }

            .eqp-modal-fondo {
              padding: 10px;
              align-items: flex-end;
            }
            .eqp-modal {
              max-width: none;
              max-height: calc(100dvh - 20px);
              border-radius: 16px;
            }
            .eqp-modal-cab { padding: 14px 16px 12px; }
            .eqp-modal-cuerpo { padding: 14px 16px; }
            .eqp-modal-pie {
              padding: 12px 16px calc(12px + env(safe-area-inset-bottom));
            }
            .eqp-modal-pie .eqp-btn-primario,
            .eqp-modal-pie .eqp-btn-secundario {
              flex: 1 1 0;
              height: 42px;
            }
            .eqp-form-grid { grid-template-columns: minmax(0, 1fr); }
            .eqp-span-2 { grid-column: span 1; }
            .eqp-input-box input,
            .eqp-input-box select {
              height: 42px;
              font-size: 16px; /* evita el zoom automático de iOS */
            }
          }

          @media (prefers-reduced-motion: reduce) {
            .eqp-modal-fondo,
            .eqp-modal,
            .eqp-menu { animation: none; }
            .eqp-switch-bola,
            .eqp-switch { transition: none; }
          }
        `}</style>
      </section>
    </ProtectorRuta>
  );
}