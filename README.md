# PDF to EPUB Converter

A modern web application built with Next.js that converts PDF books into perfectly formatted EPUB ebooks using AI-powered OCR technology.

## Features

- 📚 **PDF to EPUB Conversion**: Convert any PDF book into a well-formatted EPUB file
- 🤖 **AI-Powered OCR**: Support for multiple OCR backends:
  - OpenAI GPT-4o (multimodal LLM API)
  - DeepSeek OCR (local or API-based)
- 🎨 **Clean UI**: Simple and intuitive web interface
- ☁️ **Vercel Deployment**: Ready to deploy on Vercel with zero configuration
- ⚡ **Fast Processing**: Efficient batch processing of PDF pages

## Getting Started

### Prerequisites

- Node.js 18+ 
- API keys for your chosen OCR provider (OpenAI or DeepSeek)

### Installation

1. Clone the repository:
```bash
git clone https://github.com/yangguo/pdf2epub.git
cd pdf2epub
```

2. Install dependencies:
```bash
npm install
```

3. Create a `.env.local` file based on `.env.example`:
```bash
cp .env.example .env.local
```

4. Configure your environment variables in `.env.local`:
```env
# Choose your OCR model
OCR_MODEL=openai  # or "deepseek"

# OpenAI Configuration (if using OpenAI)
OPENAI_API_KEY=your_openai_api_key_here
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o

# DeepSeek Configuration (if using DeepSeek)
DEEPSEEK_API_KEY=your_deepseek_api_key_here
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
```

### Development

Run the development server:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Production Build

Build for production:

```bash
npm run build
npm start
```

## Deployment

### Deploy to Vercel

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/yangguo/pdf2epub)

1. Click the "Deploy with Vercel" button above
2. Configure your environment variables in the Vercel dashboard
3. Deploy!

Or use the Vercel CLI:

```bash
npm install -g vercel
vercel
```

Make sure to set your environment variables in the Vercel dashboard under Settings → Environment Variables.

## Usage

1. Open the web application
2. Select your preferred OCR model (OpenAI GPT-4o or DeepSeek OCR)
3. Upload a PDF file
4. Click "Convert to EPUB"
5. Wait for the conversion to complete
6. Download your EPUB file

## How It Works

1. **PDF Upload**: User uploads a PDF book file through the web interface
2. **Page Extraction**: The PDF is converted into high-quality images (one per page)
3. **OCR Processing**: Each page image is sent to the selected AI model for text extraction
4. **Content Analysis**: The AI extracts text while preserving layout and structure
5. **EPUB Generation**: Extracted content is packaged into a properly formatted EPUB file
6. **Download**: User receives the completed EPUB file

## Architecture

- **Frontend**: Next.js 14 with React and TypeScript
- **Backend**: Next.js API Routes (serverless functions)
- **PDF Processing**: pdfjs-dist for PDF rendering
- **OCR**: OpenAI or DeepSeek APIs for text extraction
- **EPUB Generation**: Custom EPUB generator using JSZip
- **Deployment**: Vercel (optimized for serverless)

## Configuration

### OCR Models

#### OpenAI GPT-4o
- Requires OpenAI API key
- Best for complex layouts and mixed content
- Higher cost but excellent accuracy

#### DeepSeek OCR
- Can be used as local model or via API
- Cost-effective alternative
- Good for standard document layouts

## Reference

This project is inspired by [pdf-craft](https://github.com/oomol-lab/pdf-craft) and implements similar PDF to EPUB conversion capabilities with a focus on web deployment and flexible OCR options.

## License

MIT

## Contributing

Contributions are welcome! Please feel free to submit a Pull Request.
