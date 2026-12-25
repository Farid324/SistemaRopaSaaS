import os from "node:os";
import type { NextConfig } from "next";

const API = (process.env.BACKEND_URL || "http://localhost:4000").replace(/\/$/, "");

/** Para abrir la web desde el celular (misma red) mientras se desarrolla. */
const direccionesLocales = Object.values(os.networkInterfaces())
  .flat()
  .filter((i) => i?.family === "IPv4" && !i.internal)
  .map((i) => i!.address);

const nextConfig: NextConfig = {
  poweredByHeader: false,
  devIndicators: false, // los errores se siguen mostrando; solo se quita el botón que tapa el menú del celular
  allowedDevOrigins: direccionesLocales,
  experimental: { optimizePackageImports: ["@phosphor-icons/react"] },

  // El navegador solo habla con la web; ella reenvía /api al backend.
  // Así la cookie de sesión es del mismo sitio y no hay direcciones escritas en el código.
  async rewrites() {
    return [{ source: "/api/:path*", destination: `${API}/api/:path*` }];
  },

  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "Permissions-Policy", value: "camera=(self), microphone=(), geolocation=()" },
        ],
      },
    ];
  },
};

export default nextConfig;
