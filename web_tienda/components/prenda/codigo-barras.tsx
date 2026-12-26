import { code128 } from "@/lib/code128";

/** Código de barras nítido a cualquier tamaño. No dibuja nada si el código tiene letras que no se pueden representar. */
export function CodigoBarras({ codigo, className }: { codigo: string; className?: string }) {
  const anchos = code128(codigo);
  if (!anchos) return null;
  let x = 0;
  let trazo = "";
  for (let i = 0; i < anchos.length; i++) {
    if (i % 2 === 0) trazo += `M${x} 0h${anchos[i]}v1h-${anchos[i]}z`;
    x += anchos[i];
  }
  return <svg viewBox={`0 0 ${x} 1`} preserveAspectRatio="none" shapeRendering="crispEdges" fill="currentColor" className={className} role="img" aria-label={`Código de barras ${codigo}`}><path d={trazo} /></svg>;
}
