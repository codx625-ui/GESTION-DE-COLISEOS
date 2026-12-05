"use client";

import React, { useCallback, useEffect, useRef, useState, Suspense } from "react";
import { useSearchParams } from "next/navigation";
import { useEvento } from "@/contexto/EventoContexto";
import { EsqueletoCarga } from "@/componentes/comunes/EsqueletoCarga";
import { apiGallera, ErrorApi } from "@/servicios/apiServicio";
import { esRolDirectivo, PeleaCombate } from "@/types/gallera";
import { AnclaReloj, ConsolaJuezRuedo } from "@/componentes/etapa2/ConsolaJuezRuedo";
import {
  IconoCheck,
  IconoEspadas,
  IconoFuego,
  IconoRotar,
} from "@/componentes/comunes/Iconos";
import { ProtectorRuta } from "@/componentes/comunes/ProtectorRuta";
import { useModoAdministrador } from "@/contexto/ModoAdministradorContexto";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import { useRefrescoSupervision } from "@/servicios/useRefrescoSupervision";
import { useTorneoEnVivo } from "@/servicios/useTorneoEnVivo";
import { useAutenticacion } from "@/contexto/AutenticacionContexto";

type FiltroPeleasRuedo = "todas" | "pendientes" | "finalizadas";

function esPeleaCerrada(pelea: PeleaCombate): boolean {
  return pelea.estado === "Finalizada" || pelea.estado === "Descalificada";
}

function elegirPeleaPrioritaria(
  lista: PeleaCombate[],
  idParametro: string | null,
  soloPeleaActiva: boolean = false
): PeleaCombate | null {
  if (lista.length === 0) return null;

  if (!soloPeleaActiva && idParametro) {
    const buscada = lista.find((p) => p.id === Number(idParametro));
    if (buscada) return buscada;
  }

  const enCurso = lista.find(
    (p) => p.estado === "EnRuedo" || p.estado === "Pausada"
  );
  if (enCurso) return enCurso;

  const pendiente = lista.find((p) => !esPeleaCerrada(p));
  return pendiente || lista[0];
}

function construirAnclaDesdePelea(pelea: PeleaCombate, marcaMs: number): AnclaReloj {
  return {
    peleaId: pelea.id,
    estado: pelea.estado,
    versionRegistro: pelea.versionRegistro,
    fechaInicioReloj: pelea.fechaInicioReloj,
    duracionBase: pelea.duracionSegundos || 0,
    marcaMs,
  };
}

