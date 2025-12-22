import { exec } from 'child_process'
import { promisify } from 'util'
import * as fs from 'fs/promises'
import * as path from 'path'
import * as os from 'os'
import sharp from 'sharp'

const execAsync = promisify(exec)

export interface PDFPage {
  pageNumber: number
  imageBase64: string
  width: number
  height: number
}

export async function extractPDFPages(pdfBuffer: Buffer): Promise<PDFPage[]> {
  const tempDir = await fs.mkdtemp(path.join(os.tmpdir(), 'pdf2epub-'))

  try {
    const pdfPath = path.join(tempDir, 'input.pdf')
    const outputPrefix = path.join(tempDir, 'page')

    await fs.writeFile(pdfPath, pdfBuffer)

    // Use pdftoppm to convert PDF pages to PNG images (200 DPI for good quality)
    await execAsync(`pdftoppm -png -r 200 "${pdfPath}" "${outputPrefix}"`)

    // Read all generated images
    const files = await fs.readdir(tempDir)
    const imageFiles = files
      .filter(f => f.startsWith('page-') && f.endsWith('.png'))
      .sort((a, b) => {
        const numA = parseInt(a.match(/page-(\d+)\.png/)?.[1] || '0')
        const numB = parseInt(b.match(/page-(\d+)\.png/)?.[1] || '0')
        return numA - numB
      })

    const pages: PDFPage[] = []

    for (let i = 0; i < imageFiles.length; i++) {
      const imagePath = path.join(tempDir, imageFiles[i])
      const imageBuffer = await fs.readFile(imagePath)
      const metadata = await sharp(imageBuffer).metadata()

      pages.push({
        pageNumber: i + 1,
        imageBase64: imageBuffer.toString('base64'),
        width: metadata.width || 0,
        height: metadata.height || 0,
      })
    }

    return pages
  } catch (error) {
    console.error('Error extracting PDF pages:', error)
    throw new Error('Failed to extract PDF pages')
  } finally {
    // Cleanup temp directory
    await fs.rm(tempDir, { recursive: true, force: true }).catch(() => {})
  }
}
