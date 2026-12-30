import { describe, expect, it, vi } from 'vitest'
import { loadRechargePlans, parsePlans, rechargeTarget, startRecharge } from './recharge'

const json = (value: unknown, ok = true) => vi.fn(async () => ({ ok, status: ok ? 200 : 500, json: async () => value }) as unknown as Response) as unknown as typeof fetch

describe('recharge plans', () => {
  it('splits the balance from the plan list', () => {
    expect(parsePlans('20.00*["10","20","50"]')).toEqual({ balance: '20.00', plans: ['10', '20', '50'] })
  })
  it('rejects anything else', () => {
    expect(parsePlans('nope')).toBeNull()
    expect(parsePlans('1*{"a":1}')).toBeNull()
    expect(parsePlans(null)).toBeNull()
  })
  it('loads plans from the server and fails plainly when there are none', async () => {
    expect(await loadRechargePlans({ fetcher: json('5.00*["10"]') })).toEqual({ balance: '5.00', plans: ['10'] })
    await expect(loadRechargePlans({ fetcher: json('5.00*[]') })).rejects.toMatchObject({ code: 'mvc_error' })
  })
})

describe('starting a recharge', () => {
  it('accepts only the server\'s own KNET or card request page, re-based onto this site', () => {
    expect(rechargeTarget('https://www.skycinemaskw.com/moviecard/knetrequest?id=abc%3d')).toBe('/moviecard/knetrequest?id=abc%3d')
    expect(rechargeTarget('https://evil.example/steal')).toBeNull()
    expect(rechargeTarget('0')).toBeNull()
    expect(rechargeTarget('')).toBeNull()
  })

  it('posts the chosen plan and method, then leaves for the gateway page', async () => {
    const fetcher = json('https://www.skycinemaskw.com/moviecard/cyberSourcereq?id=1')
    const navigate = vi.fn()
    await startRecharge({ amount: '20', method: 'credit', balance: '5.00' }, { fetcher, navigate })
    const init = vi.mocked(fetcher).mock.calls[0]?.[1] as RequestInit
    expect(Object.fromEntries(init.body as URLSearchParams)).toEqual({ SelectedAmount: '20', SelectedPaymentMethod: '2', CurrentCardBalance: '5.00' })
    expect(navigate).toHaveBeenCalledWith('/moviecard/cyberSourcereq?id=1')
  })

  it('never navigates when the server refuses', async () => {
    const navigate = vi.fn()
    await expect(startRecharge({ amount: '20', method: 'knet', balance: '5' }, { fetcher: json('0'), navigate })).rejects.toMatchObject({ code: 'mvc_error' })
    expect(navigate).not.toHaveBeenCalled()
  })
})
