'use client';

import { useState, useEffect, useRef, useCallback } from 'react';
import { useRouter } from 'next/navigation';
import { db, seedDemoData, type Field, type Product } from '@/lib/db';
import { processLabel, type OcrResult } from '@/lib/ocr';
import { fetchWeather, checkCompliance, type WeatherData, type ComplianceCheck } from '@/lib/weather';
import { getCurrentPosition, findNearestField } from '@/lib/geo';
import {
  Camera, X, Check, AlertTriangle, Wind, Thermometer,
  MapPin, ArrowLeft, Droplets, Loader2
} from 'lucide-react';

type Step = 'camera' | 'processing' | 'field' | 'validation' | 'saving' | 'done';

export default function CapturePage() {
  const router = useRouter();
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [step, setStep] = useState<Step>('camera');
  const [imageBase64, setImageBase64] = useState<string>('');
  const [ocrResult, setOcrResult] = useState<OcrResult | null>(null);
  const [matchedProduct, setMatchedProduct] = useState<Product | null>(null);
  const [fields, setFields] = useState<Field[]>([]);
  const [selectedField, setSelectedField] = useState<Field | null>(null);
  const [weather, setWeather] = useState<WeatherData | null>(null);
  const [compliance, setCompliance] = useState<ComplianceCheck | null>(null);
  const [gpsPosition, setGpsPosition] = useState<{ latitude: number; longitude: number } | null>(null);
  const [error, setError] = useState<string>('');

  // Initialize camera and data
  useEffect(() => {
    seedDemoData();
    db.fields.toArray().then(setFields);

    // Try GPS
    getCurrentPosition().then(pos => {
      setGpsPosition(pos);
      const nearest = findNearestField(pos, fields);
      if (nearest) setSelectedField(nearest.field);
    }).catch(() => {});

    // Start camera
    startCamera();

    return () => stopCamera();
  }, []);

  const startCamera = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment', width: { ideal: 1280 }, height: { ideal: 720 } }
      });
      streamRef.current = stream;
      if (videoRef.current) videoRef.current.srcObject = stream;
    } catch (err) {
      setError('Camera access denied. You can still use manual entry.');
    }
  };

  const stopCamera = () => {
    streamRef.current?.getTracks().forEach(t => t.stop());
    streamRef.current = null;
  };

  const capturePhoto = useCallback(async () => {
    if (!videoRef.current) return;
    const video = videoRef.current;

    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth || 1280;
    canvas.height = video.videoHeight || 720;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.drawImage(video, 0, 0);
    const base64 = canvas.toDataURL('image/jpeg', 0.8).split(',')[1];
    setImageBase64(base64);
    stopCamera();
    setStep('processing');

    // Run OCR
    try {
      const result = await processLabel(base64);
      setOcrResult(result);

      // Try to match with product database
      const products = await db.products.toArray();
      const match = products.find(p =>
        p.name.toLowerCase().includes(result.productName.toLowerCase()) ||
        result.productName.toLowerCase().includes(p.name.toLowerCase())
      );
      setMatchedProduct(match || null);
    } catch (err) {
      setError('OCR failed. Please enter product details manually.');
      setOcrResult({
        productName: '',
        activeIngredient: '',
        doseRate: '',
        phiDays: 0,
        confidence: 0,
      });
    }

    // Move to field selection
    if (selectedField) {
      // Auto-selected from GPS, go straight to validation
      await loadWeatherAndValidate(selectedField);
    } else {
      setStep('field');
    }
  }, [selectedField]);

  const loadWeatherAndValidate = async (field: Field) => {
    setSelectedField(field);
    setStep('validation');

    const w = await fetchWeather(field.latitude, field.longitude);
    setWeather(w);

    if (w) {
      const limits = matchedProduct
        ? { maxWindKmh: matchedProduct.maxWindKmh, minTempC: matchedProduct.minTempC, maxTempC: matchedProduct.maxTempC }
        : { maxWindKmh: ocrResult?.maxWindKmh, minTempC: ocrResult?.minTempC, maxTempC: ocrResult?.maxTempC };

      const check = checkCompliance(w, limits);
      setCompliance(check);
    }
  };

  const selectField = (field: Field) => {
    loadWeatherAndValidate(field);
  };

  const signAndSave = async () => {
    setStep('saving');

    if (!ocrResult || !selectedField) return;

    const log = {
      timestamp: Date.now(),
      fieldId: selectedField.id,
      fieldName: selectedField.name,
      productName: matchedProduct?.name || ocrResult.productName,
      activeIngredient: matchedProduct?.activeIngredient || ocrResult.activeIngredient,
      doseRate: ocrResult.doseRate,
      phi: matchedProduct?.phiDays || ocrResult.phiDays,
      windSpeed: weather?.windSpeed ?? 0,
      temperature: weather?.temperature ?? 0,
      latitude: gpsPosition?.latitude,
      longitude: gpsPosition?.longitude,
      status: compliance?.overall || ('pending' as const),
      synced: navigator.onLine ? 1 : 0,
      imageUrl: imageBase64 ? `local://${Date.now()}` : undefined,
    };

    await db.logs.add(log);
    setStep('done');
  };

  // --- RENDER ---

  return (
    <div className="flex flex-col min-h-screen bg-slate-900">
      {/* Header */}
      <div className="flex items-center px-4 py-3 text-white">
        <button onClick={() => step === 'camera' ? router.push('/') : setStep('camera')}
          className="p-2 -ml-2">
          <ArrowLeft size={24} />
        </button>
        <h1 className="ml-2 font-semibold">
          {step === 'camera' && 'Scan Label'}
          {step === 'processing' && 'Reading Label...'}
          {step === 'field' && 'Select Field'}
          {step === 'validation' && 'Compliance Check'}
          {step === 'saving' && 'Saving...'}
          {step === 'done' && 'Done!'}
        </h1>
      </div>

      {/* Camera Step */}
      {step === 'camera' && (
        <div className="flex-1 flex flex-col">
          <div className="flex-1 relative bg-black">
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className="absolute inset-0 w-full h-full object-cover"
            />
            {/* Guide overlay */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
              <div className="w-4/5 h-1/3 border-2 border-white/50 rounded-xl" />
            </div>
            <p className="absolute top-4 left-0 right-0 text-center text-white/70 text-sm">
              Align pesticide label in frame
            </p>
          </div>
          <div className="p-6 bg-slate-800">
            <button
              onClick={capturePhoto}
              className="w-full bg-blue-600 active:bg-blue-700 text-white text-lg font-bold py-touch-lg rounded-2xl flex items-center justify-center gap-3"
            >
              <Camera size={28} />
              CAPTURE LABEL
            </button>
          </div>
        </div>
      )}

      {/* Processing */}
      {step === 'processing' && (
        <div className="flex-1 flex flex-col items-center justify-center text-white p-8">
          <Loader2 size={48} className="animate-spin mb-4" />
          <p className="text-lg font-semibold">Reading label...</p>
          <p className="text-slate-400 text-sm mt-2">Extracting product data via AI</p>
        </div>
      )}

      {/* Field Selection */}
      {step === 'field' && (
        <div className="flex-1 p-4 bg-white">
          <p className="text-slate-600 mb-4">Select the field you&apos;re spraying:</p>
          <div className="space-y-3">
            {fields.map(field => (
              <button
                key={field.id}
                onClick={() => selectField(field)}
                className="w-full text-left p-4 border-2 border-slate-200 rounded-xl hover:border-blue-500 active:bg-blue-50 flex items-center gap-3"
              >
                <MapPin size={24} className="text-blue-600" />
                <div>
                  <p className="font-semibold">{field.name}</p>
                  <p className="text-sm text-slate-500">{field.areaHa} ha · Buffer {field.bufferZoneM}m</p>
                </div>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Validation Result */}
      {step === 'validation' && ocrResult && (
        <div className="flex-1 p-4 bg-white overflow-auto">
          {/* Compliance badge */}
          {compliance && (
            <div className={`mb-4 p-4 rounded-xl border-2 ${
              compliance.overall === 'compliant' ? 'border-green-500 bg-green-50' :
              compliance.overall === 'warning' ? 'border-amber-500 bg-amber-50' :
              'border-red-500 bg-red-50'
            }`}>
              <div className="flex items-center gap-3">
                {compliance.overall === 'compliant' && <Check size={32} className="text-green-600" />}
                {compliance.overall === 'warning' && <AlertTriangle size={32} className="text-amber-600" />}
                {compliance.overall === 'non-compliant' && <X size={32} className="text-red-600" />}
                <div>
                  <p className={`text-lg font-bold ${
                    compliance.overall === 'compliant' ? 'text-green-700' :
                    compliance.overall === 'warning' ? 'text-amber-700' :
                    'text-red-700'
                  }`}>
                    {compliance.overall === 'compliant' ? 'ALL CLEAR' :
                     compliance.overall === 'warning' ? 'BORDERLINE' : 'NON-COMPLIANT'}
                  </p>
                </div>
              </div>
              {compliance.warnings.length > 0 && (
                <div className="mt-2 space-y-1">
                  {compliance.warnings.map((w, i) => (
                    <p key={i} className="text-sm text-amber-700">⚠️ {w}</p>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Product data */}
          <div className="space-y-3 mb-4">
            <h3 className="font-semibold text-slate-700">Product</h3>
            <div className="bg-slate-50 rounded-xl p-4 space-y-2">
              <p><span className="text-slate-500">Name:</span> <strong>{matchedProduct?.name || ocrResult.productName}</strong></p>
              <p><span className="text-slate-500">Active:</span> {matchedProduct?.activeIngredient || ocrResult.activeIngredient}</p>
              <p><span className="text-slate-500">Dose:</span> {ocrResult.doseRate}</p>
              <p><span className="text-slate-500">PHI:</span> {matchedProduct?.phiDays || ocrResult.phiDays} days</p>
            </div>
          </div>

          {/* Field */}
          {selectedField && (
            <div className="space-y-3 mb-4">
              <h3 className="font-semibold text-slate-700">Field</h3>
              <div className="bg-slate-50 rounded-xl p-4 flex items-center gap-3">
                <MapPin size={20} className="text-blue-600" />
                <div>
                  <p className="font-medium">{selectedField.name}</p>
                  <p className="text-sm text-slate-500">{selectedField.areaHa} ha · Buffer {selectedField.bufferZoneM}m</p>
                </div>
              </div>
            </div>
          )}

          {/* Weather conditions */}
          {weather && compliance && (
            <div className="space-y-3 mb-6">
              <h3 className="font-semibold text-slate-700">Conditions</h3>
              <div className="grid grid-cols-2 gap-3">
                <div className={`p-3 rounded-xl flex items-center gap-2 ${
                  compliance.windOk ? 'bg-green-50' : 'bg-red-50'
                }`}>
                  <Wind size={20} className={compliance.windOk ? 'text-green-600' : 'text-red-600'} />
                  <div>
                    <p className="text-sm text-slate-500">Wind</p>
                    <p className="font-semibold">{weather.windSpeed} km/h</p>
                    <p className="text-xs text-slate-400">Limit: {compliance.windLimit}</p>
                  </div>
                </div>
                <div className={`p-3 rounded-xl flex items-center gap-2 ${
                  compliance.tempOk ? 'bg-green-50' : 'bg-red-50'
                }`}>
                  <Thermometer size={20} className={compliance.tempOk ? 'text-green-600' : 'text-red-600'} />
                  <div>
                    <p className="text-sm text-slate-500">Temp</p>
                    <p className="font-semibold">{weather.temperature}°C</p>
                    <p className="text-xs text-slate-400">{compliance.minTemp}–{compliance.maxTemp}°C</p>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Save button */}
          <button
            onClick={signAndSave}
            disabled={compliance?.overall === 'non-compliant'}
            className={`w-full py-touch-lg rounded-2xl text-lg font-bold flex items-center justify-center gap-2 ${
              compliance?.overall === 'non-compliant'
                ? 'bg-slate-300 text-slate-500 cursor-not-allowed'
                : 'bg-green-600 active:bg-green-700 text-white'
            }`}
          >
            <Check size={24} />
            SIGN & SAVE
          </button>

          {compliance?.overall === 'non-compliant' && (
            <p className="text-center text-red-600 text-sm mt-2">
              Cannot save — conditions are non-compliant
            </p>
          )}
        </div>
      )}

      {/* Saving */}
      {step === 'saving' && (
        <div className="flex-1 flex flex-col items-center justify-center text-white p-8">
          <Loader2 size={48} className="animate-spin mb-4" />
          <p className="text-lg font-semibold">Saving record...</p>
        </div>
      )}

      {/* Done */}
      {step === 'done' && (
        <div className="flex-1 flex flex-col items-center justify-center bg-white p-8">
          <div className="w-24 h-24 bg-green-100 rounded-full flex items-center justify-center mb-6">
            <Check size={48} className="text-green-600" />
          </div>
          <h2 className="text-2xl font-bold text-slate-900 mb-2">Record Saved</h2>
          <p className="text-slate-500 text-center mb-8">
            Your compliant spray record has been saved{navigator.onLine ? ' and synced' : ' locally'}.
          </p>
          <div className="w-full space-y-3">
            <button
              onClick={() => router.push('/')}
              className="w-full bg-blue-600 text-white py-touch-lg rounded-2xl font-semibold"
            >
              Back to Home
            </button>
            <button
              onClick={() => {
                setStep('camera');
                setOcrResult(null);
                setCompliance(null);
                setWeather(null);
                setError('');
                startCamera();
              }}
              className="w-full bg-slate-100 text-slate-700 py-touch-lg rounded-2xl font-semibold"
            >
              Log Another Spray
            </button>
          </div>
        </div>
      )}

      {/* Error display */}
      {error && (
        <div className="p-3 bg-amber-50 border-t border-amber-200 text-amber-800 text-sm">
          {error}
        </div>
      )}
    </div>
  );
}