import { NextRequest, NextResponse } from 'next/server'
import { extractPDFPages } from '@/lib/pdf-processor'
import { OCRService } from '@/lib/ocr'
import { generateEPUB, type EPUBPage } from '@/lib/epub-generator'
import { extractFigureImages } from '@/lib/figure-extractor'

// Increase the max duration for Vercel serverless functions
export const maxDuration = 300 // 5 minutes
export const dynamic = 'force-dynamic'

export async function POST(request: NextRequest) {
  try {
    const formData = await request.formData()
    const file = formData.get('file') as File
    const ocrModel = formData.get('ocrModel') as string || 'openai'

    if (!file) {
      return NextResponse.json(
        { error: 'No file provided' },
        { status: 400 }
      )
    }

    if (!file.name.toLowerCase().endsWith('.pdf')) {
      return NextResponse.json(
        { error: 'File must be a PDF' },
        { status: 400 }
      )
    }

    // Convert file to buffer
    const bytes = await file.arrayBuffer()
    const buffer = Buffer.from(bytes)

    console.log(`Processing PDF: ${file.name} (${buffer.length} bytes)`)

    // Extract pages from PDF as images
    console.log('Extracting pages from PDF...')
    const pages = await extractPDFPages(buffer)
    console.log(`Extracted ${pages.length} pages`)

    // Initialize OCR service
    const ocrService = new OCRService(ocrModel)

    // Extract text from pages using OCR
    console.log(`Starting OCR with model: ${ocrModel}`)
    const pageImages = pages.map(page => ({
      base64: page.imageBase64,
      pageNumber: page.pageNumber,
    }))

    const ocrResults = await ocrService.extractTextBatch(pageImages)
    console.log('OCR extraction completed')

    const ocrByPage = new Map(
      ocrResults.map((result) => [result.pageNumber, result])
    )

    const epubPages: EPUBPage[] = []

    for (const page of pages) {
      const ocrResult = ocrByPage.get(page.pageNumber)
      const figures = ocrResult?.figures || []
      const figureImages = figures.length
        ? await extractFigureImages({
            pageImageBase64: page.imageBase64,
            pageWidth: page.width,
            pageHeight: page.height,
            figures,
            pageNumber: page.pageNumber,
          })
        : []

      epubPages.push({
        pageNumber: page.pageNumber,
        text: ocrResult?.text || '',
        images: figureImages,
      })
    }

    // Generate EPUB
    console.log('Generating EPUB...')
    const epubBuffer = await generateEPUB(epubPages, {
      title: file.name.replace('.pdf', ''),
      author: 'Unknown Author',
      language: 'en',
    })

    console.log('EPUB generation completed')

    // Return the EPUB file
    return new NextResponse(new Uint8Array(epubBuffer), {
      headers: {
        'Content-Type': 'application/epub+zip',
        'Content-Disposition': `attachment; filename="${file.name.replace('.pdf', '.epub')}"`,
      },
    })
  } catch (error) {
    console.error('Conversion error:', error)
    return NextResponse.json(
      { error: error instanceof Error ? error.message : 'Conversion failed' },
      { status: 500 }
    )
  }
}
