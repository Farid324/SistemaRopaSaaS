"use client";

import { type ComponentProps, type ReactNode, useEffect, useId, useRef, useState } from "react";
import { EyeIcon, EyeSlashIcon, MagnifyingGlassIcon, WarningCircleIcon } from "@phosphor-icons/react/ssr";
import { Ventana } from "@/components/cinta/ventana";
import { unir } from "@/lib/formato";

interface Comun {
  etiqueta: string;
  ayuda?: ReactNode;
  error?: string;
  opcional?: boolean;
  /** Oculta la etiqueta a la vista, pero la deja para lectores de pantalla. */
  etiquetaOculta?: boolean;
  className?: string;
}

function Envoltura({ id, etiqueta, ayuda, error, opcional, etiquetaOculta, className, children }: Comun & { id: string; children: ReactNode }) {
  return (
    <div className={unir("min-w-0", className)}>
      <label htmlFor={id} className={unir("mb-1.5 block text-sm font-semibold", etiquetaOculta && "sr-only")}>
        {etiqueta}
        {opcional && <span className="font-normal text-tinta-2"> (opcional)</span>}
      </label>
      {children}
      {error ? (
        <p id={`${id}-nota`} role="alert" className="mt-1.5 flex items-start gap-1.5 text-sm text-peligro">
          <WarningCircleIcon size={17} weight="fill" className="mt-px shrink-0" aria-hidden />
          <span>{error}</span>
        </p>
      ) : (
        ayuda && <p id={`${id}-nota`} className="mt-1.5 text-sm text-tinta-2">{ayuda}</p>
      )}
    </div>
  );
}

const accesible = (id: string, error?: string, ayuda?: ReactNode) => ({
  id, "aria-invalid": error ? true : undefined, "aria-describedby": error || ayuda ? `${id}-nota` : undefined,
});

type PropsEntrada = Comun & ComponentProps<"input"> & { alCambiar?: (valor: string) => void; antes?: string; despues?: ReactNode };

export function Entrada({ etiqueta, ayuda, error, opcional, etiquetaOculta, className, alCambiar, antes, despues, ...resto }: PropsEntrada) {
  const propio = useId();
  const id = resto.id ?? propio;
  return (
    <Envoltura {...{ id, etiqueta, ayuda, error, opcional, etiquetaOculta, className }}>
      <div className="relative">
        {antes && <span className="pointer-events-none absolute inset-y-0 left-3 flex items-center text-tinta-2" aria-hidden>{antes}</span>}
        <input
          autoComplete="off" required={!opcional} {...resto} {...accesible(id, error, ayuda)}
          onChange={(e) => { resto.onChange?.(e); alCambiar?.(e.target.value); }}
          className={unir("campo", antes && "pl-9", despues ? "pr-11" : "")}
        />
        {despues && <div className="absolute inset-y-0 right-1 flex items-center">{despues}</div>}
      </div>
    </Envoltura>
  );
}

/** Contraseña con botón para verla. */
export function Clave(props: PropsEntrada) {
  const [visible, setVisible] = useState(false);
  const Icono = visible ? EyeSlashIcon : EyeIcon;
  return (
    <Entrada
      {...props} type={visible ? "text" : "password"} autoCapitalize="none" spellCheck={false}
      despues={
        <button type="button" onClick={() => setVisible(!visible)} aria-pressed={visible} aria-label="Mostrar contraseña" className="flex size-9 items-center justify-center rounded-control text-tinta-2 hover:text-tinta">
          <Icono size={20} aria-hidden />
        </button>
      }
    />
  );
}

/** Código de 6 dígitos. Un solo campo: se puede pegar y el celular lo completa solo. */
export function CodigoPin(props: PropsEntrada) {
  return (
    <Entrada
      {...props} inputMode="numeric" autoComplete="one-time-code" maxLength={6} pattern="[0-9]{6}" placeholder="000000"
      onChange={(e) => { e.target.value = e.target.value.replace(/\D/g, "").slice(0, 6); }}
    />
  );
}

