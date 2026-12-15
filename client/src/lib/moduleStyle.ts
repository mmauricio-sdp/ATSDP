import {
  Briefcase,
  Calculator,
  Folder,
  Landmark,
  Package,
  Scale,
  ShoppingCart,
  Truck,
  Users,
  Wrench,
  type LucideIcon,
} from 'lucide-react'

export interface ModuleStyle {
  Icon: LucideIcon
  tile: string
}

const BRAND = 'bg-brand-50 text-brand-700 dark:bg-brand-900/40 dark:text-brand-200'
const EMERALD = 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-300'
const SUN = 'bg-sun-100 text-sun-700 dark:bg-sun-900/40 dark:text-sun-300'
const VIOLET = 'bg-violet-50 text-violet-700 dark:bg-violet-950/40 dark:text-violet-300'
const SLATE = 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'

// El icono se elige al crear el área (columna "icono" de la tabla modulos).
const ICONS: Record<string, ModuleStyle> = {
  truck: { Icon: Truck, tile: BRAND },
  calculator: { Icon: Calculator, tile: EMERALD },
  landmark: { Icon: Landmark, tile: SUN },
  scale: { Icon: Scale, tile: VIOLET },
  package: { Icon: Package, tile: SUN },
  'shopping-cart': { Icon: ShoppingCart, tile: EMERALD },
  briefcase: { Icon: Briefcase, tile: BRAND },
  users: { Icon: Users, tile: VIOLET },
  wrench: { Icon: Wrench, tile: SLATE },
  folder: { Icon: Folder, tile: SLATE },
}

export const ICON_OPTIONS = [
  { value: 'truck', label: 'Camión' },
  { value: 'calculator', label: 'Calculadora' },
  { value: 'landmark', label: 'Banco' },
  { value: 'scale', label: 'Balanza' },
  { value: 'package', label: 'Paquete' },
  { value: 'shopping-cart', label: 'Carrito' },
  { value: 'briefcase', label: 'Maletín' },
  { value: 'users', label: 'Personas' },
  { value: 'wrench', label: 'Llave' },
  { value: 'folder', label: 'Carpeta' },
]

export function moduleStyle(_id: string, icono?: string): ModuleStyle {
  return ICONS[icono ?? ''] ?? ICONS.folder
}
