export const formats = ['image/jpeg', 'image/png', 'image/webp']
export const limitMB = 10

export async function validateImage(file: File) {
  if (!formats.includes(file.type)) throw new Error('Choose a JPEG, PNG or WebP image.')
  if (!file.size || file.size > limitMB * 1024 ** 2) throw new Error('Choose a nonempty image up to 10 MB.')
  const bytes = new Uint8Array(await file.slice(0, 12).arrayBuffer())
  const starts = (...signature: number[]) => signature.every((b, index) => b === bytes[index])
  const format = starts(255, 216, 255) ? 'image/jpeg'
    : starts(137, 80, 78, 71, 13, 10, 26, 10) ? 'image/png'
    : starts(82, 73, 70, 70) && String.fromCharCode(...bytes.slice(8)) === 'WEBP' ? 'image/webp'
    : null
  if (format !== file.type) throw new Error('The contents do not match the image format.')
  const url = URL.createObjectURL(file)
  try {
    const image = new Image()
    image.src = url
    await image.decode()
  } catch {
    throw new Error('This image could not be opened. Try another photo.')
  } finally {
    URL.revokeObjectURL(url)
  }
}
