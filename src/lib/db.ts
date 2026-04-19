import Dexie, { type Table } from 'dexie';

export interface SprayLog {
  id?: number;
  timestamp: number;
  fieldId: string;
  fieldName: string;
  productId?: string;
  productName: string;
  activeIngredient?: string;
  doseRate?: string;
  phi?: number; // pre-harvest interval days
  windSpeed?: number;
  temperature?: number;
  latitude?: number;
  longitude?: number;
  status: 'compliant' | 'warning' | 'pending' | 'non-compliant';
  synced: number; // 0 = local only, 1 = synced
  imageUrl?: string;
  notes?: string;
}

export interface Field {
  id: string;
  name: string;
  latitude: number;
  longitude: number;
  areaHa: number;
  bufferZoneM: number;
}

export interface Product {
  id: string;
  name: string;
  activeIngredient: string;
  maxWindKmh: number;
  minTempC: number;
  maxTempC: number;
  phiDays: number;
}

class AgriDB extends Dexie {
  logs!: Table<SprayLog, number>;
  fields!: Table<Field, string>;
  products!: Table<Product, string>;

  constructor() {
    super('AgriSprayDB');
    this.version(1).stores({
      logs: '++id, timestamp, fieldId, productName, status, synced',
      fields: 'id, name',
      products: 'id, name',
    });
  }
}

export const db = new AgriDB();

// Seed demo data
export async function seedDemoData() {
  const fieldCount = await db.fields.count();
  if (fieldCount > 0) return;

  await db.fields.bulkAdd([
    { id: 'sector-1', name: 'Sector 1 — North Field', latitude: 57.772, longitude: 12.265, areaHa: 8.5, bufferZoneM: 50 },
    { id: 'sector-2', name: 'Sector 2 — East Plot', latitude: 57.770, longitude: 12.280, areaHa: 5.2, bufferZoneM: 30 },
    { id: 'sector-3', name: 'Sector 3 — West Ridge', latitude: 57.775, longitude: 12.255, areaHa: 12.0, bufferZoneM: 50 },
    { id: 'sector-4', name: 'Sector 4 — South Meadow', latitude: 57.768, longitude: 12.270, areaHa: 3.2, bufferZoneM: 20 },
  ]);

  await db.products.bulkAdd([
    { id: 'prod-1', name: 'Fungicide 300 SL', activeIngredient: 'Tebuconazole', maxWindKmh: 15, minTempC: 5, maxTempC: 30, phiDays: 35 },
    { id: 'prod-2', name: 'Herbicide Pro 480', activeIngredient: 'Isoproturon', maxWindKmh: 10, minTempC: 8, maxTempC: 25, phiDays: 60 },
    { id: 'prod-3', name: 'InsectGuard 250 EC', activeIngredient: 'Lambda-cyhalothrin', maxWindKmh: 12, minTempC: 5, maxTempC: 28, phiDays: 14 },
  ]);
}