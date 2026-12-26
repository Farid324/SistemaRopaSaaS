"use client";

import { createContext, type ReactNode, useContext, useEffect, useMemo, useState } from "react";
import useSWR, { SWRConfig } from "swr";
import { api, ErrorApi } from "@/lib/api";
import { esDueno as mandaEnTodas } from "@/lib/rutas";
import type { Perfil, Sucursal } from "@/lib/tipos";

interface Panel {
  perfil: Perfil;
  tienda: string;
  esDueno: boolean;
  /** La tienda está en sus días gratis o pagada. Si no, solo se puede mirar, descargar, dar de baja y pagar. */
  alDia: boolean;
  /** Puede agregar y editar prendas; un empleado, solo si se lo permitieron. */
  puedeEditar: boolean;
  /** Dueños y administradores. */
  puedeAdministrar: boolean;
  tieneWeb: boolean;
  /** Sucursales de la empresa. Solo se cargan para los dueños. */
  sucursales: Sucursal[];
  /** Sucursal que se está mirando: "" son todas. Fuera de los dueños, siempre es la propia. */
  sucursalId: string;
  cambiarSucursal: (id: string) => void;
  nombreSucursal: string | null;
}

const Contexto = createContext<Panel | null>(null);
export function usePanel(): Panel {
  const p = useContext(Contexto);
  if (!p) throw new Error("usePanel solo funciona dentro del panel");
  return p;
}

let ultimaSalida = 0;
/** Cuando la sesión vence fallan varias consultas a la vez: se sale una sola vez, recargando para que no quede nada de ella en la memoria. */
function irA(ruta: string) {
  if (Date.now() - ultimaSalida < 5000) return;
  ultimaSalida = Date.now();
  window.location.assign(ruta);
}

/** Configuración común de las consultas: una sesión vencida vuelve a la entrada. */
export function Consultas({ children }: { children: ReactNode }) {
  return (
    <SWRConfig
      value={{
        fetcher: (ruta: string) => api(ruta),
        keepPreviousData: true,
        shouldRetryOnError: (e) => !(e instanceof ErrorApi) || e.status === 0 || e.status >= 500,
        errorRetryCount: 3,
        onError: (e) => {
          if (!(e instanceof ErrorApi)) return;
          if (e.status === 401) irA(`/entrar?de=${encodeURIComponent(window.location.pathname + window.location.search)}`);
          if (e.codigo === "CAMBIAR_CONTRASENA") irA("/cambiar-contrasena");
        },
      }}
    >
      {children}
    </SWRConfig>
  );
}

interface DatosPanel {
  perfil: Perfil;
  sucursalInicial: string;
  /** Vienen con la página, para que el selector no aparezca tarde y empuje el menú. */
  sucursalesIniciales?: Sucursal[];
  children: ReactNode;
}

function Datos({ perfil: inicial, sucursalInicial, sucursalesIniciales, children }: DatosPanel) {
  // Se vuelve a preguntar cada tanto: un pago registrado, una pausa o un permiso nuevo llegan sin recargar la página
  const { data: perfil = inicial, mutate } = useSWR<Perfil>("/sesion", { fallbackData: inicial, revalidateOnMount: false, refreshInterval: 5 * 60_000 });
  useEffect(() => { void mutate(inicial, { revalidate: false }); }, [inicial, mutate]);
  const esDueno = mandaEnTodas(perfil);
  const [elegida, setElegida] = useState(sucursalInicial);
  const { data: sucursales = SIN_SUCURSALES } = useSWR<Sucursal[]>(esDueno ? "/panel/sucursales" : null, { fallbackData: sucursalesIniciales, revalidateOnMount: !sucursalesIniciales });

  const valor = useMemo<Panel>(() => {
    // La sucursal recordada pudo borrarse o ser de otra cuenta
    const valida = !sucursales.length || sucursales.some((s) => s.id === elegida) ? elegida : "";
    const sucursalId = esDueno ? valida : (perfil.sucursalId ?? "");
    const alDia = perfil.empresa?.suscripcion.alDia ?? true;
    return {
      perfil, esDueno, alDia, sucursales, sucursalId,
      tienda: perfil.empresa?.nombre ?? "Mi tienda",
      puedeEditar: alDia && (perfil.rol !== "EMPLEADO" || perfil.permisoEditarPrendas),
      puedeAdministrar: perfil.rol !== "EMPLEADO",
      tieneWeb: perfil.empresa?.plan.accesoWeb ?? false,
      nombreSucursal: esDueno ? (sucursales.find((s) => s.id === sucursalId)?.nombre ?? null) : (perfil.sucursal?.nombre ?? null),
      cambiarSucursal(id) {
        setElegida(id);
        document.cookie = `sucursal=${id}; path=/panel; max-age=31536000; SameSite=Lax`;
      },
    };
  }, [perfil, esDueno, sucursales, elegida]);

  return <Contexto value={valor}>{children}</Contexto>;
}
const SIN_SUCURSALES: Sucursal[] = [];

export function ProveedorPanel(props: DatosPanel) {
  return <Consultas><Datos {...props} /></Consultas>;
}
