# Deployment Guide

## Quick Deploy to Vercel

The easiest way to deploy this application is using Vercel:

### One-Click Deploy

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/yangguo/pdf2epub)

1. Click the button above
2. Sign in to your Vercel account (or create one)
3. Import the repository
4. Configure environment variables (see below)
5. Deploy!

### Manual Deployment with Vercel CLI

```bash
# Install Vercel CLI
npm install -g vercel

# Login to Vercel
vercel login

# Deploy
vercel
```

## Environment Variables

Configure these in the Vercel dashboard under **Settings → Environment Variables**:

### Required Variables

Choose one OCR model and configure its corresponding variables:

#### Option 1: OpenAI GPT-4o

```
OCR_MODEL=openai
OPENAI_API_KEY=sk-...your-api-key...
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o
```

#### Option 2: DeepSeek OCR

```
OCR_MODEL=deepseek
DEEPSEEK_API_KEY=your-deepseek-api-key
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
```

### Getting API Keys

- **OpenAI**: Get your API key at https://platform.openai.com/api-keys
- **DeepSeek**: Get your API key at https://platform.deepseek.com/

## Local Development

1. Clone the repository:
```bash
git clone https://github.com/yangguo/pdf2epub.git
cd pdf2epub
```

2. Install dependencies:
```bash
npm install
```

3. Create `.env.local` file:
```bash
cp .env.example .env.local
```

4. Edit `.env.local` with your API keys

5. Run development server:
```bash
npm run dev
```

6. Open http://localhost:3000

## Build for Production

```bash
npm run build
npm start
```

## Troubleshooting

### Build Errors

If you encounter build errors related to `canvas`:
- Make sure you're using Node.js 18 or later
- On some systems, you may need to install system dependencies for node-canvas:
  - **Ubuntu/Debian**: `sudo apt-get install build-essential libcairo2-dev libpango1.0-dev libjpeg-dev libgif-dev librsvg2-dev`
  - **macOS**: `brew install pkg-config cairo pango libpng jpeg giflib librsvg`
  - **Windows**: Follow https://github.com/Automattic/node-canvas/wiki/Installation:-Windows

### API Rate Limits

If you're hitting API rate limits:
- Consider implementing caching for processed pages
- Add rate limiting on the frontend
- Use a different API tier with higher limits

### Large PDF Files

For very large PDF files:
- Vercel serverless functions have a 50MB request limit
- Consider implementing chunked uploads
- Process files in batches with progress tracking

## Performance Optimization

### Recommended Settings

For Vercel deployment:
- **Function Region**: Choose the region closest to your users
- **Function Memory**: 1024 MB (default is sufficient)
- **Function Timeout**: 300 seconds (5 minutes, set via `maxDuration` in route.ts)

### Cost Optimization

- **OpenAI GPT-4o**: Higher cost but better accuracy (~$0.01-0.03 per page)
- **DeepSeek**: More cost-effective alternative
- Consider caching converted EPUBs to avoid re-processing

## Monitoring

Monitor your deployment in the Vercel dashboard:
- **Functions**: View execution logs and errors
- **Analytics**: Track usage and performance
- **Deployments**: View deployment history and rollback if needed

## Support

For issues or questions:
- Check the [GitHub Issues](https://github.com/yangguo/pdf2epub/issues)
- Review the [README.md](README.md) for usage instructions
- Consult the [pdf-craft reference](https://github.com/oomol-lab/pdf-craft) for similar implementations
