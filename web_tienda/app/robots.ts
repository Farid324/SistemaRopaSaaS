import type { MetadataRoute } from "next";
import { origen } from "@/lib/servidor";

export default async function robots(): Promise<MetadataRoute.Robots> {
  return {
    // Las fotos sí: son las que se ven al buscar o compartir una prenda
    rules: { userAgent: "*", allow: ["/", "/api/fotos/"], disallow: ["/api/", "/panel", "/super-admin", "/cuenta"] },
    sitemap: `${await origen()}/sitemap.xml`,
  };
}
