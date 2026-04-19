'use client';

import { useState, useEffect } from 'react';
import Link from 'next/link';
import { db, type SprayLog } from '@/lib/db';
import { ArrowLeft, CloudOff, Cloud, Check, AlertTriangle, Clock } from 'lucide-react';

export default function LogsPage() {
  const [logs, setLogs] = useState<SprayLog[]>([]);

  useEffect(() => {
    db.logs.orderBy('timestamp').reverse().toArray().then(setLogs);
  }, []);

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="flex items-center px-4 py-3 bg-white border-b">
        <Link href="/" className="p-2 -ml-2">
          <ArrowLeft size={24} />
        </Link>
        <h1 className="ml-2 font-semibold text-lg">Spray History</h1>
      </div>

      {logs.length === 0 ? (
        <div className="flex flex-col items-center justify-center py-20 text-slate-400">
          <Clock size={48} className="mb-4" />
          <p>No spray records yet</p>
          <Link href="/capture" className="text-blue-600 mt-2">Log your first spray →</Link>
        </div>
      ) : (
        <div className="p-4 space-y-3">
          {logs.map(log => (
            <div key={log.id} className="bg-white rounded-xl p-4 shadow-sm">
              <div className="flex items-start justify-between">
                <div>
                  <p className="font-semibold">{log.productName}</p>
                  <p className="text-sm text-slate-500">{log.activeIngredient}</p>
                </div>
                <div className="flex items-center gap-2">
                  {log.status === 'compliant' && (
                    <span className="bg-green-100 text-green-700 px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1">
                      <Check size={12} /> Compliant
                    </span>
                  )}
                  {log.status === 'warning' && (
                    <span className="bg-amber-100 text-amber-700 px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1">
                      <AlertTriangle size={12} /> Warning
                    </span>
                  )}
                  {log.status === 'pending' && (
                    <span className="bg-slate-100 text-slate-500 px-2 py-1 rounded-lg text-xs font-medium flex items-center gap-1">
                      <Clock size={12} /> Pending
                    </span>
                  )}
                </div>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 text-sm">
                <p className="text-slate-500">
                  <MapPin size={12} className="inline mr-1" />
                  {log.fieldName}
                </p>
                <p className="text-slate-500">
                  {new Date(log.timestamp).toLocaleDateString('sv-SE', {
                    day: 'numeric', month: 'short', year: 'numeric'
                  })}
                </p>
                <p className="text-slate-500">
                  💨 {log.windSpeed} km/h
                </p>
                <p className="text-slate-500">
                  🌡️ {log.temperature}°C
                </p>
              </div>
              <div className="mt-2 flex items-center gap-1 text-xs text-slate-400">
                {log.synced ? (
                  <><Cloud size={12} /> Synced</>
                ) : (
                  <><CloudOff size={12} className="text-amber-500" /> <span className="text-amber-600">Not synced</span></>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

function MapPin({ size, className }: { size: number; className?: string }) {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width={size} height={size} viewBox="0 0 24 24"
      fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
      className={className}>
      <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/>
      <circle cx="12" cy="10" r="3"/>
    </svg>
  );
}