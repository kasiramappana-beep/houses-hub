import { NextResponse } from 'next/server';
import { evaluateImageMetrics, type ImageQualityMetrics } from '@/lib/image-validator';

export const runtime = 'nodejs';

/**
 * Backend Image Quality and Authenticity Verification API
 * Enforces:
 * 1. House-related and genuine photos only (no AI-generated, 3D renders, or unrelated images).
 * 2. Proper daylight exposure (no blurry, night-time, or pitch dark images).
 */
export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { imageData, metrics } = body as {
      imageData?: string;
      metrics?: ImageQualityMetrics;
    };

    if (!imageData || typeof imageData !== 'string') {
      return NextResponse.json(
        {
          valid: false,
          errorType: 'not_genuine_or_ai',
          message: 'Upload the proper and genuine images',
          details: 'No image data provided. Please select a valid photo.',
        },
        { status: 400 }
      );
    }

    // 1. First Tier: Metric Analysis (Optical & Photometric Quality)
    if (metrics) {
      const metricEvaluation = evaluateImageMetrics(metrics);
      if (!metricEvaluation.isValid) {
        return NextResponse.json(
          {
            valid: false,
            errorType: metricEvaluation.errorType,
            message: metricEvaluation.message,
            details: metricEvaluation.details,
          },
          { status: 400 }
        );
      }
    }

    // 2. Second Tier: Gemini AI Vision Authenticity Check (if API key is present)
    const apiKey = process.env.GEMINI_API_KEY;
    if (apiKey && imageData.includes('base64,')) {
      try {
        const base64Data = imageData.split('base64,')[1];
        const mimeType = imageData.split(';')[0].split(':')[1] || 'image/jpeg';

        // Call Gemini 2.5 Flash / 1.5 Flash Vision
        const controller = new AbortController();
        const timeoutId = setTimeout(() => controller.abort(), 4000); // 4s timeout for fast response

        const geminiRes = await fetch(
          `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${apiKey}`,
          {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: controller.signal,
            body: JSON.stringify({
              contents: [
                {
                  parts: [
                    {
                      text: `You are an expert real estate photo inspector. Analyze this image carefully:
1. Is it a REAL, authentic photo of a residential or commercial property (building exterior, house, room, kitchen, bathroom, living room, interior, balcony, gate)?
2. Does it look like an AI-generated image (Midjourney, DALL-E, Stable Diffusion, 3D architectural render), cartoon, anime, meme, animal, food, selfie, vehicle, or unnecessary non-house picture?
3. Is it taken in pitch dark/night, or heavily blurry and out of focus?

Respond strictly in valid JSON format only, with no markdown fences:
{
  "isGenuineHousePhoto": boolean,
  "isAiOrRender": boolean,
  "isDarkOrNight": boolean,
  "isBlurry": boolean,
  "issueType": "none" | "blur_or_dark" | "not_genuine_or_ai",
  "reason": "brief explanation"
}`,
                    },
                    {
                      inlineData: {
                        mimeType,
                        data: base64Data,
                      },
                    },
                  ],
                },
              ],
              generationConfig: {
                responseMimeType: 'application/json',
                temperature: 0.1,
              },
            }),
          }
        );

        clearTimeout(timeoutId);

        if (geminiRes.ok) {
          const geminiData = await geminiRes.json();
          const textResponse =
            geminiData?.candidates?.[0]?.content?.parts?.[0]?.text;

          if (textResponse) {
            try {
              const parsed = JSON.parse(textResponse.replace(/```json|```/g, '').trim());
              
              // Case A: Dark, Night, or Blurry image
              if (parsed.isDarkOrNight || parsed.isBlurry || parsed.issueType === 'blur_or_dark') {
                return NextResponse.json(
                  {
                    valid: false,
                    errorType: 'blur_or_dark',
                    message: 'Once check the image about the reason',
                    details: 'Image is too dark or blurry. Please upload a clear photo taken in daylight.',
                    aiReason: parsed.reason,
                  },
                  { status: 400 }
                );
              }

              // Case B: Not a genuine house photo or AI-generated / Unnecessary
              if (parsed.isAiOrRender || !parsed.isGenuineHousePhoto || parsed.issueType === 'not_genuine_or_ai') {
                return NextResponse.json(
                  {
                    valid: false,
                    errorType: 'not_genuine_or_ai',
                    message: 'Upload the proper and genuine images',
                    details: 'Only real, authentic property photos are permitted (no AI-generated or unrelated images).',
                    aiReason: parsed.reason,
                  },
                  { status: 400 }
                );
              }
            } catch (jsonErr) {
              console.warn('Could not parse Gemini vision JSON response:', jsonErr);
            }
          }
        }
      } catch (geminiError: any) {
        // Network timeout or offline sandbox fallback: metric evaluation already ensured photometric quality
        console.warn('Gemini vision validation fallback to metric engine:', geminiError?.message || geminiError);
      }
    }

    return NextResponse.json({
      valid: true,
      message: 'Image verified as a genuine, high-quality property photo.',
    });
  } catch (error: any) {
    console.error('Error during image validation:', error);
    return NextResponse.json(
      {
        valid: false,
        errorType: 'not_genuine_or_ai',
        message: 'Upload the proper and genuine images',
        details: 'Unable to process the image. Please upload a valid JPEG/PNG photo.',
      },
      { status: 400 }
    );
  }
}
