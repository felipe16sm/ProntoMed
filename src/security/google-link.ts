/**
 * Vinculação da conta Google ao médico cadastrado.
 *
 * O Google NÃO desbloqueia o app: ele apenas confirma que a conta Google
 * pertence ao mesmo e-mail cadastrado. Nenhum token é persistido.
 */
import {
  GoogleSignin,
  isErrorWithCode,
  isSuccessResponse,
  statusCodes,
} from '@react-native-google-signin/google-signin';

import { base64UrlDecodeToString } from './encoding';
import { normalizeEmail } from './validation';

const WEB_CLIENT_ID = process.env.EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID;
const GOOGLE_ISSUERS = ['accounts.google.com', 'https://accounts.google.com'];

export type GoogleLinkResult =
  | { status: 'linked'; sub: string; email: string }
  | { status: 'cancelled' }
  | { status: 'error'; message: string };

type IdTokenClaims = {
  iss?: string;
  aud?: string;
  sub?: string;
  email?: string;
  email_verified?: boolean;
  exp?: number;
};

export function isGoogleConfigured() {
  return Boolean(WEB_CLIENT_ID);
}

/**
 * Decodifica e valida as declarações do ID token. A assinatura não é verificada
 * localmente: o token chega pelo SDK nativo do Google Play Services (canal confiável),
 * não por rede controlada pelo app.
 */
function readClaims(idToken: string): IdTokenClaims {
  const [, payload] = idToken.split('.');
  if (!payload) throw new Error('ID token malformado.');
  return JSON.parse(base64UrlDecodeToString(payload)) as IdTokenClaims;
}

export async function linkGoogleAccount(expectedEmail: string): Promise<GoogleLinkResult> {
  if (!WEB_CLIENT_ID) {
    return {
      status: 'error',
      message: 'Login com Google não configurado (EXPO_PUBLIC_GOOGLE_WEB_CLIENT_ID ausente).',
    };
  }

  GoogleSignin.configure({ webClientId: WEB_CLIENT_ID, scopes: ['email', 'profile'] });

  try {
    await GoogleSignin.hasPlayServices({ showPlayServicesUpdateDialog: true });
    // Garante que o seletor de contas seja exibido, em vez de reutilizar a sessão anterior.
    await GoogleSignin.signOut().catch(() => {});
    const response = await GoogleSignin.signIn();
    if (!isSuccessResponse(response)) return { status: 'cancelled' };

    const { idToken, user } = response.data;
    if (!idToken) return { status: 'error', message: 'O Google não retornou um ID token.' };

    const claims = readClaims(idToken);
    const email = normalizeEmail(claims.email ?? user.email);
    const nowSeconds = Math.floor(Date.now() / 1000);

    if (!claims.iss || !GOOGLE_ISSUERS.includes(claims.iss)) {
      return { status: 'error', message: 'Emissor do token inválido.' };
    }
    if (claims.aud !== WEB_CLIENT_ID) {
      return { status: 'error', message: 'Token emitido para outro aplicativo.' };
    }
    if (!claims.exp || claims.exp < nowSeconds) {
      return { status: 'error', message: 'Token do Google expirado. Tente novamente.' };
    }
    if (!claims.sub || claims.email_verified !== true) {
      return { status: 'error', message: 'O e-mail da conta Google não está verificado.' };
    }
    if (email !== normalizeEmail(expectedEmail)) {
      return {
        status: 'error',
        message: `A conta Google (${email}) é diferente do e-mail cadastrado. Use a conta ${expectedEmail}.`,
      };
    }
    return { status: 'linked', sub: claims.sub, email };
  } catch (error) {
    if (isErrorWithCode(error)) {
      if (error.code === statusCodes.IN_PROGRESS) return { status: 'cancelled' };
      if (error.code === statusCodes.PLAY_SERVICES_NOT_AVAILABLE) {
        return { status: 'error', message: 'Google Play Services indisponível ou desatualizado.' };
      }
    }
    return {
      status: 'error',
      message: 'Não foi possível entrar com o Google. Verifique sua conexão com a internet.',
    };
  } finally {
    // O app não mantém sessão Google: só o vínculo (sub + e-mail) fica no banco criptografado.
    await GoogleSignin.signOut().catch(() => {});
  }
}
