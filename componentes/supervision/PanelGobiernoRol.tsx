"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { apiGallera } from "@/servicios/apiServicio";
import { RUTA_ROL_DEFECTO_GOBIERNO } from "@/servicios/navegacionModos";
import { useEvento } from "@/contexto/EventoContexto";
import { useModoAdministrador } from "@/contexto/ModoAdministradorContexto";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import {
  formatearHoraLima,
  formatearSoles,
} from "@/servicios/utilidadesTorneo";
import {
  NIVEL_JERARQUICO_ROL,
  ROLES_SUBORDINADOS_EMPRESA,
  type EstadoEvento,
  type EstadoGobiernoEmpresa,
  type RolUsuario,
  type UsuarioSistema,
} from "@/types/gallera";
import {
  IconoCandado,
  IconoEscudo,
} from "@/componentes/comunes/Iconos";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";

type PestanaGobierno = "puestos" | "blindaje" | "accesos" | "intervenciones";

type IntervencionItem =
  EstadoGobiernoEmpresa["intervencionesRecientes"][number];

interface DetalleLocalIntervencion {
  rol?: string;
  motivo?: string;
  accionEtiqueta?: string;
  tono?: "alerta" | "ok" | "acento" | "neutro";
}

const CLAVE_STORAGE_INTERVENCIONES = "gallera_gobierno_intervenciones_v1";

const ETIQUETA_ROL: Record<RolUsuario, string> = {
  PropietarioPlataforma: "Propietario de Plataforma",
  Duenio: "Dueño",
  Administrador: "Administrador",
  Tesorero: "Tesorería",
  JuezPelea: "Juez de ruedo",
  OperadorEmparejamientosPactos: "Emparejamientos y pactos",
  MesaInscripcionBalanza: "Inscripción y balanza",
  OperadorApuestas: "Apuestas",
  Taquilla: "Taquilla",
};

const ETIQUETA_ESTADO_EVENTO: Record<EstadoEvento, string> = {
  Configuracion: "Configuración",
  InscripcionAbierta: "Inscripción abierta",
  InscripcionCerrada: "Inscripción cerrada",
  EnProgreso: "En progreso",
  Finalizado: "Finalizado",
};

const MOTIVOS_BLINDAJE_ACTIVAR = [
  "Tarifas y reglas aprobadas para inicio",
  "Protección preventiva durante jornada",
  "Cierre previo a auditoría de caja",
];

const MOTIVOS_BLINDAJE_LIBERAR = [
  "Ajuste de tarifas autorizado por Dueño",
  "Cambio de fase operativa autorizado",
  "Liberación temporal para administración",
];

function normalizarTexto(texto: string): string {
  return texto
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase();
}

function extraerTerminos(consulta: string): string[] {
  const limpio = normalizarTexto(consulta.trim());
  if (!limpio) return [];
  return Array.from(new Set(limpio.split(/\s+/).filter(Boolean)));
}

function resaltarCoincidencia(
  texto: string,
  consulta: string
): React.ReactNode {
  const terminos = extraerTerminos(consulta);
  if (terminos.length === 0 || !texto) return texto;

  const caracteres = Array.from(texto.normalize("NFC"));
  const mapaOriginal: number[] = [];
  let normalizado = "";

  caracteres.forEach((car, idx) => {
    const norm = normalizarTexto(car);
    for (let i = 0; i < norm.length; i++) {
      mapaOriginal.push(idx);
    }
    normalizado += norm;
  });

  const marcado = new Array<boolean>(caracteres.length).fill(false);
  let huboCoincidencia = false;

  for (const termino of terminos) {
    let cursor = 0;
    let indice = normalizado.indexOf(termino, cursor);
    while (indice !== -1) {
      huboCoincidencia = true;
      for (let k = indice; k < indice + termino.length; k++) {
        const origIdx = mapaOriginal[k];
        if (origIdx !== undefined) marcado[origIdx] = true;
      }
      cursor = indice + 1;
      indice = normalizado.indexOf(termino, cursor);
    }
  }

  if (!huboCoincidencia) return texto;

  const partes: React.ReactNode[] = [];
  let i = 0;
  while (i < caracteres.length) {
    const activo = marcado[i];
    let j = i + 1;
    while (j < caracteres.length && marcado[j] === activo) {
      j++;
    }
    const fragmento = caracteres.slice(i, j).join("");
    partes.push(
      activo ? (
        <mark key={`${i}-${j}`} className="pgob-coincidencia">
          {fragmento}
        </mark>
      ) : (
        <React.Fragment key={`${i}-${j}`}>{fragmento}</React.Fragment>
      )
    );
    i = j;
  }

  return partes;
}

function leerCadena(
  objeto: Record<string, unknown>,
  claves: readonly string[]
): string | null {
  for (const clave of claves) {
    const valor = objeto[clave];
    if (typeof valor === "string" && valor.trim()) {
      return valor.trim();
    }
  }
  return null;
}

function detectarRolSubordinadoEnTexto(texto: string): string | null {
  const norm = normalizarTexto(texto);
  for (const rolSub of ROLES_SUBORDINADOS_EMPRESA) {
    const etiqueta = ETIQUETA_ROL[rolSub];
    if (
      norm.includes(normalizarTexto(rolSub)) ||
      norm.includes(normalizarTexto(etiqueta))
    ) {
      return etiqueta;
    }
  }
  return null;
}

function formatearAccionIntervencion(
  accion: string,
  ruta: string
): { etiqueta: string; tono: "alerta" | "ok" | "acento" | "neutro" } {
  const norm = normalizarTexto(`${accion} ${ruta}`);
  if (norm.includes("reanudar") || norm.includes("descongelar")) {
    return { etiqueta: "Reanudar puesto", tono: "ok" };
  }
  if (norm.includes("congelar")) {
    return { etiqueta: "Congelar puesto", tono: "alerta" };
  }
  if (norm.includes("liberar") || norm.includes("desblindar")) {
    return { etiqueta: "Levantar blindaje", tono: "ok" };
  }
  if (norm.includes("blindar")) {
    return { etiqueta: "Blindar evento", tono: "acento" };
  }
  if (norm.includes("revocar")) {
    return { etiqueta: "Revocar acceso", tono: "alerta" };
  }
  if (norm.includes("reactivar")) {
    return { etiqueta: "Reactivar acceso", tono: "ok" };
  }
  if (norm.includes("usuario") || norm.includes("acceso")) {
    return { etiqueta: "Control de acceso", tono: "acento" };
  }
  const limpia = accion.replace(/([a-z])([A-Z])/g, "$1 $2").trim();
  return { etiqueta: limpia || "Intervención", tono: "neutro" };
}

function resolverDatosIntervencion(
  item: IntervencionItem,
  cacheLocal: Record<number, DetalleLocalIntervencion>,
  nombreEvento?: string | null
) {
  const crudo = item as unknown as Record<string, unknown>;
  const local = cacheLocal[item.id];

  const accionBase = formatearAccionIntervencion(item.accion, item.ruta);
  const accionEtiqueta = local?.accionEtiqueta ?? accionBase.etiqueta;
  const tono = local?.tono ?? accionBase.tono;

  const rolDestinoCrudo = leerCadena(crudo, [
    "rolObjetivo",
    "rolAfectado",
    "rolPuesto",
    "rolCongelado",
    "puestoObjetivo",
    "puestoAfectado",
    "puesto",
    "objetivo",
  ]);

  const motivoCrudo = leerCadena(crudo, [
    "motivo",
    "motivoIntervencion",
    "justificacion",
    "razon",
    "detalle",
    "descripcion",
    "observacion",
  ]);

  const textoExtra = [
    rolDestinoCrudo ?? "",
    motivoCrudo ?? "",
    leerCadena(crudo, ["datos", "payload", "metadata"]) ?? "",
    item.accion,
    item.ruta,
  ].join(" ");

  const esBlindaje = normalizarTexto(`${item.accion} ${item.ruta}`).includes(
    "blind"
  );

  const rolEtiquetado =
    (rolDestinoCrudo &&
      normalizarTexto(rolDestinoCrudo) !== "duenio" &&
      normalizarTexto(rolDestinoCrudo) !== "dueno" &&
      (ETIQUETA_ROL[rolDestinoCrudo as RolUsuario] ??
        detectarRolSubordinadoEnTexto(rolDestinoCrudo) ??
        rolDestinoCrudo)) ||
    (local?.rol && normalizarTexto(local.rol) !== "dueno" ? local.rol : null) ||
    detectarRolSubordinadoEnTexto(textoExtra) ||
    (esBlindaje ? nombreEvento || "Evento activo" : "Sin dato en registro");

  const motivoFinal =
    motivoCrudo || local?.motivo || "Sin motivo devuelto por el servidor";

  return {
    accionEtiqueta,
    tono,
    rolObjetivo: rolEtiquetado,
    motivo: motivoFinal,
  };
}

