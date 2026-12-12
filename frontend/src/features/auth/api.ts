import { request } from "../../lib/api-client";
import { z } from "zod";
export const credentialsSchema = z.object({
  email: z.email("Enter a valid email address.").max(254),
  password: z
    .string()
    .min(12, "Use at least 12 characters.")
    .max(128, "Use no more than 128 characters.")
    .regex(/\S/, "Include a non-space character."),
});
export type Credentials = z.infer<typeof credentialsSchema>;
export interface User {
  id: number;
  email: string;
  nickname: string | null;
  createdAt: string;
  updatedAt: string;
}
export const authApi = {
  register: (data: Credentials) =>
    request<User>("/auth/register", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  login: (data: Credentials) =>
    request<User>("/auth/session", {
      method: "POST",
      body: JSON.stringify(data),
    }),
  logout: () => request<void>("/auth/session", { method: "DELETE" }),
  me: (signal?: AbortSignal) => request<User>("/auth/me", { signal }),
  updateNickname: (nickname: User["nickname"]) =>
    request<User>("/auth/me", {
      method: "PATCH",
      body: JSON.stringify({ nickname }),
    }),
};
