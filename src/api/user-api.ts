import { FetchAPI, type FetchAPIRequestConfig } from "./api";

export type User = {
	id: string;
	email: string;
	username: string | null;
	status: string;
	created_at: string;
	updated_at: string;
	avatar: string | null;
};

export default class UserApi {
	private authInstance: FetchAPI;

	constructor(config: FetchAPIRequestConfig) {
		this.authInstance = FetchAPI.create(config);
	}

	async me() {
		return await this.authInstance.get<User>("/me");
	}
}