interface PanelGobiernoRolPropiedades {
  rol?: RolUsuario;
}

export function PanelGobiernoRol({ rol }: PanelGobiernoRolPropiedades) {
  const { eventoActual, recargarEventos } = useEvento();
  const { cambiarModoAdministrador } = useModoAdministrador();

  const [pestana, setPestana] = useState<PestanaGobierno>("puestos");
  const [estado, setEstado] = useState<EstadoGobiernoEmpresa | null>(null);
  const [cargando, setCargando] = useState(true);
  const [procesando, setProcesando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);

  const [motivoBlindaje, setMotivoBlindaje] = useState("");
  const [busqueda, setBusqueda] = useState("");
  const [detallesLocales, setDetallesLocales] = useState<
    Record<number, DetalleLocalIntervencion>
  >({});

  const inputBusquedaRef = useRef<HTMLInputElement | null>(null);

  const eventoId = eventoActual?.id ?? null;
  const permiteBlindaje = !rol || rol === "Administrador";
  const pestanaActiva: PestanaGobierno =
    !permiteBlindaje && pestana === "blindaje" ? "puestos" : pestana;

  const mostrarBuscador = pestanaActiva !== "blindaje";

  useEffect(() => {
    let cancelado = false;
    void Promise.resolve().then(() => {
      if (cancelado) return;
      try {
        const guardado = window.localStorage.getItem(
          CLAVE_STORAGE_INTERVENCIONES
        );
        if (guardado) {
          const parsed = JSON.parse(guardado) as Record<
            number,
            DetalleLocalIntervencion
          >;
          if (parsed && typeof parsed === "object") {
            setDetallesLocales(parsed);
          }
        }
      } catch {
        // Ignora si el navegador restringe almacenamiento local
      }
    });
    return () => {
      cancelado = true;
    };
  }, []);

  const guardarDetalleLocal = useCallback(
    (idIntervencion: number, detalle: DetalleLocalIntervencion) => {
      setDetallesLocales((prev) => {
        const actualizado = { ...prev, [idIntervencion]: detalle };
        try {
          window.localStorage.setItem(
            CLAVE_STORAGE_INTERVENCIONES,
            JSON.stringify(actualizado)
          );
        } catch {
          // Sin impacto funcional
        }
        return actualizado;
      });
    },
    []
  );

  const cargarEstado = useCallback(async () => {
    try {
      const datos = await apiGallera.obtenerEstadoGobierno(eventoId);
      setEstado(datos);
      setError(null);
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo consultar el panel de Modo Gobierno."
      );
    } finally {
      setCargando(false);
    }
  }, [eventoId]);

  useEffect(() => {
    let cancelado = false;
    void Promise.resolve().then(() => {
      if (!cancelado) {
        void cargarEstado();
      }
    });
    return () => {
      cancelado = true;
    };
  }, [cargarEstado]);

  useEffect(() => {
    if (!aviso) return;
    const temporizador = window.setTimeout(() => setAviso(null), 5500);
    return () => window.clearTimeout(temporizador);
  }, [aviso]);

  useEffect(() => {
    if (!mostrarBuscador) return;
    const alPresionarTecla = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        inputBusquedaRef.current?.focus();
      }
    };
    document.addEventListener("keydown", alPresionarTecla);
    return () => document.removeEventListener("keydown", alPresionarTecla);
  }, [mostrarBuscador]);

  const alternarCongelamiento = async (
    rolObjetivo: RolUsuario,
    congelar: boolean
  ) => {
    const motivoAutomatico = congelar
      ? `Congelamiento operativo de ${ETIQUETA_ROL[rolObjetivo]} ejecutado por el Dueño.`
      : `Reanudación operativa de ${ETIQUETA_ROL[rolObjetivo]} autorizada por el Dueño.`;

    const idsPrevios = new Set(
      (estado?.intervencionesRecientes ?? []).map((i) => i.id)
    );

    setError(null);
    setAviso(null);
    setProcesando(true);
    try {
      const actualizado = await apiGallera.congelarPuestoGobierno(
        {
          rol: rolObjetivo,
          congelado: congelar,
          motivo: motivoAutomatico,
        },
        eventoId
      );
      setEstado(actualizado);

      const nuevaIntervencion =
        (actualizado.intervencionesRecientes ?? []).find(
          (i) => !idsPrevios.has(i.id)
        ) ?? actualizado.intervencionesRecientes?.[0];

      if (nuevaIntervencion) {
        guardarDetalleLocal(nuevaIntervencion.id, {
          rol: ETIQUETA_ROL[rolObjetivo],
          motivo: motivoAutomatico,
          accionEtiqueta: congelar ? "Congelar puesto" : "Reanudar puesto",
          tono: congelar ? "alerta" : "ok",
        });
      }

      setAviso(
        congelar
          ? `Puesto ${ETIQUETA_ROL[rolObjetivo]} congelado.`
          : `Puesto ${ETIQUETA_ROL[rolObjetivo]} reanudado.`
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar el estado del puesto."
      );
    } finally {
      setProcesando(false);
    }
  };

  const alternarBlindajeEvento = async (blindar: boolean) => {
    if (!estado?.eventoId) return;

    const textoUsuario = motivoBlindaje.trim();
    const motivoFinal =
      textoUsuario.length >= 5
        ? textoUsuario
        : blindar
          ? `Blindaje de ${estado.nombreEvento || "evento activo"} activado por el Dueño.`
          : `Blindaje de ${estado.nombreEvento || "evento activo"} levantado por el Dueño.`;

    const idsPrevios = new Set(
      (estado.intervencionesRecientes ?? []).map((i) => i.id)
    );

    setError(null);
    setAviso(null);
    setProcesando(true);
    try {
      const actualizado = await apiGallera.blindarEventoGobierno(
        estado.eventoId,
        {
          blindado: blindar,
          motivo: motivoFinal,
        }
      );
      setEstado(actualizado);

      const nuevaIntervencion =
        (actualizado.intervencionesRecientes ?? []).find(
          (i) => !idsPrevios.has(i.id)
        ) ?? actualizado.intervencionesRecientes?.[0];

      if (nuevaIntervencion) {
        guardarDetalleLocal(nuevaIntervencion.id, {
          rol:
            actualizado.nombreEvento || estado.nombreEvento || "Evento activo",
          motivo: motivoFinal,
          accionEtiqueta: blindar ? "Blindar evento" : "Levantar blindaje",
          tono: blindar ? "acento" : "ok",
        });
      }

      setMotivoBlindaje("");
      await recargarEventos();
      setAviso(
        blindar
          ? "Evento blindado: el Administrador ya no puede editarlo."
          : "Blindaje levantado: edición habilitada nuevamente."
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar el blindaje del evento."
      );
    } finally {
      setProcesando(false);
    }
  };

  const alternarAccesoOperador = async (usuario: UsuarioSistema) => {
    const activar = !usuario.activo;
    const idsPrevios = new Set(
      (estado?.intervencionesRecientes ?? []).map((i) => i.id)
    );

    setError(null);
    setAviso(null);
    setProcesando(true);
    try {
      await apiGallera.cambiarEstadoUsuario(usuario.id, activar);
      const datosActualizados =
        await apiGallera.obtenerEstadoGobierno(eventoId);
      setEstado(datosActualizados);

      const nuevaIntervencion = (
        datosActualizados.intervencionesRecientes ?? []
      ).find((i) => !idsPrevios.has(i.id));

      if (nuevaIntervencion) {
        guardarDetalleLocal(nuevaIntervencion.id, {
          rol: ETIQUETA_ROL[usuario.rol],
          motivo: activar
            ? `Reactivación de acceso para @${usuario.nombreUsuario}.`
            : `Revocación inmediata de acceso para @${usuario.nombreUsuario}.`,
          accionEtiqueta: activar ? "Reactivar acceso" : "Revocar acceso",
          tono: activar ? "ok" : "alerta",
        });
      }

      setAviso(
        activar
          ? `Acceso reactivado para @${usuario.nombreUsuario}.`
          : `Acceso revocado para @${usuario.nombreUsuario}.`
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error
          ? err.message
          : "No se pudo actualizar el acceso del trabajador."
      );
    } finally {
      setProcesando(false);
    }
  };

  const puestosMostrar = useMemo<readonly RolUsuario[]>(
    () => (rol ? [rol] : ROLES_SUBORDINADOS_EMPRESA),
    [rol]
  );

  const puestosCongeladosSet = useMemo(
    () => new Set(estado?.puestosCongelados ?? []),
    [estado?.puestosCongelados]
  );

  const personalVisible = useMemo(
    () =>
      (estado?.personalSubordinado ?? []).filter((u) =>
        rol ? u.rol === rol : true
      ),
    [estado?.personalSubordinado, rol]
  );

  const intervenciones = useMemo(
    () => estado?.intervencionesRecientes ?? [],
    [estado?.intervencionesRecientes]
  );

  const intervencionesEnriquecidas = useMemo(
    () =>
      intervenciones.map((item) => ({
        item,
        ...resolverDatosIntervencion(
          item,
          detallesLocales,
          estado?.nombreEvento
        ),
      })),
    [intervenciones, detallesLocales, estado?.nombreEvento]
  );

  const ultimaIntervencionBlindaje = useMemo(
    () =>
      intervencionesEnriquecidas.find(({ item, accionEtiqueta }) =>
        normalizarTexto(
          `${item.accion} ${item.ruta} ${accionEtiqueta}`
        ).includes("blind")
      ) ?? null,
    [intervencionesEnriquecidas]
  );

  const conteoPersonalPorRol = useMemo(() => {
    const mapa = new Map<RolUsuario, { activos: number; total: number }>();
    for (const u of estado?.personalSubordinado ?? []) {
      const actual = mapa.get(u.rol) ?? { activos: 0, total: 0 };
      actual.total += 1;
      if (u.activo) actual.activos += 1;
      mapa.set(u.rol, actual);
    }
    return mapa;
  }, [estado?.personalSubordinado]);

  const consultaLimpia = busqueda.trim();
  const terminosBusqueda = useMemo(
    () => extraerTerminos(consultaLimpia),
    [consultaLimpia]
  );

  const puestosFiltrados = useMemo(() => {
    if (terminosBusqueda.length === 0) return puestosMostrar;
    return puestosMostrar.filter((rolItem) => {
      const congelado = puestosCongeladosSet.has(rolItem);
      const stats = conteoPersonalPorRol.get(rolItem) ?? {
        activos: 0,
        total: 0,
      };
      const personalTexto =
        stats.total > 0
          ? `${stats.activos}/${stats.total} activo(s)`
          : "Sin personal";
      const texto = normalizarTexto(
        [
          `Nivel ${NIVEL_JERARQUICO_ROL[rolItem]}`,
          ETIQUETA_ROL[rolItem],
          rolItem,
          personalTexto,
          congelado ? "Congelado" : "Operativo",
        ].join(" ")
      );
      return terminosBusqueda.every((t) => texto.includes(t));
    });
  }, [
    puestosMostrar,
    terminosBusqueda,
    puestosCongeladosSet,
    conteoPersonalPorRol,
  ]);

  const personalFiltrado = useMemo(() => {
    if (terminosBusqueda.length === 0) return personalVisible;
    return personalVisible.filter((u) => {
      const texto = normalizarTexto(
        [
          ETIQUETA_ROL[u.rol],
          u.rol,
          u.nombreCompleto,
          `@${u.nombreUsuario}`,
          u.activo ? "Activo" : "Revocado",
        ].join(" ")
      );
      return terminosBusqueda.every((t) => texto.includes(t));
    });
  }, [personalVisible, terminosBusqueda]);

  const intervencionesFiltradas = useMemo(() => {
    if (terminosBusqueda.length === 0) return intervencionesEnriquecidas;
    return intervencionesEnriquecidas.filter(
      ({ item, accionEtiqueta, rolObjetivo, motivo }) => {
        const texto = normalizarTexto(
          [
            formatearHoraLima(item.fechaRegistro),
            `@${item.nombreUsuario}`,
            accionEtiqueta,
            item.accion,
            rolObjetivo,
            motivo,
          ].join(" ")
        );
        return terminosBusqueda.every((t) => texto.includes(t));
      }
    );
  }, [intervencionesEnriquecidas, terminosBusqueda]);

  const cantidadCongelados = puestosMostrar.filter((r) =>
    puestosCongeladosSet.has(r)
  ).length;
  const personalActivoCount = personalVisible.filter((u) => u.activo).length;
  const personalRevocadoCount = personalVisible.length - personalActivoCount;
  const eventoBlindado = Boolean(estado?.eventoBlindadoPorDuenio);
  const motivosRapidosBlindaje = eventoBlindado
    ? MOTIVOS_BLINDAJE_LIBERAR
    : MOTIVOS_BLINDAJE_ACTIVAR;

  // Resumen real en vivo de lo que protege el blindaje en el evento activo
  const elementosProtegidos = useMemo(() => {
    if (!eventoActual) {
      return [
        {
          titulo: "Tarifas de taquilla",
          valor: "Bloquea cambios en precios de entradas y zonas",
        },
        {
          titulo: "Fase operativa",
          valor: "Impide cambios de etapa sin autorización del Dueño",
        },
        {
          titulo: "Reglamento de combate",
          valor: "Protege puntuación, tiempo límite y tolerancia",
        },
        {
          titulo: "Inscripción y pozo",
          valor: "Resguarda tarifa por gallo y porcentajes del torneo",
        },
      ];
    }

    const zonasExtra = [
      eventoActual.precioEntradaEstandarSoles > 0
        ? `Est. ${formatearSoles(eventoActual.precioEntradaEstandarSoles)}`
        : null,
      eventoActual.precioEntradaBalconSoles > 0
        ? `Bal. ${formatearSoles(eventoActual.precioEntradaBalconSoles)}`
        : null,
    ].filter(Boolean);

    const textoTaquilla = [
      `Adulto ${formatearSoles(eventoActual.precioEntradaTaquillaSoles)}`,
      `Niño ${formatearSoles(eventoActual.precioEntradaNinoSoles)}`,
      ...zonasExtra,
    ].join(" · ");

    const minutos = Math.round((eventoActual.tiempoLimiteSegundos ?? 0) / 60);

    return [
      {
        titulo: "Tarifas de taquilla",
        valor: textoTaquilla,
      },
      {
        titulo: "Fase operativa actual",
        valor:
          ETIQUETA_ESTADO_EVENTO[eventoActual.estado] ?? eventoActual.estado,
      },
      {
        titulo: "Reglamento de combate",
        valor: `${eventoActual.puntosVictoria}/${eventoActual.puntosEmpate}/${eventoActual.puntosDerrota} pts · ${minutos} min · ±${eventoActual.toleranciaPesoGramos} g`,
      },
      {
        titulo: "Inscripción y pozo",
        valor: `${formatearSoles(eventoActual.tarifaInscripcionSoles)} · Pozo ${eventoActual.porcentajePozoPremios}% · Comis. ${eventoActual.porcentajeComisionApuesta}%`,
      },
    ];
  }, [eventoActual]);

  const cambiarPestana = (nueva: PestanaGobierno) => {
    setPestana(nueva);
    setBusqueda("");
  };

  useSincronizarMensajeCabecera(
    `panel-gobierno-${rol ?? "general"}`,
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
            alCerrar: () => setAviso(null),
          }
        : null
  );

  const totalCoincidencias =
    pestanaActiva === "puestos"
      ? puestosFiltrados.length
      : pestanaActiva === "accesos"
        ? personalFiltrado.length
        : intervencionesFiltradas.length;

  const placeholderBuscador =
    pestanaActiva === "puestos"
      ? "Buscar puesto, nivel o estado..."
      : pestanaActiva === "accesos"
        ? "Buscar trabajador, @usuario o puesto..."
        : "Buscar @usuario, rol, acción o motivo...";

  return (
    <section
      className="pgob-shell"
      aria-label="Modo Gobierno exclusivo del Dueño"
    >
      {/* FRANJA KPI COMPACTA */}
      <section className="pgob-kpi-strip" aria-label="Resumen de gobierno">
        <article>
          <span>{rol ? "Estado del puesto" : "Puestos congelados"}</span>
          <strong>
            {rol
              ? puestosCongeladosSet.has(rol)
                ? "Congelado"
                : "Operativo"
              : `${cantidadCongelados} / ${puestosMostrar.length}`}
          </strong>
          <small>
            {rol
              ? `Nivel ${NIVEL_JERARQUICO_ROL[rol]} · ${ETIQUETA_ROL[rol]}`
              : `${puestosMostrar.length - cantidadCongelados} operativo(s) en línea`}
          </small>
        </article>

        <article>
          <div className="pgob-kpi-cab">
            <span>Blindaje del evento</span>
            {!permiteBlindaje && (
              <Link
                href={RUTA_ROL_DEFECTO_GOBIERNO}
                className="pgob-kpi-enlace"
                title="Gestionar blindaje del evento desde el puesto Administrador"
              >
                Gestionar →
              </Link>
            )}
          </div>
          <strong>
            {!estado?.eventoId
              ? "Sin evento"
              : eventoBlindado
                ? "Blindado"
                : "Sin blindaje"}
          </strong>
          <small>
            {estado?.nombreEvento || "Crea un evento para activar blindaje"}
          </small>
        </article>

        <article>
          <span>{rol ? "Personal del puesto" : "Accesos del equipo"}</span>
          <strong>
            {personalActivoCount} / {personalVisible.length}
          </strong>
          <small>
            {personalRevocadoCount > 0
              ? `${personalRevocadoCount} acceso(s) revocado(s)`
              : "Todos con acceso habilitado"}
          </small>
        </article>

        <article>
          <span>Intervenciones</span>
          <strong>{intervenciones.length}</strong>
          <small>
            {intervenciones[0]
              ? `Última a las ${formatearHoraLima(
                  intervenciones[0].fechaRegistro
                )}`
              : "Modo Gobierno · Nivel 0"}
          </small>
        </article>
      </section>

      {/* PANEL PRINCIPAL SIN SCROLL EXTERNO */}
      <section className="pgob-workspace">
        {/* BARRA SUPERIOR: PESTAÑAS + MENSAJE CONDICIONAL + BUSCADOR */}
        <header className="pgob-topbar">
          <nav
            className="pgob-tabs"
            role="tablist"
            aria-label="Secciones de modo gobierno"
          >
            <button
              type="button"
              role="tab"
              aria-selected={pestanaActiva === "puestos"}
              className={`pgob-tab ${
                pestanaActiva === "puestos" ? "is-active" : ""
              }`}
              onClick={() => cambiarPestana("puestos")}
            >
              <IconoCandado className="pgob-svg" />
              <span>{rol ? ETIQUETA_ROL[rol] : "Puestos"}</span>
              {cantidadCongelados > 0 && (
                <span className="pgob-tab-badge is-alert">
                  {cantidadCongelados}
                </span>
              )}
            </button>

            {permiteBlindaje && (
              <button
                type="button"
                role="tab"
                aria-selected={pestanaActiva === "blindaje"}
                className={`pgob-tab ${
                  pestanaActiva === "blindaje" ? "is-active" : ""
                }`}
                onClick={() => cambiarPestana("blindaje")}
              >
                <IconoEscudo className="pgob-svg" />
                <span>Blindaje</span>
                {eventoBlindado && (
                  <span className="pgob-tab-badge is-alert">Activo</span>
                )}
              </button>
            )}

            <button
              type="button"
              role="tab"
              aria-selected={pestanaActiva === "accesos"}
              className={`pgob-tab ${
                pestanaActiva === "accesos" ? "is-active" : ""
              }`}
              onClick={() => cambiarPestana("accesos")}
            >
              <span>Accesos</span>
              <span className="pgob-tab-badge">{personalVisible.length}</span>
            </button>

            <button
              type="button"
              role="tab"
              aria-selected={pestanaActiva === "intervenciones"}
              className={`pgob-tab ${
                pestanaActiva === "intervenciones" ? "is-active" : ""
              }`}
              onClick={() => cambiarPestana("intervenciones")}
            >
              <span>Intervenciones</span>
              <span className="pgob-tab-badge">{intervenciones.length}</span>
            </button>
          </nav>

          {/* ZONA DERECHA: BUSCADOR */}
          <div className="pgob-topbar-right">
            {mostrarBuscador && (
              <div className="pgob-search-wrap">
                <svg
                  className="pgob-search-icon"
                  viewBox="0 0 20 20"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.8"
                  aria-hidden="true"
                >
                  <circle cx="9" cy="9" r="6" />
                  <path d="M13.5 13.5L17.5 17.5" strokeLinecap="round" />
                </svg>
                <input
                  ref={inputBusquedaRef}
                  type="search"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  onKeyDown={(e) => {
                    if (e.key === "Escape" && busqueda) setBusqueda("");
                  }}
                  placeholder={placeholderBuscador}
                  aria-label="Buscar coincidencias en la tabla"
                  className="pgob-search-input"
                />
                {consultaLimpia ? (
                  <div className="pgob-search-meta">
                    <span>
                      {totalCoincidencias}{" "}
                      {totalCoincidencias === 1
                        ? "coincidencia"
                        : "coincidencias"}
                    </span>
                    <button
                      type="button"
                      aria-label="Limpiar búsqueda"
                      onClick={() => {
                        setBusqueda("");
                        inputBusquedaRef.current?.focus();
                      }}
                    >
                      ×
                    </button>
                  </div>
                ) : (
                  <kbd className="pgob-search-kbd" aria-hidden="true">
                    Ctrl K
                  </kbd>
                )}
              </div>
            )}
          </div>
        </header>

        {/* CONTENIDO DE LA PESTAÑA ACTIVA */}
        {cargando ? (
          <div className="p-4">
            <EsqueletoCarga
              variante="tablero"
              mensaje="Cargando controles de gobierno..."
            />
          </div>
        ) : (
          <div className="pgob-body">
            {/* PESTAÑA 1: PUESTOS */}
            {pestanaActiva === "puestos" && (
              <div className="pgob-pane" role="tabpanel">
                {puestosFiltrados.length === 0 ? (
                  <div className="pgob-vacio">
                    <div className="pgob-vacio-col">
                      <span>
                        No se encontraron puestos para &quot;{consultaLimpia}
                        &quot;.
                      </span>
                      <button
                        type="button"
                        className="pgob-btn-limpiar"
                        onClick={() => setBusqueda("")}
                      >
                        Limpiar búsqueda
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="pgob-tabla-wrap">
                    <table className="pgob-tabla">
                      <thead>
                        <tr>
                          <th>Nivel</th>
                          <th>Puesto operativo</th>
                          <th>Personal</th>
                          <th>Estado</th>
                          <th className="pgob-der">Acción</th>
                        </tr>
                      </thead>
                      <tbody>
                        {puestosFiltrados.map((rolItem) => {
                          const congelado = puestosCongeladosSet.has(rolItem);
                          const stats = conteoPersonalPorRol.get(rolItem) ?? {
                            activos: 0,
                            total: 0,
                          };
                          const nivelTexto = `Nivel ${NIVEL_JERARQUICO_ROL[rolItem]}`;
                          const personalTexto =
                            stats.total > 0
                              ? `${stats.activos}/${stats.total} activo(s)`
                              : "Sin personal";
                          const estadoTexto = congelado
                            ? "Congelado"
                            : "Operativo";

                          return (
                            <tr
                              key={rolItem}
                              className={congelado ? "is-frozen-row" : ""}
                            >
                              <td className="pgob-suave pgob-tabular">
                                {resaltarCoincidencia(
                                  nivelTexto,
                                  consultaLimpia
                                )}
                              </td>
                              <td>
                                <strong>
                                  {resaltarCoincidencia(
                                    ETIQUETA_ROL[rolItem],
                                    consultaLimpia
                                  )}
                                </strong>
                              </td>
                              <td className="pgob-suave pgob-tabular">
                                {resaltarCoincidencia(
                                  personalTexto,
                                  consultaLimpia
                                )}
                              </td>
                              <td>
                                <span
                                  className={`pgob-pill ${
                                    congelado
                                      ? "pgob-pill-alerta"
                                      : "pgob-pill-ok"
                                  }`}
                                >
                                  {resaltarCoincidencia(
                                    estadoTexto,
                                    consultaLimpia
                                  )}
                                </span>
                              </td>
                              <td className="pgob-der">
                                <button
                                  type="button"
                                  disabled={procesando}
                                  className={
                                    congelado
                                      ? "pgob-btn-reanudar"
                                      : "pgob-btn-congelar"
                                  }
                                  onClick={() =>
                                    void alternarCongelamiento(
                                      rolItem,
                                      !congelado
                                    )
                                  }
                                >
                                  <IconoCandado className="pgob-svg" />
                                  <span>
                                    {congelado ? "Reanudar" : "Congelar puesto"}
                                  </span>
                                </button>
                              </td>
                            </tr>
                          );
                        })}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* PESTAÑA 2: BLINDAJE (CLARA, FUNCIONAL Y CON VALORES REALES) */}
            {pestanaActiva === "blindaje" && permiteBlindaje && (
              <div className="pgob-pane pgob-pane-center" role="tabpanel">
                {!estado?.eventoId ? (
                  <div className="pgob-vacio">
                    <div className="pgob-vacio-col">
                      <span>
                        No hay un evento activo todavía. Crea tu primer torneo
                        para poder blindar sus tarifas y reglas.
                      </span>
                      <Link
                        href="/configuracion"
                        className="pgob-btn-limpiar"
                        onClick={() => cambiarModoAdministrador("supervision")}
                      >
                        Ir a Configuración
                      </Link>
                    </div>
                  </div>
                ) : (
                  <div className="pgob-blindaje-scroll">
                    <div className="pgob-blindaje-grid">
                    {/* IZQUIERDA: ESTADO DE PERMISOS + ACCIÓN DIRECTA */}
                    <div
                      className={`pgob-blindaje-form ${
                        eventoBlindado ? "is-shielded" : ""
                      }`}
                    >
                      <div className="pgob-blindaje-head">
                        <div className="pgob-blindaje-id">
                          <div
                            className={`pgob-shield-badge ${
                              eventoBlindado ? "is-on" : ""
                            }`}
                            aria-hidden="true"
                          >
                            <IconoEscudo className="pgob-svg-md" />
                          </div>
                          <div>
                            <span className="pgob-eyebrow">
                              Candado del evento activo
                            </span>
                            <h2>{estado.nombreEvento}</h2>
                          </div>
                        </div>

                        <span
                          className={`pgob-pill ${
                            eventoBlindado
                              ? "pgob-pill-alerta"
                              : "pgob-pill-ok"
                          }`}
                        >
                          {eventoBlindado ? "Blindado" : "Desbloqueado"}
                        </span>
                      </div>

                      {/* MATRIZ CLARA DE QUIÉN PUEDE EDITAR AHORA */}
                      <div className="pgob-permisos-grid">
                        <div className="pgob-permiso-box">
                          <span>Dueño (Nivel 0)</span>
                          <strong className="is-ok">Control total</strong>
                        </div>
                        <div className="pgob-permiso-box">
                          <span>Administrador (Nivel 1)</span>
                          <strong
                            className={eventoBlindado ? "is-locked" : "is-open"}
                          >
                            {eventoBlindado
                              ? "Edición bloqueada"
                              : "Puede editar tarifas y fase"}
                          </strong>
                        </div>
                      </div>

                      {/* NOTA OPCIONAL DE AUDITORÍA + ATALAYAS DE 1 CLIC */}
                      <div className="pgob-motivo-input-col">
                        <div className="pgob-motivo-head">
                          <label htmlFor="pgob-motivo-blindaje">
                            Nota para historial{" "}
                            <span className="pgob-opcional">(opcional)</span>
                          </label>
                          <span className="pgob-motivo-estado">
                            Se registra en Intervenciones
                          </span>
                        </div>
                        <input
                          id="pgob-motivo-blindaje"
                          type="text"
                          maxLength={300}
                          placeholder={
                            eventoBlindado
                              ? "Ej. Ajuste autorizado de tarifas de taquilla..."
                              : "Ej. Tarifas y reglas aprobadas para inicio..."
                          }
                          value={motivoBlindaje}
                          onChange={(e) => setMotivoBlindaje(e.target.value)}
                          className="pgob-input"
                        />
                        <div className="pgob-chips-row">
                          {motivosRapidosBlindaje.map((texto) => (
                            <button
                              key={texto}
                              type="button"
                              className={`pgob-chip ${
                                motivoBlindaje === texto ? "is-selected" : ""
                              }`}
                              onClick={() =>
                                setMotivoBlindaje((prev) =>
                                  prev === texto ? "" : texto
                                )
                              }
                            >
                              {texto}
                            </button>
                          ))}
                        </div>
                      </div>

                      {/* ACCIONES */}
                      <div className="pgob-blindaje-foot">
                        <Link
                          href="/configuracion"
                          className="pgob-link-config"
                          onClick={() =>
                            cambiarModoAdministrador("supervision")
                          }
                        >
                          Revisar en Configuración →
                        </Link>

                        <button
                          type="button"
                          disabled={procesando}
                          className={
                            eventoBlindado
                              ? "pgob-btn-reanudar pgob-btn-lg"
                              : "pgob-btn-congelar pgob-btn-lg"
                          }
                          onClick={() =>
                            void alternarBlindajeEvento(!eventoBlindado)
                          }
                        >
                          <IconoEscudo className="pgob-svg" />
                          <span>
                            {procesando
                              ? "Aplicando..."
                              : eventoBlindado
                                ? "Levantar blindaje"
                                : "Activar blindaje"}
                          </span>
                        </button>
                      </div>
                    </div>

                    {/* DERECHA: VALORES REALES DEL EVENTO QUE SE PROTEGEN */}
                    <aside className="pgob-blindaje-info">
                      <div className="pgob-info-head">
                        <h3>Qué queda protegido en este evento</h3>
                        <p>
                          {eventoBlindado
                            ? "Estos parámetros están resguardados contra cambios del Administrador."
                            : "Al activar el blindaje, estos parámetros quedarán bloqueados para el Administrador."}
                        </p>
                      </div>

                      <ul className="pgob-politicas">
                        {elementosProtegidos.map((item) => (
                          <li key={item.titulo} className="pgob-politica-row">
                            <div className="pgob-politica-txt">
                              <strong>{item.titulo}</strong>
                              <small title={item.valor}>{item.valor}</small>
                            </div>
                            <span
                              className={`pgob-politica-estado ${
                                eventoBlindado ? "is-locked" : "is-open"
                              }`}
                            >
                              {eventoBlindado ? "Bloqueado" : "Editable"}
                            </span>
                          </li>
                        ))}
                      </ul>

                      <div className="pgob-blindaje-log">
                        {ultimaIntervencionBlindaje ? (
                          <>
                            <span className="pgob-tabular">
                              Último cambio:{" "}
                              {formatearHoraLima(
                                ultimaIntervencionBlindaje.item.fechaRegistro
                              )}
                            </span>
                            <strong title={ultimaIntervencionBlindaje.motivo}>
                              {ultimaIntervencionBlindaje.accionEtiqueta}
                            </strong>
                          </>
                        ) : (
                          <span>
                            Sin movimientos de blindaje registrados en este
                            evento.
                          </span>
                        )}
                      </div>
                    </aside>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* PESTAÑA 3: ACCESOS */}
            {pestanaActiva === "accesos" && (
              <div className="pgob-pane" role="tabpanel">
                {personalFiltrado.length === 0 ? (
                  <div className="pgob-vacio">
                    <div className="pgob-vacio-col">
                      <span>
                        {consultaLimpia
                          ? `No se encontraron trabajadores para "${consultaLimpia}".`
                          : rol
                            ? "Aún no hay trabajadores designados en este puesto."
                            : "Aún no has designado trabajadores en tu empresa."}
                      </span>
                      {consultaLimpia && (
                        <button
                          type="button"
                          className="pgob-btn-limpiar"
                          onClick={() => setBusqueda("")}
                        >
                          Limpiar búsqueda
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="pgob-tabla-wrap">
                    <table className="pgob-tabla">
                      <thead>
                        <tr>
                          <th>Puesto</th>
                          <th>Trabajador</th>
                          <th>Usuario</th>
                          <th>Estado</th>
                          <th className="pgob-der">Control inmediato</th>
                        </tr>
                      </thead>
                      <tbody>
                        {personalFiltrado.map((u) => (
                          <tr key={u.id}>
                            <td>
                              {resaltarCoincidencia(
                                ETIQUETA_ROL[u.rol],
                                consultaLimpia
                              )}
                            </td>
                            <td>
                              <strong>
                                {resaltarCoincidencia(
                                  u.nombreCompleto,
                                  consultaLimpia
                                )}
                              </strong>
                            </td>
                            <td className="pgob-suave">
                              {resaltarCoincidencia(
                                `@${u.nombreUsuario}`,
                                consultaLimpia
                              )}
                            </td>
                            <td>
                              <span
                                className={`pgob-pill ${
                                  u.activo ? "pgob-pill-ok" : "pgob-pill-alerta"
                                }`}
                              >
                                {resaltarCoincidencia(
                                  u.activo ? "Activo" : "Revocado",
                                  consultaLimpia
                                )}
                              </span>
                            </td>
                            <td className="pgob-der">
                              <button
                                type="button"
                                disabled={procesando}
                                className={
                                  u.activo
                                    ? "pgob-btn-congelar"
                                    : "pgob-btn-reanudar"
                                }
                                onClick={() => void alternarAccesoOperador(u)}
                              >
                                {u.activo ? "Revocar acceso" : "Reactivar"}
                              </button>
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {/* PESTAÑA 4: INTERVENCIONES (ROL AFECTADO + MOTIVO) */}
            {pestanaActiva === "intervenciones" && (
              <div className="pgob-pane" role="tabpanel">
                {intervencionesFiltradas.length === 0 ? (
                  <div className="pgob-vacio">
                    <div className="pgob-vacio-col">
                      <span>
                        {consultaLimpia
                          ? `No se encontraron intervenciones para "${consultaLimpia}".`
                          : "Aún no hay intervenciones registradas en Modo Gobierno."}
                      </span>
                      {consultaLimpia && (
                        <button
                          type="button"
                          className="pgob-btn-limpiar"
                          onClick={() => setBusqueda("")}
                        >
                          Limpiar búsqueda
                        </button>
                      )}
                    </div>
                  </div>
                ) : (
                  <div className="pgob-tabla-wrap">
                    <table className="pgob-tabla pgob-tabla-interv">
                      <thead>
                        <tr>
                          <th>Hora (Lima)</th>
                          <th>Responsable</th>
                          <th>Acción</th>
                          <th>Rol / Objetivo</th>
                          <th>Motivo</th>
                        </tr>
                      </thead>
                      <tbody>
                        {intervencionesFiltradas.map(
                          ({
                            item,
                            accionEtiqueta,
                            tono,
                            rolObjetivo,
                            motivo,
                          }) => (
                            <tr key={item.id}>
                              <td className="pgob-suave pgob-tabular">
                                {resaltarCoincidencia(
                                  formatearHoraLima(item.fechaRegistro),
                                  consultaLimpia
                                )}
                              </td>
                              <td>
                                <strong>
                                  {resaltarCoincidencia(
                                    `@${item.nombreUsuario}`,
                                    consultaLimpia
                                  )}
                                </strong>
                              </td>
                              <td>
                                <span
                                  className={`pgob-pill ${
                                    tono === "alerta"
                                      ? "pgob-pill-alerta"
                                      : tono === "ok"
                                        ? "pgob-pill-ok"
                                        : tono === "acento"
                                          ? "pgob-pill-acento"
                                          : "pgob-pill-neutro"
                                  }`}
                                >
                                  {resaltarCoincidencia(
                                    accionEtiqueta,
                                    consultaLimpia
                                  )}
                                </span>
                              </td>
                              <td>
                                <span className="pgob-rol-tag">
                                  {resaltarCoincidencia(
                                    rolObjetivo,
                                    consultaLimpia
                                  )}
                                </span>
                              </td>
                              <td className="pgob-motivo-celda" title={motivo}>
                                {resaltarCoincidencia(motivo, consultaLimpia)}
                              </td>
                            </tr>
                          )
                        )}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}
          </div>
        )}
      </section>

      <style>{`
        .pgob-shell {
          --pgob-alto-cabecera: 36px;
          --pgob-alto-fila: 48px;
          --pgob-alto-caja: calc(
            var(--pgob-alto-cabecera) + 6 * var(--pgob-alto-fila) + 2px
          );
          --pgob-bg: #ffffff;
          --pgob-surface: #f8fafc;
          --pgob-hover: #f1f5f9;
          --pgob-border: #e2e8f0;
          --pgob-border-strong: #cbd5e1;
          --pgob-text: #0f172a;
          --pgob-muted: #64748b;
          --pgob-accent: #1b5a87;
          --pgob-accent-soft: rgba(27, 90, 135, 0.09);
          --pgob-accent-border: rgba(27, 90, 135, 0.28);
          --pgob-ok: #047857;
          --pgob-ok-bg: #ecfdf5;
          --pgob-ok-border: #a7f3d0;
          --pgob-alert: #b91c1c;
          --pgob-alert-bg: #fef2f2;
          --pgob-alert-border: #fecaca;
          --pgob-highlight: rgba(27, 90, 135, 0.22);
          --pgob-scroll: #cbd5e1;

          display: flex;
          flex-direction: column;
          gap: 12px;
          width: 100%;
          min-width: 0;
          height: auto;
          overflow: visible;
          color: var(--pgob-text);
        }

        body[data-tema="oscuro"] .pgob-shell {
          --pgob-bg: #14161b;
          --pgob-surface: #191c22;
          --pgob-hover: #1f232b;
          --pgob-border: #262a34;
          --pgob-border-strong: #363c4a;
          --pgob-text: #f1f5f9;
          --pgob-muted: #8b95a5;
          --pgob-accent: #d6b579;
          --pgob-accent-soft: rgba(214, 181, 121, 0.13);
          --pgob-accent-border: rgba(214, 181, 121, 0.34);
          --pgob-ok: #34d399;
          --pgob-ok-bg: rgba(16, 185, 129, 0.13);
          --pgob-ok-border: rgba(16, 185, 129, 0.3);
          --pgob-alert: #f87171;
          --pgob-alert-bg: rgba(239, 68, 68, 0.13);
          --pgob-alert-border: rgba(239, 68, 68, 0.3);
          --pgob-highlight: rgba(214, 181, 121, 0.3);
          --pgob-scroll: #333947;
        }

        .pgob-shell *,
        .pgob-shell *::before,
        .pgob-shell *::after {
          box-sizing: border-box;
        }
        .pgob-shell a {
          text-decoration: none;
        }
        .pgob-svg {
          width: 14px;
          height: 14px;
          flex-shrink: 0;
        }
        .pgob-svg-md {
          width: 17px;
          height: 17px;
          flex-shrink: 0;
        }

        /* FRANJA KPI */
        .pgob-kpi-strip {
          flex-shrink: 0;
          display: grid;
          grid-template-columns: repeat(4, minmax(0, 1fr));
          border: 1px solid var(--pgob-border);
          border-radius: 10px;
          background: var(--pgob-bg);
        }
        .pgob-kpi-strip article {
          padding: 11px 16px;
          display: flex;
          flex-direction: column;
          gap: 2px;
          min-width: 0;
        }
        .pgob-kpi-strip article + article {
          border-left: 1px solid var(--pgob-border);
        }
        .pgob-kpi-strip span {
          font-size: 11.5px;
          font-weight: 500;
          color: var(--pgob-muted);
        }
        .pgob-kpi-cab {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .pgob-kpi-enlace {
          font-size: 11px;
          font-weight: 600;
          color: var(--pgob-accent);
          white-space: nowrap;
        }
        .pgob-kpi-enlace:hover {
          text-decoration: underline;
        }
        .pgob-kpi-enlace:focus-visible {
          outline: 2px solid var(--pgob-accent);
          outline-offset: 2px;
          border-radius: 4px;
        }
        .pgob-kpi-strip strong {
          font-size: 18px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
          line-height: 1.2;
        }
        .pgob-kpi-strip small {
          font-size: 11px;
          color: var(--pgob-muted);
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        /* PANEL PRINCIPAL */
        .pgob-workspace {
          flex: 0 0 auto;
          min-height: 0;
          display: flex;
          flex-direction: column;
          border: 1px solid var(--pgob-border);
          border-radius: 10px;
          background: var(--pgob-bg);
          overflow: hidden;
        }

        /* BARRA SUPERIOR */
        .pgob-topbar {
          flex-shrink: 0;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding: 10px 16px;
          background: var(--pgob-surface);
          border-bottom: 1px solid var(--pgob-border);
          flex-wrap: wrap;
        }
        .pgob-tabs {
          display: flex;
          align-items: center;
          gap: 5px;
          overflow-x: auto;
        }
        .pgob-tab {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 32px;
          padding: 0 11px;
          border-radius: 8px;
          border: 1px solid transparent;
          background: transparent;
          color: var(--pgob-muted);
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
          white-space: nowrap;
          transition: all 0.14s ease;
        }
        .pgob-tab:hover {
          color: var(--pgob-text);
          background: var(--pgob-hover);
        }
        .pgob-tab.is-active {
          color: var(--pgob-text);
          background: var(--pgob-bg);
          border-color: var(--pgob-border-strong);
        }
        .pgob-tab-badge {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          min-width: 18px;
          height: 18px;
          padding: 0 5px;
          border-radius: 999px;
          background: var(--pgob-accent-soft);
          color: var(--pgob-accent);
          font-size: 10px;
          font-weight: 700;
          font-variant-numeric: tabular-nums;
        }
        .pgob-tab-badge.is-alert {
          background: var(--pgob-alert-bg);
          color: var(--pgob-alert);
        }

        /* LADO DERECHO: MENSAJE CONDICIONAL + BUSCADOR */
        .pgob-topbar-right {
          flex: 1;
          min-width: 0;
          display: flex;
          align-items: center;
          justify-content: flex-end;
          gap: 10px;
        }

        .pgob-status-pill {
          display: inline-flex;
          align-items: center;
          gap: 7px;
          max-width: 340px;
          height: 32px;
          padding: 0 12px;
          border-radius: 999px;
          border: 1px solid transparent;
          font-size: 11.5px;
          font-weight: 600;
          overflow: hidden;
        }
        .pgob-status-pill span {
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .pgob-status-pill.is-ok {
          background: var(--pgob-ok-bg);
          border-color: var(--pgob-ok-border);
          color: var(--pgob-ok);
        }
        .pgob-status-pill.is-error {
          background: var(--pgob-alert-bg);
          border-color: var(--pgob-alert-border);
          color: var(--pgob-alert);
        }
        .pgob-pill-close {
          border: 0;
          background: transparent;
          color: inherit;
          font-size: 11px;
          cursor: pointer;
          padding: 0 2px;
          opacity: 0.75;
          flex-shrink: 0;
        }
        .pgob-pill-close:hover {
          opacity: 1;
        }

        /* BUSCADOR */
        .pgob-search-wrap {
          display: flex;
          align-items: center;
          width: 300px;
          max-width: 100%;
          height: 32px;
          padding: 0 10px;
          border: 1px solid var(--pgob-border-strong);
          border-radius: 8px;
          background: var(--pgob-bg);
          flex-shrink: 0;
          transition: border-color 0.14s ease, box-shadow 0.14s ease;
        }
        .pgob-search-wrap:focus-within {
          border-color: var(--pgob-accent);
          box-shadow: 0 0 0 2px var(--pgob-accent-soft);
        }
        .pgob-search-icon {
          width: 14px;
          height: 14px;
          color: var(--pgob-muted);
          margin-right: 7px;
          flex-shrink: 0;
        }
        .pgob-search-input {
          flex: 1;
          min-width: 0;
          border: 0;
          background: transparent;
          color: var(--pgob-text);
          font-size: 12px;
          outline: none;
        }
        .pgob-search-input::placeholder {
          color: var(--pgob-muted);
        }
        .pgob-search-input::-webkit-search-cancel-button {
          -webkit-appearance: none;
        }
        .pgob-search-kbd {
          margin-left: 6px;
          padding: 2px 5px;
          border: 1px solid var(--pgob-border-strong);
          border-radius: 5px;
          background: var(--pgob-surface);
          color: var(--pgob-muted);
          font-family: inherit;
          font-size: 9.5px;
          font-weight: 600;
          line-height: 1.2;
          flex-shrink: 0;
        }
        .pgob-search-meta {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          margin-left: 6px;
          font-size: 10.5px;
          font-weight: 700;
          color: var(--pgob-accent);
          white-space: nowrap;
          flex-shrink: 0;
        }
        .pgob-search-meta button {
          display: inline-flex;
          align-items: center;
          justify-content: center;
          width: 16px;
          height: 16px;
          border: 0;
          border-radius: 50%;
          background: var(--pgob-border);
          color: var(--pgob-text);
          font-size: 12px;
          line-height: 1;
          cursor: pointer;
          padding: 0;
        }
        .pgob-search-meta button:hover {
          background: var(--pgob-border-strong);
        }

        /* CUERPO */
        .pgob-body {
          padding: 12px 16px;
          display: flex;
          flex-direction: column;
        }
        .pgob-pane {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .pgob-pane-center {
          justify-content: flex-start;
        }

        /* TABLAS: caja fija de 6 filas con desplazamiento interno */
        .pgob-tabla-wrap {
          width: 100%;
          height: var(--pgob-alto-caja);
          max-height: var(--pgob-alto-caja);
          overflow-y: auto;
          overflow-x: auto;
          border: 1px solid var(--pgob-border);
          border-radius: 8px;
          background: var(--pgob-bg);
          scrollbar-width: thin;
          scrollbar-color: var(--pgob-scroll) transparent;
        }
        .pgob-tabla-wrap::-webkit-scrollbar,
        .pgob-blindaje-scroll::-webkit-scrollbar {
          width: 6px;
          height: 6px;
        }
        .pgob-tabla-wrap::-webkit-scrollbar-track,
        .pgob-blindaje-scroll::-webkit-scrollbar-track {
          background: transparent;
        }
        .pgob-tabla-wrap::-webkit-scrollbar-thumb,
        .pgob-blindaje-scroll::-webkit-scrollbar-thumb {
          background: var(--pgob-scroll);
          border-radius: 999px;
        }
        .pgob-tabla {
          width: 100%;
          border-collapse: separate;
          border-spacing: 0;
          font-size: 12.5px;
        }
        .pgob-tabla thead th {
          position: sticky;
          top: 0;
          z-index: 1;
          height: var(--pgob-alto-cabecera);
          padding: 0 12px;
          text-align: left;
          font-size: 10.5px;
          font-weight: 600;
          line-height: 1.2;
          text-transform: uppercase;
          letter-spacing: 0.04em;
          color: var(--pgob-muted);
          background: var(--pgob-surface);
          border-bottom: 1px solid var(--pgob-border);
          white-space: nowrap;
        }
        .pgob-tabla tbody td {
          height: var(--pgob-alto-fila);
          padding: 6px 12px;
          line-height: 1.25;
          border-bottom: 1px solid var(--pgob-border);
          vertical-align: middle;
          white-space: nowrap;
        }
        .pgob-tabla tbody tr:hover {
          background: var(--pgob-hover);
        }
        .pgob-tabla tbody tr.is-frozen-row {
          background: var(--pgob-alert-bg);
        }
        .pgob-der {
          text-align: right !important;
        }
        .pgob-suave {
          color: var(--pgob-muted);
        }
        .pgob-tabular {
          font-variant-numeric: tabular-nums;
        }
        .pgob-coincidencia {
          background: var(--pgob-highlight);
          color: inherit;
          padding: 0 2px;
          border-radius: 3px;
          font-weight: 700;
        }

        /* INTERVENCIONES */
        .pgob-rol-tag {
          display: inline-flex;
          align-items: center;
          padding: 2px 8px;
          border-radius: 6px;
          border: 1px solid var(--pgob-border-strong);
          background: var(--pgob-surface);
          color: var(--pgob-text);
          font-size: 11.5px;
          font-weight: 600;
        }
        .pgob-motivo-celda {
          max-width: 340px;
          overflow: hidden;
          text-overflow: ellipsis;
          color: var(--pgob-muted);
          font-size: 12px;
        }

        /* PILLS Y BOTONES */
        .pgob-pill {
          display: inline-flex;
          align-items: center;
          padding: 2px 8px;
          border-radius: 999px;
          font-size: 11px;
          font-weight: 700;
          border: 1px solid transparent;
          white-space: nowrap;
        }
        .pgob-pill-ok {
          background: var(--pgob-ok-bg);
          color: var(--pgob-ok);
          border-color: var(--pgob-ok-border);
        }
        .pgob-pill-alerta {
          background: var(--pgob-alert-bg);
          color: var(--pgob-alert);
          border-color: var(--pgob-alert-border);
        }
        .pgob-pill-acento {
          background: var(--pgob-accent-soft);
          color: var(--pgob-accent);
          border-color: var(--pgob-accent-border);
        }
        .pgob-pill-neutro {
          background: var(--pgob-surface);
          color: var(--pgob-muted);
          border-color: var(--pgob-border-strong);
        }

        .pgob-btn-congelar,
        .pgob-btn-reanudar {
          display: inline-flex;
          align-items: center;
          gap: 6px;
          height: 30px;
          padding: 0 11px;
          border-radius: 7px;
          font-size: 11.5px;
          font-weight: 600;
          cursor: pointer;
          border: 1px solid transparent;
          white-space: nowrap;
          transition: opacity 0.14s ease;
        }
        .pgob-btn-lg {
          height: 34px;
          padding: 0 15px;
          font-size: 12.5px;
        }
        .pgob-btn-congelar {
          background: var(--pgob-alert-bg);
          border-color: var(--pgob-alert-border);
          color: var(--pgob-alert);
        }
        .pgob-btn-reanudar {
          background: var(--pgob-ok-bg);
          border-color: var(--pgob-ok-border);
          color: var(--pgob-ok);
        }
        .pgob-btn-congelar:hover:not(:disabled),
        .pgob-btn-reanudar:hover:not(:disabled) {
          opacity: 0.88;
        }
        .pgob-btn-congelar:disabled,
        .pgob-btn-reanudar:disabled {
          opacity: 0.55;
          cursor: not-allowed;
        }

        /* BLINDAJE FUNCIONAL Y CLARO: misma caja fija de 6 filas con scroll interno */
        .pgob-blindaje-scroll {
          width: 100%;
          height: var(--pgob-alto-caja);
          max-height: var(--pgob-alto-caja);
          overflow-y: auto;
          overflow-x: hidden;
          padding-right: 2px;
          scrollbar-width: thin;
          scrollbar-color: var(--pgob-scroll) transparent;
        }
        .pgob-blindaje-grid {
          display: grid;
          grid-template-columns: minmax(0, 1.2fr) minmax(0, 1fr);
          gap: 12px;
          align-items: stretch;
        }
        .pgob-blindaje-form {
          padding: 13px 16px;
          border-radius: 10px;
          border: 1px solid var(--pgob-border);
          background: var(--pgob-surface);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 10px;
        }
        .pgob-blindaje-form.is-shielded {
          border-color: var(--pgob-alert-border);
        }
        .pgob-blindaje-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding-bottom: 10px;
          border-bottom: 1px solid var(--pgob-border);
        }
        .pgob-blindaje-id {
          display: flex;
          align-items: center;
          gap: 10px;
          min-width: 0;
        }
        .pgob-shield-badge {
          width: 34px;
          height: 34px;
          border-radius: 9px;
          border: 1px solid var(--pgob-border-strong);
          background: var(--pgob-bg);
          color: var(--pgob-accent);
          display: inline-grid;
          place-items: center;
          flex-shrink: 0;
        }
        .pgob-shield-badge.is-on {
          background: var(--pgob-alert-bg);
          border-color: var(--pgob-alert-border);
          color: var(--pgob-alert);
        }
        .pgob-eyebrow {
          display: block;
          font-size: 10px;
          font-weight: 800;
          letter-spacing: 0.08em;
          text-transform: uppercase;
          color: var(--pgob-accent);
        }
        .pgob-blindaje-head h2 {
          margin: 1px 0 0;
          font-size: 15.5px;
          font-weight: 700;
          line-height: 1.2;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }

        /* MATRIZ DE PERMISOS DUEÑO VS ADMINISTRADOR */
        .pgob-permisos-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 8px;
        }
        .pgob-permiso-box {
          padding: 8px 11px;
          border-radius: 8px;
          border: 1px solid var(--pgob-border);
          background: var(--pgob-bg);
          display: flex;
          flex-direction: column;
          gap: 2px;
        }
        .pgob-permiso-box span {
          font-size: 10.5px;
          color: var(--pgob-muted);
          font-weight: 500;
        }
        .pgob-permiso-box strong {
          font-size: 12px;
          font-weight: 700;
        }
        .pgob-permiso-box strong.is-ok {
          color: var(--pgob-ok);
        }
        .pgob-permiso-box strong.is-open {
          color: var(--pgob-accent);
        }
        .pgob-permiso-box strong.is-locked {
          color: var(--pgob-alert);
        }

        .pgob-motivo-input-col {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .pgob-motivo-head {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          font-size: 11.5px;
        }
        .pgob-motivo-head label {
          font-weight: 600;
          color: var(--pgob-text);
        }
        .pgob-opcional {
          font-weight: 500;
          color: var(--pgob-muted);
        }
        .pgob-motivo-estado {
          font-size: 10.5px;
          color: var(--pgob-muted);
        }
        .pgob-input {
          width: 100%;
          height: 35px;
          padding: 0 11px;
          border-radius: 8px;
          border: 1px solid var(--pgob-border-strong);
          background: var(--pgob-bg);
          color: var(--pgob-text);
          font-size: 12.5px;
          outline: none;
          transition: border-color 0.14s ease, box-shadow 0.14s ease;
        }
        .pgob-input:focus {
          border-color: var(--pgob-accent);
          box-shadow: 0 0 0 2px var(--pgob-accent-soft);
        }
        .pgob-chips-row {
          display: flex;
          flex-wrap: wrap;
          gap: 5px;
        }
        .pgob-chip {
          height: 25px;
          padding: 0 9px;
          border-radius: 6px;
          border: 1px solid var(--pgob-border-strong);
          background: var(--pgob-bg);
          color: var(--pgob-muted);
          font-size: 10.5px;
          font-weight: 500;
          cursor: pointer;
          transition: all 0.12s ease;
        }
        .pgob-chip:hover {
          color: var(--pgob-text);
          border-color: var(--pgob-accent);
        }
        .pgob-chip.is-selected {
          background: var(--pgob-accent-soft);
          border-color: var(--pgob-accent);
          color: var(--pgob-accent);
          font-weight: 600;
        }

        .pgob-blindaje-foot {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 12px;
          padding-top: 10px;
          border-top: 1px solid var(--pgob-border);
        }
        .pgob-link-config {
          font-size: 12px;
          font-weight: 600;
          color: var(--pgob-muted);
          transition: color 0.14s ease;
        }
        .pgob-link-config:hover {
          color: var(--pgob-accent);
        }

        /* TARJETA DERECHA: VALORES REALES PROTEGIDOS */
        .pgob-blindaje-info {
          padding: 13px 16px;
          border-radius: 10px;
          border: 1px solid var(--pgob-border);
          background: var(--pgob-bg);
          display: flex;
          flex-direction: column;
          justify-content: space-between;
          gap: 8px;
        }
        .pgob-info-head h3 {
          margin: 0;
          font-size: 13.5px;
          font-weight: 700;
        }
        .pgob-info-head p {
          margin: 2px 0 0;
          font-size: 11.5px;
          color: var(--pgob-muted);
        }
        .pgob-politicas {
          margin: 0;
          padding: 0;
          list-style: none;
          display: flex;
          flex-direction: column;
          gap: 6px;
        }
        .pgob-politica-row {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
          padding: 7px 10px;
          border-radius: 8px;
          border: 1px solid var(--pgob-border);
          background: var(--pgob-surface);
        }
        .pgob-politica-txt {
          min-width: 0;
          display: flex;
          flex-direction: column;
          gap: 1px;
        }
        .pgob-politica-txt strong {
          font-size: 11.5px;
          font-weight: 600;
          color: var(--pgob-text);
        }
        .pgob-politica-txt small {
          font-size: 11px;
          color: var(--pgob-muted);
          font-variant-numeric: tabular-nums;
          white-space: nowrap;
          overflow: hidden;
          text-overflow: ellipsis;
        }
        .pgob-politica-estado {
          flex-shrink: 0;
          padding: 2px 7px;
          border-radius: 999px;
          font-size: 10px;
          font-weight: 700;
        }
        .pgob-politica-estado.is-locked {
          background: var(--pgob-alert-bg);
          color: var(--pgob-alert);
        }
        .pgob-politica-estado.is-open {
          background: var(--pgob-bg);
          color: var(--pgob-muted);
          border: 1px solid var(--pgob-border);
        }

        .pgob-blindaje-log {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
          padding-top: 8px;
          border-top: 1px solid var(--pgob-border);
          font-size: 11px;
          color: var(--pgob-muted);
        }
        .pgob-blindaje-log strong {
          color: var(--pgob-text);
          font-weight: 600;
        }

        .pgob-vacio {
          height: var(--pgob-alto-caja);
          display: grid;
          place-items: center;
          padding: 28px 16px;
          border-radius: 8px;
          border: 1px dashed var(--pgob-border-strong);
          background: var(--pgob-surface);
          color: var(--pgob-muted);
          font-size: 12.5px;
          text-align: center;
        }
        .pgob-vacio-col {
          display: flex;
          flex-direction: column;
          align-items: center;
          gap: 10px;
        }
        .pgob-btn-limpiar {
          display: inline-flex;
          align-items: center;
          height: 30px;
          padding: 0 12px;
          border-radius: 7px;
          border: 1px solid var(--pgob-border-strong);
          background: var(--pgob-bg);
          color: var(--pgob-text);
          font-size: 12px;
          font-weight: 600;
          cursor: pointer;
        }
        .pgob-btn-limpiar:hover {
          border-color: var(--pgob-accent);
        }

        /* RESPONSIVO */
        @media (max-width: 1023px) {
          .pgob-kpi-strip {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
          .pgob-kpi-strip article:nth-child(3) {
            border-left: 0;
          }
          .pgob-kpi-strip article:nth-child(n + 3) {
            border-top: 1px solid var(--pgob-border);
          }
          .pgob-blindaje-grid {
            grid-template-columns: 1fr;
          }
        }

        @media (max-width: 639px) {
          .pgob-shell {
            height: auto;
            overflow: visible;
          }
          .pgob-topbar {
            flex-direction: column;
            align-items: stretch;
          }
          .pgob-topbar-right {
            flex-direction: column;
            align-items: stretch;
          }
          .pgob-status-pill {
            max-width: none;
          }
          .pgob-search-wrap {
            width: 100%;
          }
          .pgob-search-kbd {
            display: none;
          }
          .pgob-permisos-grid {
            grid-template-columns: 1fr;
          }
          .pgob-blindaje-foot {
            flex-direction: column;
            align-items: stretch;
          }
          .pgob-blindaje-foot .pgob-btn-lg {
            width: 100%;
            justify-content: center;
          }
        }
      `}</style>
    </section>
  );
}