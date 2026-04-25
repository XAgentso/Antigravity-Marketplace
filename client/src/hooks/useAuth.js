import { useSelector, useDispatch } from 'react-redux';
import { setCredentials, logout } from '../store/authSlice';

export const useAuth = () => {
  const { user, token, isAuthenticated } = useSelector((state) => state.auth);
  const dispatch = useDispatch();

  const signIn = (data) => dispatch(setCredentials(data));
  const signOut = () => dispatch(logout());

  const isRole = (...roles) => roles.includes(user?.role);

  return { user, token, isAuthenticated, signIn, signOut, isRole };
};
