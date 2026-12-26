import { expect, mock, test } from 'bun:test'
import { Window } from 'happy-dom'
import { setup } from '../src/frontend'
import { fixture } from './engine.test'
import { DEFAULT_SETTINGS, type Job } from '../src/types'

test.each(['selector', 'unwired', 'legacy', 'lan-http'])('drawer workflow with %s browser: prompt reuse, removal/undo, filters, and switching', async mode => {
  const win = new Window({ url: mode === 'lan-http' ? 'http://192.168.1.3:4318' : 'http://localhost:4318' }), saved = new Map<string, PropertyDescriptor | undefined>()
  for (const key of ['document', 'window', 'location', 'navigator', 'HTMLElement', 'FileReader']) {
    saved.set(key, Object.getOwnPropertyDescriptor(globalThis, key)); Object.defineProperty(globalThis, key, { value: (win as any)[key] || (key === 'window' ? win : undefined), configurable: true, writable: true })
  }
  const previousFetch = globalThis.fetch, f = fixture(), replies: Array<(payload: any) => void> = [], states: Array<(payload: any) => void> = [], events = new Map<string, (payload?: unknown) => void>()
  const cryptoDescriptor = Object.getOwnPropertyDescriptor(globalThis, 'crypto')!
  const httpCrypto = { getRandomValues: globalThis.crypto.getRandomValues.bind(globalThis.crypto) }
  const requests: string[] = []
  let active: any = { characterId: 'c1', chatId: 'chat' }, promptCalls = 0
  const deleted: string[] = []
  globalThis.fetch = (async (url: any, init?: RequestInit) => {
    if (init?.method === 'DELETE') { deleted.push(String(url)); return Response.json({ deleted: true }) }
    if (String(url).includes('/settings/')) return Response.json({ value: {} })
    if (String(url).includes('/chats/')) return Response.json({ character_id: 'c1' })
    if (String(url).includes('/preview-prompt')) { promptCalls++; return Response.json({ prompt: 'Original image prompt' }) }
    throw new Error(`Unexpected request: ${url}`)
  }) as typeof fetch
  const mount = document.createElement('div'); document.body.append(mount)
  function mounted(target: Element, options: any, tag = 'input') {
    const node = document.createElement(tag) as HTMLInputElement
    node.value = options.value || ''; node.setAttribute('aria-label', options.ariaLabel || '')
    node.oninput = () => options.onChange?.(node.value); target.append(node)
    return { destroy: () => node.remove(), getValue: () => node.value }
  }
  let cleanup: (() => void) | undefined
  const flush = async () => { for (let i = 0; i < 20; i++) await new Promise(r => setTimeout(r, 1)) }
  const find = (text: string) => Array.from(document.querySelectorAll<HTMLButtonElement>('button')).find(b => b.textContent === text && !b.closest('[hidden]'))!
  try {
    if (mode === 'lan-http') Object.defineProperty(globalThis, 'crypto', { configurable: true, value: httpCrypto })
    cleanup = setup({
      ui: { registerDrawerTab: () => ({ root: mount, onActivate: () => () => {}, setBadge: () => {}, destroy: () => mount.remove() }) },
      dom: { addStyle: () => () => {} }, components: { mountSelect: mounted, mountTextInput: mounted, mountTextArea: (t: any, o: any) => mounted(t, o, 'textarea'), mountNumericInput: mounted },
      state: mode === 'legacy' ? undefined : { get: () => { if (mode === 'unwired') throw new Error('PERMISSION_DENIED:spindle_authority_map_unwired — chat.active requires the spindle_authority_map_unwired permission'); return active }, subscribe: (_key: string, fn: any) => { states.push(fn); return () => {} } },
      getActiveChat: () => active,
      permissions: { getGranted: async () => ['characters', 'chats', 'images', 'image_gen'] },
      events: { on: (key: string, fn: any) => { events.set(key, fn); return () => {} } }, characters: { get: async () => f.card() },
      onBackendMessage: (fn: any) => { replies.push(fn); return () => {} },
      sendToBackend: async (message: any) => {
        requests.push(message.requestId)
        const p = message.input; let result: unknown, error: string | undefined
        try {
          switch (message.action) {
            case 'bootstrap': result = { settings: { ...DEFAULT_SETTINGS, connectionId: 'image-profile' }, connections: [{ id: 'image-profile', name: 'Profile', provider: 'openai' }], providers: [], hasSecret: false }; break
            case 'load': result = { character: f.card(), data: await f.engine.load('c1') }; break
            case 'create': result = await f.engine.create(p); break
            case 'prepared': result = await f.engine.prepared(p.characterId, p.id, p.prompt); break
            case 'run': result = await f.engine.run(p.characterId, p.id, p.options); break
            case 'eligibility': result = await f.engine.fileEligibility(p.characterId, p.source); break
            case 'remove': result = await f.engine.remove(p.characterId, p.index, p.original, p.occurrence); break
            case 'attach-pending': result = await f.engine.attachPending(p.characterId, p.ids, p.local); break
            case 'discard': result = await f.engine.discard(p.characterId, p.id); break
            case 'job-eligibility': result = await f.engine.jobEligibility(p.characterId, p.id); break
            case 'deleted-local': result = await f.engine.deletedLocal(p.characterId, p.imageId); break
            case 'undo': result = await f.engine.undo(p.characterId); break
            case 'settings': break
            default: throw new Error(`Unexpected action ${message.action}`)
          }
        } catch (e) { error = String(e) }
        queueMicrotask(() => replies.forEach(fn => fn(structuredClone({ type: 'gig:reply', requestId: message.requestId, result, error }))))
      },
    } as any)
    await flush(); expect(mount.textContent).toContain('Mira'); expect(mount.querySelectorAll('.gig-card')).toHaveLength(2)
    // The backend fixture shares this test realm, but runs in Bun in production.
    // Restore its native Crypto before exercising the server-side generation jobs.
    Object.defineProperty(globalThis, 'crypto', cryptoDescriptor)
    find('View/edit image prompt').click(); await flush()
    const prompt = document.querySelector<HTMLTextAreaElement>('textarea[aria-label="Image prompt"]')!; expect(prompt.value).toBe('Original image prompt'); prompt.value = 'Edited image prompt'
    find('Save prompt only').click(); await flush(); expect(promptCalls).toBe(1)
    document.querySelector<HTMLButtonElement>('[aria-label="Generate an image for Main greeting"]')!.click(); await flush()
    expect(promptCalls).toBe(1); expect(f.api.imageGen.generate.mock.calls[0][0]).toMatchObject({ prompt: 'Edited image prompt' })
    expect(f.card().first_mes).toContain('!['); expect(f.card().alternate_greetings).toEqual(['Second'])
    document.querySelector<HTMLButtonElement>('[aria-label="Remove this image"]')!.click(); await flush()
    const deleteFile = document.querySelector<HTMLInputElement>('.gig-sheet input[type=checkbox]')!; expect(deleteFile.checked).toBe(true); deleteFile.click() // Keep the file so the removal can be undone.
    find('Remove image').click(); await flush(); expect(deleted).toEqual([]); expect(f.card().first_mes.trim()).toBe('Hello')
    find('Undo last image edit').click(); await flush(); expect(f.card().first_mes).toContain('![')
    // Continue with the same image waiting for review.
    ;(await f.engine.load('c1')).jobs[0].inserted = false; (await f.engine.load('c1')).jobs[0].stage = 'review'; f.edit({ first_mes: 'Hello' })
    events.get('CHARACTER_EDITED')?.({ id: 'c1' }); await flush()
    const sources = () => Array.from(document.querySelectorAll<HTMLImageElement>('.gig-pending img')).map(i => i.getAttribute('src')!.split('/').pop())
    expect(sources()).toEqual(['i1'])
    f.api.imageGen.generate = mock(async () => { throw new Error('Provider offline') }); find('Regenerate').click(); await flush()
    expect(sources()).toEqual(['i1']); expect(deleted).toEqual([]); expect(mount.textContent).toContain('Provider offline'); find('Dismiss').click(); await flush()
    f.api.imageGen.generate = mock(async () => ({ imageId: 'i2', imageUrl: '/api/v1/image-gen/results/i2', imageDataUrl: '' })); find('Regenerate').click(); await flush()
    expect(sources()).toEqual(['i2']); expect(deleted).toEqual(['/api/v1/images/i1?unused=true']); expect(promptCalls).toBe(1); expect(f.card().first_mes).toBe('Hello')
    f.api.imageGen.generate = mock(async () => ({ imageId: 'i3', imageUrl: '/api/v1/image-gen/results/i3', imageDataUrl: '' })); find('Generate another').click(); await flush()
    expect(sources()).toEqual(['i2', 'i3']); expect(deleted).toHaveLength(1)
    document.querySelector<HTMLButtonElement>('[aria-label="Delete this pending image"]')!.click(); await flush()
    expect(document.querySelector<HTMLInputElement>('.gig-sheet input[type=checkbox]')!.checked).toBe(true); find('Delete image').click(); await flush()
    expect(sources()).toEqual(['i3']); expect(deleted.at(-1)).toContain('/i2?'); find('Attach').click(); await flush()
    expect(sources()).toEqual([]); expect(document.querySelector('.gig-sheet')).toBeNull(); expect(f.card().first_mes).toContain('/i3')
    const filter = document.querySelector<HTMLSelectElement>('[aria-label="Image filter"]')!; filter.value = 'without'; filter.dispatchEvent(new win.Event('change') as any)
    expect(mount.querySelectorAll('.gig-card')).toHaveLength(1)
    const multi = Array.from(document.querySelectorAll<HTMLInputElement>('input[type=checkbox]')).find(i => i.parentElement?.textContent === 'Multiselect')!; multi.click(); find('Select all').click(); expect(mount.textContent).toContain('1 selected')
    expect(document.querySelector<HTMLInputElement>('[aria-label="Select Greeting 2"]')?.checked).toBe(true)
    expect(events.has('SPINDLE_PERMISSION_CHANGED')).toBe(true)
    active = {}; states.forEach(fn => fn(active)); events.get('CHAT_SWITCHED')?.(); await flush(); expect(mount.textContent).toContain('No character selected')
  } finally {
    if (mode === 'lan-http') Object.defineProperty(globalThis, 'crypto', { configurable: true, value: httpCrypto })
    try { cleanup?.(); expect(new Set(requests).size).toBe(requests.length) }
    finally { Object.defineProperty(globalThis, 'crypto', cryptoDescriptor) }
    await flush(); globalThis.fetch = previousFetch
    for (const [key, descriptor] of saved) if (descriptor) Object.defineProperty(globalThis, key, descriptor); else delete (globalThis as any)[key]
    await win.happyDOM.close()
  }
})
