import type { CameraMode } from "../types";

export type ClaheProcessor = (rgba: Uint8ClampedArray, width: number, height: number, strength: number) => Uint8ClampedArray;

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

export function claheCpu(rgba: Uint8ClampedArray, width: number, height: number, strength: number): Uint8ClampedArray {
  const tilesX = Math.min(8, width);
  const tilesY = Math.min(8, height);
  const tileWidth = Math.ceil(width / tilesX);
  const tileHeight = Math.ceil(height / tilesY);
  const maps: Uint8Array[] = [];
  for (let ty = 0; ty < tilesY; ty++) {
    for (let tx = 0; tx < tilesX; tx++) {
      const histogram = new Uint32Array(256);
      let count = 0;
      const xEnd = Math.min(width, (tx + 1) * tileWidth);
      const yEnd = Math.min(height, (ty + 1) * tileHeight);
      for (let y = ty * tileHeight; y < yEnd; y++) {
        for (let x = tx * tileWidth; x < xEnd; x++) {
          const p = (y * width + x) * 4;
          histogram[Math.round(rgba[p] * 0.299 + rgba[p + 1] * 0.587 + rgba[p + 2] * 0.114)]++;
          count++;
        }
      }
      const limit = Math.max(1, Math.round((1 + strength * 2) * count / 256));
      let excess = 0;
      for (let i = 0; i < 256; i++) {
        if (histogram[i] > limit) {
          excess += histogram[i] - limit;
          histogram[i] = limit;
        }
      }
      const redistributed = Math.floor(excess / 256);
      const remainder = excess - redistributed * 256;
      for (let i = 0; i < 256; i++) histogram[i] += redistributed + (i < remainder ? 1 : 0);
      const map = new Uint8Array(256);
      let cumulative = 0;
      for (let i = 0; i < 256; i++) {
        cumulative += histogram[i];
        map[i] = clamp(Math.round(cumulative * 255 / Math.max(1, count)), 0, 255);
      }
      maps.push(map);
    }
  }
  const result = new Uint8ClampedArray(rgba.length);
  for (let y = 0; y < height; y++) {
    const tileY = (y + 0.5) / tileHeight - 0.5;
    const y0 = clamp(Math.floor(tileY), 0, tilesY - 1);
    const y1 = Math.min(tilesY - 1, y0 + 1);
    const fy = clamp(tileY - y0, 0, 1);
    for (let x = 0; x < width; x++) {
      const tileX = (x + 0.5) / tileWidth - 0.5;
      const x0 = clamp(Math.floor(tileX), 0, tilesX - 1);
      const x1 = Math.min(tilesX - 1, x0 + 1);
      const fx = clamp(tileX - x0, 0, 1);
      const p = (y * width + x) * 4;
      const luminance = rgba[p] * 0.299 + rgba[p + 1] * 0.587 + rgba[p + 2] * 0.114;
      const level = Math.round(luminance);
      const top = maps[y0 * tilesX + x0][level] * (1 - fx) + maps[y0 * tilesX + x1][level] * fx;
      const bottom = maps[y1 * tilesX + x0][level] * (1 - fx) + maps[y1 * tilesX + x1][level] * fx;
      const mapped = top * (1 - fy) + bottom * fy;
      const ratio = luminance > 1 ? mapped / luminance : 1;
      for (let c = 0; c < 3; c++) result[p + c] = clamp(rgba[p + c] * ratio, 0, 255);
      result[p + 3] = 255;
    }
  }
  return result;
}

