import type { ReactNode } from "react";
import { Colgante } from "@/components/cinta/colgante";
import { tonoDe } from "@/lib/colores";
import { bs, unir } from "@/lib/formato";

const VINO = tonoDe("vestido");
const NEGRO = "var(--impresion)";

const Sombra = ({ d, tanto = 0.16 }: { d: string; tanto?: number }) => <path d={d} fill="black" fillOpacity={tanto} />;
/** Lo que va igual de los dos lados se dibuja una vez y se da vuelta. */
const DeLosDos = ({ children }: { children: ReactNode }) => <>{children}<g transform="translate(240 0) scale(-1 1)">{children}</g></>;

/** Dibujadas sobre 240 × 300, con la percha adentro: el palito baja desde el borde de arriba. */
const VESTIDO = {
  tela: "M83 22C83 20 84 19 86 19H96C98 19 99 20 99 22C101 48 108 60 120 60C132 60 139 48 141 22C141 20 142 19 144 19H154C156 19 157 20 157 22C158 48 163 68 173 85L159 133C169 176 188 214 207 243C208 245 207 247 205 248C180 260 150 266 120 266C90 266 60 260 35 248C33 247 32 245 33 243C52 214 71 176 81 133L67 85C77 68 82 48 83 22Z",
  espalda: "M99 24C104 33 136 33 141 24C139 48 132 60 120 60C108 60 101 48 99 24Z",
};
const vestido = (
  <>
    <pattern id="tela-lunares" width="22" height="22" patternUnits="userSpaceOnUse"><path d="M5.5 5.5h.01M16.5 16.5h.01" stroke={VINO.figura} strokeWidth="6.2" /></pattern>
    <path d={VESTIDO.espalda} fill={VINO.fondo} /><Sombra d={VESTIDO.espalda} tanto={0.42} />
    <path d={VESTIDO.tela} fill={VINO.fondo} /><path d={VESTIDO.tela} fill="url(#tela-lunares)" />
    <DeLosDos><Sombra d="M96 145C93 184 80 226 66 257C73 259 80 261 88 263C97 226 102 184 103 146Z" /><Sombra d="M67 85C74 74 79 60 81 44C84 66 88 104 88 136L81 133Z" tanto={0.12} /></DeLosDos>
    <Sombra d="M118 147C118 190 115 230 111 266C117 266 123 266 129 266C125 230 122 190 122 147Z" />
    <path d="M81 131C104 140 136 140 159 131L161.5 143C137 152 103 152 78.5 143Z" fill={VINO.figura} />
  </>
);

const CHAQUETA = {
  manga: "M61 36C49 42 44 53 41 69L19 190C18.6 192 20 194 22 194.5L49 200C51 200.5 53 199 53.4 197L68 118Z",
  lado: "M96 18L61 35C60 60 64 88 67 112V223C67 225 68.5 227 71 227H120V126Z",
  solapa: "M98 16L80 41L95 55L86 66C95 88 107 108 120 126L120 84C112 62 106 40 104 18Z",
};
const chaqueta = (
  <g stroke={NEGRO} strokeWidth="2.2" strokeLinejoin="round">
    <g stroke="none">
      <path d="M98 18C104 11 136 11 142 18L120 126Z" fill={NEGRO} />
      <path d="M111 22H129V30H111Z" fill="var(--cinta)" />
      <DeLosDos>
        <path d={CHAQUETA.manga} fill="var(--acento)" />
        <path d={CHAQUETA.lado} fill="var(--acento)" />
        <Sombra d="M61 60C61 80 64 98 67 112V170L53.4 197L68 118C64 100 61 80 61 60Z" tanto={0.13} />
      </DeLosDos>
      <Sombra d="M67 212C100 219 140 219 173 212V223C173 225 171.5 227 169 227H71C68.5 227 67 225 67 223Z" tanto={0.1} />
    </g>
    <DeLosDos>
      <path d="M61 36C60 62 63 90 67 113V150" strokeWidth="2" strokeOpacity=".55" />
      <path d={CHAQUETA.solapa} fill="var(--acento)" /><path d={CHAQUETA.solapa} fill="white" fillOpacity=".35" />
      <path d="M78 178H106V189H78Z" />
      <path d="M22 180L51 186" strokeDasharray="5 4" />
    </DeLosDos>
    <path d="M120 126V227" />
    <path d="M129 142h.01M129 170h.01" strokeWidth="8" />
  </g>
);

