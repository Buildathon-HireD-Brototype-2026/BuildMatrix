import axios from "axios";

import { API_BASE_URL } from "../constants/config";
import { ENDPOINTS } from "../constants/endpoints";
import { storage } from "../utils/storage";
import type { RefreshResponse } from "../types/auth";

const REFRESH_TOKEN_KEY = "hired_refresh_token";

export const refreshAccessToken = async (
  refreshToken: string,
): Promise<string> => {
  const response = await axios.post<RefreshResponse>(
    `${API_BASE_URL}${ENDPOINTS.AUTH.REFRESH}`,
    {
      refreshToken,
    },
  );

  const { accessToken, refreshToken: newRefreshToken } = response.data.data;

  // Persist rotated refresh token so subsequent refreshes never fail with reuse errors
  if (newRefreshToken) {
    await storage.setItem(REFRESH_TOKEN_KEY, newRefreshToken);
  }

  return accessToken;
};