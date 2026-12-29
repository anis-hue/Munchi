// Lets the older screens in src/screens/ (written for React Navigation, e.g.
// navigation.navigate('AdminUsers')) work inside Expo Router, by translating
// each screen name to its route path. Add new screens to SCREEN_PATHS.
//
// Objects as params: React Navigation screens pass whole objects, e.g.
// navigate('DealForm', { deal }). A URL can only hold text, so such params
// are kept in memory here and only a short key goes in the URL. The route
// file reads them back with useScreenParams(). This is only a convenience
// for passing data the screen already loaded; it grants nothing, since the
// server checks every request again.
import { useMemo } from 'react';
import { useLocalSearchParams, useNavigation, useRouter } from 'expo-router';
import { useAuth } from '../context/AuthContext';
import { homeFor, profileFor } from './roles';

// A path, or { pathname, params } for one section of a tab. Home, Profile and
// the admin versions of the deal screens depend on the role: see pathsFor().
export const SCREEN_PATHS = {
  EditProfile: '/edit-profile',
  StudentVerification: '/student-verification',
  FoodPreferences: '/food-preferences',
  Rewards: '/rewards',
  FoodProfile: '/food-profile',
  MyOrders: '/orders',
  OrderDetail: '/orders/[id]', // navigate('OrderDetail', { id })
  ClaimQR: '/claim-qr',
  AccountSettings: '/settings',
  ChangePassword: '/settings/password',
  ChangeEmail: '/settings/email',
  DeleteAccount: '/settings/delete-account',
  AdminDashboard: '/admin',
  AdminReports: '/admin/reports',
  AdminUsers: { pathname: '/admin/users', params: { section: 'users' } },
  AdminUserDetail: '/admin/users/[id]', // navigate('AdminUserDetail', { id })
  AdminVerifications: { pathname: '/admin/users', params: { section: 'students' } },
  AdminShopRequests: { pathname: '/admin/users', params: { section: 'shops' } },
  AdminVendors: { pathname: '/admin/vendors', params: { section: 'vendors' } },
  AdminVendorDetail: '/admin/vendors/[id]', // navigate('AdminVendorDetail', { id })
  AdminActivity: '/admin/activity',
  ManageDeals: '/vendor/deals',
  DealForm: '/vendor/deal-form', // navigate('DealForm', { deal } or { vendors })
  VerifyClaim: '/vendor/verify-claim',
  VendorOrders: '/vendor/orders',
  VendorOrderDetail: '/vendor/orders/[id]', // navigate('VendorOrderDetail', { id })
};

// Admins manage any shop's deals, but inside their own section.
const ADMIN_PATHS = {
  ManageDeals: { pathname: '/admin/vendors', params: { section: 'deals' } },
  DealForm: '/admin/deal-form',
  VerifyClaim: '/admin/verify-claim',
};

function pathsFor(role) {
  return {
    ...SCREEN_PATHS,
    Home: homeFor(role),
    Profile: profileFor(role),
    ...(role === 'admin' ? ADMIN_PATHS : null),
  };
}

const STASH_KEY = '_p';
const stash = new Map();
let nextStashId = 1;

function isPlain(value) {
  return value === null || ['string', 'number', 'boolean', 'undefined'].includes(typeof value);
}

// Text params go in the URL as they are; objects go in the stash.
function toUrlParams(params) {
  if (!params) return undefined;
  if (Object.values(params).every(isPlain)) return params;
  const id = String(nextStashId++);
  stash.set(id, params);
  if (stash.size > 20) stash.delete(stash.keys().next().value); // keep it small
  return { [STASH_KEY]: id };
}

// For route files: the params a screen was opened with, objects included.
// `stashLost` is true when the URL points to objects that are no longer in
// memory (e.g. the web page was reloaded): the screen should not guess.
export function useScreenParams() {
  const { [STASH_KEY]: id, ...urlParams } = useLocalSearchParams();
  return useMemo(() => {
    const stashed = id ? stash.get(String(id)) : null;
    return { ...urlParams, ...stashed, stashLost: Boolean(id) && !stashed };
  },
    // urlParams is a new object each render; its text content is what counts.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [id, JSON.stringify(urlParams)]);
}

export function useAppNavigation() {
  const router = useRouter();
  const nav = useNavigation();
  const { profile } = useAuth();
  const role = profile?.role;

  return useMemo(() => {
    const paths = pathsFor(role);
    const toHref = (screen, params) => {
      const target = paths[screen];
      if (!target) throw new Error(`No route for screen "${screen}" in SCREEN_PATHS`);
      const urlParams = toUrlParams(params);
      if (typeof target === 'string') return urlParams ? { pathname: target, params: urlParams } : target;
      return { pathname: target.pathname, params: { ...target.params, ...urlParams } };
    };

    return {
      navigate: (screen, params) => router.push(toHref(screen, params)),
      // Go back to an earlier screen, passing params (e.g. a success message).
      popTo: (screen, params) => router.dismissTo(toHref(screen, params)),
      goBack: () => (router.canGoBack() ? router.back() : router.replace(paths.Home)),
      // React Navigation's reset(): only the last route matters here.
      reset: ({ routes }) => router.replace(toHref(routes[routes.length - 1].name)),
      // Change the current screen's URL params, e.g. which section is open.
      setParams: (params) => router.setParams(params),
      // e.g. setOptions({ title: 'Edit deal' }) for the header of a Stack screen.
      setOptions: (options) => nav.setOptions(options),
    };
  }, [router, nav, role]);
}
