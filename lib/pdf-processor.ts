import * as pdfjsLib from 'pdfjs-dist/legacy/build/pdf.mjs'
import * as pdfjsWorker from 'pdfjs-dist/legacy/build/pdf.worker.mjs'
import { createCanvas } from '@napi-rs/canvas'

// Set up Node.js environment for pdfjs-dist
if (typeof window === 'undefined') {
  ;(globalThis as { pdfjsWorker?: unknown }).pdfjsWorker = pdfjsWorker
}

export interface PDFPage {
  pageNumber: number
  imageBase64: string
  width: number
  height: number
}

export async function extractPDFPages(pdfBuffer: Buffer): Promise<PDFPage[]> {
  try {
    const loadingTask = pdfjsLib.getDocument({
      data: new Uint8Array(pdfBuffer),
      useWorkerFetch: false,
      isEvalSupported: false,
      useSystemFonts: true,
    })

    const pdf = await loadingTask.promise
    const pages: PDFPage[] = []

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum)
      const viewport = page.getViewport({ scale: 2.0 })

      // Create canvas
      const canvas = createCanvas(viewport.width, viewport.height)
      const context = canvas.getContext('2d')

      // Note: Using 'as any' here because the node-canvas CanvasRenderingContext2D type
      // is not fully compatible with the browser CanvasRenderingContext2D type expected by pdfjs,
      // but they are functionally compatible for rendering purposes.
      const renderContext = {
        canvasContext: context as any,
        viewport: viewport,
      }

      await page.render(renderContext).promise

      // Convert to base64
      const imageData = canvas.toBuffer('image/png')
      const imageBase64 = imageData.toString('base64')

      pages.push({
        pageNumber: pageNum,
        imageBase64,
        width: viewport.width,
        height: viewport.height,
      })
    }

    return pages
  } catch (error) {
    console.error('Error extracting PDF pages:', error)
    throw new Error('Failed to extract PDF pages')
  }
}