function darkChannel(rgb: Uint8ClampedArray, width: number, height: number, radius: number): Uint8Array {
  const size = width * height;
  const channelMin = new Uint8Array(size);
  const horizontal = new Uint8Array(size);
  const result = new Uint8Array(size);
  for (let i = 0, p = 0; i < size; i++, p += 4) {
    channelMin[i] = Math.min(rgb[p], rgb[p + 1], rgb[p + 2]);
  }
  const deque = new Int32Array(Math.max(width, height));
  for (let y = 0; y < height; y++) {
    const row = y * width;
    let head = 0;
    let tail = 0;
    let right = -1;
    for (let x = 0; x < width; x++) {
      const end = Math.min(width - 1, x + radius);
      while (right < end) {
        right++;
        while (tail > head && channelMin[row + deque[tail - 1]] >= channelMin[row + right]) tail--;
        deque[tail++] = right;
      }
      while (head < tail && deque[head] < x - radius) head++;
      horizontal[row + x] = channelMin[row + deque[head]];
    }
  }
  for (let x = 0; x < width; x++) {
    let head = 0;
    let tail = 0;
    let bottom = -1;
    for (let y = 0; y < height; y++) {
      const end = Math.min(height - 1, y + radius);
      while (bottom < end) {
        bottom++;
        while (tail > head && horizontal[deque[tail - 1] * width + x] >= horizontal[bottom * width + x]) tail--;
        deque[tail++] = bottom;
      }
      while (head < tail && deque[head] < y - radius) head++;
      result[y * width + x] = horizontal[deque[head] * width + x];
    }
  }
  return result;
}

let integral = new Float64Array(0);
function boxMean(input: Float32Array, width: number, height: number, radius: number): Float32Array {
  const stride = width + 1;
  if (integral.length !== stride * (height + 1)) integral = new Float64Array((width + 1) * (height + 1));
  for (let y = 0; y < height; y++) {
    let rowSum = 0;
    for (let x = 0; x < width; x++) {
      rowSum += input[y * width + x];
      integral[(y + 1) * stride + x + 1] = integral[y * stride + x + 1] + rowSum;
    }
  }
  const output = new Float32Array(width * height);
  for (let y = 0; y < height; y++) {
    const y0 = Math.max(0, y - radius);
    const y1 = Math.min(height, y + radius + 1);
    for (let x = 0; x < width; x++) {
      const x0 = Math.max(0, x - radius);
      const x1 = Math.min(width, x + radius + 1);
      const sum = integral[y1 * stride + x1] - integral[y0 * stride + x1] -
        integral[y1 * stride + x0] + integral[y0 * stride + x0];
      output[y * width + x] = sum / ((y1 - y0) * (x1 - x0));
    }
  }
  return output;
}

function guidedTransmission(
  guide: Float32Array,
  transmission: Float32Array,
  width: number,
  height: number,
): Float32Array {
  const radius = Math.max(2, Math.round(Math.min(width, height) / 50));
  const meanGuide = boxMean(guide, width, height, radius);
  const meanTransmission = boxMean(transmission, width, height, radius);
  const guideTransmission = new Float32Array(guide.length);
  const guideSquared = new Float32Array(guide.length);
  for (let i = 0; i < guide.length; i++) {
    guideTransmission[i] = guide[i] * transmission[i];
    guideSquared[i] = guide[i] * guide[i];
  }
  const meanProduct = boxMean(guideTransmission, width, height, radius);
  const meanSquared = boxMean(guideSquared, width, height, radius);
  const a = new Float32Array(guide.length);
  const b = new Float32Array(guide.length);
  for (let i = 0; i < guide.length; i++) {
    const covariance = meanProduct[i] - meanGuide[i] * meanTransmission[i];
    const variance = meanSquared[i] - meanGuide[i] * meanGuide[i];
    a[i] = covariance / (variance + 0.0015);
    b[i] = meanTransmission[i] - a[i] * meanGuide[i];
  }
  const meanA = boxMean(a, width, height, radius);
  const meanB = boxMean(b, width, height, radius);
  const output = new Float32Array(guide.length);
  for (let i = 0; i < output.length; i++) {
    output[i] = clamp(meanA[i] * guide[i] + meanB[i], 0.12, 1);
  }
  return output;
}

