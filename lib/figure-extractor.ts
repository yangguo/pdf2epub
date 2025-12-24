import sharp from 'sharp'
import type { OCRFigure } from './ocr'
import type { EPUBImage } from './epub-generator'

interface FigureExtractorInput {
  pageImageBase64: string
  pageWidth: number
  pageHeight: number
  figures: OCRFigure[]
  pageNumber: number
}

interface CropRect {
  left: number
  top: number
  width: number
  height: number
}

const MIN_CROP_SIZE = 8

export async function extractFigureImages({
  pageImageBase64,
  pageWidth,
  pageHeight,
  figures,
  pageNumber,
}: FigureExtractorInput): Promise<EPUBImage[]> {
  if (!figures.length) {
    return []
  }

  const imageBuffer = Buffer.from(pageImageBase64, 'base64')
  const baseImage = sharp(imageBuffer)

  let width = pageWidth
  let height = pageHeight

  if (!width || !height) {
    const metadata = await baseImage.metadata()
    width = metadata.width || 0
    height = metadata.height || 0
  }

  if (!width || !height) {
    return []
  }

  const results: EPUBImage[] = []

  for (let index = 0; index < figures.length; index += 1) {
    const figure = figures[index]
    const crop = getCropRect(figure.bbox, width, height)
    if (!crop) {
      continue
    }

    if (crop.width < MIN_CROP_SIZE || crop.height < MIN_CROP_SIZE) {
      continue
    }

    const croppedBuffer = await baseImage
      .clone()
      .extract(crop)
      .png()
      .toBuffer()

    const croppedMetadata = await sharp(croppedBuffer).metadata()
    const fileName = `page${pageNumber}-figure${index + 1}.png`

    results.push({
      id: `img-page${pageNumber}-figure${index + 1}`,
      fileName,
      base64: croppedBuffer.toString('base64'),
      width: croppedMetadata.width || crop.width,
      height: croppedMetadata.height || crop.height,
      alt: figure.description || `Figure ${index + 1}`,
    })
  }

  return results
}

function getCropRect(
  bbox: OCRFigure['bbox'],
  pageWidth: number,
  pageHeight: number
): CropRect | null {
  const x = normalizeCoordinate(bbox.x, pageWidth)
  const y = normalizeCoordinate(bbox.y, pageHeight)
  const width = normalizeCoordinate(bbox.width, pageWidth)
  const height = normalizeCoordinate(bbox.height, pageHeight)

  if (x === null || y === null || width === null || height === null) {
    return null
  }

  if (width <= 0 || height <= 0) {
    return null
  }

  const left = Math.round(clamp01(x) * pageWidth)
  const top = Math.round(clamp01(y) * pageHeight)
  const right = Math.round(clamp01(x + width) * pageWidth)
  const bottom = Math.round(clamp01(y + height) * pageHeight)

  const cropWidth = Math.max(1, right - left)
  const cropHeight = Math.max(1, bottom - top)

  if (cropWidth <= 1 || cropHeight <= 1) {
    return null
  }

  return {
    left,
    top,
    width: cropWidth,
    height: cropHeight,
  }
}

function normalizeCoordinate(value: number, dimension: number): number | null {
  if (!Number.isFinite(value)) {
    return null
  }

  if (value >= 0 && value <= 1) {
    return value
  }

  if (value > 1 && value <= 100) {
    return value / 100
  }

  if (dimension > 0 && value > 1 && value <= dimension) {
    return value / dimension
  }

  return null
}

function clamp01(value: number): number {
  if (value < 0) {
    return 0
  }
  if (value > 1) {
    return 1
  }
  return value
}
