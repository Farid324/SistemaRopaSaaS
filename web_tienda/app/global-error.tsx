"use client";

// Último recurso: aparece si falla hasta la estructura de la página. No llegan los estilos ni la letra
// de la web, así que lleva los suyos y sigue el tema del equipo.
const ESTILOS = `
  :root { color-scheme: light dark; }
  body { margin: 0; min-height: 100dvh; display: grid; align-content: center; justify-items: start; gap: 1.25rem; padding: 2rem clamp(1.25rem, 8vw, 8rem); box-sizing: border-box;
    background: light-dark(#faf3e3, #0b0b0b); color: light-dark(#14110d, #faf3e3); font: 1.125rem/1.5 "Segoe UI", Helvetica, Arial, sans-serif; }
  .cinta { justify-self: stretch; height: 3.5rem; margin: 0 calc(clamp(1.25rem, 8vw, 8rem) * -1) 1.5rem;
    background: repeating-linear-gradient(90deg, #14110d 0 2px, transparent 2px 80px) 0 100% / 100% 1.25rem no-repeat, repeating-linear-gradient(90deg, #14110d 0 1px, transparent 1px 8px) 0 100% / 100% 0.6rem no-repeat, #cdbbff; }
  h1 { margin: 0; font-weight: 800; font-size: clamp(2rem, 5vw, 3.5rem); line-height: 1.05; letter-spacing: -0.03em; }
  p { margin: 0; max-width: 52ch; }
  button { min-height: 3rem; padding: 0 1.5rem; border: 0; border-radius: 8px; background: #cdbbff; color: #14110d; font: inherit; font-weight: 600; cursor: pointer; }
  button:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }
`;

export default function ErrorTotal({ retry }: { error: unknown; retry: () => void }) {
  return (
    <html lang="es-BO">
      <body>
        <title>No pudimos abrir Wearti</title>
        <style>{ESTILOS}</style>
        <div className="cinta" aria-hidden />
        <h1>No pudimos abrir Wearti</h1>
        <p>Lo que ya guardaste sigue en su lugar. Vuelve a intentar en unos segundos.</p>
        <button type="button" onClick={() => retry()}>Intentar de nuevo</button>
      </body>
    </html>
  );
}