function estimateAtmosphere(dark: Uint8Array, rgb: Uint8ClampedArray): [number, number, number] {
  const count = dark.length;
  const candidates = Math.max(1, Math.floor(count * 0.001));
  const threshold = new Uint32Array(256);
  for (const value of dark) threshold[value]++;
  let accumulated = 0;
  let cutoff = 255;
  for (; cutoff >= 0; cutoff--) {
    accumulated += threshold[cutoff];
    if (accumulated >= candidates) break;
  }
  let bestLuma = -1;
  let atmosphere: [number, number, number] = [220, 220, 220];
  for (let i = 0, p = 0; i < count; i++, p += 4) {
    if (dark[i] < cutoff) continue;
    const luma = rgb[p] * 0.299 + rgb[p + 1] * 0.587 + rgb[p + 2] * 0.114;
    if (luma > bestLuma) {
      bestLuma = luma;
      atmosphere = [rgb[p], rgb[p + 1], rgb[p + 2]];
    }
  }
  return atmosphere.map((value) => Math.max(value, 80)) as [number, number, number];
}

function dehaze(rgb: Uint8ClampedArray, width: number, height: number, mode: CameraMode, strength: number): Uint8ClampedArray {
  // Estimate the smooth transmission field on a smaller grid. Restore each
  // channel using the original pixels so the grid never replaces image detail.
  const gridW = Math.ceil(width / 2), gridH = Math.ceil(height / 2);
  const grid = new Uint8ClampedArray(gridW * gridH * 4);
  for (let y=0; y<gridH; y++) {
    for (let x=0; x<gridW; x++) {
      const p=4*(2*y*width+2*x);
      const right=2*x+1<width ? 4 : 0;
      const down=2*y+1<height ? width*4 : 0;
      for(let c=0;c<3;c++) grid[4*(y*gridW+x)+c]=(rgb[p+c]+rgb[p+right+c]+rgb[p+down+c]+rgb[p+right+down+c])*0.25;
    }
  }
  const {transmission,atmosphere} = transmissionGrid(grid,gridW,gridH,mode);
  const result = new Uint8ClampedArray(rgb.length);
  const mix = strength * (mode === "dense" ? 1 : mode === "light" ? 0.74 : mode === "auto" ? 1 : 0.9);
  for (let i = 0, p = 0; i < width*height; i++, p += 4) {
    const x = i % width, y = (i/width)|0;
    const j = (y>>1)*gridW + (x>>1);
    const dx = x%2 ? +(x+1<width) : -(x>0 ? 1 : 0);
    const dy = gridW*(y%2 ? +(y+1<height) : -(y>0 ? 1 : 0));
    const t = Math.max(0.28,(9*transmission[j]+3*transmission[j+dx]+3*transmission[j+dy]+transmission[j+dy+dx])/16);
    for (let c = 0; c < 3; c++) {
      const restored = clamp((rgb[p + c] - atmosphere[c] * (1 - t)) / t, 0, 255);
      result[p + c] = rgb[p + c] * (1 - mix) + restored * mix;
    }
    if (mode === "auto") {
      const shift = ((result[p]-rgb[p])+2*(result[p+1]-rgb[p+1])+result[p+2]-rgb[p+2])*0.25;
      for (let c=0;c<3;c++) result[p+c]=0.5*(result[p+c]+rgb[p+c]+shift);
    }
    result[p + 3] = 255;
  }
  return result;
}

