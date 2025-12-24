import JSZip from 'jszip'
import { marked } from 'marked'

export interface EPUBMetadata {
  title: string
  author: string
  language: string
}

export interface EPUBImage {
  id: string
  fileName: string
  base64: string
  width?: number
  height?: number
  alt?: string
}

export interface EPUBPage {
  pageNumber: number
  text: string
  images?: EPUBImage[]
}

interface PageEntry extends EPUBPage {
  title: string
  id: string
  href: string
}

export class EPUBGenerator {
  private zip: JSZip
  private metadata: EPUBMetadata
  private pages: PageEntry[]
  private bookId: string

  constructor(metadata: EPUBMetadata) {
    this.zip = new JSZip()
    this.metadata = metadata
    this.pages = []
    this.bookId = this.generateUUID()
  }

  addPage(page: EPUBPage) {
    const hasText = page.text.trim().length > 0
    const hasImages = (page.images || []).length > 0
    const baseTitle = `Page ${page.pageNumber}`
    const baseId = `page${page.pageNumber}`

    if (hasImages) {
      this.pages.push({
        ...page,
        text: '',
        title: `${baseTitle} (Images)`,
        id: `${baseId}-images`,
        href: `page${page.pageNumber}-images.xhtml`,
      })
    }

    if (hasText || !hasImages) {
      const suffix = hasImages ? '-text' : ''

      this.pages.push({
        ...page,
        images: [],
        title: hasImages ? `${baseTitle} (Text)` : baseTitle,
        id: `${baseId}${suffix}`,
        href: `page${page.pageNumber}${suffix}.xhtml`,
      })
    }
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
    const imagesFolder = this.ensureImagesFolder(oebps)

    // Add images
    this.pages.forEach((page) => {
      if (!imagesFolder || !page.images?.length) {
        return
      }

      page.images.forEach((image) => {
        const imageBuffer = Buffer.from(image.base64, 'base64')
        imagesFolder.file(image.fileName, imageBuffer)
      })
    })

    // Add content.opf
    const contentOpf = this.generateContentOpf()
    oebps.file('content.opf', contentOpf)

    // Add toc.ncx
    const tocNcx = this.generateTocNcx()
    oebps.file('toc.ncx', tocNcx)

    // Add nav.xhtml for EPUB3 readers
    const navDoc = this.generateNavDocument()
    oebps.file('nav.xhtml', navDoc)

    // Add pages
    this.pages.forEach((page) => {
      const pageHtml = this.generatePageHtml(page)
      oebps.file(page.href, pageHtml)
    })

    // Generate EPUB
    const buffer = await this.zip.generateAsync({
      type: 'nodebuffer',
      mimeType: 'application/epub+zip',
      compression: 'DEFLATE',
      compressionOptions: { level: 9 },
    })

    return buffer
  }

  private ensureImagesFolder(oebps: JSZip): JSZip | null {
    const hasImages = this.pages.some((page) => (page.images || []).length > 0)
    if (!hasImages) {
      return null
    }

    return oebps.folder('images')!
  }

  private generateContentOpf(): string {
    const pageItems = this.pages
      .map(
        (page) =>
          `    <item id="${page.id}" href="${page.href}" media-type="application/xhtml+xml"/>`
      )
      .join('\n')

    const navItem = `    <item id="nav" href="nav.xhtml" media-type="application/xhtml+xml" properties="nav"/>`

    const imageItems = this.pages
      .flatMap((page) => page.images || [])
      .map(
        (image) =>
          `    <item id="${image.id}" href="images/${image.fileName}" media-type="image/png"/>`
      )
      .join('\n')

    const manifestItems = [navItem, pageItems, imageItems].filter(Boolean).join('\n')

    const spineItems = this.pages
      .map((page) => `    <itemref idref="${page.id}"/>`)
      .join('\n')

    return `<?xml version="1.0" encoding="UTF-8"?>
<package xmlns="http://www.idpf.org/2007/opf" version="3.0" unique-identifier="bookid">
  <metadata xmlns:dc="http://purl.org/dc/elements/1.1/">
    <dc:title>${this.escapeXml(this.metadata.title)}</dc:title>
    <dc:creator>${this.escapeXml(this.metadata.author)}</dc:creator>
    <dc:language>${this.metadata.language}</dc:language>
    <dc:identifier id="bookid">urn:uuid:${this.bookId}</dc:identifier>
    <meta property="dcterms:modified">${new Date().toISOString().split('.')[0]}Z</meta>
  </metadata>
  <manifest>
    <item id="ncx" href="toc.ncx" media-type="application/x-dtbncx+xml"/>
${manifestItems}
  </manifest>
  <spine toc="ncx">
${spineItems}
  </spine>
</package>`
  }

