"use client";

import { FormEvent, Fragment, useEffect, useRef, useState } from "react";
import {
  ResumenTesoreria,
  TipoMovimientoTesoreria,
} from "@/types/gallera";
import { useSincronizarMensajeCabecera } from "@/contexto/MensajesCabeceraContexto";

interface PropiedadesCajaTesoreria {
  resumen: ResumenTesoreria | null;
  nombreResponsable: string;
  puedeRegistrar: boolean;
  esTesorero: boolean;
  eventoFinalizado: boolean;
  cargando?: boolean;
  alRegistrar: (datos: {
    tipo: TipoMovimientoTesoreria;
    categoria: string;
    concepto: string;
    montoSoles: number;
    metodoPago: string;
    numeroComprobante?: string;
    claveIdempotencia?: string;
  }) => Promise<void>;
  alAnular: (movimientoId: number, motivo: string) => Promise<void>;
}

import {
  CATEGORIAS_EGRESO_TESORERIA,
  CATEGORIAS_INGRESO_TESORERIA,
} from "@/servicios/utilidadesTesoreria";

const CATEGORIAS_INGRESO = CATEGORIAS_INGRESO_TESORERIA;
const CATEGORIAS_EGRESO = CATEGORIAS_EGRESO_TESORERIA;

const METODOS_PAGO = ["Efectivo", "Transferencia", "Yape o Plin", "Tarjeta", "Otro"];

const MOVIMIENTOS_POR_PAGINA = 8;

const formatearSoles = (monto: number) =>
  `S/ ${monto.toLocaleString("es-PE", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  })}`;

const formatearFecha = (fecha: string) =>
  new Intl.DateTimeFormat("es-PE", {
    timeZone: "America/Lima",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  }).format(new Date(fecha));

/* ---------- Estilos reutilizables ---------- */

const clasesCampo =
  "mt-2 w-full rounded-xl border border-zinc-700 bg-zinc-900 px-3.5 py-2.5 text-sm text-white placeholder:text-zinc-600 transition focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20";

const clasesEtiqueta = "block text-xs font-bold uppercase tracking-wide text-zinc-400";

/* ---------- Iconos locales ---------- */

function IconoLibro({ className = "w-8 h-8" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M4 5a2 2 0 0 1 2-2h12v16H6a2 2 0 0 0-2 2z" />
      <path d="M4 19V5" />
      <path d="M9 8h6M9 12h4" />
    </svg>
  );
}

function IconoFlecha({
  direccion,
  className = "w-4 h-4",
}: {
  direccion: "abajo" | "arriba";
  className?: string;
}) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2.2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {direccion === "abajo" ? (
        <>
          <path d="M12 5v14" />
          <path d="m19 12-7 7-7-7" />
        </>
      ) : (
        <>
          <path d="M12 19V5" />
          <path d="m5 12 7-7 7 7" />
        </>
      )}
    </svg>
  );
}

function IconoSaldo({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d="M3 7a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v2" />
      <path d="M3 7v10a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-8a2 2 0 0 0-2-2H5a2 2 0 0 1-2-2" />
    </svg>
  );
}

function IconoCandado({ className = "w-4 h-4" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth={2}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <rect x="4" y="11" width="16" height="10" rx="2" />
      <path d="M8 11V7a4 4 0 0 1 8 0v4" />
    </svg>
  );
}

/* ---------- Componente ---------- */

