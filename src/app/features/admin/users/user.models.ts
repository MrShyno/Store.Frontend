export interface User {
  id: number;
  firstName: string;
  lastName: string;
  phone: string;
  email: string;
  disabled: boolean;
  nationalCode: string | null;
  createdAt: string;
}

export interface CreateUserRequest {
  firstName: string;
  lastName: string;
  password: string;
  phone: string;
  email?: string;
  meliCode?: string;
}

export interface UpdateUserRequest {
  id: number;
  firstName: string;
  lastName: string;
  phone: string;
  email?: string;
  meliCode?: string;
}