function applyToneAndWhiteBalance(rgb: Uint8ClampedArray, mode: CameraMode, strength: number): void {
  let r = 0;
  let g = 0;
  let b = 0;
  let luminance = 0;
  const pixels = rgb.length / 4;
  for (let i = 0; i < rgb.length; i += 4) {
    r += rgb[i]; g += rgb[i + 1]; b += rgb[i + 2];
    luminance += rgb[i] * 0.299 + rgb[i + 1] * 0.587 + rgb[i + 2] * 0.114;
  }
  const averages = [r / pixels, g / pixels, b / pixels];
  const gray = (averages[0] + averages[1] + averages[2]) / 3;
  const balance = mode === "night" ? 0.08 * strength : 0.18 * strength;
  const gains = averages.map((value) => clamp(1 + ((gray / Math.max(value, 1)) - 1) * balance, 0.86, 1.14));
  const mean = luminance / pixels / 255;
  const gamma = mode === "night"
    ? 1 - strength * clamp(0.4 - mean * 0.5, 0.04, 0.36)
    : clamp(1 + (mean - 0.46) * 0.32 * strength, 0.82, 1.16);
  const lut = new Float32Array(768);
  for (let c = 0; c < 3; c++) {
    for (let v = 0; v < 256; v++) lut[c*256+v] = 255 * Math.pow(Math.min(1, v*gains[c]/255), gamma);
  }
  for (let i = 0; i < rgb.length; i += 4) {
    const luma = rgb[i]*0.299 + rgb[i+1]*0.587 + rgb[i+2]*0.114;
    const gain = mode === "glare" ? 1 - Math.max(0, luma-195)/60 * 0.18 * strength : 1;
    for (let c = 0; c < 3; c++) rgb[i+c] = gain * lut[c*256+rgb[i+c]];
  }
}

const rangeWeights = Float32Array.from({length: 256}, (_, i) => Math.exp(-i / 28));

function reduceNoise(rgb: Uint8ClampedArray, width: number, height: number): Uint8ClampedArray {
  const result = new Uint8ClampedArray(rgb.length);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const center = (y * width + x) * 4;
      let weightSum = 0;
      const sums = [0, 0, 0];
      const centerLuma = rgb[center] * 0.299 + rgb[center + 1] * 0.587 + rgb[center + 2] * 0.114;
      for (let dy = -1; dy <= 1; dy++) {
        const py = y + dy;
        if (py < 0 || py >= height) continue;
        for (let dx = -1; dx <= 1; dx++) {
          const px = x + dx;
          if (px < 0 || px >= width) continue;
          const p = (py * width + px) * 4;
          const neighborLuma = rgb[p] * 0.299 + rgb[p + 1] * 0.587 + rgb[p + 2] * 0.114;
          const spatial = dx === 0 && dy === 0 ? 1 : 0.45;
          const weight = spatial * rangeWeights[Math.round(Math.abs(centerLuma - neighborLuma))];
          weightSum += weight;
          sums[0] += rgb[p] * weight; sums[1] += rgb[p + 1] * weight; sums[2] += rgb[p + 2] * weight;
        }
      }
      result[center] = sums[0] / weightSum;
      result[center + 1] = sums[1] / weightSum;
      result[center + 2] = sums[2] / weightSum;
      result[center + 3] = 255;
    }
  }
  return result;
}

function sharpen(rgb: Uint8ClampedArray, width: number, height: number, amount: number): Uint8ClampedArray {
  const result = new Uint8ClampedArray(rgb);
  for (let y = 1; y < height - 1; y++) {
    for (let x = 1; x < width - 1; x++) {
      const p = (y * width + x) * 4;
      for (let c = 0; c < 3; c++) {
        const blur = (
          rgb[p - width * 4 + c] + rgb[p + width * 4 + c] +
          rgb[p - 4 + c] + rgb[p + 4 + c] + 4 * rgb[p + c]
        ) / 8;
        const detail = rgb[p + c] - blur;
        result[p + c] = Math.abs(detail) < 3 ? rgb[p + c] : clamp(rgb[p + c] + clamp(detail * amount, -7, 7), 0, 255);
      }
    }
  }
  return result;
}

function smoothTemporal(output: Uint8ClampedArray, previous: Uint8ClampedArray | null): Uint8ClampedArray {
  if (previous && previous.length === output.length) {
    for (let i = 0; i < output.length; i += 4) {
      const delta = Math.abs(output[i] - previous[i]) + Math.abs(output[i + 1] - previous[i + 1]) +
        Math.abs(output[i + 2] - previous[i + 2]);
      if (delta < 27) {
        output[i] = output[i] * 0.88 + previous[i] * 0.12;
        output[i + 1] = output[i + 1] * 0.88 + previous[i + 1] * 0.12;
        output[i + 2] = output[i + 2] * 0.88 + previous[i + 2] * 0.12;
      }
    }
  }
  return output;
}

