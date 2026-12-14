import PDFDocument from 'pdfkit'

/** Minimal, readable PDF rendering of the generated Markdown specification. */
function clean(line: string): string {
  return line
    .replace(/\*\*/g, '')
    .replace(/`/g, '')
    .replace(/^_|_$/g, '')
    .replace(/_([^_]+)_/g, '$1')
}

const isDivider = (line: string) => /^\|[\s:|-]+\|$/.test(line.trim())
const isTableRow = (line: string) => line.trim().startsWith('|') && line.trim().endsWith('|')

function tableCells(line: string): string[] {
  return line
    .trim()
    .slice(1, -1)
    .split('|')
    .map((cell) => clean(cell.trim()))
}

export function renderPdf(
  title: string,
  subtitle: string,
  sections: { title: string; content: string }[],
): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 56, bottom: 64, left: 56, right: 56 },
      info: { Title: title, Author: 'Requirement Engineering Platform' },
      bufferPages: true,
    })

    const chunks: Buffer[] = []
    doc.on('data', (chunk: Buffer) => chunks.push(chunk))
    doc.on('end', () => resolve(Buffer.concat(chunks)))
    doc.on('error', reject)

    // Cover
    doc.moveDown(6)
    doc.font('Helvetica-Bold').fontSize(24).fillColor('#0e1420').text(title, { align: 'left' })
    doc.moveDown(0.5)
    doc
      .font('Helvetica')
      .fontSize(10.5)
      .fillColor('#5b6576')
      .text('SOFTWARE REQUIREMENTS SPECIFICATION', { characterSpacing: 1.4 })
    doc.moveDown(0.4)
    doc.fontSize(10.5).fillColor('#5b6576').text(subtitle)
    doc.moveDown(2)
    doc
      .strokeColor('#ccd3dd')
      .lineWidth(0.8)
      .moveTo(56, doc.y)
      .lineTo(539, doc.y)
      .stroke()
    doc.moveDown(1.2)
    doc
      .fontSize(9.5)
      .fillColor('#5b6576')
      .text(
        'Generated from the project requirement inventory. Items marked Proposed or Draft are not commitments until approved by a stakeholder.',
        { width: 420 },
      )

    for (const section of sections) {
      doc.addPage()
      doc.font('Helvetica-Bold').fontSize(15).fillColor('#0e1420').text(section.title)
      doc.moveDown(0.5)
      doc
        .strokeColor('#e3e7ed')
        .lineWidth(0.8)
        .moveTo(56, doc.y)
        .lineTo(539, doc.y)
        .stroke()
      doc.moveDown(0.8)

      const lines = section.content.split('\n')
      for (let index = 0; index < lines.length; index += 1) {
        const raw = lines[index]
        const line = raw.trimEnd()

        if (!line.trim()) {
          doc.moveDown(0.5)
          continue
        }
        if (isDivider(line)) continue

        if (isTableRow(line)) {
          const cells = tableCells(line)
          const nextIsDivider = isDivider(lines[index + 1] ?? '')
          doc
            .font(nextIsDivider ? 'Helvetica-Bold' : 'Helvetica')
            .fontSize(8.2)
            .fillColor(nextIsDivider ? '#0e1420' : '#333c4b')
            .text(cells.join('   ·   '), { indent: 4, lineGap: 1.5 })
          continue
        }

        if (line.startsWith('#### ')) {
          doc.moveDown(0.4)
          doc.font('Helvetica-Bold').fontSize(10.5).fillColor('#0e1420').text(clean(line.slice(5)))
          continue
        }
        if (line.startsWith('### ')) {
          doc.moveDown(0.6)
          doc.font('Helvetica-Bold').fontSize(11.5).fillColor('#0e1420').text(clean(line.slice(4)))
          continue
        }
        if (line.startsWith('## ')) {
          doc.moveDown(0.6)
          doc.font('Helvetica-Bold').fontSize(12.5).fillColor('#0e1420').text(clean(line.slice(3)))
          continue
        }
        if (line.startsWith('# ')) {
          doc.moveDown(0.6)
          doc.font('Helvetica-Bold').fontSize(16).fillColor('#0e1420').text(clean(line.slice(2)))
          continue
        }
        if (/^[-*]\s/.test(line.trim())) {
          doc
            .font('Helvetica')
            .fontSize(9.5)
            .fillColor('#333c4b')
            .text(`•  ${clean(line.trim().slice(2))}`, { indent: 8, lineGap: 2 })
          continue
        }
        if (line.startsWith('---')) {
          doc.moveDown(0.4)
          continue
        }

        doc
          .font('Helvetica')
          .fontSize(9.5)
          .fillColor('#333c4b')
          .text(clean(line), { lineGap: 2 })
      }
    }

    // Page numbers
    const range = doc.bufferedPageRange()
    for (let page = range.start; page < range.start + range.count; page += 1) {
      doc.switchToPage(page)
      doc
        .font('Helvetica')
        .fontSize(8)
        .fillColor('#8792a3')
        .text(
          `${title} · page ${page + 1} of ${range.count}`,
          56,
          doc.page.height - 40,
          { width: 483, align: 'center' },
        )
    }

    doc.end()
  })
}