export function Area({ etiqueta, ayuda, error, opcional, etiquetaOculta, className, alCambiar, ...resto }: Comun & ComponentProps<"textarea"> & { alCambiar?: (valor: string) => void }) {
  const id = useId();
  return (
    <Envoltura {...{ id, etiqueta, ayuda, error, opcional, etiquetaOculta, className }}>
      <textarea rows={3} required={!opcional} {...resto} {...accesible(id, error, ayuda)} onChange={(e) => alCambiar?.(e.target.value)} className="campo block resize-y" />
    </Envoltura>
  );
}

export function Selector({ etiqueta, ayuda, error, opcional, etiquetaOculta, className, alCambiar, opciones, ...resto }: Comun & ComponentProps<"select"> & {
  alCambiar?: (valor: string) => void;
  opciones: { valor: string; texto: string; desactivada?: boolean }[];
}) {
  const id = useId();
  return (
    <Envoltura {...{ id, etiqueta, ayuda, error, opcional, etiquetaOculta, className }}>
      <select required={!opcional} {...resto} {...accesible(id, error, ayuda)} onChange={(e) => alCambiar?.(e.target.value)} className="campo">
        {opciones.map((o) => <option key={o.valor} value={o.valor} disabled={o.desactivada}>{o.texto}</option>)}
      </select>
    </Envoltura>
  );
}

export function Interruptor({ etiqueta, ayuda, activo, alCambiar, disabled }: { etiqueta: string; ayuda?: ReactNode; activo: boolean; alCambiar: (activo: boolean) => void; disabled?: boolean }) {
  const id = useId();
  return (
    <label className={unir("flex items-start justify-between gap-4 py-1", disabled ? "cursor-not-allowed" : "cursor-pointer")}>
      <span className="min-w-0">
        <span className="block text-sm font-semibold">{etiqueta}</span>
        {ayuda && <span id={id} className="mt-0.5 block text-sm text-tinta-2">{ayuda}</span>}
      </span>
      <input type="checkbox" role="switch" checked={activo} disabled={disabled} aria-describedby={ayuda ? id : undefined} onChange={(e) => alCambiar(e.target.checked)} className="peer sr-only" />
      <span
        aria-hidden
        className="relative mt-0.5 h-6 w-10 shrink-0 rounded-full bg-control transition-colors duration-150 after:absolute after:top-0.5 after:left-0.5 after:size-5 after:rounded-full after:bg-white after:transition-[transform,background-color] after:duration-300 after:ease-resorte peer-checked:bg-marcado peer-checked:after:translate-x-4 peer-checked:after:bg-sobre-marcado peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-foco peer-disabled:opacity-45"
      />
    </label>
  );
}

export function Casilla({ children, error, className, ...resto }: ComponentProps<"input"> & { error?: string }) {
  return (
    <div className={className}>
      <label className="flex cursor-pointer items-start gap-2.5 text-sm">
        <input type="checkbox" {...resto} aria-invalid={error ? true : undefined} className="casilla mt-px" />
        <span>{children}</span>
      </label>
      {error && <p role="alert" className="mt-1 pl-7 text-sm text-peligro">{error}</p>}
    </div>
  );
}

