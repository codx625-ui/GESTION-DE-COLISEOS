"use client";

import React, {
  memo,
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  EstadoEvento,
  GalloCombate,
  PeleaCombate,
} from "@/types/gallera";
import type { EstadoConexionTorneo } from "@/servicios/useTorneoEnVivo";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import {
  esMismoDuenioOGalpon,
  normalizarTextoBusqueda,
  obtenerMensajeError,
} from "@/servicios/utilidadesTorneo";
import {
  IconoAlerta,
  IconoBuscar,
  IconoCheck,
  IconoCruz,
  IconoEspadas,
  IconoFlechaDerecha,
} from "../comunes/Iconos";

interface PropiedadesCotejo {
  eventoId: number;
  nombreEvento?: string;
  estadoEvento?: EstadoEvento;
  toleranciaGramos: number;
  gallosAptos: GalloCombate[];
  peleasExistentes: PeleaCombate[];
  estadoConexion?: EstadoConexionTorneo;
  ultimaActualizacion?: Date | null;
  cargando?: boolean;
  alRegistrarPactoManual: (datos: {
    eventoId: number;
    galloRojoId: number;
    galloAzulId: number;
    observacionPacto?: string;
  }) => Promise<void>;
}

interface MensajeEstado {
  tipo: "exito" | "error";
  texto: string;
}

type TabMovil = "disponibles" | "pacto";

const DURACION_MENSAJE_MS = 5000;
const useEfectoLayoutSeguro =
  typeof window !== "undefined" ? useLayoutEffect : useEffect;

function normalizarAlfanumerico(valor: string): string {
  return valor
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9.]/g, "");
}

function resaltarCoincidencias(
  texto: string,
  busqueda: string
): React.ReactNode {
  const terminos = normalizarTextoBusqueda(busqueda)
    .split(/\s+/)
    .filter(Boolean);
  if (!texto || terminos.length === 0) return texto;

  const textoNormalizado: string[] = [];
  const inicioOriginalPorCaracter: number[] = [];
  const finOriginalPorCaracter: number[] = [];
  let posicionOriginal = 0;

  for (const caracter of texto) {
    const inicio = posicionOriginal;
    posicionOriginal += caracter.length;
    const normalizado = caracter
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase();

    for (let indice = 0; indice < normalizado.length; indice += 1) {
      textoNormalizado.push(normalizado[indice]);
      inicioOriginalPorCaracter.push(inicio);
      finOriginalPorCaracter.push(posicionOriginal);
    }
  }

  const textoNormalizadoCompleto = textoNormalizado.join("");
  const caracteresResaltados = new Array<boolean>(texto.length).fill(false);

  for (const termino of terminos) {
    let posicion = textoNormalizadoCompleto.indexOf(termino);
    while (posicion !== -1) {
      const inicio = inicioOriginalPorCaracter[posicion];
      const fin =
        finOriginalPorCaracter[posicion + termino.length - 1];
      if (inicio !== undefined && fin !== undefined) {
        for (let indice = inicio; indice < fin; indice += 1) {
          caracteresResaltados[indice] = true;
        }
      }
      posicion = textoNormalizadoCompleto.indexOf(
        termino,
        posicion + termino.length
      );
    }
  }

  const fragmentos: React.ReactNode[] = [];
  let inicioFragmento = 0;
  while (inicioFragmento < texto.length) {
    const resaltado = caracteresResaltados[inicioFragmento];
    let finFragmento = inicioFragmento + 1;
    while (
      finFragmento < texto.length &&
      caracteresResaltados[finFragmento] === resaltado
    ) {
      finFragmento += 1;
    }

    const fragmento = texto.slice(inicioFragmento, finFragmento);
    fragmentos.push(
      resaltado ? (
        <mark
          key={inicioFragmento}
          className="rounded-sm bg-amber-400 px-0.5 text-neutral-950"
        >
          {fragmento}
        </mark>
      ) : (
        fragmento
      )
    );
    inicioFragmento = finFragmento;
  }

  return fragmentos;
}

function obtenerTextoBusquedaPelea(pelea: PeleaCombate): string {
  return [
    `Pelea #${pelea.numeroPelea}`,
    obtenerEtiquetaEstadoPelea(pelea.estado),
    pelea.esPactoManual ? "Pacto manual" : "Automática",
    obtenerDescripcionLadoPelea(pelea, "Rojo"),
    obtenerDescripcionLadoPelea(pelea, "Azul"),
    `Diferencia: ±${pelea.diferenciaPesoGramos} g`,
  ].join(" ");
}

function obtenerDescripcionLadoPelea(
  pelea: PeleaCombate,
  lado: "Rojo" | "Azul"
): string {
  const gallo = lado === "Rojo" ? pelea.galloRojo : pelea.galloAzul;
  const galloId = lado === "Rojo" ? pelea.galloRojoId : pelea.galloAzulId;
  const anillo = gallo?.numeroAnillo ?? galloId;
  const galpon =
    gallo?.galpon?.nombreGalpon ?? `Galpon ${gallo?.galponId ?? ""}`.trim();

  return `${lado}: Anillo ${anillo} · A:${anillo} · J#${
    gallo?.casillaJaula ?? "—"
  } · ${galpon} · ${gallo?.pesoGramos ?? "—"} g`;
}

function obtenerEtiquetaEstadoPelea(
  estado: PeleaCombate["estado"]
): string {
  const etiquetas: Record<PeleaCombate["estado"], string> = {
    Programada: "Programada",
    EnRuedo: "En ruedo",
    Pausada: "Pausada",
    Finalizada: "Finalizada",
    Descalificada: "Descalificada",
  };
  return etiquetas[estado];
}

