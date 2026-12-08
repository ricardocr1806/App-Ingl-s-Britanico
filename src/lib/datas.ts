// Datas sempre no fuso local do aparelho, como texto YYYY-MM-DD.

export function hoje(agora: Date = new Date()): string {
  return paraISO(agora);
}

export function paraISO(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const dia = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${dia}`;
}

export function deISO(s: string): Date {
  const [y, m, d] = s.split("-").map(Number);
  return new Date(y, m - 1, d);
}

export function somarDias(s: string, dias: number): string {
  const d = deISO(s);
  d.setDate(d.getDate() + Math.round(dias));
  return paraISO(d);
}

export function diferencaDias(a: string, b: string): number {
  const ms = deISO(b).getTime() - deISO(a).getTime();
  return Math.round(ms / 86_400_000);
}

const DIAS = ["Domingo", "Segunda", "Terça", "Quarta", "Quinta", "Sexta", "Sábado"];
const MESES = [
  "janeiro", "fevereiro", "março", "abril", "maio", "junho",
  "julho", "agosto", "setembro", "outubro", "novembro", "dezembro",
];

export function dataPorExtenso(d: Date = new Date()): string {
  return `${DIAS[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`;
}

export function dataCurta(s: string): string {
  const [, m, d] = s.split("-");
  return `${d}/${m}`;
}

export function saudacao(d: Date = new Date()): { en: string; pt: string } {
  const h = d.getHours();
  if (h < 12) return { en: "Good morning", pt: "Bom dia" };
  if (h < 18) return { en: "Good afternoon", pt: "Boa tarde" };
  return { en: "Good evening", pt: "Boa noite" };
}

export function diaDoAno(d: Date = new Date()): number {
  const inicio = new Date(d.getFullYear(), 0, 0);
  return Math.floor((d.getTime() - inicio.getTime()) / 86_400_000);
}
