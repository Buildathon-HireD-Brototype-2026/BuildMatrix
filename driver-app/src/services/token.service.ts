import axios from "axios";

import { API_BASE_URL } from "../constants/config";
import { ENDPOINTS } from "../constants/endpoints";
import type { RefreshResponse } from "../types/auth";

export const refreshAccessToken = async (
  refreshToken: string,
): Promise<string> => {
  const response = await axios.post<RefreshResponse>(
    `${API_BASE_URL}${ENDPOINTS.AUTH.REFRESH}`,
    {
      refreshToken,
    },
  );

  return response.data.data.accessToken;
};