function useAlturaExactaViewport(
  refContenedor: React.RefObject<HTMLDivElement | null>
) {
  const [altura, setAltura] = useState<number | null>(null);

  useEfectoLayoutSeguro(() => {
    const el = refContenedor.current;
    if (!el) return;

    const calcular = () => {
      const actual = refContenedor.current;
      if (!actual) return;

      const rect = actual.getBoundingClientRect();
      const altoViewport = window.visualViewport?.height ?? window.innerHeight;

      let espacioInferior = 0;
      let limiteContenedor = Number.POSITIVE_INFINITY;
      let nodo = actual.parentElement;

      while (nodo && nodo !== document.documentElement) {
        const estilo = window.getComputedStyle(nodo);
        const padInf = parseFloat(estilo.paddingBottom) || 0;
        const bordeInf = parseFloat(estilo.borderBottomWidth) || 0;
        const margenInf =
          nodo === document.body ? 0 : parseFloat(estilo.marginBottom) || 0;

        if (
          estilo.overflowY === "hidden" ||
          estilo.overflowY === "clip" ||
          estilo.overflowY === "auto" ||
          estilo.overflowY === "scroll"
        ) {
          const rectNodo = nodo.getBoundingClientRect();
          const espacioDentro =
            rectNodo.bottom - rect.top - espacioInferior - padInf - bordeInf;
          if (espacioDentro > 260) {
            limiteContenedor = Math.min(limiteContenedor, espacioDentro);
          }
        }

        espacioInferior += padInf + bordeInf + margenInf;
        nodo = nodo.parentElement;
      }

      const disponible = Math.min(
        altoViewport - Math.max(0, rect.top) - espacioInferior - 6,
        limiteContenedor - 2
      );
      const alturaFinal = Math.max(0, Math.floor(disponible));

      setAltura((prev) => (prev === alturaFinal ? prev : alturaFinal));
    };

    calcular();

    let rafId = 0;
    const programarCalculo = () => {
      cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(calcular);
    };

    const ro = new ResizeObserver(programarCalculo);
    if (el.parentElement) ro.observe(el.parentElement);

    window.addEventListener("resize", programarCalculo, { passive: true });
    window.visualViewport?.addEventListener("resize", programarCalculo, {
      passive: true,
    });

    return () => {
      cancelAnimationFrame(rafId);
      ro.disconnect();
      window.removeEventListener("resize", programarCalculo);
      window.visualViewport?.removeEventListener("resize", programarCalculo);
    };
  }, [refContenedor]);

  return altura;
}

function SkeletonListaDisponibles() {
  return (
    <div
      aria-busy="true"
      aria-label="Cargando ejemplares disponibles"
      className="divide-y divide-neutral-800/80"
    >
      {Array.from({ length: 7 }).map((_, idx) => (
        <div
          key={idx}
          className="flex items-center justify-between gap-3 px-4 py-2.5"
        >
          <div className="min-w-0 flex-1 space-y-2">
            <div className="flex items-center gap-2">
              <div className="h-3.5 w-14 animate-pulse rounded bg-neutral-800" />
              <div className="h-3.5 w-20 animate-pulse rounded bg-neutral-800/80" />
              <div className="h-3.5 w-12 animate-pulse rounded bg-neutral-800/60" />
            </div>
            <div className="h-3 w-44 animate-pulse rounded bg-neutral-800/50" />
          </div>
          <div className="flex shrink-0 items-center gap-1.5">
            <div className="h-7 w-14 animate-pulse rounded bg-neutral-800" />
            <div className="h-7 w-14 animate-pulse rounded bg-neutral-800" />
          </div>
        </div>
      ))}
    </div>
  );
}

interface PropiedadesFilaEjemplar {
  gallo: GalloCombate;
  esRojo: boolean;
  esAzul: boolean;
  bloqueadoPorGalpon: boolean;
  deltaPeso: number | null;
  dentroTolerancia: boolean;
  torneoFinalizado: boolean;
  deshabilitarRoja: boolean;
  deshabilitarAzul: boolean;
  alAsignar: (gallo: GalloCombate, lado: "roja" | "azul") => void;
}

const FilaEjemplar = memo(function FilaEjemplar({
  gallo,
  esRojo,
  esAzul,
  bloqueadoPorGalpon,
  deltaPeso,
  dentroTolerancia,
  torneoFinalizado,
  deshabilitarRoja,
  deshabilitarAzul,
  alAsignar,
}: PropiedadesFilaEjemplar) {
  const bordeLateral = esRojo
    ? "border-l-[3px] border-l-rose-500 bg-rose-500/[0.07]"
    : esAzul
      ? "border-l-[3px] border-l-sky-500 bg-sky-500/[0.07]"
      : "border-l-[3px] border-l-transparent hover:bg-white/[0.025]";

  const detalleSecundario = [
    gallo.galpon?.nombreDuenio?.trim(),
    gallo.colorPluma?.trim(),
    gallo.tipoArma?.trim(),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    <article
      className={`flex items-center justify-between gap-2.5 px-4 py-2 transition-colors ${bordeLateral} ${
        bloqueadoPorGalpon ? "opacity-45" : ""
      }`}
    >
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2">
          <strong className="font-mono text-xs font-black tabular-nums text-amber-400">
            {gallo.pesoGramos} g
          </strong>
          <span className="font-mono text-xs font-semibold text-neutral-200">
            Anillo {gallo.numeroAnillo}
          </span>
          <span className="font-mono text-[11px] text-neutral-500">
            J#{gallo.casillaJaula}
          </span>

          {bloqueadoPorGalpon && (
            <span className="text-[10px] font-bold uppercase tracking-wider text-red-400">
              Misma galpon
            </span>
          )}

          {!bloqueadoPorGalpon && deltaPeso !== null && (
            <span
              className={`font-mono text-[11px] font-bold tabular-nums ${
                dentroTolerancia ? "text-emerald-400" : "text-amber-400"
              }`}
            >
              ±{deltaPeso}g
            </span>
          )}
        </div>

        <p className="m-0 mt-0.5 truncate text-xs font-bold text-neutral-100">
          {gallo.galpon?.nombreGalpon || `Galpon #${gallo.galponId}`}
          {detalleSecundario ? (
            <span className="font-normal text-neutral-400">
              {" "}
              · {detalleSecundario}
            </span>
          ) : null}
        </p>

      </div>

      <div className="flex shrink-0 items-center gap-1.5">
        <button
          type="button"
          onClick={() => alAsignar(gallo, "roja")}
          disabled={torneoFinalizado || deshabilitarRoja}
          aria-pressed={esRojo}
          className={`h-7 rounded-md border px-2.5 text-[11px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
            esRojo
              ? "border-rose-500 bg-rose-500 text-neutral-950"
              : "border-rose-500/35 bg-transparent text-rose-300 hover:bg-rose-500/15"
          }`}
        >
          {esRojo ? "Roja ✓" : "Roja"}
        </button>

        <button
          type="button"
          onClick={() => alAsignar(gallo, "azul")}
          disabled={torneoFinalizado || deshabilitarAzul}
          aria-pressed={esAzul}
          className={`h-7 rounded-md border px-2.5 text-[11px] font-bold transition-colors disabled:cursor-not-allowed disabled:opacity-30 ${
            esAzul
              ? "border-sky-500 bg-sky-500 text-neutral-950"
              : "border-sky-500/35 bg-transparent text-sky-300 hover:bg-sky-500/15"
          }`}
        >
          {esAzul ? "Azul ✓" : "Azul"}
        </button>
      </div>
    </article>
  );
});

