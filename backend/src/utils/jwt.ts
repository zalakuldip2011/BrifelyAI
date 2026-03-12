import jwt, { SignOptions } from 'jsonwebtoken';
import config from '../config';

export const generateToken = (userId: string): string => {
  const options: SignOptions = {
    expiresIn: config.jwt.expiresIn as jwt.SignOptions['expiresIn'],
  };
  return jwt.sign({ userId }, config.jwt.secret, options);
};

export const verifyToken = (token: string): { userId: string } => {
  return jwt.verify(token, config.jwt.secret) as { userId: string };
};
