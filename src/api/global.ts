import type { FetchAPIRequestConfig } from "./api";
import AuthApi from "./auth-api";
import UserApi from "./user-api";

class GlobalServices {
	public auth: AuthApi;
	public user: UserApi;

	constructor(config: FetchAPIRequestConfig) {
		const host = import.meta.env.VITE_SERVER_URL || "";
		this.auth = new AuthApi({
			...config,
			baseUrl: `${host}/auth`,
		});

		this.user = new UserApi({
			...config,
			baseUrl: `${host}/users`,
		});
	}
}

const globalServices = new GlobalServices({
	credentials: "include",
	headers: {
		"Content-Type": "application/json",
		Accept: "application/json",
		"Accept-Encoding": "gzip, deflate, br",
	},
});

export default globalServices;
