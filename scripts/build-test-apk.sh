#!/usr/bin/env bash
# Gera um APK de TESTE (release, sem precisar do Metro) para instalar manualmente no celular.
#
#   bun run android:apk:test
#
# - Liga as ferramentas de teste (botões de dados fictícios e contas de teste com senha 1234)
#   via EXPO_PUBLIC_ENABLE_TEST_TOOLS=1. NÃO use este APK com dados reais de pacientes.
# - Assinado com a chave de debug do template (serve para instalar por fora da Play Store;
#   não serve para publicar).
# - Só para arm64-v8a (praticamente todos os celulares Android atuais), o que deixa o APK menor.
#   Para celulares muito antigos de 32 bits, troque por: ARCHS=armeabi-v7a,arm64-v8a
set -euo pipefail

cd "$(dirname "$0")/.."

ARCHS="${ARCHS:-arm64-v8a}"
OUTPUT="dist/ProntoMed-teste.apk"
export EXPO_PUBLIC_ENABLE_TEST_TOOLS=1

echo "› Regenerando o projeto Android (prebuild --clean)…"
bunx expo prebuild --platform android --clean

echo "› Compilando o APK de release ($ARCHS)… isso pode levar alguns minutos."
(cd android && ./gradlew assembleRelease -PreactNativeArchitectures="$ARCHS")

mkdir -p dist
cp android/app/build/outputs/apk/release/app-release.apk "$OUTPUT"

echo
echo "✔ APK de teste gerado: $OUTPUT ($(du -h "$OUTPUT" | cut -f1))"
echo "  Envie para o Google Drive e instale no celular (permita 'instalar apps desconhecidos')."
