import type { UserData, UserMethods } from '../helper/userTypes';
import type { Types } from 'mongoose';

declare global {
  namespace Express {
    interface User extends UserData, UserMethods { _id: Types.ObjectId; id?: string }
  }
}
