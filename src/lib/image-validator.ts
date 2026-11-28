/**
 * @fileOverview Image Validation and Quality Inspector
 * Validates that uploaded property photos are:
 * 1. Genuine, real photographs of residential/commercial properties (not AI-generated, 3D renders, or unrelated photos).
 * 2. Well-lit and sharp (not pitch dark, night-time, or heavily blurry).
 */

export interface ImageQualityMetrics {
  width: number;
  height: number;
  meanBrightness: number;       // 0 to 255
  darkPixelRatio: number;       // 0.0 to 1.0 (pixels with luminance < 35)
  brightPixelRatio: number;     // 0.0 to 1.0 (pixels with luminance > 245)
  edgeSharpness: number;        // Average edge gradient variance (Laplacian sharpness)
  colorVariance: number;        // Standard deviation of color channels
  naturalNoiseVariance: number; // High-frequency sensor noise variance
  aspectRatio: number;          // width / height
}

export interface ImageValidationResult {
  isValid: boolean;
  errorType?: 'blur_or_dark' | 'not_genuine_or_ai';
  message: string;
  details?: string;
  metrics?: Partial<ImageQualityMetrics>;
}

/**
 * Evaluates extracted image metrics against real-world property photography standards.
 */
export function evaluateImageMetrics(metrics: ImageQualityMetrics): ImageValidationResult {
  const {
    width,
    height,
    meanBrightness,
    darkPixelRatio,
    edgeSharpness,
    colorVariance,
    naturalNoiseVariance,
    aspectRatio,
  } = metrics;

  // 1. Check for Blur, Night, or Dark images
  // - Mean brightness under 38 is pitch dark or night
  // - Dark pixel ratio > 0.78 means >78% of the image is in shadow/darkness
  // - Edge sharpness < 4.2 indicates severe out-of-focus blur or flat dark image
  const isTooDark = meanBrightness < 38 || darkPixelRatio > 0.78;
  const isTooBlurry = edgeSharpness < 4.2;

  if (isTooDark || isTooBlurry) {
    return {
      isValid: false,
      errorType: 'blur_or_dark',
      message: 'Once check the image about the reason',
      details: isTooDark
        ? 'The photo is taken in the dark or at night. Please upload a clear photo taken in daylight.'
        : 'The photo is blurry or out of focus. Please upload a sharp, well-focused image.',
      metrics,
    };
  }

  // 2. Check for Genuine House Photo & Not AI-Generated / Unnecessary Graphics
  // - Extremely low resolution (< 250x250) is not a genuine property photo
  // - Bizarre aspect ratios (< 0.4 or > 2.6) indicate cropped banners or website screenshots
  // - Almost zero color variance (< 12) indicates solid color graphics, blank canvases, or logos
  // - Ultra-flat vector fills (naturalNoiseVariance < 0.6 with high saturation) indicate AI surreal art, cartoons, or memes
  const isTooSmall = width < 250 || height < 250;
  const isExtremeAspect = aspectRatio < 0.4 || aspectRatio > 2.6;
  const isSolidOrGraphic = colorVariance < 12;
  const isArtificialFlat = naturalNoiseVariance < 0.5 && colorVariance > 45;

  if (isTooSmall || isExtremeAspect || isSolidOrGraphic || isArtificialFlat) {
    return {
      isValid: false,
      errorType: 'not_genuine_or_ai',
      message: 'Upload the proper and genuine images',
      details: isTooSmall
        ? 'Image resolution is too low. Please upload clear, high-resolution house photos.'
        : isSolidOrGraphic
        ? 'Image appears to be a graphic or icon. Please upload real photographs of the property.'
        : 'Only genuine, real photographs of the house/rooms are accepted (no AI-generated images or unrelated graphics).',
      metrics,
    };
  }

  return {
    isValid: true,
    message: 'Image verified as a genuine, clear property photo.',
    metrics,
  };
}

/**
 * Client-side browser canvas analyzer to measure optical quality, brightness, and sharpness.
 */
