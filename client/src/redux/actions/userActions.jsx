import { createAsyncThunk } from "@reduxjs/toolkit";
import axios from "axios";
import { authErrorMessage } from "../../Common/auth-errors";
import {
  config,
  handleError,
  configMultiPart,
} from "../../Common/configurations";
import { URL } from "../../Common/api";

export const logout = createAsyncThunk(
  "user/logout",
  async (userCredentials, { rejectWithValue }) => {
    try {
      const { data } = await axios.get(`${URL}/user/logout`, config);

      return data;
    } catch (error) {
      return handleError(error, rejectWithValue);
    }
  }
);

export const getUserDataFirst = createAsyncThunk(
  "user/getUserDataFirst",
  async (userCredentials, { rejectWithValue }) => {
    try {
      const { data } = await axios.get(`${URL}/user/`, config);
      return data;
    } catch (error) {
      // Only an auth rejection means the cookie is gone. Network errors and
      // 5xx keep the flag so the next load retries the session restore.
      const status = error?.response?.status;
      if (status === 401 || status === 403) {
        localStorage.removeItem("token");
      }
      return handleError(error, rejectWithValue);
    }
  }
);

export const loginUser = createAsyncThunk(
  "user/loginUser",
  async (userCredentials, { rejectWithValue }) => {
    try {
      const { data } = await axios.post(
        `${URL}/auth/login`,
        userCredentials,
        { ...config, timeout: 10000 }
      );

      return data;
    } catch (error) {
      return rejectWithValue(authErrorMessage(error, "signin"));
    }
  }
);

export const googleLoginOrSignUp = createAsyncThunk(
  "user/googleLoginOrSignUp",
  async (userCredentials, { rejectWithValue }) => {
    try {
      const { data } = await axios.post(
        `${URL}/auth/google`,
        { token: userCredentials.credential, referralCode: userCredentials.referralCode },
        { ...config, timeout: 10000 }
      );

      return data;
    } catch (error) {
      return rejectWithValue(authErrorMessage(error, "google"));
    }
  }
);

export const signUpUser = createAsyncThunk(
  "user/signUpUser",
  async (userCredentials, { rejectWithValue }) => {
    try {
      const { data } = await axios.post(
        `${URL}/auth/signup`,
        userCredentials,
        { ...configMultiPart, timeout: 10000 }
      );

      return data;
    } catch (error) {
      return rejectWithValue(authErrorMessage(error, "signup"));
    }
  }
);

export const editUserProfile = createAsyncThunk(
  "user/editUserProfile",
  async (formData, { rejectWithValue }) => {
    try {
      const { data } = await axios.post(
        `${URL}/user/edit-profile`,
        formData,
        configMultiPart
      );
      return data;
    } catch (error) {
      return handleError(error, rejectWithValue);
    }
  }
);
