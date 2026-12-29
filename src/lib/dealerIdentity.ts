import { z } from "zod";

export interface DealerIdentity {
  id: string;
  name: string;
  login: string;
  email: string;
}

// Older accounts may have an email address as their only login.
export function dealerIdentity({
  id,
  name,
  login,
  email,
}: Omit<DealerIdentity, "email"> & { email?: string | undefined }): DealerIdentity {
  return {
    id,
    name,
    login,
    email: email || (z.string().email().safeParse(login).success ? login : ""),
  };
}
