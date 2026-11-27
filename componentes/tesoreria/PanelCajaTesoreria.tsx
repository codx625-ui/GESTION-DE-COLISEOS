"use client";

import { useMemo, useState } from "react";
import {
  IconoCandado,
  IconoMenos,
  IconoRecibo,
} from "@/componentes/comunes/Iconos";
import { ModalCorregirAnularMovimiento } from "@/componentes/tesoreria/ModalCorregirAnularMovimiento";
import { ModalHistorialMovimiento } from "@/componentes/tesoreria/ModalHistorialMovimiento";
import { ModalMovimientoTesoreria } from "@/componentes/tesoreria/ModalMovimientoTesoreria";
import {
  ETIQUETAS_ESTADO_VIGENCIA,
  METODOS_PAGO_TESORERIA,
  formatearFechaHoraLimaTesoreria,
  formatearSolesTesoreria,
  generarClaveIdempotenciaTesoreria,
} from "@/servicios/utilidadesTesoreria";
import type {
  EstadoCajaTesoreriaResumen,
  MovimientoTesoreria,
  PeticionAbrirCajaTesoreria,
  PeticionCorregirMovimientoTesoreria,
  ResumenTesoreria,
  TipoMovimientoTesoreria,
} from "@/types/gallera";

interface PropiedadesPanelCaja {
  vista: "ingresos" | "egresos";
  estadoCaja: EstadoCajaTesoreriaResumen | null;
  resumen: ResumenTesoreria | null;
  nombreResponsable: string;
  puedeOperar: boolean;
  eventoFinalizado: boolean;
  cargando: boolean;
  alAbrirCaja?: (datos: PeticionAbrirCajaTesoreria) => Promise<void>;
  alRegistrarMovimiento: (datos: {
    tipo: TipoMovimientoTesoreria;
    categoria: string;
    concepto: string;
    montoSoles: number;
    metodoPago: string;
    numeroComprobante?: string;
    claveIdempotencia?: string;
  }) => Promise<void>;
  alAnularMovimiento: (
    movimientoId: number,
    motivo: string,
    claveIdempotencia?: string
  ) => Promise<void>;
  alCorregirMovimiento: (
    movimientoId: number,
    datos: PeticionCorregirMovimientoTesoreria
  ) => Promise<void>;
}

const MOVIMIENTOS_POR_PAGINA = 10;

const clasesFiltro =
  "mt-1 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3 py-2 text-xs text-white placeholder:text-zinc-500 transition focus:border-amber-500 focus:outline-none";