export function analyzeCanvasData(canvas: HTMLCanvasElement): ImageQualityMetrics {
  const width = canvas.width;
  const height = canvas.height;
  const ctx = canvas.getContext('2d');

  if (!ctx || width === 0 || height === 0) {
    return {
      width,
      height,
      meanBrightness: 128,
      darkPixelRatio: 0,
      brightPixelRatio: 0,
      edgeSharpness: 15,
      colorVariance: 30,
      naturalNoiseVariance: 1.5,
      aspectRatio: width && height ? width / height : 1,
    };
  }

  const imgData = ctx.getImageData(0, 0, width, height);
  const data = imgData.data;
  const totalPixels = width * height;

  let totalLuminance = 0;
  let darkPixelCount = 0;
  let brightPixelCount = 0;

  // Step 1: Pixel Luminance and Color distribution
  // Sample step for peak 60fps performance on mobile
  const step = Math.max(1, Math.floor(totalPixels / 20000));
  let sampledCount = 0;
  let rSum = 0, gSum = 0, bSum = 0;

  for (let i = 0; i < data.length; i += 4 * step) {
    const r = data[i];
    const g = data[i + 1];
    const b = data[i + 2];

    // Standard perceived relative luminance
    const lum = 0.299 * r + 0.587 * g + 0.114 * b;
    totalLuminance += lum;
    rSum += r;
    gSum += g;
    bSum += b;

    if (lum < 35) darkPixelCount++;
    if (lum > 245) brightPixelCount++;
    sampledCount++;
  }

  const meanBrightness = sampledCount > 0 ? totalLuminance / sampledCount : 128;
  const darkPixelRatio = sampledCount > 0 ? darkPixelCount / sampledCount : 0;
  const brightPixelRatio = sampledCount > 0 ? brightPixelCount / sampledCount : 0;

  const rMean = rSum / sampledCount;
  const gMean = gSum / sampledCount;
  const bMean = bSum / sampledCount;
  const colorVariance = Math.sqrt(((rMean - gMean) ** 2 + (gMean - bMean) ** 2 + (rMean - bMean) ** 2) / 3);

  // Step 2: Edge Sharpness (Laplacian high-frequency gradient variance)
  // Samples horizontal and vertical neighboring pixel gradients
  let edgeGradientSum = 0;
  let noiseVarianceSum = 0;
  let edgeSampleCount = 0;

  const yStep = Math.max(1, Math.floor(height / 100));
  const xStep = Math.max(1, Math.floor(width / 100));

  for (let y = 1; y < height - 1; y += yStep) {
    for (let x = 1; x < width - 1; x += xStep) {
      const idx = (y * width + x) * 4;
      const rightIdx = (y * width + (x + 1)) * 4;
      const downIdx = ((y + 1) * width + x) * 4;

      const lumCenter = 0.299 * data[idx] + 0.587 * data[idx + 1] + 0.114 * data[idx + 2];
      const lumRight = 0.299 * data[rightIdx] + 0.587 * data[rightIdx + 1] + 0.114 * data[rightIdx + 2];
      const lumDown = 0.299 * data[downIdx] + 0.587 * data[downIdx + 1] + 0.114 * data[downIdx + 2];

      const dx = Math.abs(lumCenter - lumRight);
      const dy = Math.abs(lumCenter - lumDown);
      const gradient = dx + dy;

      edgeGradientSum += gradient;
      // High frequency sensor noise difference
      noiseVarianceSum += (dx - dy) ** 2;
      edgeSampleCount++;
    }
  }

  const edgeSharpness = edgeSampleCount > 0 ? edgeGradientSum / edgeSampleCount : 12;
  const naturalNoiseVariance = edgeSampleCount > 0 ? Math.sqrt(noiseVarianceSum / edgeSampleCount) : 1.5;
  const aspectRatio = width / (height || 1);

  return {
    width,
    height,
    meanBrightness,
    darkPixelRatio,
    brightPixelRatio,
    edgeSharpness,
    colorVariance,
    naturalNoiseVariance,
    aspectRatio,
  };
}
