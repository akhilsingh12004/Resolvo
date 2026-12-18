import { asyncHandler } from '../utils/asyncHandler.js';
import { success } from '../utils/response.js';
import { login, publicUser, register } from '../services/authService.js';

export const registerUser = asyncHandler(async (req, res) => {
  success(res, await register(req.body), 'Account created', 201);
});

export const loginUser = asyncHandler(async (req, res) => {
  success(res, await login(req.body), 'Signed in');
});

export const currentUser = asyncHandler(async (req, res) => {
  success(res, { user: publicUser(req.userRecord) });
});
