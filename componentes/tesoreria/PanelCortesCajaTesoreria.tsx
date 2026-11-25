"use client";

import { FormEvent, useEffect, useMemo, useRef, useState } from "react";
import { IconoCruz, IconoRecibo } from "@/componentes/comunes/Iconos";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";
import {
  DENOMINACIONES_PERU,
  ETIQUETAS_TIPO_CORTE,
  exportarCsvCortesTesoreria,
  formatearFechaHoraLimaTesoreria,
  formatearSolesTesoreria,
  generarClaveIdempotenciaTesoreria,
} from "@/servicios/utilidadesTesoreria";
import type {
  CorteCajaTesoreria,
  PeticionAclararCorteCaja,
  PeticionRegistrarCorteCaja,
  PreviaCorteCaja,
  TipoCorteCajaTesoreria,
} from "@/types/gallera";

interface PropiedadesPanelCortes {
  eventoId: number;
  cortes: CorteCajaTesoreria[];
  previa: PreviaCorteCaja | null;
  puedeOperar: boolean;
  eventoFinalizado: boolean;
  nombreResponsable: string;
  alRegistrarCorte: (datos: PeticionRegistrarCorteCaja) => Promise<void>;
  alAclararCorte: (
    corteId: number,
    datos: PeticionAclararCorteCaja
  ) => Promise<void>;
}

const clasesCampo =
  "mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-500 transition focus:border-sky-400 focus:outline-none focus:ring-2 focus:ring-sky-400/20";

