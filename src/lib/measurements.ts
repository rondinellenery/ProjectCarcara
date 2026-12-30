// Unidades de armazenamento: horas do mundo, segundos reais, km estimados,
// níveis 0–10, XP, contagens e saldos nutricionais nas unidades do jogo.
export function durationSeconds(value?: number | null): string {
  if(typeof value!=="number"||!Number.isFinite(value)||value<0)return "Sem leitura";
  const seconds=Math.round(value),days=Math.floor(seconds/86400),hours=Math.floor(seconds/3600)%24,minutes=Math.floor(seconds/60)%60;
  return [days?days+" d":"",hours?hours+" h":"",minutes?minutes+" min":"",seconds%60||!days&&!hours&&!minutes?(seconds%60)+" s":""].filter(Boolean).join(" ");
}
export function gameDuration(hours?: number | null): string {
  return typeof hours==="number"?durationSeconds(hours*3600):"Sem leitura";
}
export function quantity(value?: number | null,unit="",digits=2): string {
  return typeof value==="number"&&Number.isFinite(value)?value.toLocaleString("pt-BR",{maximumFractionDigits:digits})+(unit?(unit==="%"?"":" ")+unit:""):"Sem leitura";
}
export function nutrientUnit(label:string): string {
  if(label.includes("(kg)"))return "kg";
  if(label.includes("(g)"))return "g";
  if(label.includes("(L)"))return "L";
  if(label.toLowerCase().includes("calorias"))return "kcal";
  return "";
}
