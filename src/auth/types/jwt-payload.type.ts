// src/auth/types/jwt-payload.type.ts
export type JwtPayload = {
    sub: number;
    role: string;
  };
  
  export type AuthUser = {
    userId: number;
    role: string;
  };