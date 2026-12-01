import { describe, it, expect } from 'vitest'
import { qrHeadline, buildQrPage } from '../../lib/qrPage'
import type { EventConfig } from '../../lib/config'

describe('qrHeadline', () => {
  it('says "de la" for a fiesta', () => {
    expect(qrHeadline('Fiesta AVN 2026')).toEqual({ lead: 'Subí tu foto de la', title: 'Fiesta AVN 2026' })
  })
  it('says "de" for other events', () => {
    expect(qrHeadline('Boda de Marina').lead).toBe('Subí tu foto de')
  })
})

describe('buildQrPage', () => {
  const cfg = {
    eventName: 'Fiesta <b>avn</b>',
    colors: { bg: '#566F64', primary: '#E9E873', text: '#E9E873' },
    fonts: { display: 'Sora', body: 'Sora' },
    texts: { homeTitle: 'Fiesta <b>AVN</b>' },
    logoUrl: 'javascript:alert(1)',
  } as unknown as EventConfig
  it('uses event colors/fonts and escapes unsafe input', () => {
    const html = buildQrPage(cfg, 'data:image/png;base64,AAAA')
    expect(html).toContain('#566F64')
    expect(html).toContain("'Sora'")
    expect(html).toContain('Fiesta &lt;b&gt;avn&lt;/b&gt;')
    expect(html).not.toContain('javascript:')
  })
})