export function CajaTesoreria({
  resumen,
  nombreResponsable,
  puedeRegistrar,
  esTesorero,
  eventoFinalizado,
  cargando = false,
  alRegistrar,
  alAnular,
}: PropiedadesCajaTesoreria) {
  // Contexto: este componente no debe tener scroll interno para evitar deformación
  const [tipo, setTipo] = useState<TipoMovimientoTesoreria>("Ingreso");
  const [categoria, setCategoria] = useState<string>(CATEGORIAS_INGRESO[0]);
  const [concepto, setConcepto] = useState("");
  const [monto, setMonto] = useState("");
  const [metodoPago, setMetodoPago] = useState("Efectivo");
  const [numeroComprobante, setNumeroComprobante] = useState("");
  const [guardando, setGuardando] = useState(false);
  const [formularioAbierto, setFormularioAbierto] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mensaje, setMensaje] = useState<string | null>(null);
  const [filtroTexto, setFiltroTexto] = useState("");
  const [filtroTipo, setFiltroTipo] = useState<"Todos" | TipoMovimientoTesoreria>("Todos");
  const [filtroCategoria, setFiltroCategoria] = useState("Todas");
  const [pagina, setPagina] = useState(1);
  const [idAnulando, setIdAnulando] = useState<number | null>(null);
  const [motivoAnulacion, setMotivoAnulacion] = useState("");
  const [anulando, setAnulando] = useState(false);
  const [errorAnulacion, setErrorAnulacion] = useState<string | null>(null);
  const claveIdempotenciaRef = useRef<string | null>(null);

  useSincronizarMensajeCabecera(
    "caja-tesoreria-estado",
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

  useEffect(() => {
    if (!formularioAbierto) return;
    const alPresionarTecla = (evento: KeyboardEvent) => {
      if (evento.key === "Escape") {
        setFormularioAbierto(false);
      }
    };
    window.addEventListener("keydown", alPresionarTecla);
    return () => window.removeEventListener("keydown", alPresionarTecla);
  }, [formularioAbierto]);

  const obtenerClaveIdempotencia = () => {
    if (!claveIdempotenciaRef.current) {
      claveIdempotenciaRef.current =
        typeof crypto !== "undefined" && "randomUUID" in crypto
          ? crypto.randomUUID()
          : `${Date.now()}-${Math.random().toString(16).slice(2)}`;
    }
    return claveIdempotenciaRef.current;
  };

  const manejarRegistro = async (evento: FormEvent<HTMLFormElement>) => {
    evento.preventDefault();
    const conceptoLimpio = concepto.trim();
    const montoNumerico = Number(monto);

    if (!conceptoLimpio) {
      setError("Ingrese el concepto o detalle del movimiento.");
      return;
    }

    if (!Number.isFinite(montoNumerico) || montoNumerico <= 0) {
      setError("Ingrese un monto válido mayor que S/ 0.00.");
      return;
    }

    setGuardando(true);
    setError(null);
    setMensaje(null);

    try {
      await alRegistrar({
        tipo,
        categoria: categoria.trim(),
        concepto: conceptoLimpio,
        montoSoles: Math.round(montoNumerico * 100) / 100,
        metodoPago,
        numeroComprobante: numeroComprobante.trim() || undefined,
        claveIdempotencia: obtenerClaveIdempotencia(),
      });
      claveIdempotenciaRef.current = null;
      setCategoria(tipo === "Ingreso" ? CATEGORIAS_INGRESO[0] : CATEGORIAS_EGRESO[0]);
      setConcepto("");
      setMonto("");
      setNumeroComprobante("");
      setMensaje("Movimiento registrado correctamente.");
    } catch (err: unknown) {
      setError(err instanceof Error ? err.message : "No se pudo registrar el movimiento.");
    } finally {
      setGuardando(false);
    }
  };

  const manejarAnulacion = async (movimientoId: number) => {
    setAnulando(true);
    setErrorAnulacion(null);
    try {
      await alAnular(movimientoId, motivoAnulacion.trim());
      setIdAnulando(null);
      setMotivoAnulacion("");
    } catch (err: unknown) {
      setErrorAnulacion(
        err instanceof Error ? err.message : "No se pudo anular el movimiento."
      );
    } finally {
      setAnulando(false);
    }
  };

  const esIngreso = tipo === "Ingreso";
  const saldo = resumen?.saldoDisponibleSoles ?? 0;
  const movimientos = resumen?.movimientos ?? [];

  const categoriasDisponibles = Array.from(
    new Set(movimientos.map((movimiento) => movimiento.categoria))
  ).sort((a, b) => a.localeCompare(b, "es"));

  const textoFiltro = filtroTexto.trim().toLowerCase();
  const movimientosFiltrados = movimientos.filter((movimiento) => {
    const coincideTipo = filtroTipo === "Todos" || movimiento.tipo === filtroTipo;
    const coincideCategoria =
      filtroCategoria === "Todas" || movimiento.categoria === filtroCategoria;
    const coincideTexto =
      textoFiltro.length === 0 ||
      movimiento.concepto.toLowerCase().includes(textoFiltro) ||
      movimiento.categoria.toLowerCase().includes(textoFiltro) ||
      movimiento.nombreUsuarioResponsable.toLowerCase().includes(textoFiltro) ||
      (movimiento.numeroComprobante ?? "").toLowerCase().includes(textoFiltro);
    return coincideTipo && coincideCategoria && coincideTexto;
  });

  const totalPaginas = Math.max(1, Math.ceil(movimientosFiltrados.length / MOVIMIENTOS_POR_PAGINA));
  const paginaActual = Math.min(pagina, totalPaginas);
  const movimientosVisibles = movimientosFiltrados.slice(
    (paginaActual - 1) * MOVIMIENTOS_POR_PAGINA,
    paginaActual * MOVIMIENTOS_POR_PAGINA
  );

  const exportarCsv = () => {
    if (movimientos.length === 0) return;

    const filas = [
      ["Fecha (Lima)", "Tipo", "Categoria", "Concepto", "Medio", "Comprobante", "Responsable", "Monto Soles", "Estado"],
      ...movimientos.map((movimiento) => [
        formatearFecha(movimiento.fechaRegistro),
        movimiento.tipo,
        movimiento.categoria,
        movimiento.concepto,
        movimiento.metodoPago,
        movimiento.numeroComprobante ?? "",
        movimiento.nombreUsuarioResponsable,
        movimiento.montoSoles.toFixed(2),
        movimiento.anulado ? "Anulado" : "Vigente",
      ]),
    ];

    const contenido = filas
      .map((fila) =>
        fila
          .map((valor) => {
            const crudo = String(valor ?? "");
            const seguro = /^[\t\r ]*[=+\-@]/.test(crudo) ? `'${crudo}` : crudo;
            return `"${seguro.replace(/"/g, '""')}"`;
          })
          .join(";")
      )
      .join("\r\n");
    const blob = new Blob([`\uFEFF${contenido}`], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const enlace = document.createElement("a");
    enlace.href = url;
    enlace.download = `caja-evento-${resumen?.eventoId ?? "sin-evento"}.csv`;
    document.body.appendChild(enlace);
    enlace.click();
    document.body.removeChild(enlace);
    URL.revokeObjectURL(url);
  };

  const panelAnulacion = (movimientoId: number) => (
    <div className="space-y-2 rounded-xl border border-rose-900/60 bg-rose-950/20 p-3">
      <p className="text-xs text-rose-200">
        Anular movimiento. Indica el motivo (mínimo 10 caracteres); el registro no se elimina.
      </p>
      <textarea
        value={motivoAnulacion}
        onChange={(evento) => setMotivoAnulacion(evento.target.value)}
        maxLength={300}
        rows={2}
        placeholder="Motivo de la anulación"
        className="w-full rounded-lg border border-rose-900/60 bg-zinc-950 px-3 py-2 text-sm text-white placeholder:text-zinc-600 focus:border-rose-500 focus:outline-none"
      />
      {errorAnulacion && (
        <p role="alert" className="text-xs text-rose-300">
          {errorAnulacion}
        </p>
      )}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={() => manejarAnulacion(movimientoId)}
          disabled={anulando || motivoAnulacion.trim().length < 10}
          className="rounded-lg bg-rose-600 px-3 py-1.5 text-xs font-black uppercase tracking-wide text-white transition hover:bg-rose-500 disabled:cursor-not-allowed disabled:opacity-50"
        >
          {anulando ? "Anulando..." : "Confirmar anulación"}
        </button>
        <button
          type="button"
          onClick={() => {
            setIdAnulando(null);
            setErrorAnulacion(null);
          }}
          className="rounded-lg border border-zinc-700 px-3 py-1.5 text-xs font-bold text-zinc-300 transition hover:bg-zinc-800"
        >
          Cancelar
        </button>
      </div>
    </div>
  );

  const tarjetasResumen = [
    {
      titulo: "Ingresos registrados",
      monto: resumen?.totalIngresosSoles ?? 0,
      colorTexto: "text-emerald-400",
      colorBorde: "border-t-emerald-500",
      colorIcono: "bg-emerald-500/10 text-emerald-400",
      icono: <IconoFlecha direccion="abajo" />,
      destacada: "",
    },
    {
      titulo: "Egresos registrados",
      monto: resumen?.totalEgresosSoles ?? 0,
      colorTexto: esTesorero ? "text-rose-300" : "text-rose-400",
      colorBorde: "border-t-rose-500",
      colorIcono: "bg-rose-500/10 text-rose-400",
      icono: <IconoFlecha direccion="arriba" />,
      destacada: "op-tarjeta-rojo",
    },
    {
      titulo: "Saldo disponible",
      monto: saldo,
      colorTexto: esTesorero
        ? saldo < 0
          ? "text-rose-300"
          : "text-white"
        : saldo < 0
          ? "text-rose-400"
          : "text-amber-400",
      colorBorde: "border-t-amber-500",
      colorIcono: "bg-amber-500/10 text-amber-400",
      icono: <IconoSaldo />,
      destacada: "op-tarjeta-azul",
    },
  ];

  const botonNuevoMovimiento = puedeRegistrar && !eventoFinalizado && (
    <button
      type="button"
      onClick={() => {
        setError(null);
        setMensaje(null);
        obtenerClaveIdempotencia();
        setFormularioAbierto(true);
      }}
      className={`${
        esTesorero ? "tesoreria-boton-nuevo " : ""
      }op-boton-primario rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-black uppercase tracking-wide text-zinc-950 transition hover:bg-emerald-400`}
    >
      Nuevo movimiento
    </button>
  );

  return (
    <section
      className={
        esTesorero
          ? "tesoreria-panel-contenido space-y-4 rounded-3xl border p-4 sm:p-5 overflow-hidden"
          : "space-y-6 rounded-3xl border border-zinc-800 bg-zinc-900 p-5 shadow-xl sm:p-6 md:p-8 overflow-hidden"
      }
    >
      {!esTesorero && (
        <header className="border-b border-zinc-800 pb-5">
          <span className="text-xs font-extrabold uppercase tracking-widest text-amber-500">
            Tesorería del evento
          </span>
          <h2 className="mt-1 text-2xl font-black uppercase tracking-tight text-white md:text-3xl">
            Libro de ingresos y egresos
          </h2>
          <p className="mt-2 max-w-3xl text-sm text-zinc-400">
            Registra fondos recibidos y pagos realizados. El saldo corresponde solo a estos
            movimientos; no cambia precios, ventas ni aforo de Taquilla.
          </p>
        </header>
      )}

      {/* Tarjetas de resumen */}
      <div
        className={`grid grid-cols-1 gap-3 ${
          esTesorero ? "items-stretch sm:grid-cols-2 lg:grid-cols-3" : "sm:grid-cols-3"
        }`}
      >
        {tarjetasResumen.map((tarjeta) => (
          <article
            key={tarjeta.titulo}
            className={`${
              esTesorero ? "tesoreria-tarjeta " : ""
            }${
              esTesorero
                ? `op-tarjeta rounded-2xl border ${tarjeta.destacada} p-4`
                : `rounded-2xl border border-t-4 border-zinc-800 ${tarjeta.colorBorde} bg-zinc-950/80 p-5`
            }`}
          >
            {esTesorero ? (
              <>
                <p className="tesoreria-etiqueta">{tarjeta.titulo}</p>
                <div className={`tesoreria-cifra mt-2 tabular-nums ${tarjeta.colorTexto}`}>
                  {formatearSoles(tarjeta.monto)}
                </div>
              </>
            ) : (
              <>
                <div className="mb-3 flex items-center justify-between gap-3">
                  <span className="text-[10px] font-black uppercase tracking-wider text-zinc-400">
                    {tarjeta.titulo}
                  </span>
                  <span
                    className={`flex h-8 w-8 items-center justify-center rounded-lg ${tarjeta.colorIcono}`}
                  >
                    {tarjeta.icono}
                  </span>
                </div>
                <div
                  className={`text-2xl font-black tabular-nums sm:text-[1.65rem] ${tarjeta.colorTexto}`}
                >
                  {formatearSoles(tarjeta.monto)}
                </div>
              </>
            )}
          </article>
        ))}
      </div>

      {!esTesorero && (
        <div className="grid grid-cols-2 gap-3 rounded-2xl border border-zinc-800 bg-zinc-950/50 p-3 sm:grid-cols-4">
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
              Taquilla registrada
            </p>
            <p className="mt-1 text-sm font-black tabular-nums text-zinc-200">
              {formatearSoles(resumen?.totalRecaudadoTaquillaSoles ?? 0)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
              Comisión conciliada
            </p>
            <p className="mt-1 text-sm font-black tabular-nums text-emerald-300">
              {formatearSoles(resumen?.totalComisionApuestasConciliadaSoles ?? 0)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
              Comisión pendiente
            </p>
            <p className="mt-1 text-sm font-black tabular-nums text-amber-300">
              {formatearSoles(resumen?.totalComisionApuestasPendienteSoles ?? 0)}
            </p>
          </div>
          <div>
            <p className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
              Anulado
            </p>
            <p className="mt-1 text-sm font-black tabular-nums text-rose-300">
              {formatearSoles(resumen?.totalAnuladoSoles ?? 0)}
            </p>
          </div>
        </div>
      )}

      {/* Formulario en ventana modal */}
      {puedeRegistrar && !eventoFinalizado && formularioAbierto && (
        <div
          className="fixed inset-0 z-[120] flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm"
          onMouseDown={(evento) => {
            if (evento.target === evento.currentTarget) {
              setFormularioAbierto(false);
            }
          }}
        >
          <form
            role="dialog"
            aria-modal="true"
            aria-labelledby="titulo-nuevo-movimiento"
            onSubmit={manejarRegistro}
            className="max-h-[calc(100dvh-2rem)] w-full max-w-2xl space-y-4 overflow-y-auto rounded-3xl border border-zinc-700 bg-zinc-950 p-5 shadow-2xl sm:p-6"
          >
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h3
              id="titulo-nuevo-movimiento"
              className="text-sm font-black uppercase tracking-wider text-zinc-200"
            >
              Nuevo movimiento
            </h3>
            <button
              type="button"
              onClick={() => setFormularioAbierto(false)}
              aria-label="Cerrar formulario"
              className="flex h-8 w-8 items-center justify-center rounded-lg border border-zinc-700 text-lg leading-none text-zinc-400 transition hover:bg-zinc-800 hover:text-zinc-100"
            >
              ×
            </button>
          </div>

            {/* Selector segmentado de tipo */}
            <div
              role="radiogroup"
              aria-label="Tipo de movimiento"
              className="grid grid-cols-2 gap-1 rounded-xl border border-zinc-800 bg-zinc-900 p-1 sm:w-80"
            >
              <button
                type="button"
                role="radio"
                aria-checked={esIngreso}
                onClick={() => {
                  setTipo("Ingreso");
                  setCategoria(CATEGORIAS_INGRESO[0]);
                }}
                className={`rounded-lg px-3 py-2 text-xs font-black uppercase tracking-wide transition ${
                  esIngreso
                    ? "bg-emerald-500 text-zinc-950 shadow"
                    : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                }`}
              >
                Ingreso recibido
              </button>
              <button
                type="button"
                role="radio"
                aria-checked={!esIngreso}
                onClick={() => {
                  setTipo("Egreso");
                  setCategoria(CATEGORIAS_EGRESO[0]);
                }}
                className={`rounded-lg px-3 py-2 text-xs font-black uppercase tracking-wide transition ${
                  !esIngreso
                    ? "bg-rose-500 text-white shadow"
                    : "text-zinc-400 hover:bg-zinc-800 hover:text-zinc-200"
                }`}
              >
                Egreso o pago
              </button>
            </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
            <label className={clasesEtiqueta}>
              Categoría
              <select
                required
                value={categoria}
                onChange={(evento) => setCategoria(evento.target.value)}
                className={clasesCampo}
              >
                {(esIngreso ? CATEGORIAS_INGRESO : CATEGORIAS_EGRESO).map((opcion) => (
                  <option key={opcion} value={opcion}>
                    {opcion}
                  </option>
                ))}
              </select>
            </label>

            <label className={clasesEtiqueta}>
              Concepto o detalle
              <input
                required
                maxLength={200}
                value={concepto}
                onChange={(evento) => setConcepto(evento.target.value)}
                className={clasesCampo}
              />
            </label>

            <label className={clasesEtiqueta}>
              Monto
              <div className="relative">
                <span className="pointer-events-none absolute left-3.5 top-1/2 mt-1 -translate-y-1/2 text-sm font-bold text-zinc-500">
                  S/
                </span>
                <input
                  required
                  type="number"
                  min="0.01"
                  step="0.01"
                  inputMode="decimal"
                  value={monto}
                  onChange={(evento) => setMonto(evento.target.value)}
                  placeholder="0.00"
                  className={`${clasesCampo} pl-10 tabular-nums`}
                />
              </div>
            </label>

            <label className={clasesEtiqueta}>
              Medio de pago
              <select
                value={metodoPago}
                onChange={(evento) => setMetodoPago(evento.target.value)}
                className={clasesCampo}
              >
                {METODOS_PAGO.map((opcion) => (
                  <option key={opcion} value={opcion}>
                    {opcion}
                  </option>
                ))}
              </select>
            </label>

            <label className={`${clasesEtiqueta} md:col-span-2`}>
              Comprobante <span className="font-medium normal-case text-zinc-600">(opcional)</span>
              <input
                maxLength={80}
                value={numeroComprobante}
                onChange={(evento) => setNumeroComprobante(evento.target.value)}
                placeholder="Ej. B001-000123"
                className={clasesCampo}
              />
            </label>
          </div>

          <div className="flex flex-col gap-3 border-t border-zinc-800 pt-5 sm:flex-row sm:items-center sm:justify-between">
            <p className="text-xs text-zinc-500">
              Responsable:{" "}
              <strong className="rounded-md bg-zinc-800 px-2 py-0.5 text-zinc-200">
                {nombreResponsable}
              </strong>
            </p>
            <button
              type="submit"
              disabled={guardando}
              className={`op-boton-primario rounded-xl px-6 py-3 text-xs font-black uppercase tracking-wider transition disabled:cursor-not-allowed disabled:opacity-50 ${
                esIngreso
                  ? "bg-emerald-500 text-zinc-950 hover:bg-emerald-400"
                  : "bg-rose-500 text-white hover:bg-rose-400"
              }`}
            >
              {guardando
                ? "Guardando..."
                : esIngreso
                ? "Registrar ingreso"
                : "Registrar egreso"}
            </button>
          </div>
        </form>
        </div>
      )}

      {/* Avisos */}
      {eventoFinalizado && (
        <div className="tesoreria-aviso flex items-start gap-3 rounded-xl border border-amber-900/70 bg-amber-950/30 p-4 text-sm text-amber-200">
          <IconoCandado className="mt-0.5 h-4 w-4 flex-shrink-0 text-amber-400" />
          <p>
            El evento está finalizado. El historial y el saldo siguen disponibles en modo de
            consulta.
          </p>
        </div>
      )}

      {!puedeRegistrar && !eventoFinalizado && (
        <div className="tesoreria-aviso flex items-start gap-3 rounded-xl border border-zinc-700 bg-zinc-950/50 p-4 text-sm text-zinc-400">
          <IconoCandado className="mt-0.5 h-4 w-4 flex-shrink-0 text-zinc-500" />
          <p>Acceso de consulta: solo el Tesorero registra movimientos.</p>
        </div>
      )}

      {/* Movimientos */}
      <div className="space-y-4">
        <div
          className={
            esTesorero
              ? "tesoreria-cabecera-seccion flex flex-wrap items-center gap-3"
              : "flex flex-wrap items-center justify-between gap-3"
          }
        >
          <h3 className={esTesorero ? "tesoreria-titulo-seccion" : "text-sm font-black uppercase tracking-wider text-zinc-200"}>
            Movimientos registrados
          </h3>
          <div className="flex items-center gap-2">
            {!esTesorero && botonNuevoMovimiento}
            {resumen && resumen.movimientos.length > 0 && (
              <span className="rounded-full border border-zinc-700 bg-zinc-800 px-3 py-1 text-xs font-bold text-zinc-300">
                {movimientosFiltrados.length} de {resumen.movimientos.length}
              </span>
            )}
            {resumen && resumen.movimientos.length > 0 && (
              <button
                type="button"
                onClick={exportarCsv}
                className="op-boton-secundario rounded-lg border border-zinc-700 bg-zinc-800 px-3 py-1.5 text-xs font-bold text-zinc-200 transition hover:border-emerald-500/40 hover:bg-zinc-700"
              >
                Exportar CSV
              </button>
            )}
            {esTesorero && botonNuevoMovimiento}
          </div>
        </div>

        {resumen && resumen.movimientos.length > 0 && (
          <div
            className={`grid grid-cols-1 gap-3 rounded-2xl border ${
              esTesorero
                ? "tesoreria-panel-filtros p-4 sm:grid-cols-2 lg:grid-cols-3"
                : "border-zinc-800 bg-zinc-950/50 p-4 sm:grid-cols-3"
            }`}
          >
            <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
              Buscar
              <input
                value={filtroTexto}
                onChange={(evento) => {
                  setFiltroTexto(evento.target.value);
                  setPagina(1);
                }}
                placeholder="Concepto, responsable o comprobante"
                className={`${clasesCampo} mt-1 text-xs`}
              />
            </label>
            <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
              Tipo
              <select
                value={filtroTipo}
                onChange={(evento) => {
                  setFiltroTipo(evento.target.value as "Todos" | TipoMovimientoTesoreria);
                  setPagina(1);
                }}
                className={`${clasesCampo} mt-1 text-xs`}
              >
                <option value="Todos">Todos</option>
                <option value="Ingreso">Ingresos</option>
                <option value="Egreso">Egresos</option>
              </select>
            </label>
            <label className="text-[10px] font-black uppercase tracking-wider text-zinc-500">
              Categoría
              <select
                value={filtroCategoria}
                onChange={(evento) => {
                  setFiltroCategoria(evento.target.value);
                  setPagina(1);
                }}
                className={`${clasesCampo} mt-1 text-xs`}
              >
                <option value="Todas">Todas</option>
                {categoriasDisponibles.map((opcion) => (
                  <option key={opcion} value={opcion}>
                    {opcion}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {!resumen ? (
          cargando ? (
            <div className="space-y-2" role="status" aria-label="Cargando movimientos">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-14 animate-pulse rounded-xl bg-zinc-800/60" />
              ))}
            </div>
          ) : (
            <div className="tesoreria-estado-vacio flex flex-col items-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/40 px-6 py-10 text-center">
              <p className="text-sm font-bold text-zinc-200">
                Información de caja no disponible
              </p>
              <p className="mt-1 text-sm text-zinc-500">
                No se pudo obtener los movimientos de tesorería. Presiona Actualizar para reintentar.
              </p>
            </div>
          )
        ) : resumen.movimientos.length === 0 ? (
          <div className="tesoreria-estado-vacio flex flex-col items-center rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/40 px-6 py-12 text-center">
            <div className="tesoreria-icono-vacio mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-zinc-700 bg-zinc-800 text-zinc-400">
              <IconoLibro className="h-7 w-7" />
            </div>
            <p className="text-sm font-bold text-zinc-200">Aún no hay movimientos</p>
            <p className="mt-1 max-w-sm text-sm text-zinc-500">
              Aún no hay ingresos ni egresos registrados para este evento.
            </p>
          </div>
        ) : movimientosFiltrados.length === 0 ? (
          <div className="tesoreria-estado-vacio rounded-2xl border border-dashed border-zinc-700 bg-zinc-950/40 px-6 py-10 text-center">
            <p className="text-sm font-bold text-zinc-200">Sin resultados</p>
            <p className="mt-1 text-sm text-zinc-500">
              No hay movimientos que coincidan con los filtros aplicados.
            </p>
          </div>
        ) : (
          <>
            {/* Tabla (escritorio) */}
            <div className="tesoreria-tabla-contenedor hidden overflow-x-auto rounded-2xl border md:block">
              <table className="w-full min-w-[860px] text-left text-sm">
                <thead className="bg-zinc-950 text-[10px] uppercase tracking-wider text-zinc-400">
                  <tr>
                    <th className="px-4 py-3.5">Fecha (Lima)</th>
                    <th className="px-4 py-3.5">Tipo / concepto</th>
                    <th className="px-4 py-3.5">Medio / comprobante</th>
                    <th className="px-4 py-3.5">Responsable</th>
                    <th className="px-4 py-3.5 text-right">Monto</th>
                    <th className="whitespace-nowrap px-4 py-3.5 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-zinc-800">
                  {movimientosVisibles.map((movimiento) => {
                    const ingreso = movimiento.tipo === "Ingreso";
                    return (
                      <Fragment key={movimiento.id}>
                        <tr
                          className={`transition hover:bg-zinc-800/60 ${
                            movimiento.anulado ? "bg-zinc-900/30 opacity-60" : "bg-zinc-900/60"
                          }`}
                        >
                          <td className="whitespace-nowrap px-4 py-3.5 text-zinc-300">
                            {formatearFecha(movimiento.fechaRegistro)}
                          </td>
                          <td className="px-4 py-3.5">
                            <span
                              className={`inline-block rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wide ${
                                ingreso
                                  ? "bg-emerald-500/10 text-emerald-400"
                                  : "bg-rose-500/10 text-rose-400"
                              }`}
                            >
                              {movimiento.tipo}
                            </span>
                            {movimiento.anulado && (
                              <span className="ml-2 inline-block rounded-md bg-rose-500/10 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-rose-400">
                                Anulado
                              </span>
                            )}
                            <p className="mt-1.5 text-zinc-200">
                              <span className="font-semibold">{movimiento.categoria}:</span>{" "}
                              {movimiento.concepto}
                            </p>
                            {movimiento.anulado && movimiento.motivoAnulacion && (
                              <p className="mt-1 text-xs text-rose-300/80">
                                Motivo: {movimiento.motivoAnulacion}
                                {movimiento.usuarioAnulacion
                                  ? ` · ${movimiento.usuarioAnulacion}`
                                  : ""}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-zinc-400">
                            {movimiento.metodoPago}
                            {movimiento.numeroComprobante && (
                              <p className="text-xs text-zinc-500">
                                Comprobante: {movimiento.numeroComprobante}
                              </p>
                            )}
                          </td>
                          <td className="px-4 py-3.5 text-zinc-400">
                            {movimiento.nombreUsuarioResponsable}
                          </td>
                          <td
                            className={`whitespace-nowrap px-4 py-3.5 text-right font-black tabular-nums ${
                              movimiento.anulado
                                ? "text-rose-400 line-through"
                                : ingreso
                                ? "text-emerald-400"
                                : "text-rose-400"
                            }`}
                          >
                            {movimiento.tipo === "Egreso" ? "− " : "+ "}
                            {formatearSoles(movimiento.montoSoles)}
                          </td>
                          <td className="whitespace-nowrap px-4 py-3.5 text-right">
                            {puedeRegistrar && !eventoFinalizado && !movimiento.anulado && (
                              <button
                                type="button"
                                onClick={() => {
                                  setIdAnulando(movimiento.id);
                                  setMotivoAnulacion("");
                                  setErrorAnulacion(null);
                                }}
                                className="whitespace-nowrap rounded-lg border border-rose-900/70 px-2.5 py-1 text-[11px] font-bold text-rose-300 transition hover:bg-rose-950/40"
                              >
                                Anular
                              </button>
                            )}
                          </td>
                        </tr>
                        {idAnulando === movimiento.id && (
                          <tr className="bg-zinc-950/60">
                            <td colSpan={6} className="px-4 py-3">
                              {panelAnulacion(movimiento.id)}
                            </td>
                          </tr>
                        )}
                      </Fragment>
                    );
                  })}
                </tbody>
              </table>
            </div>

            {/* Tarjetas (móvil) */}
            <ul className="space-y-3 md:hidden">
              {movimientosVisibles.map((movimiento) => {
                const ingreso = movimiento.tipo === "Ingreso";
                return (
                  <li
                    key={movimiento.id}
                    className={`tesoreria-tarjeta rounded-2xl border border-l-4 border-zinc-800 bg-zinc-950/60 p-4 ${
                      movimiento.anulado
                        ? "border-l-zinc-600 opacity-70"
                        : ingreso
                        ? "border-l-emerald-500"
                        : "border-l-rose-500"
                    }`}
                  >
                    <div className="flex items-start justify-between gap-3">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-black uppercase tracking-wide ${
                            ingreso
                              ? "bg-emerald-500/10 text-emerald-400"
                              : "bg-rose-500/10 text-rose-400"
                          }`}
                        >
                          {movimiento.tipo}
                        </span>
                        {movimiento.anulado && (
                          <span className="rounded-md bg-rose-500/10 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-rose-400">
                            Anulado
                          </span>
                        )}
                      </div>
                      <span
                        className={`text-base font-black tabular-nums ${
                          movimiento.anulado
                            ? "text-rose-400 line-through"
                            : ingreso
                            ? "text-emerald-400"
                            : "text-rose-400"
                        }`}
                      >
                        {movimiento.tipo === "Egreso" ? "− " : "+ "}
                        {formatearSoles(movimiento.montoSoles)}
                      </span>
                    </div>
                    <p className="mt-2 text-sm text-zinc-200">
                      <span className="font-semibold">{movimiento.categoria}:</span>{" "}
                      {movimiento.concepto}
                    </p>
                    {movimiento.anulado && movimiento.motivoAnulacion && (
                      <p className="mt-1 text-xs text-rose-300/80">
                        Motivo: {movimiento.motivoAnulacion}
                        {movimiento.usuarioAnulacion ? ` · ${movimiento.usuarioAnulacion}` : ""}
                      </p>
                    )}
                    <div className="mt-3 flex flex-wrap gap-x-4 gap-y-1 text-xs text-zinc-500">
                      <span>{formatearFecha(movimiento.fechaRegistro)}</span>
                      <span>{movimiento.metodoPago}</span>
                      {movimiento.numeroComprobante && (
                        <span>Comprobante: {movimiento.numeroComprobante}</span>
                      )}
                      <span>{movimiento.nombreUsuarioResponsable}</span>
                    </div>
                    {puedeRegistrar && !eventoFinalizado && !movimiento.anulado && (
                      <div className="mt-3 border-t border-zinc-800 pt-3">
                        {idAnulando === movimiento.id ? (
                          panelAnulacion(movimiento.id)
                        ) : (
                          <button
                            type="button"
                            onClick={() => {
                              setIdAnulando(movimiento.id);
                              setMotivoAnulacion("");
                              setErrorAnulacion(null);
                            }}
                            className="rounded-lg border border-rose-900/70 px-2.5 py-1 text-[11px] font-bold text-rose-300 transition hover:bg-rose-950/40"
                          >
                            Anular movimiento
                          </button>
                        )}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>

            {/* Paginación */}
            {totalPaginas > 1 && (
              <div className="flex items-center justify-between rounded-2xl border border-zinc-800 bg-zinc-950/50 px-4 py-3 text-xs text-zinc-400">
                <span>
                  Página {paginaActual} de {totalPaginas}
                </span>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => setPagina(Math.max(1, paginaActual - 1))}
                    disabled={paginaActual === 1}
                    className="rounded-lg border border-zinc-700 px-3 py-1 font-bold transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Anterior
                  </button>
                  <button
                    type="button"
                    onClick={() => setPagina(Math.min(totalPaginas, paginaActual + 1))}
                    disabled={paginaActual === totalPaginas}
                    className="rounded-lg border border-zinc-700 px-3 py-1 font-bold transition hover:bg-zinc-800 disabled:cursor-not-allowed disabled:opacity-40"
                  >
                    Siguiente
                  </button>
                </div>
              </div>
            )}
          </>
        )}
      </div>
    </section>
  );
}
