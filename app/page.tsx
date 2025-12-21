'use client'

import { useState } from 'react'

export default function Home() {
  const [file, setFile] = useState<File | null>(null)
  const [loading, setLoading] = useState(false)
  const [status, setStatus] = useState('')
  const [downloadUrl, setDownloadUrl] = useState<string | null>(null)
  const [ocrModel, setOcrModel] = useState('openai')

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      setFile(e.target.files[0])
      setDownloadUrl(null)
      setStatus('')
    }
  }

  const handleConvert = async () => {
    if (!file) {
      alert('Please select a PDF file first')
      return
    }

    setLoading(true)
    setStatus('Uploading PDF...')
    setDownloadUrl(null)

    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('ocrModel', ocrModel)

      const response = await fetch('/api/convert', {
        method: 'POST',
        body: formData,
      })

      if (!response.ok) {
        const error = await response.json()
        throw new Error(error.error || 'Conversion failed')
      }

      const blob = await response.blob()
      const url = window.URL.createObjectURL(blob)
      setDownloadUrl(url)
      setStatus('Conversion completed successfully!')
    } catch (error) {
      console.error('Conversion error:', error)
      setStatus(`Error: ${error instanceof Error ? error.message : 'Unknown error'}`)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div style={{
      maxWidth: '800px',
      margin: '0 auto',
      padding: '40px 20px',
    }}>
      <div style={{
        backgroundColor: 'white',
        borderRadius: '12px',
        padding: '40px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
      }}>
        <h1 style={{
          fontSize: '32px',
          fontWeight: 'bold',
          marginBottom: '10px',
          color: '#333',
        }}>
          PDF to EPUB Converter
        </h1>
        <p style={{
          color: '#666',
          marginBottom: '30px',
          fontSize: '16px',
        }}>
          Convert your PDF books into perfectly formatted EPUB ebooks using AI-powered OCR
        </p>

        <div style={{ marginBottom: '20px' }}>
          <label style={{
            display: 'block',
            marginBottom: '10px',
            fontSize: '14px',
            fontWeight: '600',
            color: '#333',
          }}>
            Select OCR Model:
          </label>
          <div style={{ display: 'flex', gap: '20px' }}>
            <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
              <input
                type="radio"
                name="ocrModel"
                value="openai"
                checked={ocrModel === 'openai'}
                onChange={(e) => setOcrModel(e.target.value)}
                style={{ marginRight: '8px' }}
              />
              <span>OpenAI GPT-4o (API)</span>
            </label>
            <label style={{ display: 'flex', alignItems: 'center', cursor: 'pointer' }}>
              <input
                type="radio"
                name="ocrModel"
                value="deepseek"
                checked={ocrModel === 'deepseek'}
                onChange={(e) => setOcrModel(e.target.value)}
                style={{ marginRight: '8px' }}
              />
              <span>DeepSeek OCR (Local/API)</span>
            </label>
          </div>
        </div>

        <div style={{ marginBottom: '20px' }}>
          <label style={{
            display: 'block',
            marginBottom: '10px',
            fontSize: '14px',
            fontWeight: '600',
            color: '#333',
          }}>
            Select PDF File:
          </label>
          <input
            type="file"
            accept=".pdf"
            onChange={handleFileChange}
            disabled={loading}
            style={{
              width: '100%',
              padding: '10px',
              border: '2px dashed #ccc',
              borderRadius: '8px',
              cursor: 'pointer',
            }}
          />
          {file && (
            <p style={{ marginTop: '10px', fontSize: '14px', color: '#666' }}>
              Selected: {file.name} ({(file.size / 1024 / 1024).toFixed(2)} MB)
            </p>
          )}
        </div>

        <button
          onClick={handleConvert}
          disabled={!file || loading}
          style={{
            width: '100%',
            padding: '14px',
            backgroundColor: loading || !file ? '#ccc' : '#0070f3',
            color: 'white',
            border: 'none',
            borderRadius: '8px',
            fontSize: '16px',
            fontWeight: '600',
            cursor: loading || !file ? 'not-allowed' : 'pointer',
            transition: 'background-color 0.2s',
          }}
        >
          {loading ? 'Converting...' : 'Convert to EPUB'}
        </button>

        {status && (
          <div style={{
            marginTop: '20px',
            padding: '12px',
            backgroundColor: downloadUrl ? '#d4edda' : status.includes('Error') ? '#f8d7da' : '#d1ecf1',
            color: downloadUrl ? '#155724' : status.includes('Error') ? '#721c24' : '#0c5460',
            borderRadius: '8px',
            fontSize: '14px',
          }}>
            {status}
          </div>
        )}

        {downloadUrl && (
          <a
            href={downloadUrl}
            download={file?.name.replace('.pdf', '.epub') || 'converted.epub'}
            style={{
              display: 'block',
              marginTop: '20px',
              padding: '14px',
              backgroundColor: '#28a745',
              color: 'white',
              textAlign: 'center',
              borderRadius: '8px',
              textDecoration: 'none',
              fontSize: '16px',
              fontWeight: '600',
            }}
          >
            Download EPUB
          </a>
        )}
      </div>

      <div style={{
        marginTop: '30px',
        padding: '20px',
        backgroundColor: 'white',
        borderRadius: '12px',
        boxShadow: '0 2px 8px rgba(0,0,0,0.1)',
      }}>
        <h2 style={{ fontSize: '20px', marginBottom: '15px', color: '#333' }}>
          How it works
        </h2>
        <ol style={{ color: '#666', lineHeight: '1.8', paddingLeft: '20px' }}>
          <li>Upload your PDF book file</li>
          <li>Choose between OpenAI GPT-4o or DeepSeek OCR for text extraction</li>
          <li>The AI analyzes and extracts text, images, and structure from the PDF</li>
          <li>Content is converted into a properly formatted EPUB file</li>
          <li>Download your EPUB and enjoy reading on any e-reader</li>
        </ol>
      </div>
    </div>
  )
}