export function refineAiFrame(
  source: Uint8ClampedArray,
  inference: Uint8ClampedArray,
  width: number,
  height: number,
  mode: CameraMode,
  intensity: number,
  clahe: ClaheProcessor,
  previous: Uint8ClampedArray | null,
): Uint8ClampedArray {
  const strength = clamp(intensity / 100, 0, 1);
  if (strength === 0) return new Uint8ClampedArray(source);
  const modeMix = mode === "natural" ? 0.4 : mode === "light" ? 0.68 : mode === "dense" ? 1 : mode === "night" ? 0.84 : mode === "glare" ? 0.78 : 0.9;
  const mix = strength * modeMix;
  if (mode === "auto" || mode === "dense" || mode === "light" || mode === "natural") {
    // Preserve source edges and chroma. Use a common luminance correction
    // plus a bounded fraction of the model's channel-specific residual.
    for (let i=0; i<source.length; i+=4) {
      const dr=inference[i]-source[i], dg=inference[i+1]-source[i+1], db=inference[i+2]-source[i+2];
      const delta=(dr+2*dg+db)*0.25;
      const luma=(source[i]+2*source[i+1]+source[i+2])*0.25;
      const gain=Math.min(1,mix*1.12)*clamp(luma/55,0.25,1);
      // Keep neutral surfaces neutral, even if per-channel model
      // corrections disagree. Saturated pixels retain bounded chroma.
      const chroma=Math.max(source[i],source[i+1],source[i+2])-Math.min(source[i],source[i+1],source[i+2]);
      const colour=Math.min(0.78,chroma/54);
      const change=Math.max(-luma*0.72,delta);
      inference[i]=source[i]+gain*(change+clamp((dr-delta)*colour,-20,20));
      inference[i+1]=source[i+1]+gain*(change+clamp((dg-delta)*colour,-20,20));
      inference[i+2]=source[i+2]+gain*(change+clamp((db-delta)*colour,-20,20));
    }
    return inference;
  }
  const output = new Uint8ClampedArray(inference.length);
  for (let i = 0; i < output.length; i += 4) {
    output[i] = source[i] * (1 - mix) + inference[i] * mix;
    output[i + 1] = source[i + 1] * (1 - mix) + inference[i + 1] * mix;
    output[i + 2] = source[i + 2] * (1 - mix) + inference[i + 2] * mix;
    output[i + 3] = 255;
  }
  let result = reduceNoise(output, width, height);
  if (mode === "night") result = clahe(result, width, height, 0.48 * strength);
  applyToneAndWhiteBalance(result, mode, strength);
  result = sharpen(result, width, height, 0.32 * strength);
  return smoothTemporal(result, previous);
}

export function enhanceClassically(
  source: Uint8ClampedArray,
  width: number,
  height: number,
  mode: CameraMode,
  intensity: number,
  clahe: ClaheProcessor,
  previous: Uint8ClampedArray | null,
): Uint8ClampedArray {
  if (mode === "original") return new Uint8ClampedArray(source);
  const strength = clamp(intensity / 100, 0, 1);
  if (strength === 0) return new Uint8ClampedArray(source);
  if (mode === "lowlight") {
    const out = reduceNoise(source, width, height);
    applyToneAndWhiteBalance(out, "night", strength);
    return smoothTemporal(out, previous);
  }
  if (mode === "natural") {
    const out = dehaze(source, width, height, "light", strength * 0.55);
    applyToneAndWhiteBalance(out, mode, strength * 0.45);
    return out;
  }
  let output = mode === "lane"
    ? new Uint8ClampedArray(source)
    : dehaze(source, width, height, mode, strength);
  if (mode === "night" || mode === "lane") output = reduceNoise(output, width, height);
  const claheStrength = mode === "lane" ? 0.95 * strength : mode === "night" ? 0.48 * strength : 0;
  if (claheStrength > 0) output = clahe(output, width, height, claheStrength);
  applyToneAndWhiteBalance(output, mode, strength);
  output = sharpen(output, width, height, (mode === "lane" ? 0.6 : 0.34) * strength);
  return smoothTemporal(output, previous);
}

