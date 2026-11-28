import { theme } from './theme.js';

export interface OrderSummary {
  lines: {
    quantity: number;
    name: string;
    details: string;
    totalCents: number;
  }[];
  subtotalCents: number;
  discountCents: number;
  couponCode?: string | null;
  deliveryFeeCents: number;
  totalCents: number;
}

// Um e-mail é descrito uma vez só; daqui saem o HTML e a versão em texto.
export interface EmailContent {
  subject: string;
  eyebrow: string;
  title: string;
  paragraphs: string[];
  step?: number; // etapa atual do pedido (índice em STEPS)
  code?: string; // código em destaque (confirmação de e-mail)
  order?: OrderSummary;
  button: { label: string; url: string };
  note?: string;
}

export interface RenderedEmail {
  subject: string;
  text: string;
  html: string;
}

export const STEPS = ['Pago', 'Em preparo', 'A caminho', 'Entregue'];

export const brl = (cents: number) =>
  `R$ ${(cents / 100)
    .toFixed(2)
    .replace('.', ',')
    .replace(/\B(?=(\d{3})+(?!\d))/g, '.')}`;

// Todo texto que vem do usuário (nome, item, observação) passa por aqui antes de entrar no HTML.
export const escapeHtml = (value: string) =>
  value.replace(
    /[&<>"']/g,
    (c) =>
      ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[
        c
      ]!,
  );

const totals = (o: OrderSummary): [string, string][] => [
  ['Subtotal', brl(o.subtotalCents)],
  ...(o.discountCents > 0
    ? ([
        [
          `Desconto${o.couponCode ? ` (${o.couponCode})` : ''}`,
          `− ${brl(o.discountCents)}`,
        ],
      ] as [string, string][])
    : []),
  ['Entrega', o.deliveryFeeCents === 0 ? 'Grátis' : brl(o.deliveryFeeCents)],
];

function toText(c: EmailContent): string {
  const order = c.order
    ? [
        '',
        ...c.order.lines.map(
          (l) =>
            `${l.quantity}x ${l.name}${l.details ? ` (${l.details})` : ''} - ${brl(l.totalCents)}`,
        ),
        ...totals(c.order).map(([label, value]) => `${label}: ${value}`),
        `Total: ${brl(c.order.totalCents)}`,
      ]
    : [];
  const code = c.code ? ['', `Seu código: ${c.code}`] : [];
  return [
    c.title,
    '',
    ...c.paragraphs,
    ...code,
    ...order,
    '',
    `${c.button.label}: ${c.button.url}`,
    ...(c.note ? ['', c.note] : []),
    '',
    theme.footer,
  ].join('\n');
}

// HTML de e-mail: tabelas e estilos na própria tag, que é o que os leitores de e-mail respeitam.
function toHtml(c: EmailContent): string {
  const { colors: k, font } = theme;
  const e = escapeHtml;
  const p = (text: string, style = '') =>
    `<p style="margin:0 0 12px;font-size:16px;line-height:1.6;color:${k.inkSoft};${style}">${e(text)}</p>`;
  const row = (left: string, right: string, style = '') =>
    `<tr><td style="padding:4px 0;font-size:14px;color:${k.inkSoft};${style}">${left}</td><td align="right" style="padding:4px 0 4px 12px;font-size:14px;white-space:nowrap;color:${k.inkSoft};${style}">${right}</td></tr>`;

  const steps =
    c.step === undefined
      ? ''
      : `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px"><tr>${STEPS.map(
          (label, i) =>
            `<td width="25%" style="padding:0 3px"><div style="height:6px;border-radius:3px;background:${i <= c.step! ? k.brand : k.line}"></div><div style="padding-top:6px;font-size:12px;text-align:center;color:${i === c.step ? k.brand : k.muted};font-weight:${i === c.step ? 700 : 400}">${label}</div></td>`,
        ).join('')}</tr></table>`;

  const code = c.code
    ? `<div style="margin:8px 0 20px;padding:18px;background:${k.sand};border-radius:16px;text-align:center;font-size:36px;font-weight:700;letter-spacing:.3em;font-family:Menlo,Consolas,monospace;color:${k.ink}">${e(c.code)}</div>`
    : '';

  const order = c.order
    ? `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:8px 0 20px;background:${k.sand};border-radius:16px"><tr><td style="padding:16px 20px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">
${c.order.lines
  .map((l) =>
    row(
      `<b style="color:${k.ink}">${l.quantity}× ${e(l.name)}</b>${l.details ? `<br><span style="font-size:12px;color:${k.muted}">${e(l.details)}</span>` : ''}`,
      brl(l.totalCents),
      `border-bottom:1px solid ${k.line};padding-bottom:10px;`,
    ),
  )
  .join('\n')}
${totals(c.order)
  .map(([label, value]) => row(e(label), value))
  .join('\n')}
${row('<b>Total</b>', `<b style="color:${k.brand}">${brl(c.order.totalCents)}</b>`, `font-size:18px;color:${k.ink};padding-top:10px;`)}
</table></td></tr></table>`
    : '';

  return `<!doctype html>
<html lang="pt-BR">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${e(c.subject)}</title></head>
<body style="margin:0;padding:0;background:${k.page};font-family:${font};color:${k.ink}">
<div style="display:none;max-height:0;overflow:hidden">${e(c.paragraphs[0] ?? c.title)}</div>
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:${k.page}"><tr><td align="center" style="padding:24px 12px">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px">
<tr><td style="padding:0 4px 16px"><span style="display:inline-block;background:${k.brand};color:#fff;border-radius:12px;padding:8px 14px;font-size:18px;font-weight:700">${e(theme.brandName)}</span></td></tr>
<tr><td style="background:${k.card};border-radius:24px;padding:32px 28px;border:1px solid ${k.line}">
<div style="font-size:11px;font-weight:700;letter-spacing:.1em;text-transform:uppercase;color:${k.brand}">${e(c.eyebrow)}</div>
<h1 style="margin:6px 0 16px;font-size:28px;line-height:1.2;color:${k.ink}">${e(c.title)}</h1>
${c.paragraphs.map((t) => p(t)).join('\n')}
${code}
${steps}
${order}
<table role="presentation" cellpadding="0" cellspacing="0" style="margin:12px 0 4px"><tr><td style="background:${k.brand};border-radius:999px"><a href="${e(c.button.url)}" style="display:inline-block;padding:14px 28px;font-size:15px;font-weight:700;color:#ffffff;text-decoration:none">${e(c.button.label)}</a></td></tr></table>
${c.note ? p(c.note, `margin-top:20px;font-size:13px;color:${k.muted}`) : ''}
<p style="margin:16px 0 0;font-size:12px;line-height:1.5;color:${k.muted};word-break:break-all">Se o botão não funcionar, abra: <a href="${e(c.button.url)}" style="color:${k.muted}">${e(c.button.url)}</a></p>
</td></tr>
<tr><td style="padding:16px 8px;font-size:12px;line-height:1.5;color:${k.muted};text-align:center">${e(theme.footer)}</td></tr>
</table></td></tr></table>
</body></html>`;
}

export const renderEmail = (content: EmailContent): RenderedEmail => ({
  subject: content.subject,
  text: toText(content),
  html: toHtml(content),
});