/** Elegir una opción entre pocas, todas a la vista. */
export function Segmentado<T extends string>({ etiqueta, etiquetaOculta, valor, alCambiar, opciones, className }: {
  etiqueta: string;
  etiquetaOculta?: boolean;
  valor: T;
  alCambiar: (valor: T, campo: HTMLInputElement) => void;
  opciones: { valor: T; texto: ReactNode; desactivada?: boolean }[];
  className?: string;
}) {
  const nombre = useId();
  const clase = "flex min-h-8 flex-auto scroll-mx-6 items-center justify-center gap-1.5 rounded-[5px] px-2 text-sm sm:px-3 font-semibold whitespace-nowrap select-none tactil:min-h-10";
  return (
    <fieldset className={unir("min-w-0", className)}>
      <legend className={unir("mb-1.5 text-sm font-semibold", etiquetaOculta && "sr-only")}>{etiqueta}</legend>
      <Ventana
        elegido={valor} interior="flex p-[3px]" marcas="bottom-[3px]" className="overflow-clip rounded-control border border-control bg-superficie has-focus-visible:outline-2 has-focus-visible:outline-offset-2 has-focus-visible:outline-foco"
        copia={opciones.map((o) => <span key={o.valor} className={clase}>{o.texto}</span>)}
      >
        {opciones.map((o) => (
          <label key={o.valor} data-elegido={o.valor === valor ? "" : undefined} className={unir(clase, "cursor-pointer text-tinta-2 transition-colors duration-150 hover:text-tinta has-disabled:cursor-not-allowed has-disabled:opacity-45")}>
            <input type="radio" name={nombre} value={o.valor} checked={o.valor === valor} disabled={o.desactivada} onChange={(e) => { e.currentTarget.parentElement?.scrollIntoView({ block: "nearest", inline: "nearest" }); alCambiar(o.valor, e.currentTarget); }} className="sr-only" />
            {o.texto}
          </label>
        ))}
      </Ventana>
    </fieldset>
  );
}

/** Opciones de un toque. Volver a tocar la elegida la quita. */
export function Toques<T extends string>({ etiqueta, opciones, valor, alElegir }: {
  etiqueta: string;
  opciones: { valor: T; texto: string; desactivada?: boolean }[];
  valor: string;
  alElegir: (valor: T | "") => void;
}) {
  return (
    <div role="group" aria-label={etiqueta} className="flex flex-wrap gap-1">
      {opciones.map((o) => (
        <button
          key={o.valor} type="button" aria-pressed={valor === o.valor} disabled={o.desactivada} onClick={() => alElegir(valor === o.valor ? "" : o.valor)}
          className="h-8 min-w-9 rounded-sm bg-superficie-2 px-2 text-sm font-semibold text-tinta-2 transition-[background-color,color,transform] duration-150 hover:text-tinta active:scale-[0.95] disabled:opacity-45 aria-pressed:bg-marcado aria-pressed:text-sobre-marcado tactil:h-10 tactil:min-w-11"
        >
          {o.texto}
        </button>
      ))}
    </div>
  );
}

/** Buscador que espera a que se deje de escribir antes de consultar. */
export function Buscador({ etiqueta, valor, alBuscar, alEnviar, placeholder, className }: {
  etiqueta: string;
  valor: string;
  alBuscar: (texto: string) => void;
  /** Al presionar Enter, que es lo que hace un lector de códigos al terminar. */
  alEnviar?: (texto: string) => void;
  placeholder: string;
  className?: string;
}) {
  const espera = useRef<ReturnType<typeof setTimeout>>(undefined);
  const campo = useRef<HTMLInputElement>(null);
  // "Quitar filtros" y el botón Atrás cambian el valor desde fuera
  useEffect(() => { if (campo.current && document.activeElement !== campo.current) campo.current.value = valor; }, [valor]);
  return (
    <div role="search" className={unir("relative min-w-0", className)}>
      <MagnifyingGlassIcon size={18} className="pointer-events-none absolute top-1/2 left-3 -translate-y-1/2 text-tinta-2" aria-hidden />
      <input
        ref={campo} type="search" aria-label={etiqueta} defaultValue={valor} placeholder={placeholder} enterKeyHint="search" autoComplete="off" spellCheck={false} className="campo pl-9"
        onKeyDown={(e) => {
          const texto = e.currentTarget.value.trim();
          if (e.key !== "Enter" || !texto || !alEnviar) return;
          clearTimeout(espera.current);
          alEnviar(texto);
        }}
        onChange={(e) => {
          const texto = e.target.value.trim();
          clearTimeout(espera.current);
          espera.current = setTimeout(() => alBuscar(texto), 250);
        }}
      />
    </div>
  );
}
