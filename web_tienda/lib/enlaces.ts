// Enlaces que salen del sitio: WhatsApp, llamadas y mapas.

/** "70000002" → "59170000002": un número de 8 cifras es de Bolivia. Si hay varios, el primero. null si no parece un teléfono. */
function internacional(telefono: string | null | undefined): string | null {
  const n = (telefono ?? "").split(/[/,;]| [yo] /)[0].replace(/\D/g, "").replace(/^00/, "");
  return n.length < 8 ? null : n.length === 8 ? `591${n}` : n;
}

/** Enlace para escribir por WhatsApp. null si no es un celular: en Bolivia empiezan con 6 o 7. */
export function whatsapp(telefono: string | null | undefined, texto = ""): string | null {
  const n = internacional(telefono);
  if (!n || /^591[^67]\d{7}$/.test(n)) return null;
  return `https://wa.me/${n}${texto ? `?text=${encodeURIComponent(texto)}` : ""}`;
}

export function llamar(telefono: string | null | undefined): string | null {
  const n = internacional(telefono);
  return n && `tel:+${n}`;
}

export const enMapa = (...lugar: (string | null)[]) => `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(lugar.filter(Boolean).join(", "))}`;
