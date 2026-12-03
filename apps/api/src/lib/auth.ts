import { SignJWT, jwtVerify } from 'jose';

export interface AuthPayload {
  sub: string;
  role: 'OWNER' | 'OUTLET_STAFF';
  outletId?: string;
  deviceId?: string;
  tokenVersion?: number;
}

const getAccessSecret = () =>
  new TextEncoder().encode(process.env.JWT_ACCESS_SECRET ?? 'dev-access-secret-change-in-prod');
const getRefreshSecret = () =>
  new TextEncoder().encode(process.env.JWT_REFRESH_SECRET ?? 'dev-refresh-secret-change-in-prod');

export async function signAccessToken(payload: AuthPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('15m')
    .sign(getAccessSecret());
}

export async function signRefreshToken(payload: AuthPayload): Promise<string> {
  return new SignJWT({ ...payload })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('30d')
    .sign(getRefreshSecret());
}

export async function verifyAccessToken(token: string): Promise<AuthPayload> {
  const { payload } = await jwtVerify(token, getAccessSecret());
  return payload as unknown as AuthPayload;
}

export async function verifyRefreshToken(token: string): Promise<AuthPayload> {
  const { payload } = await jwtVerify(token, getRefreshSecret());
  return payload as unknown as AuthPayload;
}
