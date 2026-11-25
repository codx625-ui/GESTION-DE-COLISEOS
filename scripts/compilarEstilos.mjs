import { Scanner } from "@tailwindcss/oxide";
import { compile } from "@tailwindcss/node";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const raiz = path.resolve(__dirname, "..");

const rutaEntrada = path.join(raiz, "app", "tailwindEntrada.css");
const rutaSalida = path.join(raiz, "app", "estilosGenerados.css");

async function compilar() {
  const contenidoCss = fs.readFileSync(rutaEntrada, "utf8");

  const scanner = new Scanner({
    sources: [
      {
        base: raiz,
        pattern: "{app,componentes,contexto,servicios}/**/*.{tsx,ts,jsx,js}",
        negated: false,
      },
    ],
  });

  const candidatos = Array.from(scanner.scan());
  const compilador = await compile(contenidoCss, {
    base: raiz,
    onDependency: () => {},
  });

  const cssFinal = compilador.build(candidatos);
  fs.writeFileSync(rutaSalida, cssFinal, "utf8");
  console.log(
    `Estilos compilados con éxito (${candidatos.length} clases detectadas, ${cssFinal.length} bytes generados).`
  );
}

compilar().catch((err) => {
  console.error("Error al compilar estilos:", err);
  process.exit(1);
});
