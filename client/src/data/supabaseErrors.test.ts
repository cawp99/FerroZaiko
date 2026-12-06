import { describe, expect, it } from 'vitest'
import {
  escapeLike,
  isSessionExpired,
  translateDbError,
  translateRpcError,
} from './supabaseErrors'

describe('translateRpcError', () => {
  it.each([
    ['VALIDATION', 'La cantidad debe ser mayor que 0.'],
    ['INACTIVE_PRODUCT', 'El producto está inactivo.'],
    ['INSUFFICIENT_STOCK', 'Stock disponible: 4, cantidad solicitada: 9'],
    ['NOT_FOUND', 'El producto no existe.'],
  ])('mapea %s y conserva el detalle legible', (code, details) => {
    const result = translateRpcError({ message: code, details, code: 'P0001' })
    expect(result.code).toBe(code)
    expect(result.message).toBe(details)
  })

  it('usa un mensaje por defecto cuando no hay detalle', () => {
    const result = translateRpcError({ message: 'INSUFFICIENT_STOCK', details: null })
    expect(result.code).toBe('INSUFFICIENT_STOCK')
    expect(result.message.length).toBeGreaterThan(0)
  })

  it('UNAUTHENTICATED del RPC se reporta como error de sesión', () => {
    const result = translateRpcError({ message: 'UNAUTHENTICATED', details: 'Debes iniciar sesión.' })
    expect(result.code).toBe('UNKNOWN')
    expect(isSessionExpired(result)).toBe(true)
  })

  it('trata permisos denegados / JWT vencido como error de sesión', () => {
    const denied = translateRpcError({ message: 'permission denied for function x', code: '42501' })
    expect(isSessionExpired(denied)).toBe(true)
    expect(isSessionExpired(translateRpcError({ message: 'JWT expired', code: 'PGRST301' }))).toBe(true)
  })

  it('devuelve UNKNOWN para errores no reconocidos', () => {
    expect(translateRpcError({ message: 'algo raro', code: 'XX000' }).code).toBe('UNKNOWN')
  })
})

describe('translateDbError', () => {
  it('23505 → DUPLICATE_SKU', () => {
    expect(translateDbError({ code: '23505', message: 'duplicate key value' }).code).toBe('DUPLICATE_SKU')
  })

  it('23503 / 23514 → VALIDATION', () => {
    expect(translateDbError({ code: '23503' }).code).toBe('VALIDATION')
    expect(translateDbError({ code: '23514' }).code).toBe('VALIDATION')
  })

  it('42501 → error de sesión', () => {
    expect(isSessionExpired(translateDbError({ code: '42501' }))).toBe(true)
  })
})

describe('escapeLike', () => {
  it('escapa comodines de ILIKE', () => {
    expect(escapeLike('50%_off\\')).toBe('50\\%\\_off\\\\')
  })
})
