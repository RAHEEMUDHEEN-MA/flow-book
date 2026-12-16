import { OAuth2Client } from 'google-auth-library';

export interface GoogleUser {
  sub: string;
  email: string;
  name: string;
}

export type Verify = (credential: string) => Promise<GoogleUser>;

/** Checks Google's signature, expiry and that the token was made for this app. */
export const googleVerifier = (clientId: string): Verify => {
  const client = new OAuth2Client();
  return async (credential) => {
    const ticket = await client.verifyIdToken({ idToken: credential, audience: clientId });
    const p = ticket.getPayload();
    if (!p?.sub || !p.email || !p.email_verified) throw new Error('Token has no verified account');
    return { sub: p.sub, email: p.email, name: p.name ?? p.email };
  };
};
