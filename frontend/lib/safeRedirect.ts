// Destino de redirecionamento pós-login (?from=…). Só aceita um CAMINHO do próprio site.
//
// Armadilhas que `startsWith('/') && !startsWith('//')` deixa passar:
//  • "/\evil.com"   — o navegador converte "\" em "/", virando "//evil.com"
//  • "/<TAB>/evil.com", "/\n/evil.com" — o navegador REMOVE tabulações e quebras de linha da URL
//  • qualquer caractere de controle
// Por isso a regra é: começa com uma única "/", e o 2º caractere não pode ser "/" ou "\", e não há controle nem "\" em lugar nenhum.
export function safeRedirect(raw: string | null | undefined): string | null {
  if (!raw || raw.length > 512) return null
  if (!/^\/(?![/\\])/.test(raw)) return null
  if (/[\\\u0000-\u001f\u007f]/.test(raw)) return null
  return raw
}
