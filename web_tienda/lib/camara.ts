/** Por qué no se pudo abrir la cámara, en palabras. `otra` es lo que se puede hacer en su lugar. */
export function motivoCamara(e: unknown, otra: string): string {
  const nombre = e instanceof Error ? e.name : "";
  if (!window.isSecureContext) return `La cámara en vivo solo funciona con una dirección https. ${otra}`;
  if (nombre === "NotAllowedError") return "El navegador no tiene permiso para usar la cámara. Actívalo en el candado de la barra de direcciones.";
  if (nombre === "NotFoundError") return `Este equipo no tiene cámara. ${otra}`;
  if (nombre === "NotReadableError") return "Otra aplicación está usando la cámara. Ciérrala e intenta de nuevo.";
  return `No se pudo abrir la cámara. ${otra}`;
}
