import { FetchAPI, type FetchAPIRequestConfig } from "./api";

type UserAvatar = {
	url: string;
	thumbnail_url: string;
};

export type User = {
	id: string;
	email: string;
	username: string | null;
	status: string;
	created_at: string;
	updated_at: string;
	avatar: UserAvatar | null;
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
