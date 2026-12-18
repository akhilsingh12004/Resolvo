import { asyncHandler } from '../utils/asyncHandler.js';
import { success } from '../utils/response.js';
import { login, publicUser, register } from '../services/authService.js';

export const registerUser = asyncHandler(async (req, res) => {
  await register(req.body);
  success(res, null, 'If registration is available, you can now sign in', 202);
});

export const loginUser = asyncHandler(async (req, res) => {
  success(res, await login(req.body), 'Signed in');
});

export const currentUser = asyncHandler(async (req, res) => {
  success(res, { user: publicUser(req.userRecord) });
});
