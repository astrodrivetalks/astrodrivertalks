export interface FileType { kind: 'image' | 'pdf' | 'document'; mimeType: string; ext: string }

const JPEG: FileType = { kind: 'image', mimeType: 'image/jpeg', ext: 'jpg' };
const PNG: FileType = { kind: 'image', mimeType: 'image/png', ext: 'png' };
const WEBP: FileType = { kind: 'image', mimeType: 'image/webp', ext: 'webp' };
const PDF: FileType = { kind: 'pdf', mimeType: 'application/pdf', ext: 'pdf' };
const DOC: FileType = { kind: 'document', mimeType: 'application/msword', ext: 'doc' };
const DOCX: FileType = { kind: 'document', mimeType: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', ext: 'docx' };

/**
 * The type of a file from its content, because the name and type sent by the client can be anything.
 * SVG and HTML are left out on purpose (they can run scripts), and so are Word files with macros.
 */
export function detectType(b: Buffer, name: string): FileType | undefined {
  const starts = (hex: string) => b.subarray(0, hex.length / 2).toString('hex') === hex;
  if (starts('ffd8ff')) return JPEG;
  if (starts('89504e470d0a1a0a')) return PNG;
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return WEBP;
  if (starts('255044462d')) return PDF; // %PDF-
  // Old Office files share one container format, so the extension tells Word from Excel.
  if (starts('d0cf11e0a1b11ae1')) return /\.doc$/i.test(name) ? DOC : undefined;
  // A .docx is a zip; its entry names are stored uncompressed.
  if (starts('504b0304') && b.includes('[Content_Types].xml') && b.includes('word/document.xml') && !b.includes('vbaProject.bin')) return DOCX;
  return undefined;
}
