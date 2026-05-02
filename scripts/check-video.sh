#!/bin/bash
# Verifica se o vídeo do hero existe e está válido.

VIDEO="/vercel/share/v0-project/public/videos/hero.mp4"

echo "=== check-video.sh ==="
echo "Path: $VIDEO"

if [ ! -f "$VIDEO" ]; then
  echo "ERRO: arquivo NÃO existe"
  ls -la /vercel/share/v0-project/public/videos/ 2>&1 || echo "(pasta videos/ tampouco existe)"
  exit 1
fi

SIZE=$(stat -c%s "$VIDEO" 2>/dev/null || stat -f%z "$VIDEO")
echo "Tamanho: $SIZE bytes ($(echo "scale=2; $SIZE / 1024 / 1024" | bc) MB)"

# Primeiros 32 bytes — o "ftyp" box deve aparecer no começo
echo ""
echo "Primeiros bytes (deve conter 'ftyp' nos bytes 4-8):"
xxd "$VIDEO" | head -2

# Verifica se é um MP4 válido procurando 'moov' atom e sua posição
echo ""
echo "Procurando atoms MP4 (moov, mdat, ftyp):"
if command -v ffprobe &>/dev/null; then
  ffprobe -v error -show_format -show_streams "$VIDEO" 2>&1 | head -40
else
  echo "(ffprobe não disponível, usando grep binário)"
  # Posição do moov atom — se vier DEPOIS do mdat, faststart está OFF
  MOOV_POS=$(grep -aob "moov" "$VIDEO" | head -1 | cut -d: -f1)
  MDAT_POS=$(grep -aob "mdat" "$VIDEO" | head -1 | cut -d: -f1)
  echo "moov atom posição: $MOOV_POS"
  echo "mdat atom posição: $MDAT_POS"
  if [ -n "$MOOV_POS" ] && [ -n "$MDAT_POS" ]; then
    if [ "$MOOV_POS" -lt "$MDAT_POS" ]; then
      echo "OK: faststart está ATIVO (moov antes do mdat) — streamável"
    else
      echo "AVISO: faststart está INATIVO (moov depois do mdat) — browser precisa baixar tudo antes de tocar"
    fi
  fi
fi

echo ""
echo "=== fim check-video.sh ==="
