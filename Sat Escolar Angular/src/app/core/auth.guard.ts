import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { AuthService } from './auth.service';
import { SatRole } from './models';

export const authGuard: CanActivateFn = () => {
  const auth = inject(AuthService);
  const router = inject(Router);
  return auth.isLoggedIn() ? true : router.parseUrl('/login');
};

export const roleGuard: CanActivateFn = (route) => {
  const auth = inject(AuthService);
  const router = inject(Router);
  const user = auth.user();

  if (!user) return router.parseUrl('/login');

  const requiredRole = route.data['role'] as SatRole | undefined;
  if (requiredRole && user.role !== requiredRole) {
    return router.parseUrl(auth.homePath());
  }

  const allowedRoles = route.data['roles'] as SatRole[] | undefined;
  if (allowedRoles && !allowedRoles.includes(user.role as SatRole)) {
    return router.parseUrl(auth.homePath());
  }

  return true;
};
