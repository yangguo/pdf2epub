import JSZip from 'jszip'
import { OCRResult } from './ocr'

export interface EPUBMetadata {
  title: string
  author: string
  language: string
}

interface Chapter {
  title: string
  content: string
  chapterNumber: number
}

export class EPUBGenerator {
  private zip: JSZip
  private metadata: EPUBMetadata
  private content: Chapter[]

  constructor(metadata: EPUBMetadata) {
    this.zip = new JSZip()
    this.metadata = metadata
    this.content = []
  }

  addChapter(title: string, content: string, chapterNumber: number) {
    this.content.push({
      title,
      content,
      chapterNumber,
    })
  }

  async generate(): Promise<Buffer> {
    // Add mimetype file (must be first and uncompressed)
    this.zip.file('mimetype', 'application/epub+zip', { compression: 'STORE' })

    // Add META-INF/container.xml
    const containerXml = `<?xml version="1.0" encoding="UTF-8"?>
<container version="1.0" xmlns="urn:oasis:names:tc:opendocument:xmlns:container">
  <rootfiles>
    <rootfile full-path="OEBPS/content.opf" media-type="application/oebps-package+xml"/>
  </rootfiles>
</container>`
    
    this.zip.folder('META-INF')!.file('container.xml', containerXml)

    // Create OEBPS folder
    const oebps = this.zip.folder('OEBPS')!

    // Add content.opf
    const contentOpf = this.generateContentOpf()
    oebps.file('content.opf', contentOpf)

    // Add toc.ncx
    const tocNcx = this.generateTocNcx()
    oebps.file('toc.ncx', tocNcx)

    // Add chapters
    this.content.forEach((chapter: any) => {
      const chapterHtml = this.generateChapterHtml(chapter.title, chapter.content)
      oebps.file(`chapter${chapter.chapterNumber}.xhtml`, chapterHtml)
    })

    // Generate EPUB
    const buffer = await this.zip.generateAsync({
      type: 'nodebuffer',
      mimeType: 'application/epub+zip',
      compression: 'DEFLATE',
      compressionOptions: { level: 9 }
    })

    return buffer
  }

  private generateContentOpf(): string {
    const manifest = this.content.map((c: Chapter) => 
      `    <item id="chapter${c.chapterNumber}" href="chapter${c.chapterNumber}.xhtml" media-type="application/xhtml+xml"/>`
    ).join('\n')

    const spine = this.content.map((c: Chapter) => 
      `    <itemref idref="chapter${c.chapterNumber}"/>`
    ).join('\n')

    return `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>${this.escapeXml(this.metadata.title)}</dc:title>
    <dc:creator>${this.escapeXml(this.metadata.author)}</dc:creator>
    <dc:language>${this.metadata.language}</dc:language>
    <dc:identifier id="bookid">urn:uuid:${this.generateUUID()}</dc:identifier>
    <meta property="dcterms:modified">${new Date().toISOString().split('.')[0]}Z</meta>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
${manifest}
  </manifest>
  <spine toc="ncx">
${spine}
  </spine>
</package>`
  }

  private generateTocNcx(): string {
    const navPoints = this.content.map((c: Chapter, index) => `
    <navPoint id="navPoint-${index + 1}" playOrder="${index + 1}">
      <navLabel>
        <text>${this.escapeXml(c.title)}</text>
      </navLabel>
      <content src="chapter${c.chapterNumber}.xhtml"/>
    </navPoint>`).join('')

    return `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:${this.generateUUID()}"/>
    <meta name="dtb:depth" content="1"/>
    <meta name="dtb:totalPageCount" content="0"/>
    <meta name="dtb:maxPageNumber" content="0"/>
  </head>
  <docTitle>
    <text>${this.escapeXml(this.metadata.title)}</text>
  </docTitle>
  <navMap>${navPoints}
  </navMap>
</ncx>`
  }

  private generateChapterHtml(title: string, content: string): string {
    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head>
  <title>${this.escapeXml(title)}</title>
  <style>
    body {
      font-family: Georgia, serif;
      line-height: 1.6;
      margin: 1em;
    }
    h1 {
      font-size: 1.8em;
      margin-bottom: 0.5em;
    }
    p {
      text-indent: 1.5em;
      margin: 0.5em 0;
    }
    p:first-of-type {
      text-indent: 0;
    }
  </style>
</head>
<body>
  <h1>${this.escapeXml(title)}</h1>
  ${this.formatContent(content)}
</body>
</html>`
  }

  private formatContent(text: string): string {
    // Split into paragraphs and wrap in <p> tags
    const paragraphs = text
      .split(/\n\n+/)
      .filter(p => p.trim())
      .map(p => `  <p>${this.escapeXml(p.trim())}</p>`)
      .join('\n')
    
    return paragraphs
  }

  private escapeXml(str: string): string {
    return str
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')
  }

  private generateUUID(): string {
    return 'xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx'.replace(/[xy]/g, (c) => {
      const r = (Math.random() * 16) | 0
      const v = c === 'x' ? r : (r & 0x3) | 0x8
      return v.toString(16)
    })
  }
}

export async function generateEPUB(
  ocrResults: OCRResult[],
  metadata: EPUBMetadata
): Promise<Buffer> {
  const generator = new EPUBGenerator(metadata)

  // Group pages into chapters (every 10 pages or customize based on content)
  const pagesPerChapter = 10
  for (let i = 0; i < ocrResults.length; i += pagesPerChapter) {
    const chapterPages = ocrResults.slice(i, i + pagesPerChapter)
    const chapterNumber = Math.floor(i / pagesPerChapter) + 1
    const chapterTitle = `Chapter ${chapterNumber}`
    const chapterContent = chapterPages.map(page => page.text).join('\n\n')

    generator.addChapter(chapterTitle, chapterContent, chapterNumber)
  }

  return await generator.generate()
}
