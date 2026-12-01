import type { EventConfig } from './config'

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]!)
const hex = (v: string | undefined, fallback: string) => (v && /^#[0-9a-fA-F]{6}$/.test(v) ? v : fallback)
const fontName = (v: string | undefined) => (v && /^[A-Za-z0-9 ]{1,40}$/.test(v) ? v : null)

// "Subí tu foto de la Fiesta AVN 2026" — "de la" only reads right for fiestas.
export function qrHeadline(title: string): { lead: string; title: string } {
  return { lead: /^fiesta/i.test(title.trim()) ? 'Subí tu foto de la' : 'Subí tu foto de', title: title.trim() }
}

export function buildQrPage(config: EventConfig, qrDataUrl: string): string {
  const bg = hex(config.colors?.bg, '#566F64')
  const accent = hex(config.colors?.primary, '#E9E873')
  const textColor = hex(config.colors?.text, accent)
  const display = fontName(config.fonts?.display)
  const body = fontName(config.fonts?.body) ?? display
  const families = [...new Set([display, body].filter((f): f is string => Boolean(f)))]
  const fontLink = families.length
    ? `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${families.map((f) => `family=${encodeURIComponent(f).replace(/%20/g, '+')}:wght@400;700`).join('&')}&display=swap">`
    : ''
  const head = qrHeadline(config.eventName || config.texts?.homeTitle || '')
  const logo = config.logoUrl && /^https:\/\//.test(config.logoUrl) ? `<img class="logo" src="${esc(config.logoUrl)}" alt="">` : ''
  const displayFamily = display ? `'${display}', ` : ''
  const bodyFamily = body ? `'${body}', ` : ''

  return `<!doctype html>
<html lang="es"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(head.title)} – QR</title>
${fontLink}
<style>
  @page { size: A4; margin: 0 }
  *{box-sizing:border-box;margin:0}
  html,body{min-height:100%}
  body{background:${bg};color:${textColor};font-family:${bodyFamily}system-ui,sans-serif;-webkit-print-color-adjust:exact;print-color-adjust:exact}
  .page{height:100vh;height:100dvh;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2.2vh;padding:2vh 20px;text-align:center;overflow:hidden}
  .logo{max-width:46vw;max-height:9vh;object-fit:contain}
  h1{font-family:${displayFamily}system-ui,sans-serif;font-weight:700;line-height:1.08;color:${accent};font-size:min(7vw,5.6vh)}
  h1 span{display:block;font-size:.55em;font-weight:400;color:${textColor};margin-bottom:.25em}
  .qr{background:#fff;padding:min(3vw,2.2vh);border-radius:24px;border:min(1.6vw,1vh) solid ${accent};box-shadow:0 10px 40px rgba(0,0,0,.25)}
  .qr img{display:block;width:min(70vw,40vh,420px);height:auto}
  .sub{font-size:min(3.8vw,2.6vh);line-height:1.35;letter-spacing:.02em;max-width:520px}
  .brand{font-size:min(3vw,1.6vh);letter-spacing:.14em;text-transform:uppercase;opacity:.65}
  @media print{.page{height:100vh;gap:34px}.qr{box-shadow:none}.qr img{width:12cm}h1{font-size:46pt}.sub{font-size:16pt}.brand{font-size:11pt}.logo{max-height:90px}}
</style></head>
<body><main class="page">
${logo}
<h1><span>${esc(head.lead)}</span>${esc(head.title)}</h1>
<div class="qr"><img src="${qrDataUrl}" alt="Código QR para subir tu foto"></div>
<p class="sub">Escaneá el código con la cámara de tu celular, elegí o sacá una foto y subila.</p>
<p class="brand">Recuerdos en vivo</p>
</main></body></html>`
}
