import * as Print from 'expo-print';
import { useState } from 'react';
import { StyleSheet } from 'react-native';

import { Button, ErrorText, errorMessage } from '@/components/form';
import { ThemedText } from '@/components/themed-text';
import { ThemedView } from '@/components/themed-view';
import { Fonts, Spacing } from '@/constants/theme';

/** Exibe o código de recuperação com opção de impressão. */
export function RecoveryCodeCard({ code }: { code: string }) {
  const [error, setError] = useState<string | null>(null);

  async function handlePrint() {
    setError(null);
    try {
      await Print.printAsync({ html: recoveryHtml(code) });
    } catch (e) {
      setError(errorMessage(e));
    }
  }

  return (
    <>
      <ThemedView type="backgroundElement" style={styles.codeBox}>
        <ThemedText style={styles.code} accessibilityLabel={`Código de recuperação: ${code}`}>
          {code.replace(/-/g, ' ')}
        </ThemedText>
      </ThemedView>
      <Button title="Imprimir código" variant="secondary" onPress={handlePrint} />
      <ThemedText type="small" themeColor="textSecondary">
        Por segurança, capturas de tela estão bloqueadas. Ao imprimir, prefira uma impressora; se
        salvar em PDF, apague o arquivo depois de imprimir.
      </ThemedText>
      {error ? <ErrorText>{error}</ErrorText> : null}
    </>
  );
}

function recoveryHtml(code: string) {
  const date = new Date().toLocaleDateString('pt-BR');
  return `<!doctype html><html><head><meta charset="utf-8" />
<style>
  body { font-family: sans-serif; padding: 48px; color: #000; }
  h1 { font-size: 22px; }
  .code { font-family: monospace; font-size: 28px; letter-spacing: 2px; border: 2px solid #000;
          padding: 24px; text-align: center; margin: 32px 0; }
  p { font-size: 14px; line-height: 1.5; }
</style></head><body>
  <h1>ProntoMed — Código de recuperação</h1>
  <p>Gerado em ${date}.</p>
  <div class="code">${code}</div>
  <p>Use este código na tela "Esqueci minha senha" do ProntoMed para redefinir a senha.
  Guarde-o em local seguro e separado do celular. Quem tiver este código e o seu aparelho
  poderá acessar os prontuários. Ao usar o código, um novo será gerado e este deixará de valer.</p>
</body></html>`;
}

const styles = StyleSheet.create({
  codeBox: { padding: Spacing.four, borderRadius: Spacing.three, alignItems: 'center' },
  code: {
    fontFamily: Fonts.mono,
    fontSize: 22,
    lineHeight: 34,
    letterSpacing: 2,
    textAlign: 'center',
  },
});
