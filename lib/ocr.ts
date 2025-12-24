import OpenAI from 'openai'

export interface OCRResult {
  text: string
  pageNumber: number
  figures: OCRFigure[]
}

export interface OCRBoundingBox {
  x: number
  y: number
  width: number
  height: number
}

export interface OCRFigure {
  description: string
  bbox: OCRBoundingBox
}

export class OCRService {
  private ocrModel: string
  private openaiClient?: OpenAI
  private deepseekClient?: OpenAI
  private concurrency: number
  private maxRetries: number
  private baseRetryDelayMs: number

  constructor(ocrModel: string = 'openai') {
    this.ocrModel = process.env.OCR_MODEL || ocrModel
    this.concurrency = Number(process.env.OCR_CONCURRENCY || 3)
    this.maxRetries = Number(process.env.OCR_RETRY_COUNT || 4)
    this.baseRetryDelayMs = Number(process.env.OCR_RETRY_BASE_DELAY_MS || 1000)

    if (this.ocrModel === 'openai') {
      this.openaiClient = new OpenAI({
        apiKey: process.env.OPENAI_API_KEY,
        baseURL: process.env.OPENAI_BASE_URL || 'https://api.openai.com/v1',
      })
    } else if (this.ocrModel === 'deepseek') {
      this.deepseekClient = new OpenAI({
        apiKey: process.env.DEEPSEEK_API_KEY,
        baseURL: process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com/v1',
      })
    }
  }

  async extractTextFromImage(imageBase64: string, pageNumber: number): Promise<OCRResult> {
    const client = this.ocrModel === 'openai' ? this.openaiClient : this.deepseekClient

    if (!client) {
      console.error(`OCR client not configured for model: ${this.ocrModel}`)
      return {
        text: '',
        pageNumber,
        figures: [],
      }
    }

    const model = this.ocrModel === 'openai'
      ? (process.env.OPENAI_MODEL || 'gpt-4o')
      : 'deepseek-chat'

    for (let attempt = 1; attempt <= this.maxRetries; attempt += 1) {
      try {
        const response = await client.chat.completions.create({
          model: model,
          messages: [
            {
              role: 'user',
              content: [
                {
                  type: 'text',
                  text: `Convert this PDF page image to Markdown and identify any non-text figures.

Return ONLY JSON with this exact schema:
{
  "markdown": "string",
  "figures": [
    {
      "description": "short description of the figure",
      "bbox": { "x": 0.0, "y": 0.0, "width": 0.0, "height": 0.0 }
    }
  ]
}

Instructions for markdown:
- Extract all text content preserving the document structure
- Use proper Markdown headings (#, ##, ###) for titles and sections
- Use **bold** and *italic* for emphasis where appropriate
- Format lists as bullet points (-) or numbered lists (1., 2., etc.)
- Preserve paragraph breaks with blank lines
- If there are tables, format them as Markdown tables
- Do NOT include Markdown image tags or figure placeholders in the markdown

Instructions for figures:
- Figures are non-text visuals (photos, charts, diagrams, illustrations)
- Do NOT treat tables as figures
- Use tight bounding boxes around each figure, excluding page margins and surrounding text
- bbox.x/y are the top-left corner, bbox.width/height are the box size
- Coordinates must be normalized between 0 and 1 relative to the full page image
- If there are no figures, return an empty array for figures`,
                },
                {
                  type: 'image_url',
                  image_url: {
                    url: `data:image/png;base64,${imageBase64}`,
                  },
                },
              ],
            },
          ],
          max_tokens: 4000,
        })

        const content = response.choices[0]?.message?.content || ''
        const parsed = this.parseOCRResponse(content)

        return {
          text: parsed.markdown,
          pageNumber,
          figures: parsed.figures,
        }
      } catch (error) {
        const retryable = this.isRetryableError(error)
        if (!retryable || attempt === this.maxRetries) {
          console.error(`Error extracting text from page ${pageNumber}:`, error)
          break
        }

        const delayMs = this.getRetryDelayMs(error, attempt)
        await this.sleep(delayMs)
      }
    }

    return {
      text: '',
      pageNumber,
      figures: [],
    }
  }