export function PanelCortesCajaTesoreria({
  eventoId,
  cortes,
  previa,
  puedeOperar,
  eventoFinalizado,
  nombreResponsable,
  alRegistrarCorte,
  alAclararCorte,
}: PropiedadesPanelCortes) {
  const [tipoCorte, setTipoCorte] = useState<TipoCorteCajaTesoreria>("Parcial");
  const [efectivoContado, setEfectivoContado] = useState("");
  const [observaciones, setObservaciones] = useState("");
  const [mostrarContador, setMostrarContador] = useState(false);
  const [denominaciones, setDenominaciones] = useState<Record<string, number>>(
    {}
  );
  const [guardando, setGuardando] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const claveCorteRef = useRef<string | null>(null);

  useSincronizarMensajeCabecera(
    "tesoreria-panel-cortes",
    error
      ? {
          tipo: "error",
          texto: error,
          alCerrar: () => setError(null),
        }
      : mensaje
        ? {
            tipo: "exito",
            texto: mensaje,
            alCerrar: () => setMensaje(null),
          }
        : null
  );

  // Estado del modal de aclaración inmutable
  const [corteAclarando, setCorteAclarando] =
    useState<CorteCajaTesoreria | null>(null);
  const [textoAclaracion, setTextoAclaracion] = useState("");
  const [reconteoAclaracion, setReconteoAclaracion] = useState("");
  const [guardandoAclaracion, setGuardandoAclaracion] = useState(false);
  const [errorAclaracion, setErrorAclaracion] = useState<string | null>(null);
  const claveAclaracionRef = useRef<string | null>(null);

  useEffect(() => {
    if (!corteAclarando) return;
    claveAclaracionRef.current = generarClaveIdempotenciaTesoreria();
    const manejarTecla = (ev: KeyboardEvent) => {
      if (ev.key === "Escape" && !guardandoAclaracion) {
        setCorteAclarando(null);
      }
    };
    window.addEventListener("keydown", manejarTecla);
    return () => window.removeEventListener("keydown", manejarTecla);
  }, [corteAclarando, guardandoAclaracion]);

  const cajaAbierta = previa?.estadoCaja === "Abierta";
  const efectivoEsperado = previa?.efectivoEsperadoSoles ?? 0;

  const totalContadorBilletes = useMemo(() => {
    let suma = 0;
    for (const d of DENOMINACIONES_PERU) {
      const cant = denominaciones[d.clave] ?? 0;
      if (cant > 0) suma += cant * d.valor;
    }
    return Math.round(suma * 100) / 100;
  }, [denominaciones]);

  const montoContadoNumero = Number(efectivoContado);
  const diferenciaProyectada =
    efectivoContado.trim().length > 0 && Number.isFinite(montoContadoNumero)
      ? Math.round((montoContadoNumero - efectivoEsperado) * 100) / 100
      : null;

  const requiereNotaPorDiferencia =
    diferenciaProyectada !== null && diferenciaProyectada !== 0;

  const actualizarDenominacion = (clave: string, valorTexto: string) => {
    const entero = Math.max(0, Math.min(999999, Math.floor(Number(valorTexto) || 0)));
    const siguiente = { ...denominaciones, [clave]: entero };
    setDenominaciones(siguiente);
    let suma = 0;
    for (const d of DENOMINACIONES_PERU) {
      const c = siguiente[d.clave] ?? 0;
      if (c > 0) suma += c * d.valor;
    }
    setEfectivoContado((Math.round(suma * 100) / 100).toFixed(2));
  };

  const manejarRegistrarCorte = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    const contado = Number(efectivoContado);
    if (
      efectivoContado.trim().length === 0 ||
      !Number.isFinite(contado) ||
      contado < 0
    ) {
      setError("Ingrese un monto válido de efectivo contado (mayor o igual a S/ 0.00).");
      return;
    }

    const contadoRedondeado = Math.round(contado * 100) / 100;
    const diff = Math.round((contadoRedondeado - efectivoEsperado) * 100) / 100;
    const notaLimpia = observaciones.trim();

    if (diff !== 0 && notaLimpia.length < 5) {
      setError(
        "Cuando existe sobrante o faltante debe indicar el motivo en observaciones (mínimo 5 caracteres)."
      );
      return;
    }

    if (!claveCorteRef.current) {
      claveCorteRef.current = generarClaveIdempotenciaTesoreria();
    }

    const denomsUsadas: Record<string, number> = {};
    for (const [k, v] of Object.entries(denominaciones)) {
      if (v > 0) denomsUsadas[k] = v;
    }

    setGuardando(true);
    setError(null);
    setMensaje(null);

    try {
      await alRegistrarCorte({
        tipoCorte,
        efectivoContadoSoles: contadoRedondeado,
        observaciones: notaLimpia || undefined,
        desgloseDenominaciones:
          Object.keys(denomsUsadas).length > 0 ? denomsUsadas : undefined,
        claveIdempotencia: claveCorteRef.current,
      });
      claveCorteRef.current = null;
      setEfectivoContado("");
      setObservaciones("");
      setDenominaciones({});
      setMostrarContador(false);
      setMensaje(
        tipoCorte === "Cierre"
          ? "Corte de cierre registrado. La caja quedó cerrada y el arqueo se guardó en el historial."
          : "Corte parcial registrado correctamente en el historial."
      );
    } catch (err: unknown) {
      setError(
        err instanceof Error ? err.message : "No se pudo registrar el corte."
      );
    } finally {
      setGuardando(false);
    }
  };

  const manejarEnviarAclaracion = async (ev: FormEvent<HTMLFormElement>) => {
    ev.preventDefault();
    if (!corteAclarando) return;
    const obsLimpia = textoAclaracion.trim();
    if (obsLimpia.length < 10) {
      setErrorAclaracion("La aclaración debe tener al menos 10 caracteres.");
      return;
    }

    let recontadoNum: number | undefined;
    if (reconteoAclaracion.trim().length > 0) {
      const parsed = Number(reconteoAclaracion);
      if (!Number.isFinite(parsed) || parsed < 0) {
        setErrorAclaracion("El efectivo recontado debe ser mayor o igual a S/ 0.00.");
        return;
      }
      recontadoNum = Math.round(parsed * 100) / 100;
    }

    setGuardandoAclaracion(true);
    setErrorAclaracion(null);
    try {
      await alAclararCorte(corteAclarando.id, {
        observaciones: obsLimpia,
        efectivoRecontadoSoles: recontadoNum,
        claveIdempotencia:
          claveAclaracionRef.current ?? generarClaveIdempotenciaTesoreria(),
      });
      claveAclaracionRef.current = null;
      setCorteAclarando(null);
      setTextoAclaracion("");
      setReconteoAclaracion("");
      setMensaje(
        `Aclaración agregada al historial para el corte #${corteAclarando.id}. El corte original se conservó intacto.`
      );
    } catch (err: unknown) {
      setErrorAclaracion(
        err instanceof Error ? err.message : "No se pudo guardar la aclaración."
      );
    } finally {
      setGuardandoAclaracion(false);
    }
  };

  return (
    <section className="tesoreria-panel-contenido space-y-5 rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-5">
      {/* Resumen en vivo del periodo actual (solo efectivo vs digital) */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
        <article className="tesoreria-tarjeta op-tarjeta flex flex-col justify-between gap-1 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
          <p className="tesoreria-etiqueta text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Saldo inicial efectivo
          </p>
          <p className="tesoreria-cifra text-xl font-black tabular-nums text-zinc-100">
            {formatearSolesTesoreria(previa?.saldoInicialEfectivoSoles ?? 0)}
          </p>
          <p className="tesoreria-texto-secundario text-[11px] text-zinc-500">
            + Ing. efec.:{" "}
            {formatearSolesTesoreria(previa?.ingresosEfectivoPeriodoSoles ?? 0)}{" "}
            / − Egr. efec.:{" "}
            {formatearSolesTesoreria(previa?.egresosEfectivoPeriodoSoles ?? 0)}
          </p>
        </article>

        <article className="tesoreria-tarjeta op-tarjeta op-tarjeta-azul flex flex-col justify-between gap-1 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
          <p className="tesoreria-etiqueta text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Efectivo esperado en cajón
          </p>
          <p className="tesoreria-cifra text-2xl font-black tabular-nums text-white">
            {formatearSolesTesoreria(efectivoEsperado)}
          </p>
          <p className="tesoreria-texto-secundario text-[11px] text-zinc-400">
            {previa?.cantidadMovimientosPeriodo ?? 0} movimiento(s) en el periodo
          </p>
        </article>

        <article className="tesoreria-tarjeta op-tarjeta flex flex-col justify-between gap-1 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4">
          <p className="tesoreria-etiqueta text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Medios digitales del periodo
          </p>
          <p className="tesoreria-cifra tesoreria-cifra-azul text-xl font-black tabular-nums text-sky-300">
            {formatearSolesTesoreria(previa?.totalDigitalPeriodoSoles ?? 0)}
          </p>
          <p className="tesoreria-texto-secundario text-[11px] text-zinc-500">
            Informativo (no entra al arqueo físico)
          </p>
        </article>

        <article
          className={`tesoreria-tarjeta op-tarjeta flex flex-col justify-between gap-1 rounded-2xl border border-zinc-800 bg-zinc-950/80 p-4 ${
            diferenciaProyectada !== null && diferenciaProyectada < 0
              ? "op-tarjeta-rojo"
              : ""
          }`}
        >
          <p className="tesoreria-etiqueta text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Diferencia proyectada
          </p>
          <p
            className={`tesoreria-cifra text-xl font-black tabular-nums ${
              diferenciaProyectada === null
                ? "text-zinc-400"
                : diferenciaProyectada === 0
                  ? "text-emerald-400"
                  : diferenciaProyectada > 0
                    ? "text-amber-300"
                    : "text-rose-400"
            }`}
          >
            {diferenciaProyectada === null
              ? "—"
              : formatearSolesTesoreria(diferenciaProyectada)}
          </p>
          <p className="tesoreria-texto-secundario text-[11px] text-zinc-500">
            {diferenciaProyectada === null
              ? "Ingrese el efectivo contado"
              : diferenciaProyectada === 0
                ? "Cuadra exacto"
                : diferenciaProyectada > 0
                  ? "Sobrante en cajón"
                  : "Faltante en cajón"}
          </p>
        </article>
      </div>

      {/* Formulario de corte */}
      {puedeOperar && !eventoFinalizado && cajaAbierta ? (
        <form
          onSubmit={manejarRegistrarCorte}
          aria-label="Registrar corte de caja"
          className="tesoreria-formulario-corte space-y-4 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 sm:p-5"
        >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-black uppercase tracking-wider text-zinc-100">
                Registrar arqueo / corte de caja
              </h3>
              <p className="text-xs text-zinc-400">
                Cuente únicamente el efectivo físico de su caja y regístrelo sin
                alterar movimientos previos.
              </p>
            </div>
            <button
              type="button"
              onClick={() => setMostrarContador((prev) => !prev)}
              className="op-boton-secundario cursor-pointer rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-1.5 text-xs font-bold text-zinc-200 transition hover:border-sky-400/50"
            >
              {mostrarContador
                ? "Ocultar contador de billetes"
                : "Contar por billetes y monedas"}
            </button>
          </div>

          {/* Tipo de corte */}
          <div
            role="radiogroup"
            aria-label="Tipo de corte de caja"
            className="grid grid-cols-1 gap-2 sm:grid-cols-2"
          >
            <button
              type="button"
              role="radio"
              aria-checked={tipoCorte === "Parcial"}
              onClick={() => setTipoCorte("Parcial")}
              className={`cursor-pointer rounded-xl border px-4 py-2.5 text-left transition ${
                tipoCorte === "Parcial"
                  ? "border-sky-400/50 bg-sky-400/10 text-sky-100"
                  : "border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:border-sky-400/30 hover:text-zinc-200"
              }`}
            >
              <strong className="block text-xs font-black uppercase">
                Corte parcial (arqueo intermedio)
              </strong>
              <span className="text-[11px] opacity-85">
                Valida el efectivo actual y mantiene la caja abierta para seguir
                operando.
              </span>
            </button>
            <button
              type="button"
              role="radio"
              aria-checked={tipoCorte === "Cierre"}
              onClick={() => setTipoCorte("Cierre")}
              className={`cursor-pointer rounded-xl border px-4 py-2.5 text-left transition ${
                tipoCorte === "Cierre"
                  ? "border-rose-400/60 bg-rose-400/10 text-rose-100"
                  : "border-zinc-800 bg-zinc-900/70 text-zinc-400 hover:border-rose-400/30 hover:text-zinc-200"
              }`}
            >
              <strong className="block text-xs font-black uppercase">
                Corte de cierre de turno
              </strong>
              <span className="text-[11px] opacity-85">
                Registra el arqueo final y cierra la sesión actual de caja.
              </span>
            </button>
          </div>

          {/* Asistente opcional de billetes y monedas del Perú */}
          {mostrarContador && (
            <div className="rounded-2xl border border-zinc-800 bg-zinc-900/70 p-4">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <p className="text-xs font-bold uppercase tracking-wider text-zinc-300">
                  Contador de billetes y monedas (Perú)
                </p>
                <div className="flex items-center gap-3">
                  <span className="text-xs font-bold tabular-nums text-emerald-300">
                    Total contado: {formatearSolesTesoreria(totalContadorBilletes)}
                  </span>
                  <button
                    type="button"
                    onClick={() => {
                      setDenominaciones({});
                      setEfectivoContado("");
                    }}
                    className="cursor-pointer text-[11px] font-bold text-zinc-400 underline hover:text-zinc-200"
                  >
                    Limpiar
                  </button>
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4">
                {DENOMINACIONES_PERU.map((denom) => {
                  const cant = denominaciones[denom.clave] ?? 0;
                  return (
                    <label
                      key={denom.clave}
                      className="flex flex-col rounded-xl border border-zinc-800 bg-zinc-950/70 p-2.5 text-xs"
                    >
                      <span className="font-bold text-zinc-300">
                        {denom.etiqueta}
                      </span>
                      <div className="mt-1.5 flex items-center gap-2">
                        <input
                          type="number"
                          min="0"
                          max="999999"
                          step="1"
                          inputMode="numeric"
                          value={cant === 0 ? "" : String(cant)}
                          onChange={(ev) =>
                            actualizarDenominacion(denom.clave, ev.target.value)
                          }
                          placeholder="0"
                          className="w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2.5 py-1.5 text-xs tabular-nums text-white focus:border-amber-500 focus:outline-none"
                        />
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-zinc-400">
                          {formatearSolesTesoreria(cant * denom.valor)}
                        </span>
                      </div>
                    </label>
                  );
                })}
              </div>
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <label className="block text-xs font-bold uppercase tracking-wide text-zinc-400">
              Efectivo contado en caja (S/)
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 mt-0.5 -translate-y-1/2 text-sm font-bold text-zinc-500">
                  S/
                </span>
                <input
                  required
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={efectivoContado}
                  onChange={(ev) => setEfectivoContado(ev.target.value)}
                  placeholder="0.00"
                  className={`${clasesCampo} pl-10 tabular-nums`}
                />
              </div>
            </label>

            <label className="block text-xs font-bold uppercase tracking-wide text-zinc-400">
              Observaciones{" "}
              <span className="font-medium normal-case text-zinc-500">
                {requiereNotaPorDiferencia
                  ? "(obligatorio por diferencia)"
                  : "(opcional)"}
              </span>
              <input
                required={requiereNotaPorDiferencia}
                maxLength={300}
                value={observaciones}
                onChange={(ev) => setObservaciones(ev.target.value)}
                placeholder={
                  requiereNotaPorDiferencia
                    ? "Indique la causa del sobrante o faltante..."
                    : "Detalle del arqueo o relevo de turno..."
                }
                className={clasesCampo}
              />
            </label>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
            <span className="text-xs text-zinc-400">
              Responsable:{" "}
              <strong className="text-zinc-200">{nombreResponsable}</strong>
            </span>
            <button
              type="submit"
              disabled={guardando}
              className={`${
                tipoCorte === "Cierre"
                  ? "op-boton-peligro bg-rose-600 text-white hover:bg-rose-500"
                  : "op-boton-primario bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
              } cursor-pointer rounded-xl px-5 py-2.5 text-xs font-black uppercase tracking-wider transition disabled:cursor-not-allowed disabled:opacity-50`}
            >
              {guardando
                ? "Guardando..."
                : tipoCorte === "Cierre"
                  ? "Confirmar corte y cerrar caja"
                  : "Registrar corte parcial"}
            </button>
          </div>
        </form>
      ) : (
        !eventoFinalizado &&
        puedeOperar && (
          <div className="tesoreria-aviso rounded-2xl border border-amber-900/60 bg-amber-950/25 p-4 text-xs text-amber-200">
            La caja no se encuentra abierta. Abra su caja desde la pestaña{" "}
            <strong>Ingresos o Egresos</strong> para registrar un nuevo corte.
          </div>
        )
      )}

      {/* Historial inmutable de cortes */}
      <div className="space-y-3">
        <div className="tesoreria-cabecera-seccion flex flex-wrap items-center justify-between gap-2">
          <h3 className="tesoreria-titulo-seccion text-sm font-black uppercase tracking-wider text-zinc-200">
            Historial permanente de cortes ({cortes.length})
          </h3>
          {cortes.length > 0 && (
            <button
              type="button"
              onClick={() => exportarCsvCortesTesoreria(eventoId, cortes)}
              className="op-boton-secundario cursor-pointer rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-bold text-zinc-200 transition hover:border-emerald-500/40 hover:bg-zinc-700"
            >
              Exportar cortes CSV
            </button>
          )}
        </div>

        {cortes.length === 0 ? (
          <div className="tesoreria-estado-vacio flex flex-col items-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/40 px-6 py-10 text-center">
            <span className="tesoreria-icono-vacio mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-800 text-zinc-400">
              <IconoRecibo className="h-6 w-6" />
            </span>
            <p className="text-sm font-bold text-zinc-200">
              Aún no se registraron cortes de caja
            </p>
            <p className="mt-1 text-xs text-zinc-400">
              Cada corte queda guardado de forma permanente con responsable,
              fecha, hora y detalle.
            </p>
          </div>
        ) : (
          <>
            <div className="tesoreria-tabla-contenedor hidden overflow-x-auto rounded-2xl border border-zinc-800 md:block">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="bg-zinc-950 text-[10px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">Corte / Fecha (Lima)</th>
                    <th className="px-4 py-3 text-right">Inicial</th>
                    <th className="px-4 py-3 text-right">Esperado efec.</th>
                    <th className="px-4 py-3 text-right">Contado</th>
                    <th className="px-4 py-3 text-right">Diferencia</th>
                    <th className="px-4 py-3 text-right">Digital periodo</th>
                    <th className="px-4 py-3">Responsable / detalle</th>
                    <th className="px-4 py-3 text-right">Historial</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {cortes.map((corte) => {
                    const tipo = corte.tipoCorte ?? "Parcial";
                    const esAclaracion = tipo === "Aclaracion";
                    const diff = corte.diferenciaSoles;
                    return (
                      <tr key={corte.id} className="hover:bg-zinc-800/40">
                        <td className="whitespace-nowrap px-4 py-3 text-xs">
                          <div className="flex items-center gap-1.5">
                            <span className="font-mono font-bold text-zinc-200">
                              #{corte.id}
                            </span>
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-black uppercase ${
                                tipo === "Cierre"
                                  ? "bg-rose-500/15 text-rose-300"
                                  : esAclaracion
                                    ? "bg-sky-500/15 text-sky-300"
                                    : "bg-amber-500/15 text-amber-300"
                              }`}
                            >
                              {ETIQUETAS_TIPO_CORTE[tipo]}
                            </span>
                          </div>
                          <p className="mt-0.5 text-[11px] text-zinc-400">
                            {formatearFechaHoraLimaTesoreria(corte.fechaCorte)}
                          </p>
                          {corte.corteOrigenId && (
                            <p className="text-[11px] text-sky-300">
                              Sobre corte #{corte.corteOrigenId}
                            </p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-zinc-300">
                          {formatearSolesTesoreria(corte.saldoInicialSoles)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-zinc-200">
                          {formatearSolesTesoreria(corte.saldoSistemaSoles)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right font-bold tabular-nums text-white">
                          {formatearSolesTesoreria(corte.efectivoContadoSoles)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <span
                            className={`font-bold tabular-nums ${
                              diff === 0
                                ? "text-emerald-400"
                                : diff > 0
                                  ? "text-amber-300"
                                  : "text-rose-400"
                            }`}
                          >
                            {formatearSolesTesoreria(diff)}
                          </span>
                          <p className="text-[10px] font-bold uppercase text-zinc-400">
                            {diff === 0
                              ? "Cuadra"
                              : diff > 0
                                ? "Sobrante"
                                : "Faltante"}
                          </p>
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right tabular-nums text-sky-300">
                          {formatearSolesTesoreria(
                            corte.totalDigitalPeriodoSoles ?? 0
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-zinc-300">
                          <p className="font-semibold">
                            {corte.nombreUsuarioResponsable}
                          </p>
                          {corte.observaciones && (
                            <p className="mt-0.5 text-zinc-400">
                              {corte.observaciones}
                            </p>
                          )}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          {puedeOperar && !eventoFinalizado && !esAclaracion && (
                            <button
                              type="button"
                              onClick={() => {
                                setCorteAclarando(corte);
                                setTextoAclaracion("");
                                setReconteoAclaracion("");
                                setErrorAclaracion(null);
                              }}
                              className="cursor-pointer rounded-lg border border-zinc-700 px-2.5 py-1 text-[11px] font-bold text-zinc-200 transition hover:bg-zinc-800"
                            >
                              Aclarar
                            </button>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tarjetas móvil */}
            <ul className="space-y-3 md:hidden">
              {cortes.map((corte) => {
                const tipo = corte.tipoCorte ?? "Parcial";
                const esAclaracion = tipo === "Aclaracion";
                const diff = corte.diferenciaSoles;
                return (
                  <li
                    key={corte.id}
                    className="tesoreria-tarjeta space-y-2.5 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-4 text-xs"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-zinc-200">
                        #{corte.id} · {ETIQUETAS_TIPO_CORTE[tipo]}
                        {corte.corteOrigenId
                          ? ` (Corte #${corte.corteOrigenId})`
                          : ""}
                      </span>
                      <span className="text-zinc-400">
                        {formatearFechaHoraLimaTesoreria(corte.fechaCorte)}
                      </span>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <span className="text-zinc-500">Esperado efectivo</span>
                        <p className="font-bold tabular-nums text-zinc-200">
                          {formatearSolesTesoreria(corte.saldoSistemaSoles)}
                        </p>
                      </div>
                      <div>
                        <span className="text-zinc-500">Efectivo contado</span>
                        <p className="font-bold tabular-nums text-white">
                          {formatearSolesTesoreria(corte.efectivoContadoSoles)}
                        </p>
                      </div>
                      <div>
                        <span className="text-zinc-500">Diferencia</span>
                        <p
                          className={`font-bold tabular-nums ${
                            diff === 0
                              ? "text-emerald-400"
                              : diff > 0
                                ? "text-amber-300"
                                : "text-rose-400"
                          }`}
                        >
                          {formatearSolesTesoreria(diff)} (
                          {diff === 0
                            ? "Cuadra"
                            : diff > 0
                              ? "Sobrante"
                              : "Faltante"}
                          )
                        </p>
                      </div>
                      <div>
                        <span className="text-zinc-500">Digital periodo</span>
                        <p className="font-bold tabular-nums text-sky-300">
                          {formatearSolesTesoreria(
                            corte.totalDigitalPeriodoSoles ?? 0
                          )}
                        </p>
                      </div>
                    </div>
                    <p className="text-zinc-400">
                      Responsable: {corte.nombreUsuarioResponsable}
                      {corte.observaciones ? ` · ${corte.observaciones}` : ""}
                    </p>
                    {puedeOperar && !eventoFinalizado && !esAclaracion && (
                      <div className="border-t border-zinc-800 pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            setCorteAclarando(corte);
                            setTextoAclaracion("");
                            setReconteoAclaracion("");
                            setErrorAclaracion(null);
                          }}
                          className="cursor-pointer rounded-lg border border-zinc-700 px-3 py-1 text-[11px] font-bold text-zinc-200"
                        >
                          Agregar aclaración
                        </button>
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
          </>
        )}
      </div>

      {/* Modal de aclaración inmutable de corte */}
      {corteAclarando && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(ev) => {
            if (ev.target === ev.currentTarget && !guardandoAclaracion) {
              setCorteAclarando(null);
            }
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-modal-aclarar-corte"
            onSubmit={manejarEnviarAclaracion}
            className="flex max-h-[calc(100dvh-2rem)] w-full max-w-lg flex-col overflow-hidden rounded-3xl border border-zinc-700 bg-zinc-950 shadow-2xl"
          >
            <header className="flex shrink-0 items-center justify-between gap-3 border-b border-zinc-800 px-5 py-4">
              <div>
                <p className="text-[11px] font-bold uppercase tracking-wider text-amber-400">
                  Historial inmutable · Corte #{corteAclarando.id}
                </p>
                <h3
                  id="titulo-modal-aclarar-corte"
                  className="text-base font-black text-white"
                >
                  Agregar aclaración al corte
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setCorteAclarando(null)}
                disabled={guardandoAclaracion}
                aria-label="Cerrar ventana de aclaración"
                className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-lg border border-zinc-700 text-zinc-400 transition hover:bg-zinc-800 hover:text-white"
              >
                <IconoCruz className="h-4 w-4" />
              </button>
            </header>

            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4">
              <p className="text-xs text-zinc-400">
                El corte original #{corteAclarando.id} (contado:{" "}
                <strong className="text-zinc-200">
                  {formatearSolesTesoreria(corteAclarando.efectivoContadoSoles)}
                </strong>
                ) permanecerá intacto. Esta aclaración se agregará como nuevo
                registro en el historial.
              </p>

              <label className="block text-xs font-bold uppercase tracking-wide text-zinc-400">
                Efectivo recontado{" "}
                <span className="font-medium normal-case text-zinc-500">
                  (opcional, en S/)
                </span>
                <input
                  type="number"
                  min="0"
                  step="0.01"
                  inputMode="decimal"
                  value={reconteoAclaracion}
                  onChange={(ev) => setReconteoAclaracion(ev.target.value)}
                  placeholder="Dejar vacío si solo es nota aclaratoria"
                  className={`${clasesCampo} tabular-nums`}
                />
              </label>

              <label className="block text-xs font-bold uppercase tracking-wide text-zinc-400">
                Detalle de la aclaración (mín. 10 caracteres)
                <textarea
                  required
                  autoFocus
                  rows={3}
                  maxLength={300}
                  value={textoAclaracion}
                  onChange={(ev) => setTextoAclaracion(ev.target.value)}
                  placeholder="Explique la aclaración o reconteo detectado posteriormente..."
                  className={clasesCampo}
                />
              </label>

              {errorAclaracion && (
                <p
                  role="alert"
                  className="rounded-xl border border-rose-900/70 bg-rose-950/40 px-4 py-2.5 text-xs text-rose-300"
                >
                  {errorAclaracion}
                </p>
              )}
            </div>

            <footer className="flex shrink-0 items-center justify-end gap-2 border-t border-zinc-800 px-5 py-4">
              <button
                type="button"
                onClick={() => setCorteAclarando(null)}
                disabled={guardandoAclaracion}
                className="cursor-pointer rounded-xl border border-zinc-700 px-4 py-2 text-xs font-bold text-zinc-300 hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={
                  guardandoAclaracion || textoAclaracion.trim().length < 10
                }
                className="op-boton-primario cursor-pointer rounded-xl bg-amber-500 px-5 py-2 text-xs font-black uppercase tracking-wider text-zinc-950 hover:bg-amber-400 disabled:cursor-not-allowed disabled:opacity-50"
              >
                {guardandoAclaracion ? "Guardando..." : "Guardar aclaración"}
              </button>
            </footer>
          </form>
        </div>
      )}
    </section>
  );
}
