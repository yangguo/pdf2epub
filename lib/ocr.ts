import OpenAI from 'openai'

export interface OCRResult {
  text: string
  pageNumber: number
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
                  text: `Convert this PDF page image to Markdown format. 

Instructions:
- Extract all text content preserving the document structure
- Use proper Markdown headings (#, ##, ###) for titles and sections
- Use **bold** and *italic* for emphasis where appropriate
- Format lists as bullet points (-) or numbered lists (1., 2., etc.)
- Preserve paragraph breaks with blank lines
- If there are tables, format them as Markdown tables
- For any images or figures in the page, add a placeholder: ![Figure](page${pageNumber}_figure.png) and describe what the image shows
- Return ONLY the Markdown content, no explanations or commentary`,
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

        const text = response.choices[0]?.message?.content || ''

        return {
          text,
          pageNumber,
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
