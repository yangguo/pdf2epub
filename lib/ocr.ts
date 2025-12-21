import OpenAI from 'openai'

export interface OCRResult {
  text: string
  pageNumber: number
}

export class OCRService {
  private ocrModel: string
  private openaiClient?: OpenAI
  private deepseekClient?: OpenAI

  constructor(ocrModel: string = 'openai') {
    this.ocrModel = process.env.OCR_MODEL || ocrModel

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
    try {
      const client = this.ocrModel === 'openai' ? this.openaiClient : this.deepseekClient

      if (!client) {
        throw new Error(`OCR client not configured for model: ${this.ocrModel}`)
      }

      const model = this.ocrModel === 'openai' 
        ? (process.env.OPENAI_MODEL || 'gpt-4o')
        : 'deepseek-chat'

      const response = await client.chat.completions.create({
        model: model,
        messages: [
          {
            role: 'user',
            content: [
              {
                type: 'text',
                text: 'Extract all text from this image. Preserve the layout, structure, and formatting as much as possible. Include headings, paragraphs, lists, and any other text elements. Return only the extracted text without any additional commentary.',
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
      console.error(`Error extracting text from page ${pageNumber}:`, error)
      return {
        text: '',
        pageNumber,
      }
    }
  }

  async extractTextBatch(images: { base64: string; pageNumber: number }[]): Promise<OCRResult[]> {
    const results = await Promise.all(
      images.map((img) => this.extractTextFromImage(img.base64, img.pageNumber))
    )
    return results
  }
}
