import { describe, expect, it } from 'vitest'
import { safeRedirect } from '../../lib/safeRedirect'

describe('safeRedirect (?from= do login)', () => {
  it('aceita caminhos do próprio site, com query e hash', () => {
    for (const ok of ['/', '/pedidos', '/pedidos/abc-123', '/admin/cupons?x=1', '/checkout#topo']) expect(safeRedirect(ok)).toBe(ok)
  })
  it('recusa destinos externos e esquemas perigosos', () => {
    for (const bad of ['https://evil.example', 'http://evil.example/x', 'javascript:alert(1)', 'data:text/html,x', 'evil.example', 'pedidos']) expect(safeRedirect(bad)).toBeNull()
  })
  it('recusa "//" e as variantes que o navegador normaliza para "//"', () => {
    for (const bad of ['//evil.example', '/\\evil.example', '/\\/evil.example', '/\t/evil.example', '/\n/evil.example', '/\r/evil.example', '/\u0000/evil.example']) expect(safeRedirect(bad)).toBeNull()
  })
  it('recusa barra invertida e caracteres de controle em qualquer posição', () => {
    expect(safeRedirect('/pedidos\\..\\x')).toBeNull()
    expect(safeRedirect('/pedidos\u0007')).toBeNull()
  })
  it('recusa vazio, nulo e texto gigante', () => {
    for (const bad of [null, undefined, '', '/' + 'a'.repeat(600)]) expect(safeRedirect(bad)).toBeNull()
  })
})
