"use client";

import { useLayoutEffect, useSyncExternalStore } from "react";
import { flushSync } from "react-dom";
import { DesktopIcon, MoonIcon, SunIcon } from "@phosphor-icons/react/ssr";
import { Segmentado } from "./campos";

type Tema = "claro" | "oscuro" | "auto";
const EVENTO = "cambio-tema";

const leer = (): Tema => {
  try {
    const t = localStorage.getItem("tema");
    return t === "claro" || t === "oscuro" ? t : "auto";
  } catch {
    return "auto";
  }
};

function aplicar() {
  const t = leer();
  const tema = t !== "auto" ? t : matchMedia("(prefers-color-scheme: dark)").matches ? "oscuro" : "claro";
  document.documentElement.setAttribute("data-tema", tema);
  // La página trae el color de la barra del navegador para los dos temas del equipo: queda solo el del elegido
  document.querySelectorAll<HTMLMetaElement>('meta[name="theme-color"]').forEach((m) => {
    m.dataset.de ??= m.media.includes("dark") ? "oscuro" : "claro";
    m.media = m.dataset.de === tema ? "all" : "not all";
  });
}

function suscribir(avisar: () => void) {
  const equipo = matchMedia("(prefers-color-scheme: dark)");
  const alCambiar = () => { aplicar(); avisar(); };
  equipo.addEventListener("change", alCambiar);
  window.addEventListener(EVENTO, alCambiar);
  window.addEventListener("storage", alCambiar); // otra pestaña cambió el tema
  return () => {
    equipo.removeEventListener("change", alCambiar);
    window.removeEventListener(EVENTO, alCambiar);
    window.removeEventListener("storage", alCambiar);
  };
}

const INICIAL = `(function(){try{var t=localStorage.getItem("tema");if(t!=="claro"&&t!=="oscuro")t=matchMedia("(prefers-color-scheme: dark)").matches?"oscuro":"claro";document.documentElement.setAttribute("data-tema",t);document.querySelectorAll('meta[name="theme-color"]').forEach(function(m){m.dataset.de=/dark/.test(m.media)?"oscuro":"claro";m.media=m.dataset.de===t?"all":"not all"})}catch(e){}})()`;
/** Va en el <head>: aplica el tema guardado, o el del equipo, antes de pintar nada. */
export function TemaInicial() {
  // El guion solo corre si la página llega armada del servidor. Cuando la arma React (página de error), lo aplica esto
  useLayoutEffect(() => {
    aplicar();
    const alNavegar = new MutationObserver(aplicar); // cada zona trae su propio color de barra
    alNavegar.observe(document.head, { childList: true });
    const soltar = suscribir(() => {});
    return () => { alNavegar.disconnect(); soltar(); };
  }, []);
  return <script type={typeof window === "undefined" ? "text/javascript" : "text/plain"} suppressHydrationWarning dangerouslySetInnerHTML={{ __html: INICIAL }} />;
}

/** Cambia el tema abriendo el nuevo en círculo desde donde se tocó. */
function cambiar(t: Tema, campo: HTMLInputElement) {
  const html = document.documentElement;
  const antes = html.getAttribute("data-tema");
  const guardar = () => {
    if (t === "auto") localStorage.removeItem("tema");
    else localStorage.setItem("tema", t);
    window.dispatchEvent(new Event(EVENTO));
  };
  const quieto = matchMedia("(prefers-reduced-motion: reduce)").matches;
  if (!document.startViewTransition || quieto) return guardar();

  const r = campo.closest("label")?.getBoundingClientRect();
  const x = r ? r.left + r.width / 2 : innerWidth / 2;
  const y = r ? r.top + r.height / 2 : innerHeight / 2;
  html.setAttribute("data-cambia-tema", "");
  const transicion = document.startViewTransition(() => flushSync(guardar));
  transicion.ready.then(() => {
    if (html.getAttribute("data-tema") === antes) return; // "auto" daba el mismo tema
    const radio = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
    html.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${radio}px at ${x}px ${y}px)`] }, { duration: 620, easing: "cubic-bezier(0.77, 0, 0.175, 1)", pseudoElement: "::view-transition-new(root)" });
  }, () => {});
  transicion.finished.finally(() => html.removeAttribute("data-cambia-tema"));
}

export function SelectorTema({ className }: { className?: string }) {
  const tema = useSyncExternalStore(suscribir, leer, () => "auto" as Tema);
  return (
    <Segmentado
      etiqueta="Tema" etiquetaOculta valor={tema} alCambiar={cambiar} className={className}
      opciones={[
        { valor: "claro", texto: <><SunIcon size={16} aria-hidden />Claro</> },
        { valor: "oscuro", texto: <><MoonIcon size={16} aria-hidden />Oscuro</> },
        { valor: "auto", texto: <><DesktopIcon size={16} aria-hidden />Auto</> },
      ]}
    />
  );
}
