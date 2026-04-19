'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { db, type SprayLog, type Field } from '@/lib/db';
import { CloudOff, Cloud, Droplets, Wind, Thermometer } from 'lucide-react';

export default function Home() {
  const [logs, setLogs] = useState<SprayLog[]>([]);
  const [fields, setFields] = useState<Field[]>([]);
  const [weather, setWeather] = useState<{ wind: number; temp: number } | null>(null);
  const [online, setOnline] = useState(true);
  const [pendingCount, setPendingCount] = useState(0);

  useEffect(() => {
    // Monitor connectivity
    const update = () => setOnline(navigator.onLine);
    window.addEventListener('online', update);
    window.addEventListener('offline', update);
    update();

    // Load recent logs from IndexedDB
    db.logs.orderBy('timestamp').reverse().limit(5).toArray().then(setLogs);
    
    // Load fields
    db.fields.toArray().then(setFields);

    // Count unsynced
    db.logs.where('synced').equals(0).count().then(c => setPendingCount(c));

    // Fetch weather for first field (demo: Lerum coords)
    fetchWeather(57.77, 12.27).then(setWeather);
  }, []);

  const windOk = weather ? weather.wind < 15 : true;
  const tempOk = weather ? weather.temp > 5 && weather.temp < 30 : true;
  const complianceOk = windOk && tempOk;

  return (
    <div className="flex flex-col min-h-screen">
      {/* Status bar */}
      <div className="bg-blue-700 text-white px-4 py-3 flex items-center justify-between">
        <h1 className="text-lg font-bold">AgriSpray AI</h1>
        <div className="flex items-center gap-2 text-sm">
          {online ? <Cloud size={16} /> : <CloudOff size={16} />}
          {pendingCount > 0 && (
            <span className="bg-amber-500 text-white text-xs px-2 py-0.5 rounded-full">
              {pendingCount} pending
            </span>
          )}
        </div>
      </div>

      {/* Weather card */}
      {weather && (
        <div className={`mx-4 mt-4 p-4 rounded-xl border-2 ${
          complianceOk ? 'border-green-500 bg-green-50' : 'border-red-500 bg-red-50'
        }`}>
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-4">
              <div className={`flex items-center gap-1 ${windOk ? 'text-green-700' : 'text-red-700'}`}>
                <Wind size={20} />
                <span className="font-semibold">{weather.wind} km/h</span>
              </div>
              <div className={`flex items-center gap-1 ${tempOk ? 'text-green-700' : 'text-red-700'}`}>
                <Thermometer size={20} />
                <span className="font-semibold">{weather.temp}°C</span>
              </div>
            </div>
            <span className={`text-sm font-bold ${complianceOk ? 'text-green-700' : 'text-red-700'}`}>
              {complianceOk ? '✅ SAFE TO SPRAY' : '⚠️ CHECK CONDITIONS'}
            </span>
          </div>
        </div>
      )}

      {/* Main CTA — 40% of screen */}
      <div className="flex-1 flex items-center justify-center px-4">
        <Link
          href="/capture"
          className="w-full max-w-sm bg-blue-600 hover:bg-blue-700 active:bg-blue-800 text-white rounded-2xl py-touch-lg flex flex-col items-center justify-center gap-2 shadow-lg transition-colors"
          style={{ minHeight: '40vh' }}
        >
          <Droplets size={48} />
          <span className="text-2xl font-bold">LOG NEW SPRAY</span>
          <span className="text-blue-200 text-sm">Snap. Validate. Done.</span>
        </Link>
      </div>

      {/* Recent activity */}
      <div className="px-4 pb-8">
        <div className="flex items-center justify-between mb-2">
          <h2 className="font-semibold text-slate-700">Recent Activity</h2>
          <Link href="/logs" className="text-blue-600 text-sm">View All →</Link>
        </div>
        {logs.length === 0 ? (
          <p className="text-slate-400 text-center py-4">No spray logs yet</p>
        ) : (
          <div className="space-y-2">
            {logs.map((log) => (
              <div key={log.id} className="flex items-center justify-between bg-white rounded-xl p-3 shadow-sm">
                <div>
                  <p className="font-medium">{log.productName || 'Unknown product'}</p>
                  <p className="text-sm text-slate-500">
                    {log.fieldName || 'No field'} · {new Date(log.timestamp).toLocaleDateString()}
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  {log.status === 'compliant' && <span className="text-green-600 text-sm font-medium">✅ OK</span>}
                  {log.status === 'warning' && <span className="text-amber-600 text-sm font-medium">⚠️</span>}
                  {log.status === 'pending' && <span className="text-slate-400 text-sm font-medium">⏳</span>}
                  {!log.synced && <CloudOff size={14} className="text-amber-500" />}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

async function fetchWeather(lat: number, lon: number) {
  try {
    const res = await fetch(
      `https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=wind_speed_10m,temperature_2m&timezone=auto`
    );
    const data = await res.json();
    return {
      wind: Math.round(data.current?.wind_speed_10m ?? 0),
      temp: Math.round(data.current?.temperature_2m ?? 0),
    };
  } catch {
    return null;
  }
}