const POLERA = {
  manga: "M58 37C56 38 54.5 39.5 53 41L13 90C11.5 92 12 94 14 95.5L45 117C47 118.5 49 118 50.5 116L64 97Z",
  cuerpo: "M94 21C99 40 108 47 120 47C132 47 141 40 146 21L182 37C179 58 177 78 177 98V219C177 221.5 175.5 223 173 223H67C64.5 223 63 221.5 63 219V98C63 78 61 58 58 37Z",
  espalda: "M94 22C101 13 139 13 146 22C141 40 132 47 120 47C108 47 99 40 94 22Z",
};
const polera = (
  <>
    <pattern id="tela-rayas" y="5" width="20" height="17" patternUnits="userSpaceOnUse"><path d="M0 4H20" stroke={NEGRO} strokeWidth="6.5" /></pattern>
    <pattern id="tela-rayas-manga" width="17" height="20" patternUnits="userSpaceOnUse" patternTransform="rotate(-51)"><path d="M4 0V20" stroke={NEGRO} strokeWidth="6.5" /></pattern>
    <path d={POLERA.espalda} fill="var(--papel)" /><Sombra d={POLERA.espalda} tanto={0.32} />
    <path d="M110 23H130V32H110Z" fill="var(--cinta)" />
    <DeLosDos><path d={POLERA.manga} fill="var(--papel)" /><path d={POLERA.manga} fill="url(#tela-rayas-manga)" /><Sombra d="M64 97L50.5 116C49 118 47 118.5 45 117L36 111C46 98 56 80 60 60Z" tanto={0.1} /></DeLosDos>
    <path d={POLERA.cuerpo} fill="var(--papel)" /><path d={POLERA.cuerpo} fill="url(#tela-rayas)" />
    <DeLosDos><Sombra d="M63 98C66 120 74 150 92 176C78 170 69 160 63 148Z" tanto={0.1} /><path d="M58 37C61 58 63 78 63 98" stroke={NEGRO} strokeOpacity=".4" strokeWidth="2" /></DeLosDos>
    <path d="M94 21C99 40 108 47 120 47C132 47 141 40 146 21" stroke={NEGRO} strokeWidth="7" />
  </>
);

const PRENDAS = [
  { dibujo: vestido, precio: 240, talla: "S", desde: 9, etiqueta: "left-[71%] top-[37%]" },
  { dibujo: chaqueta, precio: 280, talla: "M", desde: -8, etiqueta: "left-[79%] top-[47%]" },
  { dibujo: polera, precio: 95, talla: "L", desde: 10, etiqueta: "left-[82%] top-[42%]" },
];

/**
 * Ropa colgada de la cinta en la primera pantalla: dice de qué se trata antes de leer nada. Es un adorno, no un catálogo.
 * El borde de arriba es el medio de la cinta (recorrido.ts la lleva hasta ahí), --medio es la mitad de su ancho y --alto,
 * lo que miden las prendas. La etiqueta del precio se mide en la letra que lleva.
 */
export function Perchero({ className }: { className?: string }) {
  return (
    <div data-cinta="riel" aria-hidden className={unir("pointer-events-none z-30 flex justify-around @container select-none [--medio:1.4rem] md:[--medio:2rem]", className)}>
      <span className="cinta-plana absolute -inset-x-[100vw] -top-(--medio) h-[calc(var(--medio)*2)] bg-cinta"><span className="marcas absolute inset-x-0 bottom-0 h-3" /></span>
      {PRENDAS.map(({ dibujo, precio, talla, desde, etiqueta }) => (
        <div key={talla} data-engancha className="colgada w-[calc(var(--alto)*0.8)] pt-(--medio) last:lg:max-xl:hidden">
          <Colgante desde={desde} empuje={1.6} className="relative h-(--alto) [--hilo:calc(var(--medio)*-2)]">
            {/* La punta del gancho da la vuelta por encima de la cinta y queda por delante */}
            <svg viewBox="0 0 20 30" fill="none" className="absolute bottom-[calc(100%+var(--medio)*2-var(--alto)*0.07)] left-1/2 h-[calc(var(--alto)*0.11)] -translate-x-1/2 overflow-visible"><path d="M3 12V10A7 7 0 0 1 17 10V24" stroke="var(--ojal)" strokeWidth="5" /></svg>
            <svg viewBox="0 -30 240 300" fill="none" strokeLinecap="round" className="pointer-events-auto size-full overflow-visible drop-shadow-papel md:drop-shadow-etiqueta">
              <path d="M120 -30V6" stroke="var(--ojal)" strokeWidth="4.5" /><path d="M62 38C84 24 104 16 120 6C136 16 156 24 178 38" stroke="var(--ojal)" strokeWidth="7" strokeLinejoin="round" />
              {dibujo}
            </svg>
            <Colgante desde={-desde * 2} className={unir("absolute w-[4.2em] -translate-x-1/2 text-[clamp(0.8125rem,calc(var(--alto)*0.07),1.125rem)] leading-none text-impresion", etiqueta)}>
              <span className="relative z-1 mx-auto block h-[2em] w-px bg-control md:h-[2.4em]" />
              <span className="-mt-[0.9em] block drop-shadow-papel">
                <span className="flex flex-col items-center bg-etiqueta pt-[0.65em] pb-[0.5em] [clip-path:polygon(26%_0,74%_0,100%_1.05em,100%_100%,0_100%,0_1.05em)]">
                  <span className="size-[0.5em] rounded-full bg-ojal" />
                  <span className="mt-[0.3em] font-extrabold">{bs(precio)}</span>
                  <span className="mt-[0.35em] text-[0.8em] max-md:hidden">Talla {talla}</span>
                </span>
              </span>
            </Colgante>
          </Colgante>
        </div>
      ))}
    </div>
  );
}
