// Diagnóstico do hero.mp4 — verifica se o arquivo existe, qual o
// tamanho e se tem "faststart" (moov atom antes do mdat). Browsers
// só conseguem fazer streaming progressivo se faststart estiver
// ativo; caso contrário, precisam baixar o arquivo INTEIRO antes
// de poder tocar.

import { statSync, openSync, readSync, closeSync } from "node:fs"

const PATH = "/vercel/share/v0-project/public/videos/hero.mp4"

console.log("=== check-video.mjs ===")
console.log("Path:", PATH)

let st
try {
  st = statSync(PATH)
} catch (err) {
  console.log("ERRO: arquivo NÃO existe ou não pode ser acessado")
  console.log(err.message)
  process.exit(1)
}

console.log(`Tamanho: ${st.size} bytes (${(st.size / 1024 / 1024).toFixed(2)} MB)`)

// Lê o arquivo inteiro em chunks procurando atoms MP4.
// Estrutura: cada atom tem [size 4 bytes BE][type 4 bytes ASCII][...payload]
// Atoms top-level conhecidos: ftyp, moov, mdat, free, mdat...
const fd = openSync(PATH, "r")
const buf = Buffer.alloc(8)

let offset = 0
let firstMoov = -1
let firstMdat = -1
let ftypFound = false
let atoms = []

while (offset < st.size) {
  const bytesRead = readSync(fd, buf, 0, 8, offset)
  if (bytesRead < 8) break

  let size = buf.readUInt32BE(0)
  const type = buf.toString("ascii", 4, 8)

  // size === 1 → 64-bit size nos próximos 8 bytes
  // size === 0 → atom vai até o fim do arquivo
  if (size === 1) {
    const big = Buffer.alloc(8)
    readSync(fd, big, 0, 8, offset + 8)
    size = Number(big.readBigUInt64BE(0))
  } else if (size === 0) {
    size = st.size - offset
  }

  // Sanity check: se o type não é ASCII printable, paramos
  if (!/^[\x20-\x7E]{4}$/.test(type)) {
    console.log(`Parando: atom inválido em offset ${offset} (type=${JSON.stringify(type)}, size=${size})`)
    break
  }

  atoms.push({ type, offset, size })

  if (type === "ftyp") ftypFound = true
  if (type === "moov" && firstMoov < 0) firstMoov = offset
  if (type === "mdat" && firstMdat < 0) firstMdat = offset

  if (size <= 0 || size > st.size) {
    console.log(`Parando: tamanho inválido (${size}) em offset ${offset}`)
    break
  }

  offset += size

  // Limite de segurança
  if (atoms.length > 100) {
    console.log("Parando: muitos atoms, provável arquivo corrompido")
    break
  }
}

closeSync(fd)

console.log("\nAtoms top-level encontrados:")
for (const a of atoms.slice(0, 20)) {
  console.log(`  ${a.type} @ offset ${a.offset}, size ${a.size}`)
}

console.log("\nDiagnóstico:")
console.log(`  ftyp presente: ${ftypFound ? "sim" : "NÃO (arquivo pode não ser MP4)"}`)
console.log(`  primeiro moov: ${firstMoov >= 0 ? `offset ${firstMoov}` : "NÃO ENCONTRADO"}`)
console.log(`  primeiro mdat: ${firstMdat >= 0 ? `offset ${firstMdat}` : "NÃO ENCONTRADO"}`)

if (firstMoov >= 0 && firstMdat >= 0) {
  if (firstMoov < firstMdat) {
    console.log("  >> FASTSTART ATIVO (moov antes do mdat) — streamável OK")
  } else {
    console.log("  >> FASTSTART INATIVO (moov DEPOIS do mdat)")
    console.log("  >> O browser precisa baixar o arquivo inteiro antes de começar a tocar.")
    console.log("  >> Esta é provavelmente a causa do vídeo não aparecer no hero.")
  }
}

console.log("\n=== fim ===")
