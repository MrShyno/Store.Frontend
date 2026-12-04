export interface Role {
  id: number;
  name: string;
  disabled: boolean;
  description: string;
  permissions: string[];
}

export interface Permission {
  id: number;
  name: string;
  description: string;
}

export interface UserFullData {
  id: number;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  nationalCode: string;
  createdAt: string;
  roles: Role[];
  permissions: Permission[];
}

export interface UserInfo {
  userId: number;
  firstName: string;
  lastName: string;
}

export interface CaptchaResponse {
  isSuccess: boolean;
  message?: string;
  data?: {
    captchaId: string;
    image: string;
    expiresInSeconds: number;
  };
}

export interface LoginResponse {
  data: {
    userId: number;
    firstName: string;
    lastName: string;
    accessToken: string;
    refreshToken: string;
    accessTokenExpiresAt: string;
  };
  isSuccess: boolean;
  status: string;
  message: string;
  errors: any[];
}

export interface RefreshTokenResponse {
  data?: {
    accessToken?: string;
    refreshToken?: string;
  };
  isSuccess: boolean;
  message: string;
}

export interface UserFullDataResponse {
  data: UserFullData;
  isSuccess: boolean;
  status: string;
  message: string;
  errors: any[];
}
