# FerroZaiko · Backend (Supabase)

## Proyecto
- **Project Ref:** `lhfbenahkrjisuxmadcz`
- **Región:** `us-east-2`

## Comandos (desde /backend)
```bash
supabase login
supabase link --project-ref lhfbenahkrjisuxmadcz
supabase db push --remote        # aplica migraciones locales a producción
supabase db pull --remote        # trae cambios hechos desde el dashboard

## Regla
Nunca editar una migración ya aplicada: crear una nueva en supabase/migrations/.

## RPC
Ver docs/rpc-register-inventory-movement.md