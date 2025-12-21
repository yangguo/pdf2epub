# API Documentation

## Endpoints

### POST /api/convert

Convert a PDF file to EPUB format using OCR.

#### Request

**Method**: `POST`

**Content-Type**: `multipart/form-data`

**Parameters**:
- `file` (required): PDF file to convert
- `ocrModel` (optional): OCR model to use (`openai` or `deepseek`, default: `openai`)

**Example using cURL**:
```bash
curl -X POST http://localhost:3000/api/convert \
  -F "file=@/path/to/your/book.pdf" \
  -F "ocrModel=openai" \
  -o converted.epub
```

**Example using JavaScript**:
```javascript
const formData = new FormData()
formData.append('file', pdfFile)
formData.append('ocrModel', 'openai')

const response = await fetch('/api/convert', {
  method: 'POST',
  body: formData,
})

if (response.ok) {
  const blob = await response.blob()
  // Download the EPUB file
  const url = window.URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = 'converted.epub'
  a.click()
}
```

#### Response

**Success (200 OK)**:
- **Content-Type**: `application/epub+zip`
- **Body**: EPUB file binary data
- **Headers**: 
  - `Content-Disposition: attachment; filename="filename.epub"`

**Error (400 Bad Request)**:
```json
{
  "error": "No file provided"
}
```
or
```json
{
  "error": "File must be a PDF"
}
```

**Error (500 Internal Server Error)**:
```json
{
  "error": "Conversion failed: [error message]"
}
```

## Conversion Process

The conversion follows these steps:

1. **PDF Upload**: File is received via multipart form data
2. **Page Extraction**: PDF is rendered to high-quality images (2x scale)
3. **OCR Processing**: Each page image is sent to the selected OCR model
4. **Text Extraction**: AI extracts text while preserving structure
5. **EPUB Generation**: Content is packaged into EPUB 3.0 format
6. **File Download**: EPUB file is returned to the client

## OCR Models

### OpenAI GPT-4o

**Model**: `gpt-4o` (configurable via `OPENAI_MODEL` env var)

**Capabilities**:
- Excellent text recognition
- Layout preservation
- Multi-language support
- Complex document handling

**Configuration**:
```env
OCR_MODEL=openai
OPENAI_API_KEY=sk-...
OPENAI_BASE_URL=https://api.openai.com/v1
OPENAI_MODEL=gpt-4o
```

**Costs**: ~$0.01-0.03 per page (varies by page complexity)

### DeepSeek OCR

**Model**: `deepseek-chat`

**Capabilities**:
- Cost-effective OCR
- Good accuracy for standard documents
- API or local deployment options

**Configuration**:
```env
OCR_MODEL=deepseek
DEEPSEEK_API_KEY=your-key
DEEPSEEK_BASE_URL=https://api.deepseek.com/v1
```

**Costs**: Lower than OpenAI (check DeepSeek pricing)

## EPUB Output Format

The generated EPUB files follow the EPUB 3.0 specification:

### Structure
```
book.epub
├── mimetype
├── META-INF/
│   └── container.xml
└── OEBPS/
    ├── content.opf      (Package metadata)
    ├── toc.ncx          (Table of contents)
    └── chapter*.xhtml   (Content chapters)
```

### Metadata
- **Title**: Derived from PDF filename
- **Author**: "Unknown Author" (can be customized)
- **Language**: "en" (English, can be customized)

### Chapter Structure
- Content is automatically split into chapters
- Default: 10 pages per chapter
- Each chapter is a separate XHTML file
- Proper semantic HTML structure

## Limitations

### File Size
- Maximum PDF size: 50 MB (Vercel limit)
- For larger files, consider chunked uploads or local deployment

### Processing Time
- Depends on:
  - Number of pages
  - Page complexity
  - OCR model speed
- Typical: 2-5 seconds per page
- Maximum function timeout: 300 seconds (5 minutes)

### Supported Formats
- **Input**: PDF only
- **Output**: EPUB 3.0

## Error Handling

The API implements comprehensive error handling:

1. **Validation Errors**: Missing file, invalid file type
2. **Processing Errors**: PDF extraction failures
3. **OCR Errors**: API failures, rate limits
4. **Generation Errors**: EPUB creation issues

All errors return appropriate HTTP status codes and descriptive error messages.

## Rate Limiting

Rate limiting depends on your OCR provider:
- **OpenAI**: API tier limits (check your plan)
- **DeepSeek**: API tier limits (check your plan)

Consider implementing additional rate limiting on your deployment to prevent abuse.

## Security

### Input Validation
- File type checking (must be PDF)
- File size limits
- MIME type verification

### API Key Security
- Never expose API keys in client-side code
- Use environment variables
- Rotate keys regularly

### Content Security
- PDF processing is isolated
- No persistent file storage
- Temporary data is cleaned up after processing

## Future Enhancements

Potential improvements:
- [ ] Batch processing for multiple files
- [ ] Progress tracking for long conversions
- [ ] Custom metadata input (title, author, etc.)
- [ ] Advanced chapter detection using AI
- [ ] Image extraction and embedding
- [ ] Table of contents generation from PDF bookmarks
- [ ] Support for additional output formats
- [ ] Webhook notifications for async processing
