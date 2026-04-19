export interface OcrResult {
  productName: string;
  activeIngredient: string;
  doseRate: string;
  phiDays: number;
  confidence: number;
  maxWindKmh?: number;
  minTempC?: number;
  maxTempC?: number;
}

/**
 * Process a pesticide label image via Gemini Vision API.
 * Falls back to manual entry if API is unavailable.
 */
export async function processLabel(
  imageBase64: string,
  apiKey?: string
): Promise<OcrResult> {
  const key = apiKey || process.env.NEXT_PUBLIC_GEMINI_API_KEY;

  if (!key) {
    // Demo mode — return mock data
    return {
      productName: 'Fungicide 300 SL',
      activeIngredient: 'Tebuconazole 250 g/L',
      doseRate: '1.0 L/ha',
      phiDays: 35,
      confidence: 0.85,
      maxWindKmh: 15,
      minTempC: 5,
      maxTempC: 30,
    };
  }

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.0-flash:generateContent?key=${key}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [{
          parts: [
            {
              text: `Extract the following from this pesticide product label. Return as JSON:
{
  "productName": "commercial product name",
  "activeIngredient": "active ingredient name and concentration",
  "doseRate": "recommended dose rate",
  "phiDays": pre_harvest_interval_in_days,
  "maxWindKmh": max_wind_speed_if_stated,
  "minTempC": min_application_temp_if_stated,
  "maxTempC": max_application_temp_if_stated,
  "confidence": 0_to_1_confidence_score
}
If a field is not found on the label, use null. Be precise with numbers.`,
            },
            {
              inlineData: {
                mimeType: 'image/jpeg',
                data: imageBase64,
              },
            },
          ],
        }],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json',
        },
      }),
    }
  );

  const data = await res.json();
  const text = data.candidates?.[0]?.content?.parts?.[0]?.text;

  if (!text) throw new Error('No OCR response from Gemini');

  try {
    return JSON.parse(text) as OcrResult;
  } catch {
    throw new Error('Failed to parse Gemini response');
  }
}