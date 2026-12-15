// Exportación a CSV (Excel). Los textos vienen de CV y de la IA: una celda que empieza con = + - @ se neutraliza
// para que Excel no la ejecute como fórmula.
const celda = (v: string | number | null | undefined) => {
  let s = v === null || v === undefined ? '' : String(v)
  if (/^[=+\-@\t\r]/.test(s)) s = `'${s}`
  return `"${s.replace(/"/g, '""')}"`
}

export function descargarCsv(nombreArchivo: string, filas: (string | number | null | undefined)[][]) {
  const cuerpo = filas.map((f) => f.map(celda).join(',')).join('\r\n')
  const BOM = String.fromCharCode(0xfeff) // Excel respeta las tildes
  const blob = new Blob([BOM, cuerpo], { type: 'text/csv;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = nombreArchivo
  document.body.appendChild(a)
  a.click()
  a.remove()
  URL.revokeObjectURL(url)
}
