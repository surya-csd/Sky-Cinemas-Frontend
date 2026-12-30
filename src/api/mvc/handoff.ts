import { env } from '@/config/env'
import { mvcFields, type MvcForm, type MvcRoute } from './endpoints'
import type { MvcFields } from './mvcClient'

/**
 * Builds the hidden form for a server-rendered handoff: a real browser navigation to an existing MVC page, so the MVC
 * site renders its own seat layout or payment page, sets its own session and talks to Vista and the gateways itself.
 * Nothing is sent until submit() is called, and only from a visitor's explicit action.
 */
export function buildHandoffForm(route: MvcRoute, form: MvcForm, fields: MvcFields): HTMLFormElement {
  const allowed: readonly string[] = mvcFields[form]
  const element = document.createElement('form')
  element.method = 'POST'
  element.action = `${env.mvcBaseUrl}${route}`
  element.hidden = true
  for (const [name, value] of Object.entries(fields)) {
    if (!allowed.includes(name)) continue
    const input = document.createElement('input')
    input.type = 'hidden'
    input.name = name
    input.value = String(value)
    element.append(input)
  }
  return element
}

/** Navigates to the MVC page with the form values. The page, not React, takes it from here. */
export function handoffToMvc(route: MvcRoute, form: MvcForm, fields: MvcFields) {
  const element = buildHandoffForm(route, form, fields)
  document.body.append(element)
  element.submit()
}
