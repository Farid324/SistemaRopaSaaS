import { NextResponse, type NextRequest } from "next/server";

/** Anota la página pedida (un layout no conoce su propia dirección) para volver a ella después de entrar. */
export function proxy(peticion: NextRequest) {
  const cabeceras = new Headers(peticion.headers);
  cabeceras.set("x-ruta", peticion.nextUrl.pathname + peticion.nextUrl.search);
  return NextResponse.next({ request: { headers: cabeceras } });
}

export const config = { matcher: ["/panel/:path*", "/super-admin/:path*"] };