function ContenidoRuedo() {
  const searchParams = useSearchParams();
  const idPeleaParam = searchParams.get("peleaId");
  const { eventoActual } = useEvento();
  const { sesion } = useAutenticacion();
  const { esModoSupervision } = useModoAdministrador();
  const idEventoActual = eventoActual?.id;
  const esJuezProfesional = sesion?.rol === "JuezPelea";
  const esOperadorDirectivo = esRolDirectivo(sesion?.rol);
  const debeOcultarSelectorPeleas =
    esJuezProfesional || esOperadorDirectivo;

  const [peleas, setPeleas] = useState<PeleaCombate[]>([]);
  const [peleaSeleccionada, setPeleaSeleccionada] = useState<PeleaCombate | null>(null);
  const [anclaReloj, setAnclaReloj] = useState<AnclaReloj | null>(null);
  const [filtroEstado, setFiltroEstado] = useState<FiltroPeleasRuedo>("todas");
  const [cargando, setCargando] = useState<boolean>(true);
  const [mensajeFallo, setMensajeFallo] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const idPeleaSeleccionadaRef = useRef<number | undefined>(undefined);
  const anclaRelojRef = useRef<AnclaReloj | null>(null);
  const eventoIdAplicadoRef = useRef<number | undefined>(undefined);
  const parametroAplicadoRef = useRef<string | null>(null);
  const temporizadorMensajeRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const actualizarAncla = useCallback((pelea: PeleaCombate | null, esRefresco: boolean) => {
    if (!pelea) {
      anclaRelojRef.current = null;
      setAnclaReloj(null);
      return;
    }

    const ahora = Date.now();
    const anterior = anclaRelojRef.current;
    const mismoRelojActivo =
      esRefresco &&
      anterior &&
      anterior.peleaId === pelea.id &&
      anterior.estado === "EnRuedo" &&
      pelea.estado === "EnRuedo" &&
      anterior.versionRegistro === pelea.versionRegistro &&
      anterior.fechaInicioReloj === pelea.fechaInicioReloj;

    if (mismoRelojActivo) {
      const estimadoLocal =
        anterior.duracionBase + Math.max(0, Math.floor((ahora - anterior.marcaMs) / 1000));
      if (Math.abs((pelea.duracionSegundos || 0) - estimadoLocal) <= 1) {
        return;
      }
    }

    const nuevaAncla = construirAnclaDesdePelea(pelea, ahora);
    anclaRelojRef.current = nuevaAncla;
    setAnclaReloj(nuevaAncla);
  }, []);

  const seleccionarPeleaManual = useCallback(
    (pelea: PeleaCombate) => {
      if (debeOcultarSelectorPeleas) return;
      idPeleaSeleccionadaRef.current = pelea.id;
      setPeleaSeleccionada(pelea);
      actualizarAncla(pelea, false);
      setError(null);
    },
    [actualizarAncla, debeOcultarSelectorPeleas]
  );

  const aplicarListaPeleas = useCallback(
    (lista: PeleaCombate[], opciones: { respetarSeleccionActual: boolean }) => {
      setPeleas(lista);
      if (lista.length === 0) {
        idPeleaSeleccionadaRef.current = undefined;
        setPeleaSeleccionada(null);
        actualizarAncla(null, false);
        return;
      }

      const idActual = idPeleaSeleccionadaRef.current;
      let objetivo: PeleaCombate | null = null;
      let conservarFaseReloj = false;

      if (opciones.respetarSeleccionActual && idActual !== undefined) {
        const encontrada = lista.find((p) => p.id === idActual);
        if (encontrada) {
          objetivo = encontrada;
          conservarFaseReloj = true;
        }
      }

      if (!objetivo) {
        objetivo = elegirPeleaPrioritaria(
          lista,
          idPeleaParam,
          debeOcultarSelectorPeleas
        );
      }

      idPeleaSeleccionadaRef.current = objetivo?.id;
      setPeleaSeleccionada(objetivo);
      actualizarAncla(objetivo, conservarFaseReloj);
    },
    [actualizarAncla, idPeleaParam, debeOcultarSelectorPeleas]
  );

  const refrescarPeleas = useCallback(
    async (evId: number, respetarSeleccionActual = true) => {
      try {
        const lista = await apiGallera.obtenerPeleas(evId);
        aplicarListaPeleas(lista, { respetarSeleccionActual });
        setError(null);
      } catch (err: unknown) {
        setError(
          err instanceof Error
            ? err.message
            : "Error al sincronizar las peleas del ruedo."
        );
      }
    },
    [aplicarListaPeleas]
  );

  const actualizarDatosSupervision = useCallback(async () => {
    if (idEventoActual) {
      await refrescarPeleas(idEventoActual, true);
    }
  }, [idEventoActual, refrescarPeleas]);

  useRefrescoSupervision(Boolean(idEventoActual), actualizarDatosSupervision);

  const manejarEventoTorneoEnVivo = useCallback(() => {
    if (idEventoActual) {
      void refrescarPeleas(idEventoActual, true);
    }
  }, [idEventoActual, refrescarPeleas]);

  useTorneoEnVivo({
    eventoId: idEventoActual,
    habilitado: Boolean(idEventoActual),
    alRecibirActualizacion: manejarEventoTorneoEnVivo,
    alFallbackPeriodico: manejarEventoTorneoEnVivo,
  });

  useEffect(() => {
    return () => {
      if (temporizadorMensajeRef.current) {
        clearTimeout(temporizadorMensajeRef.current);
      }
    };
  }, []);

  useEffect(() => {
    let cancelado = false;

    const cambioEvento = eventoIdAplicadoRef.current !== idEventoActual;
    const cambioParametro = parametroAplicadoRef.current !== idPeleaParam;
    if (cambioEvento) {
      eventoIdAplicadoRef.current = idEventoActual;
      idPeleaSeleccionadaRef.current = undefined;
    }
    if (cambioParametro) {
      parametroAplicadoRef.current = idPeleaParam;
      if (idPeleaParam) {
        idPeleaSeleccionadaRef.current = Number(idPeleaParam);
      }
    }

    const cargar = async () => {
      if (!idEventoActual) {
        if (!cancelado) setCargando(false);
        return;
      }

      try {
        const lista = await apiGallera.obtenerPeleas(idEventoActual);
        if (!cancelado) {
          aplicarListaPeleas(lista, {
            respetarSeleccionActual: !cambioEvento && !cambioParametro,
          });
          setError(null);
        }
      } catch (err: unknown) {
        if (!cancelado) {
          setError(
            err instanceof Error
              ? err.message
              : "No se pudieron obtener las peleas programadas."
          );
        }
      } finally {
        if (!cancelado) setCargando(false);
      }
    };

    void cargar();
    return () => {
      cancelado = true;
    };
  }, [idEventoActual, idPeleaParam, aplicarListaPeleas]);

  const manejarActualizarReloj = async (
    id: number,
    nuevoEstado: string,
    segundos: number,
    versionRegistro?: number
  ) => {
    try {
      const peleaActualizada = await apiGallera.actualizarReloj(
        id,
        nuevoEstado,
        segundos,
        versionRegistro
      );
      idPeleaSeleccionadaRef.current = peleaActualizada.id;
      setPeleaSeleccionada(peleaActualizada);
      setPeleas((anteriores) =>
        anteriores.map((pelea) =>
          pelea.id === peleaActualizada.id ? peleaActualizada : pelea
        )
      );
      actualizarAncla(peleaActualizada, false);
      return peleaActualizada;
    } catch (err: unknown) {
      if (err instanceof ErrorApi && err.estadoHttp === 409 && idEventoActual) {
        await refrescarPeleas(idEventoActual, true);
      }
      throw err;
    }
  };

  const manejarConfigurarTiempo = async (
    id: number,
    datos: {
      sinLimiteTiempo: boolean;
      minutosLimite?: number;
      versionRegistro?: number;
    }
  ) => {
    try {
      const peleaActualizada = await apiGallera.configurarTiempoPelea(id, datos);
      idPeleaSeleccionadaRef.current = peleaActualizada.id;
      setPeleaSeleccionada(peleaActualizada);
      setPeleas((anteriores) =>
        anteriores.map((pelea) =>
          pelea.id === peleaActualizada.id ? peleaActualizada : pelea
        )
      );
      actualizarAncla(peleaActualizada, false);
      return peleaActualizada;
    } catch (err: unknown) {
      if (err instanceof ErrorApi && err.estadoHttp === 409 && idEventoActual) {
        await refrescarPeleas(idEventoActual, true);
      }
      throw err;
    }
  };

  const manejarIniciarCierreApuestas = async (id: number) => {
    const peleaActualizada = await apiGallera.iniciarCierreApuestasPelea(id);
    idPeleaSeleccionadaRef.current = peleaActualizada.id;
    setPeleaSeleccionada(peleaActualizada);
    setPeleas((anteriores) =>
      anteriores.map((pelea) =>
        pelea.id === peleaActualizada.id ? peleaActualizada : pelea
      )
    );
    return peleaActualizada;
  };

  const manejarRegistrarDictamen = async (
    id: number,
    datos: {
      resultado: string;
      galloGanadorId?: number;
      duracionSegundos: number;
      motivoFin: string;
      notasJuez?: string;
      versionRegistro?: number;
    }
  ) => {
    try {
      const dictamen = await apiGallera.registrarDictamen(id, datos);
      idPeleaSeleccionadaRef.current = dictamen.id;
      setPeleaSeleccionada(dictamen);
      setPeleas((anteriores) =>
        anteriores.map((pelea) => (pelea.id === dictamen.id ? dictamen : pelea))
      );
      actualizarAncla(dictamen, false);

      setMensajeFallo(
        `Fallo registrado para el combate #${dictamen.numeroPelea}. Tiempo congelado: ${Math.floor(
          dictamen.duracionSegundos / 60
        )}m ${String(dictamen.duracionSegundos % 60).padStart(2, "0")}s.`
      );

      if (temporizadorMensajeRef.current) {
        clearTimeout(temporizadorMensajeRef.current);
      }
      temporizadorMensajeRef.current = setTimeout(() => setMensajeFallo(null), 6000);
    } catch (err: unknown) {
      if (err instanceof ErrorApi && err.estadoHttp === 409 && idEventoActual) {
        await refrescarPeleas(idEventoActual, true);
      }
      throw err;
    }
  };

  const eventoFinalizado = eventoActual?.estado === "Finalizado";
  const eventoInscripcionAbierta = eventoActual?.estado === "InscripcionAbierta";
  const peleasPendientes = peleas.filter((p) => !esPeleaCerrada(p));
  const peleasFinalizadas = peleas.filter((p) => esPeleaCerrada(p));
  const peleasFiltradas =
    filtroEstado === "pendientes"
      ? peleasPendientes
      : filtroEstado === "finalizadas"
        ? peleasFinalizadas
        : peleas;

  const siguientePendiente =
    peleasPendientes.find((p) => p.id !== peleaSeleccionada?.id) || null;

  useSincronizarMensajeCabecera(
    "ruedo-estado",
    error && eventoActual
      ? {
          tipo: "error",
          texto: error,
          acciones: [
            {
              etiqueta: "Reintentar",
              alEjecutar: () => void refrescarPeleas(eventoActual.id, true),
            },
          ],
          alCerrar: () => setError(null),
        }
      : mensajeFallo
        ? {
            tipo: "exito",
            texto: mensajeFallo,
            duracionMs: 6000,
            acciones:
              siguientePendiente && !debeOcultarSelectorPeleas
                ? [
                    {
                      etiqueta: `Ir a combate #${siguientePendiente.numeroPelea}`,
                      alEjecutar: () => seleccionarPeleaManual(siguientePendiente),
                    },
                  ]
                : undefined,
            alCerrar: () => setMensajeFallo(null),
          }
        : eventoFinalizado
          ? {
              tipo: "aviso",
              titulo: "Evento cerrado (solo lectura)",
              texto:
                "Puede consultar resultados, tiempos y jueces responsables sin modificar el cronómetro ni emitir fallos.",
              persistente: true,
            }
          : !eventoFinalizado && eventoInscripcionAbierta
            ? {
                tipo: "aviso",
                titulo: "Aviso operativo",
                texto:
                  "El evento aún figura en etapa de inscripción abierta.",
                persistente: true,
              }
            : null
  );

  if (!eventoActual) {
    return (
      <div className="ruedo-pantalla ruedo-tarjeta bg-zinc-900 border border-zinc-800 rounded-3xl p-10 text-center text-zinc-400">
        <p className="text-lg font-bold text-zinc-200 mb-2">
          No hay ningún evento activo seleccionado.
        </p>
        <p className="text-sm">
          Seleccione un Derbi en la cabecera superior para acceder al control de ruedo.
        </p>
      </div>
    );
  }

  const galponRojaTitulo =
    peleaSeleccionada?.galloRojo?.galpon?.nombreGalpon || "Esquina Roja";
  const galponAzulTitulo =
    peleaSeleccionada?.galloAzul?.galpon?.nombreGalpon || "Esquina Azul";

  return (
    <div className="ruedo-pantalla space-y-2.5">
      {/* Selector rápido de pelea y filtros */}
      {!debeOcultarSelectorPeleas && peleas.length > 0 && (
        <div className="ruedo-tarjeta bg-zinc-900 border border-zinc-800 rounded-2xl p-2.5 sm:p-3 space-y-2">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-2.5">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-9 h-9 rounded-xl bg-red-600/20 border border-red-500/40 flex items-center justify-center text-red-400 shrink-0">
                <IconoFuego className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <p className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                  Pelea activa en pantalla ({peleasPendientes.length} pendientes de {peleas.length})
                </p>
                <p className="text-xs sm:text-sm font-bold text-white truncate">
                  {peleaSeleccionada
                    ? `Combate #${peleaSeleccionada.numeroPelea} • ${galponRojaTitulo} vs ${galponAzulTitulo}`
                    : "Seleccione un combate"}
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              {(
                [
                  { id: "todas", label: `Todas (${peleas.length})` },
                  { id: "pendientes", label: `Pendientes (${peleasPendientes.length})` },
                  { id: "finalizadas", label: `Finalizadas (${peleasFinalizadas.length})` },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  aria-pressed={filtroEstado === tab.id}
                  onClick={() => setFiltroEstado(tab.id)}
                  className={`px-2.5 py-1 rounded-lg text-[11px] font-bold border transition cursor-pointer ${
                    filtroEstado === tab.id
                      ? "bg-amber-500 text-zinc-950 border-amber-400"
                      : "ruedo-chip bg-zinc-800 text-zinc-300 border-zinc-700 hover:bg-zinc-700"
                  }`}
                >
                  {tab.label}
                </button>
              ))}

              <button
                type="button"
                aria-label="Actualizar lista de peleas"
                onClick={() => void refrescarPeleas(eventoActual.id, true)}
                className="ruedo-chip p-1.5 rounded-lg bg-zinc-800 hover:bg-zinc-700 text-zinc-300 border border-zinc-700 cursor-pointer"
                title="Sincronizar programa de combates"
              >
                <IconoRotar className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>

          <div className="flex items-center gap-1.5 overflow-x-auto pb-1">
            {peleasFiltradas.length === 0 ? (
              <span className="text-xs text-zinc-400 py-1">
                No hay combates en este filtro.
              </span>
            ) : (
              peleasFiltradas.map((p) => {
                const activa = peleaSeleccionada?.id === p.id;
                const terminada = esPeleaCerrada(p);
                const enVivo = p.estado === "EnRuedo";
                const pausada = p.estado === "Pausada";
                const esLibre = p.tipoPelea === "PactadaLibre";
                const nombreR = p.galloRojo?.galpon?.nombreGalpon || "Rojo";
                const nombreA = p.galloAzul?.galpon?.nombreGalpon || "Azul";

                return (
                  <button
                    key={p.id}
                    type="button"
                    onClick={() => seleccionarPeleaManual(p)}
                    title={`Combate #${p.numeroPelea}: ${nombreR} vs ${nombreA}`}
                    className={`px-2.5 py-1.5 rounded-xl text-xs font-bold transition flex items-center gap-1.5 shrink-0 border cursor-pointer ${
                      activa
                        ? "bg-red-600 text-white border-red-500 shadow-md shadow-red-950/60"
                        : terminada
                          ? "ruedo-chip bg-zinc-950/80 text-zinc-400 border-zinc-800 hover:text-white"
                          : pausada
                            ? "ruedo-chip bg-amber-950/50 text-amber-300 border-amber-700/60 hover:bg-amber-950"
                            : "ruedo-chip bg-zinc-800 text-zinc-200 border-zinc-700 hover:bg-zinc-700"
                    }`}
                  >
                    {enVivo && !activa && (
                      <span className="w-2 h-2 rounded-full bg-red-500 animate-ping" />
                    )}
                    <span>#{p.numeroPelea}</span>
                    {esLibre && (
                      <IconoEspadas
                        className={`w-3 h-3 ${activa ? "text-purple-100" : "text-purple-400"}`}
                      />
                    )}
                    {terminada && (
                      <IconoCheck
                        className={`w-3 h-3 ${activa ? "text-white" : "text-emerald-400"}`}
                      />
                    )}
                  </button>
                );
              })
            )}
          </div>
        </div>
      )}

      {cargando ? (
        <EsqueletoCarga
          variante="operativo"
          mensaje="Cargando consola táctica del jurado de ruedo..."
        />
      ) : (
        <ConsolaJuezRuedo
          key={peleaSeleccionada?.id ?? "sin-pelea"}
          pelea={peleaSeleccionada}
          anclaReloj={anclaReloj}
          tiempoLimiteSegundos={eventoActual.tiempoLimiteSegundos}
          duracionVentanaApuestasSegundos={
            eventoActual.duracionVentanaApuestasSegundos ?? 300
          }
          soloLectura={eventoFinalizado || esModoSupervision}
          siguientePeleaPendiente={siguientePendiente}
          alSeleccionarPelea={
            debeOcultarSelectorPeleas ? undefined : seleccionarPeleaManual
          }
          alRecargarLista={() => refrescarPeleas(eventoActual.id, true)}
          alActualizarReloj={manejarActualizarReloj}
          alConfigurarTiempo={manejarConfigurarTiempo}
          alIniciarCierreApuestas={manejarIniciarCierreApuestas}
          alRegistrarDictamen={manejarRegistrarDictamen}
        />
      )}
    </div>
  );
}

export default function PaginaRuedo() {
  return (
    <ProtectorRuta
      rolesPermitidos={["Administrador", "JuezPelea"]}
      tituloModulo="la Consola Táctil del Juez de Ruedo"
      requiereEventoActivo
      permitirEventoFinalizado
    >
      <Suspense
        fallback={
          <EsqueletoCarga
            variante="operativo"
            mensaje="Cargando consola del jurado..."
          />
        }
      >
        <ContenidoRuedo />
      </Suspense>
    </ProtectorRuta>
  );
}
