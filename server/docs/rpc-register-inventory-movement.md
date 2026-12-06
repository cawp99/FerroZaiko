# RPC register_inventory_movement

Parámetros: p_product_id (bigint), p_type ('ingreso'|'salida'|'ajuste_positivo'|'ajuste_negativo'),
p_quantity (>0), p_movement_date (YYYY-MM-DD), p_warehouse_id?, p_reason?, p_reference?, p_observations?

Respuesta: { movement: {...fila...}, stock: number, status: 'sin_stock'|'bajo'|'normal' }

Errores (error.message): UNAUTHENTICATED, VALIDATION, NOT_FOUND, INACTIVE_PRODUCT, INSUFFICIENT_STOCK
Detalle legible en error.details.