"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { FormEvent } from "react";
import {
  IconoBasura,
  IconoMas,
} from "@/componentes/comunes/Iconos";
import type {
  ApostadorFrecuente,
  PactoApuesta,
  PeticionRegistrarPactoGrupal,
  ResumenApuestasPelea,
} from "@/types/gallera";
import { CampoApostadorAutocompletado } from "./CampoApostadorAutocompletado";
import {
  type EstadoAccionFormularioPacto,
  type MensajeContextualApuesta,
  METODOS_PAGO_APUESTAS,
  esMismaPersonaCliente,
  formatearSoles,
  generarClaveIdempotencia,
} from "./utilidadesApuestas";

interface FilaParticipanteGrupal {
  claveLocal: string;
  nombreApostador: string;
  documentoIdentidad: string;
  telefono: string;
  galponId?: number | null;
  ventaTaquillaId?: number | null;
  montoSoles: string;
  metodoPago: string;
  numeroComprobante: string;
}

const CANTIDAD_PUESTOS_POR_DEFECTO = 3;

function crearFilaVacia(indice: number): FilaParticipanteGrupal {
  return {
    claveLocal: `${Date.now()}-${indice}-${Math.random().toString(36).slice(2, 6)}`,
    nombreApostador: "",
    documentoIdentidad: "",
    telefono: "",
    galponId: null,
    ventaTaquillaId: null,
    montoSoles: "",
    metodoPago: "Efectivo",
    numeroComprobante: "",
  };
}

function crearPuestosIniciales(
  cantidad = CANTIDAD_PUESTOS_POR_DEFECTO
): FilaParticipanteGrupal[] {
  return Array.from({ length: cantidad }, (_, idx) => crearFilaVacia(idx + 1));
}

function filaTieneDatos(fila: FilaParticipanteGrupal): boolean {
  const monto = Number(fila.montoSoles);
  return (
    fila.nombreApostador.trim().length > 0 ||
    (Number.isFinite(monto) && monto > 0)
  );
}

function asegurarMinimoPuestos(
  lista: FilaParticipanteGrupal[],
  minimo = CANTIDAD_PUESTOS_POR_DEFECTO
): FilaParticipanteGrupal[] {
  if (lista.length >= minimo) return lista;
  const faltantes = minimo - lista.length;
  return [
    ...lista,
    ...Array.from({ length: faltantes }, (_, idx) =>
      crearFilaVacia(lista.length + idx + 1)
    ),
  ];
}

function detectarConflictoAutocalce(
  rojos: FilaParticipanteGrupal[],
  azules: FilaParticipanteGrupal[]
): string | null {
  for (const r of rojos) {
    if (!r.nombreApostador.trim()) continue;
    for (const a of azules) {
      if (!a.nombreApostador.trim()) continue;
      if (
        esMismaPersonaCliente(
          r.nombreApostador,
          r.documentoIdentidad,
          a.nombreApostador,
          a.documentoIdentidad
        )
      ) {
        return r.nombreApostador.trim();
      }
    }
  }
  return null;
}

interface PropiedadesFormularioPactoGrupal {
  idFormulario?: string;
  pelea: ResumenApuestasPelea;
  peleaAbierta?: boolean;
  apostadoresFrecuentes: ApostadorFrecuente[];
  registrando: boolean;
  notas?: string;
  alLimpiarNotas?: () => void;
  alRegistrarPactoGrupal: (
    datos: PeticionRegistrarPactoGrupal
  ) => Promise<PactoApuesta | null>;
  alReportarErrorValidacion: (mensaje: string) => void;
  alCambiarEstadoAccion?: (estado: EstadoAccionFormularioPacto) => void;
  alCambiarMensajeContextual?: (
    mensaje: MensajeContextualApuesta | null
  ) => void;
}