  private generateTocNcx(): string {
    const navPoints = this.pages
      .map(
        (page, index) => `
    <navPoint id="navPoint-${index + 1}" playOrder="${index + 1}">
      <navLabel>
        <text>${this.escapeXml(page.title)}</text>
      </navLabel>
      <content src="${page.href}"/>
    </navPoint>`
      )
      .join('')

    return `<?xml version="1.0" encoding="UTF-8"?>
<ncx xmlns="http://www.daisy.org/z3986/2005/ncx/" version="2005-1">
  <head>
    <meta name="dtb:uid" content="urn:uuid:${this.bookId}"/>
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

  private generateNavDocument(): string {
    const navItems = this.pages
      .map(
        (page) =>
          `      <li><a href="${page.href}">${this.escapeXml(page.title)}</a></li>`
      )
      .join('\n')

    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head>
  <meta charset="UTF-8" />
  <title>${this.escapeXml(this.metadata.title)}</title>
</head>
<body>
  <nav epub:type="toc">
    <h1>${this.escapeXml(this.metadata.title)}</h1>
    <ol>
${navItems}
    </ol>
  </nav>
</body>
</html>`
  }

  private generatePageHtml(page: PageEntry): string {
    const textMarkup = this.formatContent(page.text)
    const images = page.images || []
    const imageMarkup = images.length
      ? `${images
          .map((image) => {
            const altText = image.alt || page.title
            const sizeAttrs = this.getImageSizeAttributes(image)
            return `<div class="page-image"><img src="images/${image.fileName}" alt="${this.escapeXml(altText)}"${sizeAttrs} /></div>`
          })
          .join('\n')}\n`
      : ''

    return `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE html>
<html xmlns="http://www.w3.org/1999/xhtml" xmlns:epub="http://www.idpf.org/2007/ops">
<head>
  <meta charset="UTF-8" />
  <title>${this.escapeXml(page.title)}</title>
  <style>
    body {
      font-family: Georgia, serif;
      line-height: 1.6;
      margin: 1em;
    }
    .page-image {
      margin-bottom: 1.5em;
    }
    .page-image img {
      display: block;
      max-width: 100%;
      height: auto;
    }
    h1, h2, h3, h4, h5, h6 {
      margin-top: 1em;
      margin-bottom: 0.5em;
    }
    h1 { font-size: 1.5em; }
    h2 { font-size: 1.3em; }
    h3 { font-size: 1.1em; }
    p {
      margin: 0.5em 0;
      text-indent: 0;
    }
    ul, ol {
      margin: 0.5em 0;
      padding-left: 2em;
    }
    li {
      margin: 0.25em 0;
    }
    table {
      border-collapse: collapse;
      margin: 1em 0;
      width: 100%;
    }
    th, td {
      border: 1px solid #ccc;
      padding: 0.5em;
      text-align: left;
    }
    th {
      background-color: #f5f5f5;
    }
    blockquote {
      margin: 1em 0;
      padding-left: 1em;
      border-left: 3px solid #ccc;
      color: #666;
    }
    code {
      font-family: monospace;
      background-color: #f5f5f5;
      padding: 0.1em 0.3em;
    }
    pre {
      background-color: #f5f5f5;
      padding: 1em;
      overflow-x: auto;
    }
    img {
      max-width: 100%;
      height: auto;
    }
  </style>
</head>
<body>
${imageMarkup}${textMarkup}
</body>
</html>`
  }

  private getImageSizeAttributes(image: EPUBImage): string {
    const width = typeof image.width === 'number' ? Math.round(image.width) : null
    const height = typeof image.height === 'number' ? Math.round(image.height) : null

    if (!width || !height) {
      return ''
    }

    return ` width="${width}" height="${height}"`
  }

  private formatContent(text: string): string {
    if (!text.trim()) {
      return ''
    }

    // Convert markdown to HTML using marked
    const html = marked.parse(text, { async: false }) as string

    // The output from marked is already HTML, just return it
    return html
  }

  private escapeXml(str: string): string {
    return this.stripInvalidXmlChars(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&apos;')
  }

  private stripInvalidXmlChars(str: string): string {
    return str.replace(
      /[^\x09\x0A\x0D\x20-\uD7FF\uE000-\uFFFD]/g,
      ''
    )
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
  pages: EPUBPage[],
  metadata: EPUBMetadata
): Promise<Buffer> {
  const generator = new EPUBGenerator(metadata)
  const sortedPages = [...pages].sort((a, b) => a.pageNumber - b.pageNumber)

  sortedPages.forEach((page) => generator.addPage(page))

  return await generator.generate()
}
