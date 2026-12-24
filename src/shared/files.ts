export const leaf = (s: string) => s.split('/').pop()!
export const parent = (s: string) => (s.includes('/') ? s.slice(0, s.lastIndexOf('/') + 1) : '')
export const isImg = (s: string) => /\.(png|jpg|jpeg|bmp|gif|svg|webp|tiff?)$/i.test(s)
export const isPdf = (s: string) => /\.pdf$/i.test(s)
export const bytes = (n: number) =>
  n < 1024 ? n + ' B' : n < 1048576 ? Math.round(n / 1024) + ' KB' : (n / 1048576).toFixed(1) + ' MB'
export const readData = (f: Blob) =>
  new Promise<string>((resolve, reject) => {
    let reader = new FileReader()
    reader.onload = () => resolve(String(reader.result).split(',')[1])
    reader.onerror = reject
    reader.readAsDataURL(f)
  })