export function FormularioPactoGrupal({
  idFormulario = "formulario-pacto-grupal",
  pelea,
  peleaAbierta: peleaAbiertaProp,
  apostadoresFrecuentes,
  registrando,
  notas = "",
  alLimpiarNotas,
  alRegistrarPactoGrupal,
  alReportarErrorValidacion,
  alCambiarEstadoAccion,
  alCambiarMensajeContextual,
}: PropiedadesFormularioPactoGrupal) {
  const [rojos, setRojos] = useState<FilaParticipanteGrupal[]>(() =>
    crearPuestosIniciales()
  );
  const [azules, setAzules] = useState<FilaParticipanteGrupal[]>(() =>
    crearPuestosIniciales()
  );
  const hidratadoGrupalRef = useRef<string | null>(null);
  const contadorFilasRef = useRef<number>(CANTIDAD_PUESTOS_POR_DEFECTO * 2);
  const listaRojoRef = useRef<HTMLDivElement | null>(null);
  const listaAzulRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const clave = `gallera:apuestas:pacto-grupal:${pelea.peleaId}`;
    if (hidratadoGrupalRef.current === clave) return;
    hidratadoGrupalRef.current = clave;
    try {
      const guardado = window.sessionStorage.getItem(clave);
      if (!guardado) return;
      const datos = JSON.parse(guardado) as {
        rojos?: FilaParticipanteGrupal[];
        azules?: FilaParticipanteGrupal[];
      };
      Promise.resolve().then(() => {
        if (Array.isArray(datos.rojos) && datos.rojos.some(filaTieneDatos)) {
          setRojos(asegurarMinimoPuestos(datos.rojos));
        }
        if (Array.isArray(datos.azules) && datos.azules.some(filaTieneDatos)) {
          setAzules(asegurarMinimoPuestos(datos.azules));
        }
      });
    } catch {
      // Ignorar datos corruptos en sessionStorage
    }
  }, [pelea.peleaId]);

  useEffect(() => {
    if (typeof window === "undefined") return;
    const clave = `gallera:apuestas:pacto-grupal:${pelea.peleaId}`;
    if (hidratadoGrupalRef.current !== clave) return;
    try {
      window.sessionStorage.setItem(clave, JSON.stringify({ rojos, azules }));
    } catch {
      // Ignorar errores de cuota de sessionStorage
    }
  }, [pelea.peleaId, rojos, azules]);

  const claveIdempotenciaRef = useRef<string>(generarClaveIdempotencia());
  const peleaAbierta =
    peleaAbiertaProp ?? Boolean(pelea.registrosPublicosHabilitados);

  const totalRojo = useMemo(
    () =>
      Math.round(
        rojos.reduce((acc, f) => {
          const n = Number(f.montoSoles);
          return acc + (Number.isFinite(n) && n > 0 ? n : 0);
        }, 0) * 100
      ) / 100,
    [rojos]
  );

  const totalAzul = useMemo(
    () =>
      Math.round(
        azules.reduce((acc, f) => {
          const n = Number(f.montoSoles);
          return acc + (Number.isFinite(n) && n > 0 ? n : 0);
        }, 0) * 100
      ) / 100,
    [azules]
  );

  const diferencia = Math.round((totalRojo - totalAzul) * 100) / 100;
  const estaCuadrado = totalRojo > 0 && diferencia === 0;
  const pozoTotal = Math.round((totalRojo + totalAzul) * 100) / 100;

  const conflictoAutocalce = detectarConflictoAutocalce(rojos, azules);

  const deshabilitadoEnvio =
    registrando ||
    !peleaAbierta ||
    !estaCuadrado ||
    Boolean(conflictoAutocalce);
  const etiquetaRegistrar = registrando
    ? "Registrando..."
    : estaCuadrado && peleaAbierta
    ? `Registrar · ${formatearSoles(pozoTotal)}`
    : "Registrar";
  const tituloAyuda = !peleaAbierta
    ? `Inscripciones públicas cerradas (${pelea.ventanaApuestas?.estadoEtiqueta || pelea.estadoPeleaEtiqueta})`
    : conflictoAutocalce
    ? `El apostador ${conflictoAutocalce} figura en ambos grupos`
    : !estaCuadrado
    ? "Cuadre ambos grupos para registrar el pacto"
    : undefined;

  useEffect(() => {
    alCambiarEstadoAccion?.({
      deshabilitado: deshabilitadoEnvio,
      etiquetaRegistrar,
      tituloAyuda,
    });
  }, [
    alCambiarEstadoAccion,
    deshabilitadoEnvio,
    etiquetaRegistrar,
    tituloAyuda,
  ]);

  const actualizarFila = (
    lado: "Rojo" | "Azul",
    claveLocal: string,
    cambios: Partial<FilaParticipanteGrupal>
  ) => {
    const actualizar = (lista: FilaParticipanteGrupal[]) =>
      lista.map((item) =>
        item.claveLocal === claveLocal ? { ...item, ...cambios } : item
      );
    if (lado === "Rojo") setRojos(actualizar);
    else setAzules(actualizar);
  };

  const agregarFila = (lado: "Rojo" | "Azul") => {
    contadorFilasRef.current += 1;
    const indiceNuevo = contadorFilasRef.current;
    if (lado === "Rojo" && rojos.length < 30) {
      setRojos((prev) => [...prev, crearFilaVacia(indiceNuevo)]);
      window.requestAnimationFrame(() => {
        const cont = listaRojoRef.current;
        if (cont) cont.scrollTo({ top: cont.scrollHeight, behavior: "smooth" });
      });
    } else if (lado === "Azul" && azules.length < 30) {
      setAzules((prev) => [...prev, crearFilaVacia(indiceNuevo)]);
      window.requestAnimationFrame(() => {
        const cont = listaAzulRef.current;
        if (cont) cont.scrollTo({ top: cont.scrollHeight, behavior: "smooth" });
      });
    }
  };

  const quitarFila = (lado: "Rojo" | "Azul", claveLocal: string) => {
    const limpiarOEliminar = (prev: FilaParticipanteGrupal[]) => {
      if (prev.length <= 1) {
        contadorFilasRef.current += 1;
        return [crearFilaVacia(contadorFilasRef.current)];
      }
      return prev.filter((item) => item.claveLocal !== claveLocal);
    };
    if (lado === "Rojo") {
      setRojos(limpiarOEliminar);
    } else {
      setAzules(limpiarOEliminar);
    }
  };

  const completarDiferenciaEnUltimo = useCallback(
    (ladoDestino: "Rojo" | "Azul") => {
      const faltante = Math.abs(diferencia);
      if (faltante <= 0) return;

      const actualizar = (lista: FilaParticipanteGrupal[]) => {
        if (lista.length === 0) return lista;
        const copia = [...lista];
        const idxVacio = copia.findIndex(
          (f) => !Number(f.montoSoles) || Number(f.montoSoles) <= 0
        );
        const idx = idxVacio >= 0 ? idxVacio : copia.length - 1;
        const montoActual = Number(copia[idx].montoSoles);
        const base =
          idxVacio >= 0
            ? 0
            : Number.isFinite(montoActual) && montoActual > 0
            ? montoActual
            : 0;
        copia[idx] = {
          ...copia[idx],
          montoSoles: String(Math.round((base + faltante) * 100) / 100),
        };
        return copia;
      };

      if (ladoDestino === "Rojo") setRojos(actualizar);
      else setAzules(actualizar);
    },
    [diferencia]
  );

  useEffect(() => {
    if (!alCambiarMensajeContextual) return;

    if (conflictoAutocalce) {
      alCambiarMensajeContextual({
        tipo: "error",
        texto: `${conflictoAutocalce} figura en ambos grupos. Retire el duplicado.`,
      });
      return;
    }

    if (diferencia !== 0 && (totalRojo > 0 || totalAzul > 0)) {
      const ladoFaltante: "Rojo" | "Azul" = diferencia < 0 ? "Rojo" : "Azul";
      const montoFaltante = formatearSoles(Math.abs(diferencia));
      alCambiarMensajeContextual({
        tipo: "aviso",
        texto: `Faltan ${montoFaltante} en ${ladoFaltante}`,
        etiquetaAccion: `Completar faltante (${montoFaltante})`,
        alEjecutarAccion: () => completarDiferenciaEnUltimo(ladoFaltante),
      });
      return;
    }

    if (estaCuadrado) {
      alCambiarMensajeContextual({
        tipo: "exito",
        texto: `Grupos cuadrados · Pozo ${formatearSoles(pozoTotal)}`,
      });
      return;
    }

    alCambiarMensajeContextual(null);
  }, [
    alCambiarMensajeContextual,
    conflictoAutocalce,
    diferencia,
    totalRojo,
    totalAzul,
    estaCuadrado,
    pozoTotal,
    completarDiferenciaEnUltimo,
  ]);

  const validarLista = (
    lista: FilaParticipanteGrupal[],
    etiqueta: string
  ): string | null => {
    const conDatos = lista.filter(filaTieneDatos);
    if (conDatos.length === 0) {
      return `Ingrese al menos un apostador en la esquina ${etiqueta}.`;
    }

    for (let i = 0; i < lista.length; i++) {
      const f = lista[i];
      if (!filaTieneDatos(f)) continue;

      if (!f.nombreApostador.trim()) {
        return `Falta el nombre del apostador en el puesto #${i + 1} de la esquina ${etiqueta}.`;
      }
      const m = Number(f.montoSoles);
      if (!Number.isFinite(m) || m < 1 || m > 1000000) {
        return `El monto del puesto #${i + 1} (${etiqueta}) debe estar entre S/ 1.00 y S/ 1,000,000.00.`;
      }
      const dni = f.documentoIdentidad.trim();
      if (dni.length > 0 && (dni.length !== 8 || !/^\d+$/.test(dni))) {
        return `Puesto #${i + 1} (${etiqueta}): el DNI debe tener 8 dígitos.`;
      }
      const tel = f.telefono.trim();
      if (tel.length > 0 && !/^9\d{8}$/.test(tel)) {
        return `Puesto #${i + 1} (${etiqueta}): el celular debe tener 9 dígitos y empezar con 9.`;
      }
    }

    for (let i = 0; i < conDatos.length; i++) {
      for (let j = i + 1; j < conDatos.length; j++) {
        if (
          esMismaPersonaCliente(
            conDatos[i].nombreApostador,
            conDatos[i].documentoIdentidad,
            conDatos[j].nombreApostador,
            conDatos[j].documentoIdentidad
          )
        ) {
          return `El apostador "${conDatos[i].nombreApostador.trim()}" está repetido en la esquina ${etiqueta}.`;
        }
      }
    }

    return null;
  };

  const manejarEnvio = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!peleaAbierta || registrando) return;

    const errRojo = validarLista(rojos, "Roja");
    if (errRojo) {
      alReportarErrorValidacion(errRojo);
      return;
    }

    const errAzul = validarLista(azules, "Azul");
    if (errAzul) {
      alReportarErrorValidacion(errAzul);
      return;
    }

    if (conflictoAutocalce) {
      alReportarErrorValidacion(
        `El apostador "${conflictoAutocalce}" no puede figurar en ambos bandos del mismo pacto.`
      );
      return;
    }

    if (!estaCuadrado) {
      alReportarErrorValidacion(
        `Ambos bandos deben sumar el mismo monto antes de registrar (Rojo: ${formatearSoles(
          totalRojo
        )} vs Azul: ${formatearSoles(totalAzul)}).`
      );
      return;
    }

    const rojosEnviables = rojos.filter(filaTieneDatos);
    const azulesEnviables = azules.filter(filaTieneDatos);

    const creado = await alRegistrarPactoGrupal({
      participantesRojo: rojosEnviables.map((f) => ({
        nombreApostador: f.nombreApostador.trim().toUpperCase(),
        documentoIdentidad: f.documentoIdentidad.trim() || undefined,
        telefono: f.telefono.trim() || undefined,
        galponId: f.galponId ?? undefined,
        ventaTaquillaId: f.ventaTaquillaId ?? undefined,
        montoSoles: Math.round(Number(f.montoSoles) * 100) / 100,
        metodoPago: f.metodoPago,
        numeroComprobante:
          f.metodoPago === "Efectivo"
            ? undefined
            : f.numeroComprobante.trim() || undefined,
      })),
      participantesAzul: azulesEnviables.map((f) => ({
        nombreApostador: f.nombreApostador.trim().toUpperCase(),
        documentoIdentidad: f.documentoIdentidad.trim() || undefined,
        telefono: f.telefono.trim() || undefined,
        galponId: f.galponId ?? undefined,
        ventaTaquillaId: f.ventaTaquillaId ?? undefined,
        montoSoles: Math.round(Number(f.montoSoles) * 100) / 100,
        metodoPago: f.metodoPago,
        numeroComprobante:
          f.metodoPago === "Efectivo"
            ? undefined
            : f.numeroComprobante.trim() || undefined,
      })),
      claveIdempotencia: claveIdempotenciaRef.current,
      notas: notas.trim() || undefined,
    });

    if (creado) {
      claveIdempotenciaRef.current = generarClaveIdempotencia();
      setRojos(crearPuestosIniciales());
      setAzules(crearPuestosIniciales());
      alLimpiarNotas?.();
    }
  };

  const seleccionarApostadorEnFila = (
    lado: "Rojo" | "Azul",
    claveLocal: string,
    datos: ApostadorFrecuente
  ) => {
    const yaExisteEnOtraFila = [...rojos, ...azules].some(
      (f) =>
        f.claveLocal !== claveLocal &&
        f.nombreApostador.trim().length > 0 &&
        esMismaPersonaCliente(
          f.nombreApostador,
          f.documentoIdentidad,
          datos.nombreApostador,
          datos.documentoIdentidad ?? ""
        )
    );
    if (yaExisteEnOtraFila) {
      alReportarErrorValidacion(
        `El apostador "${datos.nombreApostador}" ya fue asignado en otro puesto de este pacto.`
      );
      return;
    }

    actualizarFila(lado, claveLocal, {
      nombreApostador: datos.nombreApostador,
      documentoIdentidad: datos.documentoIdentidad ?? "",
      telefono: datos.telefono ?? "",
      galponId: datos.galponId ?? null,
      ventaTaquillaId: datos.ventaTaquillaId ?? null,
    });
  };

  const renderizarColumna = (
    lado: "Rojo" | "Azul",
    lista: FilaParticipanteGrupal[],
    totalLado: number,
    nombreGalpon: string
  ) => {
    const esRojo = lado === "Rojo";

    return (
      <div
        className={`rounded-2xl p-3.5 space-y-2.5 ${
          esRojo ? "ap-esquina-roja" : "ap-esquina-azul"
        }`}
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                  esRojo ? "bg-red-500" : "bg-sky-500"
                }`}
              />
              <span
                className={`text-xs font-extrabold uppercase tracking-wider ${
                  esRojo ? "text-red-400" : "text-sky-400"
                }`}
              >
                Grupo {lado} ({lista.length})
              </span>
            </div>
            <p className="mt-0.5 truncate text-xs font-bold">{nombreGalpon}</p>
          </div>
          <div className="shrink-0 text-right">
            <span className="ap-texto-sec block text-[10px] font-bold uppercase tracking-wider">
              Subtotal
            </span>
            <strong
              className={`font-mono text-base font-black ${
                esRojo ? "text-red-400" : "text-sky-400"
              }`}
            >
              {formatearSoles(totalLado)}
            </strong>
          </div>
        </div>

        <div
          ref={esRojo ? listaRojoRef : listaAzulRef}
          className={`ap-divisor divide-y ${
            lista.length > CANTIDAD_PUESTOS_POR_DEFECTO
              ? "ap-scroll-puestos max-h-[288px] overflow-y-auto pr-1.5"
              : ""
          }`}
        >
          {lista.map((fila, idx) => (
            <div
              key={fila.claveLocal}
              className="flex items-start gap-2 py-2 first:pt-0 last:pb-0"
            >
              <span className="ap-texto-tenue mt-2.5 w-5 shrink-0 font-mono text-xs font-semibold">
                #{idx + 1}
              </span>

              <div className="min-w-0 flex-1 space-y-2">
                <CampoApostadorAutocompletado
                  valor={fila.nombreApostador}
                  requerido={false}
                  alCambiarTexto={(texto) =>
                    actualizarFila(lado, fila.claveLocal, {
                      nombreApostador: texto,
                      documentoIdentidad: "",
                      telefono: "",
                      galponId: null,
                      ventaTaquillaId: null,
                    })
                  }
                  alSeleccionarSugerencia={(item) =>
                    seleccionarApostadorEnFila(lado, fila.claveLocal, item)
                  }
                  padronApostadores={apostadoresFrecuentes}
                  personasBloqueadas={[...rojos, ...azules]
                    .filter(
                      (f) =>
                        f.claveLocal !== fila.claveLocal &&
                        f.nombreApostador.trim().length > 0
                    )
                    .map((f) => ({
                      nombreApostador: f.nombreApostador,
                      documentoIdentidad: f.documentoIdentidad,
                    }))}
                  placeholder="Escribir o elegir persona"
                  ariaLabel={`Apostador puesto #${idx + 1} grupo ${lado}`}
                  etiquetaLista={`Coincidencias puesto #${idx + 1} grupo ${lado}`}
                  className="w-full"
                />

                <div className="ap-grilla-fija grid grid-cols-2 gap-2">
                  <div className="relative">
                    <span className="ap-texto-sec pointer-events-none absolute inset-y-0 left-0 flex items-center pl-2.5 text-xs font-bold">
                      S/
                    </span>
                    <input
                      type="number"
                      inputMode="decimal"
                      step="0.01"
                      min="1"
                      max="1000000"
                      aria-label={`Monto puesto #${idx + 1} grupo ${lado}`}
                      placeholder="0.00"
                      value={fila.montoSoles}
                      onKeyDown={(e) => {
                        if (["e", "E", "+", "-"].includes(e.key)) {
                          e.preventDefault();
                        }
                      }}
                      onChange={(e) =>
                        actualizarFila(lado, fila.claveLocal, {
                          montoSoles: e.target.value,
                        })
                      }
                      className="ap-campo h-9 w-full rounded-xl pl-7 pr-2 font-mono text-xs font-black"
                    />
                  </div>

                  <select
                    aria-label={`Medio de pago puesto #${idx + 1} grupo ${lado}`}
                    value={fila.metodoPago}
                    onChange={(e) =>
                      actualizarFila(lado, fila.claveLocal, {
                        metodoPago: e.target.value,
                      })
                    }
                    className="ap-campo h-9 rounded-xl px-2.5 text-xs font-semibold"
                  >
                    {METODOS_PAGO_APUESTAS.map((m) => (
                      <option key={m} value={m}>
                        {m}
                      </option>
                    ))}
                  </select>
                </div>

                <div className="grid grid-cols-3 gap-1.5">
                  <input
                    type="text"
                    inputMode="numeric"
                    maxLength={8}
                    aria-label={`DNI puesto #${idx + 1} grupo ${lado}`}
                    placeholder="DNI (8 díg.)"
                    value={fila.documentoIdentidad}
                    onChange={(e) =>
                      actualizarFila(lado, fila.claveLocal, {
                        documentoIdentidad: e.target.value
                          .replace(/\D/g, "")
                          .slice(0, 8),
                      })
                    }
                    className="ap-campo h-8 rounded-lg px-2 font-mono text-[11px]"
                  />
                  <input
                    type="tel"
                    inputMode="numeric"
                    maxLength={9}
                    aria-label={`Celular puesto #${idx + 1} grupo ${lado}`}
                    placeholder="9XXXXXXXX"
                    value={fila.telefono}
                    onChange={(e) =>
                      actualizarFila(lado, fila.claveLocal, {
                        telefono: e.target.value
                          .replace(/\D/g, "")
                          .slice(0, 9),
                      })
                    }
                    className="ap-campo h-8 rounded-lg px-2 font-mono text-[11px]"
                  />
                  <input
                    type="text"
                    maxLength={80}
                    aria-label={`Comprobante puesto #${idx + 1} grupo ${lado}`}
                    placeholder="Comprobante"
                    value={fila.numeroComprobante}
                    onChange={(e) =>
                      actualizarFila(lado, fila.claveLocal, {
                        numeroComprobante: e.target.value,
                      })
                    }
                    className="ap-campo h-8 rounded-lg px-2 text-[11px]"
                  />
                </div>
              </div>

              <button
                type="button"
                aria-label={`Quitar puesto #${idx + 1} del grupo ${lado}`}
                onClick={() => quitarFila(lado, fila.claveLocal)}
                className="mt-2 shrink-0 cursor-pointer rounded-lg p-1.5 text-red-400/80 transition hover:bg-red-500/10 hover:text-red-400"
              >
                <IconoBasura className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>

        {lista.length < 30 && (
          <button
            type="button"
            onClick={() => agregarFila(lado)}
            className="ap-btn-secundario inline-flex h-8 w-full cursor-pointer items-center justify-center gap-1.5 rounded-xl text-xs font-bold"
          >
            <IconoMas className="h-3.5 w-3.5" />
            <span>Agregar puesto</span>
          </button>
        )}
      </div>
    );
  };

  return (
    <form id={idFormulario} onSubmit={manejarEnvio} className="space-y-4">
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {renderizarColumna("Rojo", rojos, totalRojo, pelea.nombreGalponRoja)}
        {renderizarColumna("Azul", azules, totalAzul, pelea.nombreGalponAzul)}
      </div>
    </form>
  );
}
