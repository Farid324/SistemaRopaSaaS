// Bip del lector. Se genera en el momento: no hay archivos de audio que cargar.

let audio: AudioContext | undefined;

function tono(frecuencia: number, desde: number, dura: number) {
  const osc = audio!.createOscillator();
  const vol = audio!.createGain();
  const t = audio!.currentTime + desde;
  osc.type = "square";
  osc.frequency.value = frecuencia;
  vol.gain.setValueAtTime(0.05, t);
  vol.gain.exponentialRampToValueAtTime(0.0001, t + dura);
  osc.connect(vol).connect(audio!.destination);
  osc.start(t);
  osc.stop(t + dura);
}

export const conSonido = () => localStorage.getItem("sonido") !== "no";
export const ponerSonido = (si: boolean) => localStorage.setItem("sonido", si ? "si" : "no");

export function sonar(que: "leido" | "error" | "cobrado") {
  if (!conSonido()) return;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume();
    if (que === "leido") tono(1900, 0, 0.09);
    if (que === "error") { tono(320, 0, 0.12); tono(320, 0.16, 0.18); }
    if (que === "cobrado") { tono(1320, 0, 0.09); tono(1760, 0.1, 0.18); }
  } catch { /* sin sonido la venta sigue igual */ }
}
