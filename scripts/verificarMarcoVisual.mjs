import fs from "node:fs/promises";
import { spawn } from "node:child_process";
import path from "node:path";

const rutaEdge = "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\157.0.4341.60\\msedge.exe";
const rutaCapturas = path.resolve("capturas-marco");
const puertoDepuracion = 9237;
const perfiles = [
  { ruta: "/configuracion", usuario: "admin", clave: "admin123", nombre: "configuracion" },
  { ruta: "/apuestas", usuario: "apuestas", clave: "apuestas123", nombre: "apuestas" },
  { ruta: "/juez-de-ruedo", usuario: "juez", clave: "juez123", nombre: "ruedo" },
];
const anchos = [360, 768, 1024, 1366, 1920];
const alturas = { 360: 800, 768: 1024, 1024: 900, 1366: 900, 1920: 1080 };
const directorioPerfil = path.join(rutaCapturas, ".perfil-navegador");

await fs.mkdir(rutaCapturas, { recursive: true });
const navegador = spawn(
  rutaEdge,
  [
    "--headless=new",
    "--disable-gpu",
    "--no-first-run",
    "--no-default-browser-check",
    `--remote-debugging-port=${puertoDepuracion}`,
    "--remote-debugging-address=127.0.0.1",
    `--user-data-dir=${directorioPerfil}`,
    "about:blank",
  ],
  { stdio: "ignore", windowsHide: true }
);

const esperar = (milisegundos) => new Promise((resolver) => setTimeout(resolver, milisegundos));

try {
  let version;
  for (let intento = 0; intento < 40; intento += 1) {
    try {
      const respuesta = await fetch(`http://127.0.0.1:${puertoDepuracion}/json/version`);
      if (respuesta.ok) {
        version = await respuesta.json();
        break;
      }
    } catch {
      await esperar(250);
    }
  }
  if (!version) throw new Error("No se pudo iniciar el navegador de verificación.");

  let conexion;
  let siguienteId = 0;
  const pendientes = new Map();
  const abrirConexion = async (direccion) => {
    conexion = new WebSocket(direccion);
    await new Promise((resolver, rechazar) => {
      conexion.addEventListener("open", resolver, { once: true });
      conexion.addEventListener("error", rechazar, { once: true });
    });
    conexion.addEventListener("message", async (evento) => {
      try {
        const contenido = typeof evento.data === "string"
          ? evento.data
          : evento.data instanceof Blob
            ? await evento.data.text()
            : Buffer.from(evento.data).toString("utf8");
        const mensaje = JSON.parse(contenido);
        if (mensaje.id || mensaje.error) console.log("Respuesta DevTools:", mensaje.id, mensaje.method ?? "", mensaje.error?.message ?? "ok");
        if (!mensaje.id) return;
        const pendiente = pendientes.get(mensaje.id);
        if (!pendiente) return;
        pendientes.delete(mensaje.id);
        if (mensaje.error) pendiente.rechazar(new Error(mensaje.error.message));
        else pendiente.resolver(mensaje.result);
      } catch (error) {
        console.error("No se pudo leer una respuesta de DevTools:", error);
      }
    });
  };
  await abrirConexion(version.webSocketDebuggerUrl);

  const comando = (metodo, parametros = {}, sesionId) => new Promise((resolver, rechazar) => {
    const id = ++siguienteId;
    const temporizador = setTimeout(() => {
      pendientes.delete(id);
      rechazar(new Error(`DevTools no respondió a ${metodo}.`));
    }, 5000);
    pendientes.set(id, {
      resolver: (valor) => { clearTimeout(temporizador); resolver(valor); },
      rechazar: (error) => { clearTimeout(temporizador); rechazar(error); },
    });
    conexion.send(JSON.stringify({ id, method: metodo, params: parametros, ...(sesionId ? { sessionId: sesionId } : {}) }));
  });

  const destino = await comando("Target.createTarget", { url: "about:blank" });
  const listaDestinos = await (await fetch(`http://127.0.0.1:${puertoDepuracion}/json/list`)).json();
  const destinoPagina = listaDestinos.find((elemento) => elemento.id === destino.targetId);
  if (!destinoPagina?.webSocketDebuggerUrl) throw new Error("No se encontró la pestaña de verificación.");
  console.log("Destino de página:", destinoPagina.webSocketDebuggerUrl);
  conexion.close();
  await abrirConexion(destinoPagina.webSocketDebuggerUrl);

  const resultados = [];
  for (const perfil of perfiles) {
    const respuestaLogin = await fetch("http://localhost:5269/api/Autenticacion/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ nombreUsuario: perfil.usuario, clave: perfil.clave }),
    });
    if (!respuestaLogin.ok) throw new Error(`No se pudo iniciar el usuario de vista ${perfil.nombre}.`);
    const sesion = await respuestaLogin.json();
    const eventosRespuesta = await fetch("http://localhost:5269/api/Eventos", {
      headers: { Authorization: `Bearer ${sesion.token}` },
    });
    const eventos = eventosRespuesta.ok ? await eventosRespuesta.json() : [];
    const idEvento = eventos[0]?.id ?? null;

    await comando("Emulation.setDeviceMetricsOverride", { width: 1366, height: 900, deviceScaleFactor: 1, mobile: false });
    await comando("Page.navigate", { url: "http://localhost:3000/login" });
    await esperar(1600);

    const sesionAlmacenada = JSON.stringify({
      id: sesion.id,
      nombreUsuario: sesion.nombreUsuario,
      nombreCompleto: sesion.nombreCompleto,
      rol: sesion.rol,
      rolEtiqueta: sesion.rolEtiqueta,
      token: sesion.token,
    });
    const codigoAlmacenamiento = `localStorage.setItem("sesion_usuario_gallera", ${JSON.stringify(sesionAlmacenada)}); if (${JSON.stringify(idEvento)} !== null) localStorage.setItem("coliseo_evento_activo_id", ${JSON.stringify(String(idEvento))}); location.href = ${JSON.stringify(`http://localhost:3000${perfil.ruta}`)};`;
    await comando("Runtime.evaluate", { expression: codigoAlmacenamiento });
    await esperar(2600);

    for (const ancho of anchos) {
      const movil = ancho <= 768;
      await comando("Emulation.setDeviceMetricsOverride", {
        width: ancho,
        height: alturas[ancho],
        deviceScaleFactor: 1,
        mobile: movil,
      });
      await esperar(500);
      const medida = await comando("Runtime.evaluate", {
        returnByValue: true,
        expression: `(() => ({ruta: location.pathname, anchoViewport: window.innerWidth, anchoDocumento: document.documentElement.scrollWidth, anchoCuerpo: document.body.scrollWidth, marcoVisible: !!document.querySelector(".marco-pagina"), titulo: document.title}))()`,
      });
      const datos = medida.result.value;
      resultados.push({ pagina: perfil.nombre, ...datos, sinDesborde: datos.anchoDocumento <= ancho && datos.anchoCuerpo <= ancho });

      if (ancho === 360 || ancho === 1366) {
        const imagen = await comando("Page.captureScreenshot", { format: "png", captureBeyondViewport: false });
        const sufijo = ancho === 360 ? "movil_360" : "escritorio_1366";
        await fs.writeFile(path.join(rutaCapturas, `${perfil.nombre}_${sufijo}.png`), Buffer.from(imagen.data, "base64"));
      }
    }
  }

  conexion.close();
  console.log(JSON.stringify(resultados, null, 2));
} finally {
  navegador.kill();
}
