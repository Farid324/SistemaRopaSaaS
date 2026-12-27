// Única puerta de la web hacia el backend desde el navegador.

export class ErrorApi extends Error {
  constructor(
    message: string,
    public status: number,
    /** Datos extra del error: `codigo`, `campo`, límites del plan… */
    public datos: Record<string, unknown> = {},
  ) {
    super(message);
  }
  get codigo() { return this.datos.codigo as string | undefined; }
  get campo() { return this.datos.campo as string | undefined; }
}

export async function api<T = unknown>(
  ruta: string, metodo: "GET" | "POST" | "PUT" | "DELETE" = "GET", cuerpo?: unknown,
  /** `keepalive`: la petición termina aunque la persona salga de la página, por ejemplo a WhatsApp. */
  opciones?: Pick<RequestInit, "keepalive">,
): Promise<T> {
  let r: Response;
  try {
    r = await fetch(`/api${ruta}`, {
      ...opciones, method: metodo,
      headers: cuerpo === undefined ? undefined : { "Content-Type": "application/json" },
      body: cuerpo === undefined ? undefined : JSON.stringify(cuerpo),
    });
  } catch {
    throw new ErrorApi("No hay conexión. Revisa tu internet e intenta de nuevo.", 0);
  }
  const datos = await r.json().catch(() => null);
  if (r.ok) return datos as T;
  throw new ErrorApi(datos?.message ?? "El servidor no respondió. Intenta de nuevo en un momento.", r.status, datos ?? {});
}

/** Arma "?a=1&b=2" sin los valores vacíos. */
export function consulta(valores: Record<string, string | number | null | undefined | false>): string {
  const q = new URLSearchParams();
  for (const [k, v] of Object.entries(valores)) if (v !== undefined && v !== null && v !== "" && v !== false) q.set(k, String(v));
  const texto = q.toString();
  return texto ? `?${texto}` : "";
}

/** Junta todas las páginas de una lista. Para exportar. */
export async function traerTodo<T>(ruta: string, filtros: Record<string, string | undefined>): Promise<T[]> {
  const todo: T[] = [];
  for (let pagina = 1; ; pagina++) {
    const r = await api<{ items: T[]; total: number }>(`${ruta}${consulta({ ...filtros, pagina, porPagina: 200 })}`);
    todo.push(...r.items);
    if (!r.items.length || todo.length >= r.total) return todo;
  }
}

export const mensajeDe = (e: unknown) => (e instanceof Error ? e.message : "Algo falló. Intenta de nuevo.");
