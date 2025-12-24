import sharp from 'sharp'

export interface PDFPage {
  pageNumber: number
  imageBase64: string
  width: number
  height: number
}

/**
 * Extracts pages from a PDF buffer and converts them to images.
 * Uses pdfjs-dist and canvas to avoid dependency on external tools like pdftoppm.
 */
export async function extractPDFPages(pdfBuffer: Buffer): Promise<PDFPage[]> {
  try {
    // Dynamically import pdfjs-dist and canvas to avoid issues with Next.js bundling
    // and to ensure they are only loaded when needed on the server side.
    const pdfjs = await import('pdfjs-dist/build/pdf.mjs')
    
    // In Node.js environment, we need to provide the worker manually
    // For pdfjs-dist 4.x, we use the mjs worker
    // We import it to ensure it's included in the build, but we might fallback to fake worker
    // if we don't set workerSrc correctly. For stability, we'll let it use the fake worker
    // or try to use the imported module if supported, but usually it needs a path.
    await import('pdfjs-dist/build/pdf.worker.mjs')
    // pdfjs.GlobalWorkerOptions.workerSrc = 'pdfjs-dist/build/pdf.worker.mjs'

    const data = new Uint8Array(pdfBuffer)
    const loadingTask = pdfjs.getDocument({
      data,
      useSystemFonts: true,
      disableFontFace: false,
      isEvalSupported: false,
      standardFontDataUrl: 'node_modules/pdfjs-dist/standard_fonts/',
    })
    
    const pdfDocument = await loadingTask.promise
    const numPages = pdfDocument.numPages
    const pages: PDFPage[] = []

    // Import @napi-rs/canvas dynamically for better portability on Windows
    const { createCanvas, ImageData } = await import('@napi-rs/canvas')

    // Polyfill ImageData globally for pdfjs-dist
    if (typeof global.ImageData === 'undefined') {
      // eslint-disable-next-line @typescript-eslint/no-explicit-any
      (global as any).ImageData = ImageData
    }

    for (let i = 1; i <= numPages; i++) {
      const page = await pdfDocument.getPage(i)
      const viewport = page.getViewport({ scale: 2.0 }) // 2.0 scale for good quality (144 DPI)

      const canvas = createCanvas(viewport.width, viewport.height)
      const context = canvas.getContext('2d')

      await page.render({
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        canvasContext: context as any,
        viewport,
      }).promise

      const imageBuffer = await canvas.encode('png')
      const metadata = await sharp(imageBuffer).metadata()

      pages.push({
        pageNumber: i,
        imageBase64: imageBuffer.toString('base64'),
        width: metadata.width || 0,
        height: metadata.height || 0,
      })
      
      // Free up memory
      page.cleanup()
    }

    return pages
  } catch (error) {
    console.error('Error extracting PDF pages:', error)
    if (error instanceof Error) {
      throw new Error(`Failed to extract PDF pages: ${error.message}`)
    }
    throw new Error('Failed to extract PDF pages')
  }
}