export function PanelCajaTesoreria({
  vista,
  estadoCaja,
  resumen,
  nombreResponsable,
  puedeOperar,
  eventoFinalizado,
  cargando,
  alAbrirCaja,
  alRegistrarMovimiento,
  alAnularMovimiento,
  alCorregirMovimiento,
}: PropiedadesPanelCaja) {
  const [modalMovimiento, setModalMovimiento] =
    useState<TipoMovimientoTesoreria | null>(null);
  const [modalAperturaAbierto, setModalAperturaAbierto] = useState(false);
  const [fondoInicialTexto, setFondoInicialTexto] = useState("0");
  const [observacionesApertura, setObservacionesApertura] = useState("");
  const [abriendoCaja, setAbriendoCaja] = useState(false);
  const [errorApertura, setErrorApertura] = useState<string | null>(null);
  const [ajusteModal, setAjusteModal] = useState<{
    modo: "corregir" | "anular";
    movimiento: MovimientoTesoreria;
  } | null>(null);
  const [movimientoHistorial, setMovimientoHistorial] =
    useState<MovimientoTesoreria | null>(null);
  const [mensajeExito, setMensajeExito] = useState<string | null>(null);

  const [filtroTexto, setFiltroTexto] = useState("");
  const [filtroMetodo, setFiltroMetodo] = useState("Todos");
  const [filtroEstado, setFiltroEstado] = useState<
    "Todos" | "Vigentes" | "Ajustes"
  >("Todos");
  const [pagina, setPagina] = useState(1);

  const puedeRegistrarEnCaja = puedeOperar && !eventoFinalizado;

  const movimientos = useMemo(
    () =>
      (resumen?.movimientos ?? []).filter((movimiento) =>
        vista === "ingresos"
          ? movimiento.tipo === "Ingreso" && movimiento.origen !== "SistemaApuestas"
          : movimiento.tipo === "Egreso"
      ),
    [resumen?.movimientos, vista]
  );

  const conteoPorRaiz = useMemo(() => {
    const mapa = new Map<number, number>();
    for (const m of resumen?.movimientos ?? []) {
      const raiz = m.raizCadenaId ?? m.id;
      mapa.set(raiz, (mapa.get(raiz) ?? 0) + 1);
    }
    return mapa;
  }, [resumen?.movimientos]);

  const movimientosFiltrados = useMemo(() => {
    const texto = filtroTexto.trim().toLowerCase();
    return movimientos.filter((m) => {
      if (filtroMetodo !== "Todos" && m.metodoPago !== filtroMetodo) return false;

      const estado =
        m.estadoVigencia ?? (m.anulado ? "Anulado" : "Vigente");
      if (filtroEstado === "Vigentes" && estado !== "Vigente") return false;
      if (filtroEstado === "Ajustes" && estado === "Vigente") return false;

      if (texto.length > 0) {
        const coincide =
          String(m.id).includes(texto) ||
          m.concepto.toLowerCase().includes(texto) ||
          m.categoria.toLowerCase().includes(texto) ||
          m.nombreUsuarioResponsable.toLowerCase().includes(texto) ||
          (m.numeroComprobante ?? "").toLowerCase().includes(texto) ||
          (m.motivoAjuste ?? m.motivoAnulacion ?? "")
            .toLowerCase()
            .includes(texto);
        if (!coincide) return false;
      }

      return true;
    });
  }, [
    movimientos,
    filtroTexto,
    filtroMetodo,
    filtroEstado,
  ]);

  const totalPaginas = Math.max(
    1,
    Math.ceil(movimientosFiltrados.length / MOVIMIENTOS_POR_PAGINA)
  );
  const paginaActual = Math.min(pagina, totalPaginas);
  const movimientosVisibles = movimientosFiltrados.slice(
    (paginaActual - 1) * MOVIMIENTOS_POR_PAGINA,
    paginaActual * MOVIMIENTOS_POR_PAGINA
  );

  const efectivoEnCaja =
    estadoCaja?.efectivoEsperadoCajaSoles ??
    resumen?.efectivoEsperadoCajaSoles ??
    0;
  const saldoDigitalPropio = useMemo(
    () =>
      (resumen?.movimientos ?? []).reduce((saldo, movimiento) => {
        const estado =
          movimiento.estadoVigencia ??
          (movimiento.anulado ? "Anulado" : "Vigente");
        if (
          estado !== "Vigente" ||
          movimiento.origen === "SistemaApuestas" ||
          movimiento.metodoPago === "Efectivo"
        ) {
          return saldo;
        }

        return saldo +
          (movimiento.tipo === "Ingreso"
            ? movimiento.montoSoles
            : -movimiento.montoSoles);
      }, 0),
    [resumen?.movimientos]
  );
  const estadoCajaActual = estadoCaja?.estadoCaja ?? "SinAbrir";
  const cajaAbierta = estadoCajaActual === "Abierta";
  const puedeRegistrarConCaja = puedeRegistrarEnCaja && cajaAbierta;
  const fondoInicialActivo =
    estadoCaja?.aperturaActiva?.fondoInicialEfectivoSoles ?? 0;
  const ingresosVigentes = resumen?.totalIngresosSoles ?? 0;
  const egresosVigentes = resumen?.totalEgresosSoles ?? 0;
  const saldoPropioDisponible =
    fondoInicialActivo +
    (resumen?.totalIngresosPropiosCajaSoles ?? 0) -
    egresosVigentes;

  return (
    <section className="tesoreria-panel-contenido space-y-4 rounded-3xl border border-zinc-800 bg-zinc-900/70 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/75 px-4 py-3">
        <div className="flex flex-wrap items-center gap-2.5 text-xs">
          <span
            className={`rounded-full px-2.5 py-0.5 text-[11px] font-black uppercase tracking-wide ${
              estadoCajaActual === "Abierta"
                ? "bg-emerald-500/15 text-emerald-300"
                : estadoCajaActual === "Cerrada"
                  ? "bg-zinc-800 text-zinc-300"
                  : "bg-amber-500/15 text-amber-300"
            }`}
          >
            {estadoCajaActual === "Abierta"
              ? "Caja abierta"
              : estadoCajaActual === "Cerrada"
                ? "Caja cerrada"
                : "Sin abrir"}
          </span>
          <span className="text-zinc-300">
            {cajaAbierta
              ? `Fondo inicial activo: ${formatearSolesTesoreria(fondoInicialActivo)}`
              : "Abra la caja con el fondo inicial para habilitar ingresos y egresos."}
          </span>
        </div>
        {puedeRegistrarEnCaja && alAbrirCaja && !cajaAbierta && (
          <button
            type="button"
            onClick={() => {
              setErrorApertura(null);
              setFondoInicialTexto("0");
              setObservacionesApertura("");
              setModalAperturaAbierto(true);
            }}
            className="op-boton-primario cursor-pointer rounded-xl bg-amber-500 px-3.5 py-2 text-xs font-black uppercase tracking-wide text-zinc-950 transition hover:bg-amber-400"
          >
            Abrir caja
          </button>
        )}
      </div>

      {mensajeExito && (
        <div
          role="status"
          className="flex items-center justify-between gap-2 rounded-xl border border-emerald-800/70 bg-emerald-950/40 px-4 py-2.5 text-xs font-semibold text-emerald-200"
        >
          <span>{mensajeExito}</span>
          <button
            type="button"
            onClick={() => setMensajeExito(null)}
            className="cursor-pointer text-[11px] font-bold underline"
          >
            Ocultar
          </button>
        </div>
      )}

      {/* 4 tarjetas principales separando efectivo y medios digitales */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-5">
        <article className="tesoreria-tarjeta op-tarjeta op-tarjeta-azul flex flex-col justify-between gap-1.5 rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4">
          <p className="tesoreria-etiqueta text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Efectivo esperado en caja
          </p>
          <p className="tesoreria-cifra text-2xl font-black tabular-nums text-white">
            {formatearSolesTesoreria(efectivoEnCaja)}
          </p>
          <p className="tesoreria-texto-secundario text-[11px] text-zinc-400">
            Efectivo contado; no equivale al saldo propio disponible
          </p>
        </article>

        <article className="tesoreria-tarjeta op-tarjeta flex flex-col justify-between gap-1.5 rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4">
          <p className="tesoreria-etiqueta text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Saldo digital propio
          </p>
          <p className="tesoreria-cifra tesoreria-cifra-azul text-2xl font-black tabular-nums text-sky-300">
            {formatearSolesTesoreria(saldoDigitalPropio)}
          </p>
          <p className="tesoreria-texto-secundario text-[11px] text-zinc-400">
            Sin comisiones ni fondos de apuestas
          </p>
        </article>

        <article className="tesoreria-tarjeta op-tarjeta flex flex-col justify-between gap-1.5 rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4">
          <p className="tesoreria-etiqueta text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Ingresos totales (solo consulta)
          </p>
          <p className="tesoreria-cifra text-2xl font-black tabular-nums text-emerald-400">
            {formatearSolesTesoreria(ingresosVigentes)}
          </p>
          <p className="tesoreria-texto-secundario text-[11px] text-zinc-400">
            Caja propia:{" "}
            {formatearSolesTesoreria(
              resumen?.totalIngresosPropiosCajaSoles ?? ingresosVigentes
            )}
          </p>
        </article>

        <article className="tesoreria-tarjeta op-tarjeta op-tarjeta-rojo flex flex-col justify-between gap-1.5 rounded-2xl border border-zinc-800 bg-zinc-950/90 p-4">
          <p className="tesoreria-etiqueta text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Egresos vigentes
          </p>
          <p className="tesoreria-cifra tesoreria-cifra-egreso text-2xl font-black tabular-nums text-rose-400">
            {formatearSolesTesoreria(egresosVigentes)}
          </p>
          <p className="tesoreria-texto-secundario text-[11px] text-zinc-400">
            Anulados: {formatearSolesTesoreria(resumen?.totalAnuladoSoles ?? 0)}
          </p>
        </article>
        <article className="tesoreria-tarjeta op-tarjeta flex flex-col justify-between gap-1.5 rounded-2xl border border-emerald-900/70 bg-emerald-950/20 p-4">
          <p className="tesoreria-etiqueta text-[10px] font-black uppercase tracking-wider text-zinc-400">
            Disponible para egresos propios
          </p>
          <p className="tesoreria-cifra text-2xl font-black tabular-nums text-emerald-300">
            {formatearSolesTesoreria(saldoPropioDisponible)}
          </p>
          <p className="tesoreria-texto-secundario text-[11px] text-zinc-400">
            Excluye apuestas, premios y devoluciones
          </p>
        </article>
      </div>

      {eventoFinalizado && (
        <div className="tesoreria-aviso flex items-start gap-2.5 rounded-xl border border-amber-900/70 bg-amber-950/30 p-3.5 text-xs text-amber-200">
          <IconoCandado className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
          <p>
            El evento está finalizado. Todos los movimientos y su historial se
            conservan en modo de solo consulta.
          </p>
        </div>
      )}

      {/* Libro de movimientos */}
      <div className="space-y-3">
        <div className="tesoreria-cabecera-seccion flex flex-wrap items-center justify-between gap-3">
          <h3 className="tesoreria-titulo-seccion text-sm font-black uppercase tracking-wider text-zinc-200">
            {vista === "ingresos"
              ? "Ingresos propios registrados"
              : "Libro de egresos"}{" "}
            ({movimientosFiltrados.length})
          </h3>
          {puedeOperar && !eventoFinalizado && (
            <div className="flex flex-wrap items-center gap-2">
              {vista === "ingresos" ? (
                <button
                  type="button"
                  disabled={!puedeRegistrarConCaja}
                  onClick={() => {
                    setMensajeExito(null);
                    setModalMovimiento("Ingreso");
                  }}
                  title={
                    cajaAbierta
                      ? undefined
                      : "Debe abrir la caja antes de registrar ingresos"
                  }
                  className="op-boton-primario inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-emerald-500 px-3.5 py-2 text-xs font-black uppercase tracking-wide text-zinc-950 transition hover:bg-emerald-400 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <span>Registrar ingreso</span>
                </button>
              ) : (
                <button
                  type="button"
                  disabled={!puedeRegistrarConCaja}
                  onClick={() => {
                    setMensajeExito(null);
                    setModalMovimiento("Egreso");
                  }}
                  title={
                    cajaAbierta
                      ? undefined
                      : "Debe abrir la caja antes de registrar egresos"
                  }
                  className="op-boton-peligro inline-flex cursor-pointer items-center gap-1.5 rounded-xl bg-rose-600 px-3.5 py-2 text-xs font-black uppercase tracking-wide text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-45"
                >
                  <IconoMenos className="h-3.5 w-3.5" />
                  <span>Registrar egreso</span>
                </button>
              )}
            </div>
          )}
        </div>

        {/* Filtros */}
        {movimientos.length > 0 && (
          <div className="tesoreria-panel-filtros grid grid-cols-1 gap-2.5 rounded-2xl border border-zinc-800 bg-zinc-950/60 p-3.5 sm:grid-cols-2 lg:grid-cols-3">
            <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
              Buscar
              <input
                value={filtroTexto}
                onChange={(ev) => {
                  setFiltroTexto(ev.target.value);
                  setPagina(1);
                }}
                placeholder="ID, concepto, comprobante o responsable"
                className={clasesFiltro}
              />
            </label>
            <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
              Medio de pago
              <select
                value={filtroMetodo}
                onChange={(ev) => {
                  setFiltroMetodo(ev.target.value);
                  setPagina(1);
                }}
                className={clasesFiltro}
              >
                <option value="Todos">Todos</option>
                {METODOS_PAGO_TESORERIA.map((m) => (
                  <option key={m} value={m}>
                    {m}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
              Estado
              <select
                value={filtroEstado}
                onChange={(ev) => {
                  setFiltroEstado(
                    ev.target.value as "Todos" | "Vigentes" | "Ajustes"
                  );
                  setPagina(1);
                }}
                className={clasesFiltro}
              >
                <option value="Todos">Todos (con historial)</option>
                <option value="Vigentes">Solo vigentes</option>
                <option value="Ajustes">Anulados y corregidos</option>
              </select>
            </label>
          </div>
        )}

        {/* Estados vacío / carga / tabla */}
        {cargando && !resumen ? (
          <div className="space-y-2" role="status" aria-label="Cargando movimientos">
            {[0, 1, 2].map((i) => (
              <div
                key={i}
                className="h-14 animate-pulse rounded-xl bg-zinc-800/60"
              />
            ))}
          </div>
        ) : movimientos.length === 0 ? (
          <div className="tesoreria-estado-vacio flex flex-col items-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/40 px-6 py-10 text-center">
            <span className="tesoreria-icono-vacio mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-800 text-zinc-400">
              <IconoRecibo className="h-6 w-6" />
            </span>
            <p className="text-sm font-bold text-zinc-200">
              {vista === "ingresos"
                ? "Aún no hay ingresos propios registrados"
                : "Aún no hay egresos registrados"}
            </p>
            <p className="mt-1 max-w-md text-xs text-zinc-400">
              {vista === "ingresos"
                ? "Los ingresos de los módulos del sistema se consultan en el resumen de arriba. Los ingresos propios aparecerán aquí al registrarse."
                : "Use el botón Registrar egreso para agregar un pago a la caja propia."}
            </p>
          </div>
        ) : movimientosFiltrados.length === 0 ? (
          <div className="tesoreria-estado-vacio rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/40 px-6 py-8 text-center">
            <p className="text-sm font-bold text-zinc-200">Sin coincidencias</p>
            <p className="mt-1 text-xs text-zinc-400">
              Ajuste los filtros para ver otros registros del libro.
            </p>
          </div>
        ) : (
          <>
            {/* Tabla escritorio */}
            <div className="tesoreria-tabla-contenedor hidden overflow-x-auto rounded-2xl border border-zinc-800 md:block">
              <table className="w-full min-w-[920px] text-left text-sm">
                <thead className="bg-zinc-950 text-[10px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-4 py-3">ID / Fecha (Lima)</th>
                    <th className="px-4 py-3">Movimiento / detalle</th>
                    <th className="px-4 py-3">Medio / comprobante</th>
                    <th className="px-4 py-3">Responsable</th>
                    <th className="px-4 py-3 text-right">Monto</th>
                    <th className="px-4 py-3 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {movimientosVisibles.map((mov) => {
                    const estado =
                      mov.estadoVigencia ??
                      (mov.anulado ? "Anulado" : "Vigente");
                    const esSistema = mov.origen === "SistemaApuestas";
                    const esVigente = estado === "Vigente";
                    const esIngreso = mov.tipo === "Ingreso";
                    const raiz = mov.raizCadenaId ?? mov.id;
                    const tieneCadena = (conteoPorRaiz.get(raiz) ?? 1) > 1;
                    const puedeAjustar =
                      puedeRegistrarEnCaja &&
                      (mov.puedeAnularOCorregir ?? (!esSistema && esVigente));

                    return (
                      <tr
                        key={mov.id}
                        className={`transition hover:bg-zinc-800/60 ${
                          !esVigente ? "bg-zinc-900/35 opacity-75" : "bg-zinc-900/65"
                        }`}
                      >
                        <td className="whitespace-nowrap px-4 py-3 text-xs text-zinc-300">
                          <span className="font-mono font-bold text-zinc-200">
                            #{mov.id}
                          </span>
                          <p className="mt-0.5 text-[11px] text-zinc-400">
                            {formatearFechaHoraLimaTesoreria(mov.fechaRegistro)}
                          </p>
                        </td>
                        <td className="px-4 py-3">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wide ${
                                esIngreso
                                  ? "bg-emerald-500/15 text-emerald-300"
                                  : "bg-rose-500/15 text-rose-300"
                              }`}
                            >
                              {mov.tipo}
                            </span>
                            {mov.naturaleza === "Correccion" && (
                              <span className="rounded-md bg-amber-500/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-amber-300">
                                Corrección de #{mov.movimientoOrigenId}
                              </span>
                            )}
                            {mov.naturaleza === "Anulacion" && (
                              <span className="rounded-md bg-rose-500/15 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-rose-300">
                                Anulación de #{mov.movimientoOrigenId}
                              </span>
                            )}
                            {estado !== "Vigente" &&
                              mov.naturaleza !== "Anulacion" && (
                                <span className="rounded-md border border-zinc-700 bg-zinc-800/80 px-2 py-0.5 text-[10px] font-bold text-zinc-300">
                                  {ETIQUETAS_ESTADO_VIGENCIA[estado]}
                                  {mov.movimientoReemplazoId
                                    ? ` -> #${mov.movimientoReemplazoId}`
                                    : ""}
                                </span>
                              )}
                            {esSistema && (
                              <span className="rounded-md border border-sky-700/60 bg-sky-950/50 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                                Solo lectura · Apuestas
                              </span>
                            )}
                          </div>
                          <p className="mt-1 text-zinc-200">
                            <span className="font-semibold">
                              {mov.categoria}:
                            </span>{" "}
                            {mov.concepto}
                          </p>
                          {(mov.motivoAjuste || mov.motivoAnulacion) && (
                            <p className="mt-1 text-xs text-amber-300/90">
                              Motivo: {mov.motivoAjuste ?? mov.motivoAnulacion}
                              {mov.usuarioAnulacion &&
                              estado === "Anulado"
                                ? ` · ${mov.usuarioAnulacion}`
                                : ""}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-zinc-300">
                          <span className="font-semibold">{mov.metodoPago}</span>
                          {mov.numeroComprobante && (
                            <p className="mt-0.5 text-[11px] text-zinc-400">
                              Comp.: {mov.numeroComprobante}
                            </p>
                          )}
                        </td>
                        <td className="px-4 py-3 text-xs text-zinc-300">
                          {mov.nombreUsuarioResponsable}
                          {mov.rolResponsable && (
                            <p className="mt-0.5 text-[11px] text-zinc-500">
                              {mov.rolResponsable}
                            </p>
                          )}
                        </td>
                        <td
                          className={`whitespace-nowrap px-4 py-3 text-right font-black tabular-nums ${
                            !esVigente
                              ? "text-zinc-400 line-through"
                              : esIngreso
                                ? "text-emerald-400"
                                : "text-rose-400"
                          }`}
                        >
                          {esIngreso ? "+ " : "− "}
                          {formatearSolesTesoreria(mov.montoSoles)}
                        </td>
                        <td className="whitespace-nowrap px-4 py-3 text-right">
                          <div className="inline-flex items-center justify-end gap-1.5">
                            {tieneCadena && (
                              <button
                                type="button"
                                onClick={() => setMovimientoHistorial(mov)}
                                className="cursor-pointer rounded-lg border border-zinc-700 px-2.5 py-1 text-[11px] font-bold text-zinc-200 transition hover:bg-zinc-800"
                              >
                                Historial
                              </button>
                            )}
                            {puedeAjustar && (
                              <>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAjusteModal({
                                      modo: "corregir",
                                      movimiento: mov,
                                    })
                                  }
                                  className="cursor-pointer rounded-lg border border-amber-700/70 px-2.5 py-1 text-[11px] font-bold text-amber-300 transition hover:bg-amber-950/40"
                                >
                                  Corregir
                                </button>
                                <button
                                  type="button"
                                  onClick={() =>
                                    setAjusteModal({
                                      modo: "anular",
                                      movimiento: mov,
                                    })
                                  }
                                  className="cursor-pointer rounded-lg border border-rose-800/70 px-2.5 py-1 text-[11px] font-bold text-rose-300 transition hover:bg-rose-950/40"
                                >
                                  Anular
                                </button>
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tarjetas móvil */}
            <ul className="space-y-3 md:hidden">
              {movimientosVisibles.map((mov) => {
                const estado =
                  mov.estadoVigencia ?? (mov.anulado ? "Anulado" : "Vigente");
                const esSistema = mov.origen === "SistemaApuestas";
                const esVigente = estado === "Vigente";
                const esIngreso = mov.tipo === "Ingreso";
                const raiz = mov.raizCadenaId ?? mov.id;
                const tieneCadena = (conteoPorRaiz.get(raiz) ?? 1) > 1;
                const puedeAjustar =
                  puedeRegistrarEnCaja &&
                  (mov.puedeAnularOCorregir ?? (!esSistema && esVigente));

                return (
                  <li
                    key={mov.id}
                    className={`tesoreria-tarjeta rounded-2xl border border-l-4 border-zinc-800 bg-zinc-950/60 p-4 ${
                      !esVigente
                        ? "border-l-zinc-600 opacity-80"
                        : esIngreso
                          ? "border-l-emerald-500"
                          : "border-l-rose-500"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <span className="font-mono text-xs font-bold text-zinc-400">
                          #{mov.id}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-black uppercase ${
                            esIngreso
                              ? "bg-emerald-500/15 text-emerald-300"
                              : "bg-rose-500/15 text-rose-300"
                          }`}
                        >
                          {mov.tipo}
                        </span>
                        {estado !== "Vigente" && (
                          <span className="rounded-md border border-zinc-700 px-2 py-0.5 text-[10px] font-bold text-zinc-300">
                            {ETIQUETAS_ESTADO_VIGENCIA[estado]}
                          </span>
                        )}
                        {esSistema && (
                          <span className="rounded-md bg-sky-950/60 px-2 py-0.5 text-[10px] font-bold text-sky-300">
                            Solo lectura · Apuestas
                          </span>
                        )}
                      </div>
                      <strong
                        className={`text-sm font-black tabular-nums ${
                          !esVigente
                            ? "text-zinc-400 line-through"
                            : esIngreso
                              ? "text-emerald-400"
                              : "text-rose-400"
                        }`}
                      >
                        {esIngreso ? "+ " : "− "}
                        {formatearSolesTesoreria(mov.montoSoles)}
                      </strong>
                    </div>

                    <p className="mt-2 text-sm text-zinc-200">
                      <span className="font-semibold">{mov.categoria}:</span>{" "}
                      {mov.concepto}
                    </p>

                    {(mov.motivoAjuste || mov.motivoAnulacion) && (
                      <p className="mt-1 text-xs text-amber-300/90">
                        Motivo: {mov.motivoAjuste ?? mov.motivoAnulacion}
                      </p>
                    )}

                    <div className="mt-2.5 flex flex-wrap gap-x-3 gap-y-1 text-xs text-zinc-400">
                      <span>
                        {formatearFechaHoraLimaTesoreria(mov.fechaRegistro)}
                      </span>
                      <span>{mov.metodoPago}</span>
                      {mov.numeroComprobante && (
                        <span>Comp.: {mov.numeroComprobante}</span>
                      )}
                      <span>{mov.nombreUsuarioResponsable}</span>
                    </div>

                    {(tieneCadena || puedeAjustar) && (
                      <div className="mt-3 flex flex-wrap gap-2 border-t border-zinc-800 pt-2.5">
                        {tieneCadena && (
                          <button
                            type="button"
                            onClick={() => setMovimientoHistorial(mov)}
                            className="cursor-pointer rounded-lg border border-zinc-700 px-2.5 py-1 text-[11px] font-bold text-zinc-200"
                          >
                            Ver historial
                          </button>
                        )}
                        {puedeAjustar && (
                          <>
                            <button
                              type="button"
                              onClick={() =>
                                setAjusteModal({
                                  modo: "corregir",
                                  movimiento: mov,
                                })
                              }
                              className="cursor-pointer rounded-lg border border-amber-700/70 px-2.5 py-1 text-[11px] font-bold text-amber-300"
                            >
                              Corregir
                            </button>
                            <button
                              type="button"
                              onClick={() =>
                                setAjusteModal({
                                  modo: "anular",
                                  movimiento: mov,
                                })
                              }
                              className="cursor-pointer rounded-lg border border-rose-800/70 px-2.5 py-1 text-[11px] font-bold text-rose-300"
                            >
                              Anular
                            </button>
                          </>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            {/* Paginación */}
            {totalPaginas > 1 && (
              <div className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-950/50 px-4 py-2.5 text-xs text-zinc-400">
                <span>
                  Página {paginaActual} de {totalPaginas}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPagina(Math.max(1, paginaActual - 1))}
                    disabled={paginaActual === 1}
                    className="cursor-pointer rounded-lg border border-zinc-700 px-3 py-1 font-bold transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setPagina(Math.min(totalPaginas, paginaActual + 1))
                    }
                    disabled={paginaActual === totalPaginas}
                    className="cursor-pointer rounded-lg border border-zinc-700 px-3 py-1 font-bold transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>

      {modalAperturaAbierto && alAbrirCaja && (
        <div
          className="fixed inset-0 z-[130] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(ev) => {
            if (ev.target === ev.currentTarget && !abriendoCaja) {
              setModalAperturaAbierto(false);
            }
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-modal-apertura-caja"
            onSubmit={async (ev) => {
              ev.preventDefault();
              const fondo = Number(fondoInicialTexto);
              if (
                fondoInicialTexto.trim().length === 0 ||
                !Number.isFinite(fondo) ||
                fondo < 0 ||
                fondo > 1000000
              ) {
                setErrorApertura(
                  "Ingrese un fondo inicial válido entre S/ 0.00 y S/ 1,000,000.00."
                );
                return;
              }
              setAbriendoCaja(true);
              setErrorApertura(null);
              try {
                await alAbrirCaja({
                  fondoInicialEfectivoSoles: Math.round(fondo * 100) / 100,
                  observaciones: observacionesApertura.trim() || undefined,
                  claveIdempotencia: generarClaveIdempotenciaTesoreria(),
                });
                setModalAperturaAbierto(false);
                setMensajeExito(
                  `Caja abierta con fondo inicial de ${formatearSolesTesoreria(fondo)}.`
                );
              } catch (err: unknown) {
                setErrorApertura(
                  err instanceof Error
                    ? err.message
                    : "No se pudo abrir la caja del evento."
                );
              } finally {
                setAbriendoCaja(false);
              }
            }}
            className="flex max-h-[calc(100dvh-2rem)] w-full max-w-md flex-col overflow-hidden rounded-3xl border border-zinc-700 bg-zinc-950 shadow-2xl"
          >
            <header className="flex shrink-0 items-center justify-between border-b border-zinc-800 px-5 py-4">
              <h3
                id="titulo-modal-apertura-caja"
                className="text-base font-black text-white"
              >
                Abrir caja de tesorería
              </h3>
              <button
                type="button"
                disabled={abriendoCaja}
                onClick={() => setModalAperturaAbierto(false)}
                aria-label="Cerrar modal de apertura de caja"
                className="cursor-pointer rounded-lg border border-zinc-700 px-2.5 py-1 text-xs font-bold text-zinc-300 hover:bg-zinc-800"
              >
                ×
              </button>
            </header>
            <div className="space-y-4 overflow-y-auto px-5 py-4">
              {errorApertura && (
                <div
                  role="alert"
                  className="rounded-xl border border-rose-800/70 bg-rose-950/40 px-3.5 py-2.5 text-xs text-rose-200"
                >
                  {errorApertura}
                </div>
              )}
              <label className="block text-xs font-bold uppercase tracking-wide text-zinc-400">
                Fondo inicial en efectivo (S/)
                <input
                  required
                  autoFocus
                  type="number"
                  min="0"
                  max="1000000"
                  step="0.01"
                  inputMode="decimal"
                  value={fondoInicialTexto}
                  onKeyDown={(ev) => {
                    if (["e", "E", "+", "-"].includes(ev.key)) {
                      ev.preventDefault();
                    }
                  }}
                  onChange={(ev) => setFondoInicialTexto(ev.target.value)}
                  className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-sm text-white tabular-nums focus:border-amber-500 focus:outline-none"
                />
              </label>
              <label className="block text-xs font-bold uppercase tracking-wide text-zinc-400">
                Observaciones (opcional)
                <input
                  type="text"
                  maxLength={300}
                  value={observacionesApertura}
                  onChange={(ev) => setObservacionesApertura(ev.target.value)}
                  placeholder="Ej. Efectivo entregado en caja principal"
                  className="mt-1.5 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-sm text-white focus:border-amber-500 focus:outline-none"
                />
              </label>
            </div>
            <footer className="flex shrink-0 justify-end gap-2 border-t border-zinc-800 px-5 py-3.5">
              <button
                type="button"
                disabled={abriendoCaja}
                onClick={() => setModalAperturaAbierto(false)}
                className="cursor-pointer rounded-xl border border-zinc-700 px-4 py-2 text-xs font-bold text-zinc-300 hover:bg-zinc-800"
              >
                Cancelar
              </button>
              <button
                type="submit"
                disabled={abriendoCaja}
                className="op-boton-primario cursor-pointer rounded-xl bg-amber-500 px-4 py-2 text-xs font-black uppercase tracking-wide text-zinc-950 hover:bg-amber-400 disabled:opacity-50"
              >
                {abriendoCaja ? "Abriendo..." : "Confirmar apertura"}
              </button>
            </footer>
          </form>
        </div>
      )}

      {/* Modales (montados al abrir para estado inicial limpio) */}
      {modalMovimiento !== null && (
        <ModalMovimientoTesoreria
          key={modalMovimiento}
          abierto
          tipoInicial={modalMovimiento}
          tipoFijo={modalMovimiento}
          nombreResponsable={nombreResponsable}
          alCerrar={() => setModalMovimiento(null)}
          alRegistrar={async (datos) => {
            await alRegistrarMovimiento(datos);
            setMensajeExito(
              `${datos.tipo} por ${formatearSolesTesoreria(datos.montoSoles)} registrado en caja.`
            );
          }}
        />
      )}

      {ajusteModal && (
        <ModalCorregirAnularMovimiento
          key={`${ajusteModal.modo}-${ajusteModal.movimiento.id}`}
          modo={ajusteModal.modo}
          movimiento={ajusteModal.movimiento}
          nombreResponsable={nombreResponsable}
          alCerrar={() => setAjusteModal(null)}
          alAnular={async (id, motivo, clave) => {
            await alAnularMovimiento(id, motivo, clave);
            setMensajeExito(
              `Anulación agregada al historial para el movimiento #${id}. El registro original se mantuvo intacto.`
            );
          }}
          alCorregir={async (id, datos) => {
            await alCorregirMovimiento(id, datos);
            setMensajeExito(
              `Corrección agregada al historial sobre el movimiento #${id}. El registro original se mantuvo intacto.`
            );
          }}
        />
      )}

      <ModalHistorialMovimiento
        movimientoSeleccionado={movimientoHistorial}
        todosMovimientos={resumen?.movimientos ?? []}
        alCerrar={() => setMovimientoHistorial(null)}
      />
    </section>
  );
}
