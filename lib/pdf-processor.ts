import * as pdfjsLib from 'pdfjs-dist'
import { createCanvas } from 'canvas'

// Set the worker source
if (typeof window === 'undefined') {
  // Node.js environment
  const pdfjsWorker = require('pdfjs-dist/build/pdf.worker.js')
  pdfjsLib.GlobalWorkerOptions.workerSrc = pdfjsWorker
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
    })

    const pdf = await loadingTask.promise
    const pages: PDFPage[] = []

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum)
      const viewport = page.getViewport({ scale: 2.0 })

      // Create canvas
      const canvas = createCanvas(viewport.width, viewport.height)
      const context = canvas.getContext('2d')

      const renderContext = {
        canvasContext: context,
        viewport: viewport,
      }

      await page.render(renderContext).promise

      // Convert to base64
      const imageBase64 = canvas.toDataURL('image/png').split(',')[1]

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
