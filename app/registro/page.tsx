import { redirect } from "next/navigation";

export default function PaginaRegistro(): never {
  redirect("/login?modo=crear");
}
