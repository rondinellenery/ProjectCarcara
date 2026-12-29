// Busca tolerante: não usa a normalização para comprovar identidade.
const normalize = (value: string) =>
  value.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLocaleLowerCase("pt-BR").replace(/[^\p{L}\p{N}]+/gu, "");

export function matchesFriendName(query: string, nick: string, aliases: string[]) {
  const tokens = query.trim().split(/\s+/).map(normalize).filter(Boolean);
  const names = [nick, ...aliases].map(normalize);
  return tokens.every(token => names.some(name => name.includes(token)));
}