export function CotejoInteligente({
  eventoId,
  estadoEvento,
  toleranciaGramos,
  gallosAptos,
  peleasExistentes,
  cargando = false,
  alRegistrarPactoManual,
}: PropiedadesCotejo) {
  const refContenedor = useRef<HTMLDivElement>(null);
  const refBuscador = useRef<HTMLInputElement>(null);
  const refBuscadorCombates = useRef<HTMLInputElement>(null);
  const alturaExacta = useAlturaExactaViewport(refContenedor);

  const [busqueda, setBusqueda] = useState("");
  const [busquedaCombates, setBusquedaCombates] = useState("");
  const [vistaCombates, setVistaCombates] = useState(false);
  const [soloCompatibles, setSoloCompatibles] = useState(false);
  const [tabMovil, setTabMovil] = useState<TabMovil>("disponibles");

  const [galloRojoIdRaw, setGalloRojoIdRaw] = useState<number>(0);
  const [galloAzulIdRaw, setGalloAzulIdRaw] = useState<number>(0);
  const [observacionPacto, setObservacionPacto] = useState("");
  const [guardandoPacto, setGuardandoPacto] = useState(false);
  const [mensajeEstado, setMensajeEstado] = useState<MensajeEstado | null>(
    null
  );

  useSincronizarMensajeCabecera(
    "cotejo-inteligente-estado",
    mensajeEstado
      ? {
          tipo: mensajeEstado.tipo,
          texto: mensajeEstado.texto,
          alCerrar: () => setMensajeEstado(null),
        }
      : null
  );

  const torneoFinalizado = estadoEvento === "Finalizado";

  /* ---- Atajo de teclado para enfocar el buscador ---- */
  useEffect(() => {
    const manejarTecla = (evento: KeyboardEvent) => {
      if (
        evento.key === "/" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        document.activeElement?.tagName !== "SELECT"
      ) {
        evento.preventDefault();
        if (vistaCombates) {
          requestAnimationFrame(() => refBuscadorCombates.current?.focus());
        } else {
          setTabMovil("disponibles");
          requestAnimationFrame(() => refBuscador.current?.focus());
        }
      }
    };

    document.addEventListener("keydown", manejarTecla);
    return () => document.removeEventListener("keydown", manejarTecla);
  }, [vistaCombates]);

  /* ---- Autocierre de alertas ---- */
  useEffect(() => {
    if (!mensajeEstado) return;
    const temporizador = window.setTimeout(
      () => setMensajeEstado(null),
      DURACION_MENSAJE_MS
    );
    return () => window.clearTimeout(temporizador);
  }, [mensajeEstado]);

  /* ---- Índices derivados ---- */
  const gallosConPeleaIds = useMemo(
    () =>
      new Set(peleasExistentes.flatMap((p) => [p.galloRojoId, p.galloAzulId])),
    [peleasExistentes]
  );

  const gallosSinPelea = useMemo(() => {
    const libres = gallosAptos.filter((g) => !gallosConPeleaIds.has(g.id));
    return libres.sort((a, b) => a.pesoGramos - b.pesoGramos || a.id - b.id);
  }, [gallosAptos, gallosConPeleaIds]);

  const mapaGallosLibres = useMemo(
    () => new Map(gallosSinPelea.map((g) => [g.id, g])),
    [gallosSinPelea]
  );

  const galloRojoSeleccionado = mapaGallosLibres.get(galloRojoIdRaw) ?? null;
  const galloAzulSeleccionado = mapaGallosLibres.get(galloAzulIdRaw) ?? null;
  const galloRojoId = galloRojoSeleccionado?.id ?? 0;
  const galloAzulId = galloAzulSeleccionado?.id ?? 0;

  const galloReferencia = useMemo(() => {
    if (galloRojoSeleccionado && !galloAzulSeleccionado) {
      return galloRojoSeleccionado;
    }
    if (galloAzulSeleccionado && !galloRojoSeleccionado) {
      return galloAzulSeleccionado;
    }
    return null;
  }, [galloRojoSeleccionado, galloAzulSeleccionado]);

  const soloCompatiblesActivo = Boolean(galloReferencia) && soloCompatibles;

  /* ---- Índice de búsqueda alfanumérica (números + letras + crudo) ---- */
  const gallosIndexados = useMemo(
    () =>
      gallosSinPelea.map((g) => {
        const crudo = [
          g.numeroAnillo,
          g.casillaJaula,
          `j#${g.casillaJaula}`,
          `j${g.casillaJaula}`,
          `${g.pesoGramos}`,
          `${g.pesoGramos}g`,
          g.colorPluma,
          g.tipoArma,
          g.galpon?.nombreGalpon ?? "",
          g.galpon?.nombreDuenio ?? "",
        ].join(" ");

        return {
          gallo: g,
          textoNormalizado: normalizarTextoBusqueda(crudo),
          textoAlfanumerico: normalizarAlfanumerico(crudo),
        };
      }),
    [gallosSinPelea]
  );

  const tokensBusqueda = useMemo(() => {
    return busqueda
      .trim()
      .split(/\s+/)
      .filter(Boolean)
      .map((token) => ({
        normalizado: normalizarTextoBusqueda(token),
        alfanumerico: normalizarAlfanumerico(token),
      }));
  }, [busqueda]);

  const gallosFiltrados = useMemo(() => {
    return gallosIndexados
      .filter(({ gallo, textoNormalizado, textoAlfanumerico }) => {
        if (tokensBusqueda.length > 0) {
          const coincide = tokensBusqueda.every(
            ({ normalizado, alfanumerico }) =>
              (normalizado.length > 0 &&
                textoNormalizado.includes(normalizado)) ||
              (alfanumerico.length > 0 &&
                textoAlfanumerico.includes(alfanumerico))
          );
          if (!coincide) return false;
        }
        if (soloCompatiblesActivo && galloReferencia) {
          if (gallo.id === galloReferencia.id) return true;
          if (esMismoDuenioOGalpon(galloReferencia, gallo)) return false;
          return (
            Math.abs(gallo.pesoGramos - galloReferencia.pesoGramos) <=
            toleranciaGramos
          );
        }
        return true;
      })
      .map((item) => item.gallo);
  }, [
    gallosIndexados,
    tokensBusqueda,
    soloCompatiblesActivo,
    galloReferencia,
    toleranciaGramos,
  ]);

  const totalOficiales = useMemo(
    () =>
      peleasExistentes.filter((p) => p.tipoPelea !== "PactadaLibre").length,
    [peleasExistentes]
  );
  const totalLibres = peleasExistentes.length - totalOficiales;

  const peleasOrdenadas = useMemo(
    () => [...peleasExistentes].sort((a, b) => a.numeroPelea - b.numeroPelea),
    [peleasExistentes]
  );
  const peleasEnCurso = useMemo(
    () =>
      peleasOrdenadas.filter(
        (pelea) => pelea.estado === "EnRuedo" || pelea.estado === "Pausada"
      ),
    [peleasOrdenadas]
  );
  const peleasPendientes = useMemo(
    () =>
      peleasExistentes.filter(
        (pelea) =>
          pelea.estado !== "Finalizada" && pelea.estado !== "Descalificada"
      ),
    [peleasExistentes]
  );
  const totalPeleasTerminadas =
    peleasExistentes.length - peleasPendientes.length;
  const peleasFiltradas = useMemo(() => {
    const terminos = normalizarTextoBusqueda(busquedaCombates)
      .split(/\s+/)
      .filter(Boolean);
    if (terminos.length === 0) return peleasOrdenadas;

    return peleasOrdenadas.filter((pelea) => {
      const texto = normalizarTextoBusqueda(obtenerTextoBusquedaPelea(pelea));
      return terminos.every((termino) => texto.includes(termino));
    });
  }, [busquedaCombates, peleasOrdenadas]);

  const diferenciaSeleccion =
    galloRojoSeleccionado && galloAzulSeleccionado
      ? Math.abs(
          galloRojoSeleccionado.pesoGramos - galloAzulSeleccionado.pesoGramos
        )
      : null;

  const conflictoMismoDuenio = esMismoDuenioOGalpon(
    galloRojoSeleccionado,
    galloAzulSeleccionado
  );

  const esquinasSeleccionadas =
    (galloRojoSeleccionado ? 1 : 0) + (galloAzulSeleccionado ? 1 : 0);

  /* ---- Acciones del pacto manual ---- */
  const asignarEsquina = useCallback(
    (gallo: GalloCombate, lado: "roja" | "azul") => {
      setMensajeEstado(null);
      if (lado === "roja") {
        setGalloRojoIdRaw((actual) => (actual === gallo.id ? 0 : gallo.id));
        setGalloAzulIdRaw((actual) => (actual === gallo.id ? 0 : actual));
      } else {
        setGalloAzulIdRaw((actual) => (actual === gallo.id ? 0 : gallo.id));
        setGalloRojoIdRaw((actual) => (actual === gallo.id ? 0 : actual));
      }
    },
    []
  );

  const limpiarSeleccion = () => {
    setGalloRojoIdRaw(0);
    setGalloAzulIdRaw(0);
    setObservacionPacto("");
    setSoloCompatibles(false);
    setMensajeEstado(null);
  };

  const sugerirRivalOptimo = () => {
    if (!galloReferencia) return;

    const candidatos = gallosSinPelea
      .filter(
        (g) =>
          g.id !== galloReferencia.id &&
          !esMismoDuenioOGalpon(galloReferencia, g)
      )
      .sort(
        (a, b) =>
          Math.abs(a.pesoGramos - galloReferencia.pesoGramos) -
          Math.abs(b.pesoGramos - galloReferencia.pesoGramos)
      );

    if (candidatos.length === 0) {
      setMensajeEstado({
        tipo: "error",
        texto: "Sin rival de distinta galpon disponible.",
      });
      return;
    }

    const mejorRival = candidatos[0];
    if (galloRojoSeleccionado) {
      setGalloAzulIdRaw(mejorRival.id);
    } else {
      setGalloRojoIdRaw(mejorRival.id);
    }
    setMensajeEstado(null);
  };

  const manejarPacto = async (e: React.FormEvent) => {
    e.preventDefault();
    if (torneoFinalizado || guardandoPacto) return;

    if (!galloRojoSeleccionado || !galloAzulSeleccionado) {
      setMensajeEstado({
        tipo: "error",
        texto: "Elige Roja y Azul desde la lista.",
      });
      return;
    }
    if (galloRojoSeleccionado.id === galloAzulSeleccionado.id) {
      setMensajeEstado({
        tipo: "error",
        texto: "No puede enfrentarse consigo mismo.",
      });
      return;
    }
    if (conflictoMismoDuenio) {
      setMensajeEstado({
        tipo: "error",
        texto: "Misma galpon o mismo titular.",
      });
      return;
    }

    const resumenCruce = `Anillo ${galloRojoSeleccionado.numeroAnillo} vs ${galloAzulSeleccionado.numeroAnillo}`;
    setGuardandoPacto(true);
    setMensajeEstado(null);

    try {
      await alRegistrarPactoManual({
        eventoId,
        galloRojoId: galloRojoSeleccionado.id,
        galloAzulId: galloAzulSeleccionado.id,
        observacionPacto: observacionPacto.trim() || undefined,
      });

      limpiarSeleccion();
      setMensajeEstado({
        tipo: "exito",
        texto: `Pacto guardado: ${resumenCruce}`,
      });
    } catch (err: unknown) {
      setMensajeEstado({
        tipo: "error",
        texto: obtenerMensajeError(err, "Error al registrar el pacto."),
      });
    } finally {
      setGuardandoPacto(false);
    }
  };

  return (
    <div
      ref={refContenedor}
      style={alturaExacta !== null ? { height: `${alturaExacta}px` } : undefined}
      className="relative flex h-[calc(100dvh-170px)] min-h-0 w-full flex-col overflow-hidden border border-neutral-800 bg-neutral-950 text-neutral-100"
    >
      {/* 1. CABECERA COMPACTA EN UNA LÍNEA */}
      <header className="flex shrink-0 flex-wrap items-center justify-between gap-2.5 border-b border-neutral-800 px-4 py-2.5">
        <div className="flex min-w-0 items-center gap-2">
          <h1 className="m-0 truncate text-sm font-black tracking-tight text-neutral-100 sm:text-base">
            {vistaCombates ? "Combates" : "Cotejo y Pactos Manuales"}
          </h1>

          {torneoFinalizado && (
            <span className="shrink-0 text-[11px] font-bold uppercase tracking-wider text-amber-400">
              · Finalizado
            </span>
          )}
        </div>

        {/* Métricas en línea sin cajas */}
        <div
          aria-label="Resumen de disponibilidad"
          className="hidden items-center divide-x divide-neutral-800 lg:flex"
        >
          <div className="flex items-baseline gap-1.5 px-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Libres
            </span>
            {cargando ? (
              <span className="inline-block h-3.5 w-6 animate-pulse rounded bg-neutral-800" />
            ) : (
              <strong className="font-mono text-sm font-black tabular-nums text-amber-400">
                {gallosSinPelea.length}
              </strong>
            )}
          </div>

          <div className="flex items-baseline gap-1.5 px-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Combates
            </span>
            {cargando ? (
              <span className="inline-block h-3.5 w-8 animate-pulse rounded bg-neutral-800" />
            ) : (
              <strong className="font-mono text-sm font-black tabular-nums text-emerald-400">
                {peleasExistentes.length}
                <span className="ml-1 text-[10px] font-semibold text-neutral-500">
                  ({totalOficiales}/{totalLibres})
                </span>
              </strong>
            )}
          </div>

          <div className="flex items-baseline gap-1.5 px-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Asignados
            </span>
            {cargando ? (
              <span className="inline-block h-3.5 w-8 animate-pulse rounded bg-neutral-800" />
            ) : (
              <strong className="font-mono text-sm font-black tabular-nums text-neutral-200">
                {gallosConPeleaIds.size}/{gallosAptos.length}
              </strong>
            )}
          </div>

          <div className="flex items-baseline gap-1.5 px-3">
            <span className="text-[10px] font-bold uppercase tracking-wider text-neutral-500">
              Margen
            </span>
            <strong className="font-mono text-sm font-black tabular-nums text-neutral-200">
              ±{toleranciaGramos}g
            </strong>
          </div>
        </div>

        {/* Acciones de cabecera */}
        <div className="flex shrink-0 items-center gap-2">
          <button
            type="button"
            aria-controls="panel-combates"
            aria-expanded={vistaCombates}
            onClick={() => setVistaCombates((actual) => !actual)}
            className="inline-flex h-8 items-center gap-1.5 rounded-md border border-neutral-800 bg-neutral-900 px-2.5 text-xs font-bold text-neutral-300 transition-colors hover:border-neutral-700 hover:text-white"
          >
            <span>
              {vistaCombates ? "Volver al cotejo" : `Combates (${peleasExistentes.length})`}
            </span>
            <IconoFlechaDerecha
              className={`h-3.5 w-3.5 transition-transform ${
                vistaCombates ? "rotate-180" : ""
              }`}
            />
          </button>
        </div>
      </header>

      {/* Franja KPI compacta solo en móvil/tablet (< lg) */}
      <div className="grid shrink-0 grid-cols-4 divide-x divide-neutral-800 border-b border-neutral-800 bg-neutral-900/40 text-center lg:hidden">
          <div className="px-2 py-1">
            <span className="block text-[9px] font-bold uppercase text-neutral-500">
              Libres
            </span>
            <strong className="font-mono text-xs font-black tabular-nums text-amber-400">
              {cargando ? "—" : gallosSinPelea.length}
            </strong>
          </div>
          <div className="px-2 py-1">
            <span className="block text-[9px] font-bold uppercase text-neutral-500">
              Combates
            </span>
            <strong className="font-mono text-xs font-black tabular-nums text-emerald-400">
              {cargando ? "—" : peleasExistentes.length}
            </strong>
          </div>
          <div className="px-2 py-1">
            <span className="block text-[9px] font-bold uppercase text-neutral-500">
              Asignados
            </span>
            <strong className="font-mono text-xs font-black tabular-nums text-neutral-200">
              {cargando
                ? "—"
                : `${gallosConPeleaIds.size}/${gallosAptos.length}`}
            </strong>
          </div>
          <div className="px-2 py-1">
            <span className="block text-[9px] font-bold uppercase text-neutral-500">
              Margen
            </span>
            <strong className="font-mono text-xs font-black tabular-nums text-neutral-200">
              ±{toleranciaGramos}g
            </strong>
          </div>
      </div>

      {/* 2. ÁREA PRINCIPAL */}
      {vistaCombates ? (
        <div
          id="panel-combates"
          className="flex min-h-0 flex-1 flex-col gap-3 overflow-hidden p-3 sm:p-4"
        >
          {/* PARTE SUPERIOR DEL BOCETO: [ ROJO ]  vs  [ AZUL ] */}
          <div
            aria-label="Peleas que se están disputando"
            className="grid shrink-0 grid-cols-1 items-stretch gap-2.5 sm:grid-cols-[1fr_auto_1fr] sm:gap-4"
          >
            <section className="flex min-h-[6.5rem] max-h-36 min-w-0 flex-col overflow-hidden rounded-lg border border-rose-500/40 bg-rose-500/[0.06] p-3">
              <div className="flex shrink-0 items-center justify-between gap-2">
                <h2 className="m-0 text-xs font-black uppercase tracking-wider text-rose-400">
                  Rojo
                </h2>
                <span className="text-[10px] font-bold uppercase tracking-wider text-rose-300/80">
                  {peleasEnCurso.length > 0 ? "En ruedo" : "Sin pelea activa"}
                </span>
              </div>
              <div className="mt-1.5 min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain">
                {peleasEnCurso.length === 0 ? (
                  <p className="m-0 text-xs text-neutral-500">
                    No hay pelea en curso en la esquina roja.
                  </p>
                ) : (
                  peleasEnCurso.map((pelea) => {
                    const gallo = pelea.galloRojo;
                    return (
                      <div key={pelea.id} className="space-y-0.5">
                        <div className="flex min-w-0 items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold text-neutral-100">
                            {resaltarCoincidencias(
                              `#${pelea.numeroPelea} · Anillo ${
                                gallo?.numeroAnillo ?? pelea.galloRojoId
                              }`,
                              busquedaCombates
                            )}
                          </span>
                          <span className="shrink-0 rounded border border-rose-500/30 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                            {pelea.estado === "Pausada"
                              ? "Pausada"
                              : "En juego"}
                          </span>
                        </div>
                        <p className="m-0 truncate text-[11px] text-neutral-400">
                          {resaltarCoincidencias(
                            gallo?.galpon?.nombreGalpon ?? "Galpon no disponible",
                            busquedaCombates
                          )}{" "}
                          ·{" "}
                          <strong className="font-mono text-amber-400">
                            {resaltarCoincidencias(
                              `${gallo?.pesoGramos ?? "—"} g`,
                              busquedaCombates
                            )}
                          </strong>
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </section>

            <div className="flex items-center justify-center py-0.5 sm:px-1">
              <span className="font-mono text-xs font-black uppercase tracking-widest text-neutral-400 sm:text-sm">
                vs
              </span>
            </div>

            <section className="flex min-h-[6.5rem] max-h-36 min-w-0 flex-col overflow-hidden rounded-lg border border-sky-500/40 bg-sky-500/[0.06] p-3">
              <div className="flex shrink-0 items-center justify-between gap-2">
                <h2 className="m-0 text-xs font-black uppercase tracking-wider text-sky-400">
                  Azul
                </h2>
                <span className="text-[10px] font-bold uppercase tracking-wider text-sky-300/80">
                  {peleasEnCurso.length > 0 ? "En ruedo" : "Sin pelea activa"}
                </span>
              </div>
              <div className="mt-1.5 min-h-0 flex-1 space-y-1.5 overflow-y-auto overscroll-contain">
                {peleasEnCurso.length === 0 ? (
                  <p className="m-0 text-xs text-neutral-500">
                    No hay pelea en curso en la esquina azul.
                  </p>
                ) : (
                  peleasEnCurso.map((pelea) => {
                    const gallo = pelea.galloAzul;
                    return (
                      <div key={pelea.id} className="space-y-0.5">
                        <div className="flex min-w-0 items-center justify-between gap-2">
                          <span className="truncate text-xs font-bold text-neutral-100">
                            {resaltarCoincidencias(
                              `#${pelea.numeroPelea} · Anillo ${
                                gallo?.numeroAnillo ?? pelea.galloAzulId
                              }`,
                              busquedaCombates
                            )}
                          </span>
                          <span className="shrink-0 rounded border border-sky-500/30 bg-sky-500/15 px-1.5 py-0.5 text-[10px] font-bold text-sky-300">
                            {pelea.estado === "Pausada"
                              ? "Pausada"
                              : "En juego"}
                          </span>
                        </div>
                        <p className="m-0 truncate text-[11px] text-neutral-400">
                          {resaltarCoincidencias(
                            gallo?.galpon?.nombreGalpon ?? "Galpon no disponible",
                            busquedaCombates
                          )}{" "}
                          ·{" "}
                          <strong className="font-mono text-amber-400">
                            {resaltarCoincidencias(
                              `${gallo?.pesoGramos ?? "—"} g`,
                              busquedaCombates
                            )}
                          </strong>
                        </p>
                      </div>
                    );
                  })
                )}
              </div>
            </section>
          </div>

          {/* PARTE INFERIOR DEL BOCETO: Contenedor con cabecera (faltan/terminadas a la izq, buscar a la der) y cuadro de lista */}
          <div className="flex min-h-0 flex-1 flex-col gap-2.5 overflow-hidden rounded-lg border border-neutral-800 bg-neutral-900/20 p-3">
            <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
              {/* Recuadro izquierdo: peleas que faltan y cuántas ya terminaron */}
              <div className="flex flex-wrap items-center gap-3 rounded-md border border-neutral-800 bg-neutral-900 px-3 py-1.5 text-xs">
                <span className="text-neutral-400">
                  Faltan:{" "}
                  <strong className="font-mono font-black tabular-nums text-amber-400">
                    {peleasPendientes.length}
                  </strong>
                </span>
                <span className="text-neutral-700" aria-hidden="true">
                  ·
                </span>
                <span className="text-neutral-400">
                  Terminadas:{" "}
                  <strong className="font-mono font-black tabular-nums text-emerald-400">
                    {totalPeleasTerminadas}
                  </strong>
                </span>
                <span className="text-neutral-700" aria-hidden="true">
                  ·
                </span>
                <span className="text-neutral-500">
                  Total:{" "}
                  <strong className="font-mono font-bold tabular-nums text-neutral-200">
                    {peleasExistentes.length}
                  </strong>
                </span>
                {busquedaCombates.trim() && (
                  <>
                    <span className="text-neutral-700" aria-hidden="true">
                      ·
                    </span>
                    <span className="text-neutral-400">
                      Coincidencias:{" "}
                      <strong className="font-mono font-bold tabular-nums text-neutral-100">
                        {peleasFiltradas.length}
                      </strong>
                    </span>
                  </>
                )}
              </div>

              {/* Recuadro derecho: buscador */}
              <div className="relative flex w-full items-center sm:max-w-xs md:max-w-sm">
                <IconoBuscar className="pointer-events-none absolute left-2.5 h-3.5 w-3.5 text-neutral-500" />
                <input
                  ref={refBuscadorCombates}
                  type="search"
                  value={busquedaCombates}
                  onChange={(evento) => setBusquedaCombates(evento.target.value)}
                  placeholder="Buscar pelea, anillo, galpon o peso..."
                  aria-label="Buscar combates"
                  autoComplete="off"
                  className="h-8 w-full rounded-md border border-neutral-800 bg-neutral-900 pl-8 pr-8 text-xs text-neutral-100 placeholder:text-neutral-500 focus:border-amber-500/70 focus:outline-none"
                />
                {busquedaCombates && (
                  <button
                    type="button"
                    onClick={() => setBusquedaCombates("")}
                    aria-label="Limpiar búsqueda de combates"
                    className="absolute right-1.5 flex h-5 w-5 items-center justify-center rounded text-neutral-500 hover:text-white"
                  >
                    <IconoCruz className="h-3 w-3" />
                  </button>
                )}
              </div>
            </div>

            {/* Cuadro interior del listado con scroll */}
            <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain rounded-md border border-neutral-800 bg-neutral-950">
              {cargando ? (
                <div className="p-4 text-center text-xs text-neutral-500">
                  Cargando combates...
                </div>
              ) : peleasFiltradas.length === 0 ? (
                <div className="p-6 text-center text-xs text-neutral-500">
                  {peleasExistentes.length === 0
                    ? "Todavía no hay combates registrados."
                    : "No se encontraron combates con esa búsqueda."}
                </div>
              ) : (
                <div className="divide-y divide-neutral-800/80">
                  {peleasFiltradas.map((pelea) => {
                    const textoRojo = obtenerDescripcionLadoPelea(pelea, "Rojo");
                    const textoAzul = obtenerDescripcionLadoPelea(pelea, "Azul");
                    const textoEstado = obtenerEtiquetaEstadoPelea(pelea.estado);

                    return (
                      <article
                        key={pelea.id}
                        className="px-3 py-2.5 transition-colors hover:bg-white/[0.02] sm:px-4"
                      >
                        <div className="mb-1 flex flex-wrap items-center justify-between gap-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <strong className="font-mono text-xs font-black text-neutral-100">
                              {resaltarCoincidencias(
                                `Pelea #${pelea.numeroPelea}`,
                                busquedaCombates
                              )}
                            </strong>
                            <span className="rounded border border-neutral-800 bg-neutral-900 px-1.5 py-0.5 text-[10px] font-semibold text-neutral-300">
                              {resaltarCoincidencias(
                                textoEstado,
                                busquedaCombates
                              )}
                            </span>
                            <span className="text-[10px] text-neutral-500">
                              {resaltarCoincidencias(
                                pelea.esPactoManual
                                  ? "Pacto manual"
                                  : "Automática",
                                busquedaCombates
                              )}
                            </span>
                          </div>
                          <span className="font-mono text-[10px] text-neutral-500">
                            Diferencia: ±
                            {resaltarCoincidencias(
                              String(pelea.diferenciaPesoGramos),
                              busquedaCombates
                            )}{" "}
                            g
                          </span>
                        </div>
                        <div className="grid grid-cols-1 gap-x-4 gap-y-1 text-[11px] sm:grid-cols-2">
                          <span className="min-w-0 truncate text-rose-300">
                            {resaltarCoincidencias(textoRojo, busquedaCombates)}
                          </span>
                          <span className="min-w-0 truncate text-sky-300">
                            {resaltarCoincidencias(textoAzul, busquedaCombates)}
                          </span>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </div>
      ) : (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden">
          {/* Pestañas solo en pantallas < lg */}
          <div
            role="tablist"
            aria-label="Secciones de emparejamiento"
            className="grid shrink-0 grid-cols-2 border-b border-neutral-800 lg:hidden"
          >
            <button
              type="button"
              role="tab"
              aria-selected={tabMovil === "disponibles"}
              onClick={() => setTabMovil("disponibles")}
              className={`border-b-2 py-2 text-xs font-bold transition-colors ${
                tabMovil === "disponibles"
                  ? "border-amber-400 text-amber-400"
                  : "border-transparent text-neutral-500"
              }`}
            >
              Disponibles ({gallosSinPelea.length})
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={tabMovil === "pacto"}
              onClick={() => setTabMovil("pacto")}
              className={`border-b-2 py-2 text-xs font-bold transition-colors ${
                tabMovil === "pacto"
                  ? "border-amber-400 text-amber-400"
                  : "border-transparent text-neutral-500"
              }`}
            >
              Pacto manual ({esquinasSeleccionadas}/2)
            </button>
          </div>

          <div className="grid min-h-0 flex-1 grid-cols-1 overflow-hidden lg:grid-cols-12 lg:divide-x lg:divide-neutral-800">
            {/* PARTICIÓN IZQUIERDA (7 cols): Buscador alfanumérico + Ejemplares disponibles */}
            <section
              className={`min-h-0 flex-col overflow-hidden lg:col-span-7 ${
                tabMovil === "disponibles" ? "flex" : "hidden lg:flex"
              }`}
            >
              <div className="flex shrink-0 items-center gap-2 border-b border-neutral-800 px-4 py-2">
                <div className="relative min-w-0 flex-1">
                  <IconoBuscar className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-neutral-500" />
                  <input
                    ref={refBuscador}
                    type="text"
                    value={busqueda}
                    onChange={(e) => setBusqueda(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === "Escape") setBusqueda("");
                    }}
                    placeholder="Buscar por anillo, jaula, peso, galpon o dueño..."
                    aria-label="Buscar ejemplar disponible"
                    autoComplete="off"
                    className="h-8 w-full rounded-md border border-neutral-800 bg-neutral-900 pl-8 pr-7 text-xs text-neutral-100 placeholder:text-neutral-600 focus:border-amber-500/70 focus:outline-none"
                  />
                  {busqueda ? (
                    <button
                      type="button"
                      onMouseDown={(e) => e.preventDefault()}
                      onClick={() => {
                        setBusqueda("");
                        refBuscador.current?.focus();
                      }}
                      aria-label="Limpiar búsqueda"
                      className="absolute right-1.5 top-1/2 flex h-5 w-5 -translate-y-1/2 items-center justify-center rounded text-neutral-500 hover:text-white"
                    >
                      <IconoCruz className="h-3 w-3" />
                    </button>
                  ) : (
                    <kbd className="pointer-events-none absolute right-2 top-1/2 hidden -translate-y-1/2 rounded border border-neutral-800 bg-neutral-950 px-1 font-mono text-[10px] text-neutral-600 sm:inline-block">
                      /
                    </kbd>
                  )}
                </div>

                {galloReferencia && (
                  <button
                    type="button"
                    aria-pressed={soloCompatiblesActivo}
                    onClick={() => setSoloCompatibles((v) => !v)}
                    className={`h-8 shrink-0 rounded-md border px-2.5 text-[11px] font-bold transition-colors ${
                      soloCompatiblesActivo
                        ? "border-emerald-500/50 bg-emerald-500/15 text-emerald-300"
                        : "border-neutral-800 bg-neutral-900 text-neutral-400 hover:text-neutral-200"
                    }`}
                  >
                    ±{toleranciaGramos}g
                  </button>
                )}
              </div>

              {galloReferencia && (
                <div className="flex shrink-0 items-center justify-between gap-2 border-b border-neutral-800/80 bg-neutral-900/40 px-4 py-1.5 text-[11px] text-neutral-400">
                  <span className="truncate">
                    Comparando vs{" "}
                    <strong className="text-neutral-200">
                      Anillo {galloReferencia.numeroAnillo} (
                      {galloReferencia.pesoGramos}g)
                    </strong>
                  </span>
                  {!torneoFinalizado && (
                    <button
                      type="button"
                      onClick={sugerirRivalOptimo}
                      className="shrink-0 font-bold text-amber-400 hover:underline"
                    >
                      Sugerir rival
                    </button>
                  )}
                </div>
              )}

              {/* Scroll únicamente dentro del listado */}
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain">
                {cargando ? (
                  <SkeletonListaDisponibles />
                ) : gallosFiltrados.length === 0 ? (
                  <div className="flex h-full flex-col items-center justify-center gap-2 px-6 text-center">
                    <IconoCheck className="h-7 w-7 text-neutral-600" />
                    <p className="m-0 text-xs font-bold text-neutral-300">
                      {gallosSinPelea.length === 0
                        ? "No quedan ejemplares libres sin pareja."
                        : "Sin coincidencias para tu búsqueda."}
                    </p>
                    {(busqueda || soloCompatiblesActivo) && (
                      <button
                        type="button"
                        onClick={() => {
                          setBusqueda("");
                          setSoloCompatibles(false);
                        }}
                        className="mt-1 rounded-md border border-neutral-800 bg-neutral-900 px-3 py-1 text-[11px] font-bold text-neutral-300 hover:text-white"
                      >
                        Limpiar búsqueda
                      </button>
                    )}
                  </div>
                ) : (
                  <div className="divide-y divide-neutral-800/80">
                    {gallosFiltrados.map((g) => {
                      const esRojo = g.id === galloRojoId;
                      const esAzul = g.id === galloAzulId;
                      const bloqueadoPorGalpon =
                        Boolean(galloReferencia) &&
                        g.id !== galloReferencia?.id &&
                        esMismoDuenioOGalpon(galloReferencia, g);
                      const deltaPeso =
                        galloReferencia && g.id !== galloReferencia.id
                          ? Math.abs(g.pesoGramos - galloReferencia.pesoGramos)
                          : null;

                      return (
                        <FilaEjemplar
                          key={g.id}
                          gallo={g}
                          esRojo={esRojo}
                          esAzul={esAzul}
                          bloqueadoPorGalpon={bloqueadoPorGalpon}
                          deltaPeso={deltaPeso}
                          dentroTolerancia={
                            deltaPeso !== null && deltaPeso <= toleranciaGramos
                          }
                          torneoFinalizado={torneoFinalizado}
                          deshabilitarRoja={
                            bloqueadoPorGalpon && Boolean(galloAzulSeleccionado)
                          }
                          deshabilitarAzul={
                            bloqueadoPorGalpon && Boolean(galloRojoSeleccionado)
                          }
                          alAsignar={asignarEsquina}
                        />
                      );
                    })}
                  </div>
                )}
              </div>
            </section>

            {/* PARTICIÓN DERECHA (5 cols): Resumen de Pacto Manual (solo lectura) */}
            <section
              className={`min-h-0 flex-col overflow-hidden bg-neutral-900/20 lg:col-span-5 ${
                tabMovil === "pacto" ? "flex" : "hidden lg:flex"
              }`}
            >
              {/* Cabecera de Pacto Manual: aquí se muestran todos los mensajes de estado y validación */}
              <div className="flex min-h-[40px] shrink-0 items-center gap-2 border-b border-neutral-800 px-4 py-2">
                <div className="flex min-w-0 flex-1 items-center justify-between gap-2">
                  {conflictoMismoDuenio ? (
                    <span
                      role="alert"
                      className="inline-flex min-w-0 items-center gap-1.5 text-[11px] font-bold text-red-400"
                    >
                      <IconoAlerta className="h-3.5 w-3.5 shrink-0" />
                      <span className="break-words">
                        Bloqueado: misma galpon o titular
                      </span>
                    </span>
                  ) : diferenciaSeleccion !== null ? (
                    <span
                      className={`font-mono text-[11px] font-bold tabular-nums ${
                        diferenciaSeleccion <= toleranciaGramos
                          ? "text-emerald-400"
                          : "text-amber-400"
                      }`}
                    >
                      ±{diferenciaSeleccion}g ·{" "}
                      {diferenciaSeleccion <= toleranciaGramos
                        ? "En tolerancia"
                        : "Supera margen"}
                    </span>
                  ) : null}

                  {galloReferencia && !torneoFinalizado && !mensajeEstado && (
                    <button
                      type="button"
                      onClick={sugerirRivalOptimo}
                      className="shrink-0 text-[11px] font-bold text-amber-400 hover:underline"
                    >
                      Sugerir rival
                    </button>
                  )}

                  {esquinasSeleccionadas > 0 && (
                    <button
                      type="button"
                      onClick={limpiarSeleccion}
                      className="shrink-0 text-[11px] font-semibold text-neutral-400 hover:text-white"
                    >
                      Limpiar
                    </button>
                  )}
                </div>
              </div>

              <form
                onSubmit={manejarPacto}
                className="flex min-h-0 flex-1 flex-col justify-between overflow-hidden"
              >
                <div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain p-4">
                  {/* Esquina Roja (solo muestra el ejemplar elegido) */}
                  <div className="border-l-[3px] border-rose-500 pl-3">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-rose-400">
                        Esquina Roja
                      </span>
                      {galloRojoSeleccionado && (
                        <div className="flex items-center gap-2">
                          <strong className="font-mono text-xs font-black tabular-nums text-amber-400">
                            {galloRojoSeleccionado.pesoGramos} g
                          </strong>
                          <button
                            type="button"
                            onClick={() => setGalloRojoIdRaw(0)}
                            aria-label="Quitar ejemplar de esquina roja"
                            className="rounded p-0.5 text-neutral-500 transition-colors hover:bg-neutral-800 hover:text-white"
                          >
                            <IconoCruz className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>

                    {galloRojoSeleccionado ? (
                      <div className="rounded-md border border-neutral-800 bg-neutral-900/70 px-3 py-2">
                        <p className="m-0 truncate text-xs font-bold text-neutral-100">
                          {galloRojoSeleccionado.galpon?.nombreGalpon ||
                            `Galpon #${galloRojoSeleccionado.galponId}`}
                        </p>
                        <p className="m-0 mt-0.5 truncate font-mono text-[11px] text-neutral-400">
                          Anillo {galloRojoSeleccionado.numeroAnillo} · J#
                          {galloRojoSeleccionado.casillaJaula}
                          {galloRojoSeleccionado.colorPluma
                            ? ` · ${galloRojoSeleccionado.colorPluma}`
                            : ""}
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-md border border-dashed border-neutral-800 px-3 py-2.5 text-xs text-neutral-600">
                        Sin asignar — elige Roja en la lista
                      </div>
                    )}
                  </div>

                  {/* Esquina Azul (solo muestra el ejemplar elegido) */}
                  <div className="border-l-[3px] border-sky-500 pl-3">
                    <div className="mb-1 flex items-center justify-between gap-2">
                      <span className="text-[11px] font-extrabold uppercase tracking-wider text-sky-400">
                        Esquina Azul
                      </span>
                      {galloAzulSeleccionado && (
                        <div className="flex items-center gap-2">
                          <strong className="font-mono text-xs font-black tabular-nums text-amber-400">
                            {galloAzulSeleccionado.pesoGramos} g
                          </strong>
                          <button
                            type="button"
                            onClick={() => setGalloAzulIdRaw(0)}
                            aria-label="Quitar ejemplar de esquina azul"
                            className="rounded p-0.5 text-neutral-500 transition-colors hover:bg-neutral-800 hover:text-white"
                          >
                            <IconoCruz className="h-3 w-3" />
                          </button>
                        </div>
                      )}
                    </div>

                    {galloAzulSeleccionado ? (
                      <div className="rounded-md border border-neutral-800 bg-neutral-900/70 px-3 py-2">
                        <p className="m-0 truncate text-xs font-bold text-neutral-100">
                          {galloAzulSeleccionado.galpon?.nombreGalpon ||
                            `Galpon #${galloAzulSeleccionado.galponId}`}
                        </p>
                        <p className="m-0 mt-0.5 truncate font-mono text-[11px] text-neutral-400">
                          Anillo {galloAzulSeleccionado.numeroAnillo} · J#
                          {galloAzulSeleccionado.casillaJaula}
                          {galloAzulSeleccionado.colorPluma
                            ? ` · ${galloAzulSeleccionado.colorPluma}`
                            : ""}
                        </p>
                      </div>
                    ) : (
                      <div className="rounded-md border border-dashed border-neutral-800 px-3 py-2.5 text-xs text-neutral-600">
                        Sin asignar — elige Azul en la lista
                      </div>
                    )}
                  </div>

                  {/* Observación */}
                  <div>
                    <label
                      htmlFor="observacion-pacto"
                      className="mb-1 block text-[11px] font-bold uppercase tracking-wider text-neutral-400"
                    >
                      Observación (opcional)
                    </label>
                    <input
                      id="observacion-pacto"
                      type="text"
                      maxLength={180}
                      value={observacionPacto}
                      onChange={(e) => setObservacionPacto(e.target.value)}
                      disabled={torneoFinalizado}
                      placeholder="Ej. Pacto aceptado con ventaja de 20 g"
                      className="h-9 w-full rounded-md border border-neutral-800 bg-neutral-900 px-2.5 text-xs text-neutral-100 placeholder:text-neutral-600 focus:border-amber-500/70 focus:outline-none disabled:opacity-50"
                    />
                  </div>
                </div>

                {/* Pie fijo limpio (solo botón de confirmación) */}
                <div className="shrink-0 border-t border-neutral-800 px-4 py-3">
                  <button
                    type="submit"
                    disabled={
                      guardandoPacto ||
                      torneoFinalizado ||
                      !galloRojoSeleccionado ||
                      !galloAzulSeleccionado ||
                      conflictoMismoDuenio
                    }
                    className="flex h-9 w-full items-center justify-center gap-2 rounded-md bg-emerald-500 px-4 text-xs font-black text-neutral-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-neutral-800 disabled:text-neutral-500"
                  >
                    <IconoEspadas className="h-4 w-4" />
                    <span>
                      {guardandoPacto
                        ? "Registrando pacto..."
                        : "Confirmar pacto manual"}
                    </span>
                  </button>
                </div>
              </form>
            </section>
          </div>
        </div>
      )}
    </div>
  );
}