  async extractTextBatch(images: { base64: string; pageNumber: number }[]): Promise<OCRResult[]> {
    const results: OCRResult[] = new Array(images.length)
    const workers = Math.max(1, Math.min(this.concurrency, images.length))
    let currentIndex = 0

    const runWorker = async () => {
      while (true) {
        const index = currentIndex
        currentIndex += 1
        if (index >= images.length) {
          break
        }

        const image = images[index]
        results[index] = await this.extractTextFromImage(image.base64, image.pageNumber)
      }
    }

    await Promise.all(Array.from({ length: workers }, () => runWorker()))
    return results
  }

  private parseOCRResponse(content: string): { markdown: string; figures: OCRFigure[] } {
    const trimmed = content.trim()
    if (!trimmed) {
      return { markdown: '', figures: [] }
    }

    const jsonText = this.extractJson(trimmed)
    if (!jsonText) {
      return { markdown: this.stripImageTags(trimmed), figures: [] }
    }

    try {
      const parsed = JSON.parse(jsonText) as {
        markdown?: unknown
        figures?: unknown
      }

      const markdown = typeof parsed.markdown === 'string'
        ? this.stripImageTags(parsed.markdown)
        : ''

      const figures = this.normalizeFigures(parsed.figures)

      return { markdown, figures }
    } catch {
      return { markdown: this.stripImageTags(trimmed), figures: [] }
    }
  }

  private extractJson(content: string): string | null {
    const fenced = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/i)
    if (fenced?.[1]) {
      return fenced[1].trim()
    }

    const start = content.indexOf('{')
    const end = content.lastIndexOf('}')
    if (start === -1 || end === -1 || end <= start) {
      return null
    }

    return content.slice(start, end + 1)
  }

  private stripImageTags(markdown: string): string {
    return markdown.replace(/!\[[^\]]*]\([^)]*\)/g, '').trim()
  }

  private normalizeFigures(figures: unknown): OCRFigure[] {
    if (!Array.isArray(figures)) {
      return []
    }

    const normalized: OCRFigure[] = []

    figures.forEach((figure, index) => {
      const candidate = figure as {
        description?: unknown
        bbox?: { x?: unknown; y?: unknown; width?: unknown; height?: unknown }
      }

      const bbox = candidate?.bbox
      const x = Number(bbox?.x)
      const y = Number(bbox?.y)
      const width = Number(bbox?.width)
      const height = Number(bbox?.height)

      if (![x, y, width, height].every((value) => Number.isFinite(value))) {
        return
      }

      normalized.push({
        description: typeof candidate.description === 'string'
          ? candidate.description
          : `Figure ${index + 1}`,
        bbox: { x, y, width, height },
      })
    })

    return normalized
  }

  private isRetryableError(error: unknown): boolean {
    const err = error as {
      status?: number
      code?: string
      headers?: Record<string, string>
    }

    if (err?.status === 429) {
      return true
    }

    if (err?.status && err.status >= 500) {
      return true
    }

    if (err?.code && ['ECONNRESET', 'ETIMEDOUT', 'EAI_AGAIN'].includes(err.code)) {
      return true
    }

    return false
  }

  private getRetryDelayMs(error: unknown, attempt: number): number {
    const err = error as {
      headers?: Record<string, string>
    }

    const retryAfter = err?.headers?.['retry-after']
    if (retryAfter) {
      const retrySeconds = Number(retryAfter)
      if (!Number.isNaN(retrySeconds)) {
        return retrySeconds * 1000
      }
    }

    const jitter = Math.floor(Math.random() * 250)
    return this.baseRetryDelayMs * Math.pow(2, attempt - 1) + jitter
  }

  private async sleep(ms: number): Promise<void> {
    await new Promise((resolve) => setTimeout(resolve, ms))
  }
}
