export interface ServiceItem {
  id: string;
  name: string;
  shortDescription: string;
  fullDescription: string;
  priceLabel: string;
  basePriceCop: number;
  icon: string;
  badgeText: string;
  badgeTone: 'success' | 'neutral';
}

export const WORKSHOP_INFO = {
  name: 'Taller Motor Norte',
  neighborhood: 'Barrio Colombia',
  city: 'Medellín',
  department: 'Antioquia',
  address: 'Calle 29 # 43G-18, Barrio Colombia, Medellín, Antioquia',
  shortAddress: 'Calle 29 # 43G-18, Barrio Colombia',
  phoneDisplay: '+57 300 123 4567',
  phoneHref: 'tel:+573001234567',
  weekdayHours: 'Lun – Vie: 7:30 a.m. – 5:30 p.m.',
  saturdayHours: 'Sábados: 8:00 a.m. – 1:00 p.m.',
  compactHours: 'Lun–Vie 7:30 a.m. – 5:30 p.m. · Sáb 8:00 a.m. – 1:00 p.m.',
  coordinates: '6.2294° N, 75.5724° W',
  rating: '4,9',
  reviewCount: 312,
  heroImageUrl:
    'https://lh3.googleusercontent.com/aida/ALJJyrDmfbmrZpDnhZ-eeUleMJ3TQ9FLTiuab0BlyHsfo2rVPPOI5qAHCBkxtyqZ90oCOGs5eKTU9K1nwsoDG0_-ezxsIy-1JCJk27wyrixIgBNPqrqqBD4Ec6a2M9373Gth9j5H0f-gFjJTG8cl29w_BVBGZkI57auAB3ZMP_y7GVrWkppSVd5P57_8nHx9_4VPInZKI0oe79FUh5F_BZRgqOiUmNixh-wh6gOvu5As_diUAnsmljfy',
} as const;

export const SERVICES_CATALOG: ServiceItem[] = [
  {
    id: 'pre-tecnico',
    name: 'Revisión Pre-Técnico-Mecánica',
    shortDescription: 'Gases, luces, frenos, suspensión y llantas',
    fullDescription:
      'Revisión de gases, luces, frenos, suspensión y estado de llantas antes de ir al CDA.',
    priceLabel: 'Desde $85.000 COP',
    basePriceCop: 85000,
    icon: 'fact_check',
    badgeText: 'Aprox. 45 min',
    badgeTone: 'success',
  },
  {
    id: 'aceite',
    name: 'Cambio de aceite y filtros',
    shortDescription: 'Aceite sintético 5W30 + filtro de aceite',
    fullDescription:
      'Aceite sintético 5W30 certificado, filtro de aceite nuevo, revisión de niveles y reseteo.',
    priceLabel: 'Desde $160.000 COP',
    basePriceCop: 160000,
    icon: 'oil_barrel',
    badgeText: 'Según referencia',
    badgeTone: 'success',
  },
  {
    id: 'frenos',
    name: 'Cambio de pastillas de freno',
    shortDescription: 'Eje delantero o trasero + limpieza de mordazas',
    fullDescription:
      'Pastillas delanteras o traseras con limpieza de mordazas, revisión de discos y prueba de frenado.',
    priceLabel: 'Desde $140.000 COP',
    basePriceCop: 140000,
    icon: 'tire_repair',
    badgeText: 'Cotización exacta previa',
    badgeTone: 'neutral',
  },
  {
    id: 'aire',
    name: 'Carga de aire acondicionado',
    shortDescription: 'Vacío, contraste UV y recarga de gas',
    fullDescription:
      'Vacío del sistema, detección de fugas con contraste UV y recarga de gas refrigerante.',
    priceLabel: 'Desde $120.000 COP',
    basePriceCop: 120000,
    icon: 'ac_unit',
    badgeText: 'Gas R134a incluido',
    badgeTone: 'success',
  },
  {
    id: 'escaner',
    name: 'Escáner y diagnóstico electrónico',
    shortDescription: 'Testigo encendido, pérdida de fuerza o falla motor',
    fullDescription:
      'Lectura multimarca de computador, borrado de testigos e informe técnico directo a tu celular.',
    priceLabel: 'Desde $90.000 COP',
    basePriceCop: 90000,
    icon: 'memory',
    badgeText: 'Abonable si reparas aquí',
    badgeTone: 'success',
  },
];

export const CLIENT_REVIEWS = [
  {
    author: 'Laura Gómez',
    vehicle: 'Mazda 3 · Frenos',
    rating: '5,0 ★',
    quote:
      '"Me mandaron la nota del mecánico con el desgaste real de las pastillas y la cotización exacta en pesos. Aprobé desde la oficina y a las 4:30 p.m. ya lo tenía listo."',
  },
  {
    author: 'Andrés Restrepo',
    vehicle: 'Renault Duster · Pre-Técnico',
    rating: '5,0 ★',
    quote:
      '"Hice la Pre-Técnico-Mecánica aquí en Barrio Colombia antes de ir al CDA. Me calibraron una farola en el momento sin cobrarme de más. Muy honestos."',
  },
  {
    author: 'Camila Vélez',
    vehicle: 'Chevrolet Onix · Aire acond.',
    rating: '5,0 ★',
    quote:
      '"Agendé cita para carga de aire acondicionado a las 8:30 a.m. Muy cumplidos, limpios y sin tener que llamar tres veces para saber si ya estaba."',
  },
] as const;

export function findServiceById(serviceId: string): ServiceItem | undefined {
  return SERVICES_CATALOG.find((s) => s.id === serviceId);
}