export function sceneStats(data: Uint8ClampedArray) {
  let sum = 0, squares = 0, floor = 0, n = 0, clipped=0, texture=0;
  for (let i = 0; i < data.length; i += 28) {
    const y = (data[i] + 2*data[i+1] + data[i+2])/4;
    if(y<6 || y>249) clipped++;
    if(i>=4) texture+=Math.abs(y-(data[i-4]+2*data[i-3]+data[i-2])/4);
    sum += y;
    squares += y*y;
    floor += Math.min(data[i], data[i+1], data[i+2]);
    n++;
  }
  const contrast = Math.sqrt(Math.max(0, squares/n - (sum/n)**2));
  const limited = clipped/n>0.85 || contrast < 8 || sum/n < 10 || sum/n > 246;
  const low = limited || (texture/n<0.6 && contrast<20);
  return { low, mean:sum/n, contrast, factor: limited ? 0.12 : clamp((floor/n + 28 - contrast - Math.min(12,texture/n))/145, 0.18, 1) };
}

function transmissionGrid(rgb:Uint8ClampedArray,width:number,height:number,mode:CameraMode) {
  const dark = darkChannel(rgb, width, height, Math.max(2, Math.round(Math.min(width, height) / 45)));
  const atmosphere = estimateAtmosphere(dark, rgb);
  const omega = mode === "dense" ? 0.96 : mode === "light" ? 0.72 : 0.86;
  const normalized = new Uint8ClampedArray(rgb.length);
  const guide = new Float32Array(dark.length);
  const normalizedDark = new Float32Array(dark.length);
  for (let i = 0, p = 0; i < dark.length; i++, p += 4) {
    normalized[p] = clamp((rgb[p] * 255) / atmosphere[0], 0, 255);
    normalized[p + 1] = clamp((rgb[p + 1] * 255) / atmosphere[1], 0, 255);
    normalized[p + 2] = clamp((rgb[p + 2] * 255) / atmosphere[2], 0, 255);
    normalized[p + 3] = 255;
    guide[i] = (rgb[p] * 0.299 + rgb[p + 1] * 0.587 + rgb[p + 2] * 0.114) / 255;
  }
  const normalizedDarkChannel = darkChannel(normalized, width, height, Math.max(2, Math.round(Math.min(width, height) / 45)));
  for (let i = 0; i < dark.length; i++) normalizedDark[i] = 1 - omega * normalizedDarkChannel[i] / 255;
  const transmission = guidedTransmission(guide, normalizedDark, width, height);
  return {transmission,atmosphere};
}

// The daytime model can create colour bands around lamps. In low light,
// keep only a small smooth luminance residual and use the source for colour.
export function lowLightCorrection(source:Uint8ClampedArray, inference:Uint8ClampedArray,
  intensity:number, night:boolean) {
  const strength=clamp(intensity/100,0,1);
  for(let i=0;i<source.length;i+=4){
    const y=(source[i]+2*source[i+1]+source[i+2])/4;
    const estimated=(inference[i]+2*inference[i+1]+inference[i+2])/4;
    const t=y/255;
    const mid=4*t*(1-t);
    const residual=8*(estimated-y)/(32+Math.abs(estimated-y));
    const lift=night ? 42*mid*(1-t) : 0;
    const change=strength*(lift+mid*residual-(night?23:41)*t*t*t);
    for(let c=0;c<3;c++)inference[i+c]=source[i+c]+change;
  }
  return inference;
}
