import { describe, expect, it } from 'vitest'
import { wsClient } from './client'

describe('wsCall with a sibling service', () => {
  it('does not glue a relative service address onto the main base URL', async () => {
    let seen = ''
    const original = wsClient.defaults.adapter
    wsClient.defaults.adapter = async (config) => {
      seen = `${config.baseURL ?? ''}|${config.url}`
      return { data: '<a/>', status: 200, statusText: 'OK', headers: {}, config }
    }
    try {
      const { wsCall } = await import('./client')
      await wsCall('GetSeatPlan', { cinemaid: '1' }, undefined, '/WSVistaWebClientJSON/SeatPlan.asmx')
      expect(seen).toBe('|/WSVistaWebClientJSON/SeatPlan.asmx/GetSeatPlan')
    } finally {
      wsClient.defaults.adapter = original
    }
  })
})
