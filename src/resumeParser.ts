import { getDocument, GlobalWorkerOptions } from 'pdfjs-dist'
import pdfWorkerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { parseResumeText } from './resumeText'

export { parseResumeText } from './resumeText'

GlobalWorkerOptions.workerSrc = pdfWorkerUrl

const MAX_FILE_BYTES = 10 * 1024 * 1024
const MAX_PAGES = 25
const MAX_TEXT_CHARACTERS = 120_000

export async function extractResume(file: File) {
  if (file.size === 0) throw new Error('The selected PDF is empty.')
  if (file.size > MAX_FILE_BYTES) throw new Error('Choose a PDF smaller than 10 MB.')
  if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
    throw new Error('Choose a PDF file.')
  }

  const bytes = new Uint8Array(await file.arrayBuffer())
  const signature = new TextDecoder().decode(bytes.subarray(0, 5))
  if (signature !== '%PDF-') throw new Error('This file does not contain a valid PDF header.')

  const loadingTask = getDocument({ data: bytes })
  try {
    const document = await loadingTask.promise
    if (document.numPages === 0) throw new Error('The PDF has no pages.')
    if (document.numPages > MAX_PAGES) throw new Error('This demo supports resumes up to 25 pages.')

    const pageText: string[] = []
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber)
      const content = await page.getTextContent()
      let previousY: number | null = null
      const lineAwareText: string[] = []
      for (const item of content.items) {
        if (!('str' in item) || !item.str.trim()) continue
        const y = 'transform' in item ? item.transform[5] : null
        if (previousY !== null && y !== null && Math.abs(y - previousY) > 2) lineAwareText.push('\n')
        else if (lineAwareText.length) lineAwareText.push(' ')
        lineAwareText.push(item.str)
        previousY = y
      }
      pageText.push(lineAwareText.join(''))
    }

    const text = pageText.join('\n').replace(/[ \t]+/g, ' ').trim()
    if (!text) throw new Error('No selectable text was found. Scanned/image-only PDFs need OCR and are not parsed.')
    if (text.length > MAX_TEXT_CHARACTERS) throw new Error('The extracted text is too long to review safely.')

    return { text, pageCount: document.numPages, suggestions: parseResumeText(text) }
  } finally {
    await loadingTask.destroy()
  }
}
