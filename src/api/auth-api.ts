import * as z from "zod";
import { FetchAPI, FetchAPIError, type FetchAPIRequestConfig } from "./api";

export const loginSchema = z.object({
	email: z.email(),
	password: z.string(),
});

export type LoginForm = z.infer<typeof loginSchema>;
export type LoginRes = {
	access_token_expires_at: string;
	refresh_token_expires_at: string;
};

export default class AuthApi {
	private authInstance: FetchAPI;

	constructor(config: FetchAPIRequestConfig) {
		this.authInstance = FetchAPI.create(config);
	}

	async login(input: LoginForm) {
		try {
			return await this.authInstance.post<LoginRes>("/login", {
				...input,
				device_type: "web",
				device_name: "adsadsad",
				app_version: "v0.0.1",
			});
		} catch (error) {
			if (error instanceof FetchAPIError) {
			}
		}
	}

	async logout() {
		await this.authInstance.post<LoginRes>("/logout");
	}
}
