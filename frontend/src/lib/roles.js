// The one place that says what each role sees: its landing page, its tabs and
// which routes it may open. Used by RoleGate (access), the tab bars and
// useAppNavigation.
//
// This keeps the app tidy and stops people wandering into the wrong section
// by typing a URL. It is not the security: the backend checks the role from
// the database on every request.
//
// "Public User" is a student account that is not verified (see
// lib/accountType.js), so both share the 'student' entries here.

export const ROLE_HOME = {
  student: '/(tabs)',
  vendor: '/vendor',
  admin: '/admin',
};

export const ROLE_PROFILE = {
  student: '/(tabs)/profile',
  vendor: '/vendor/profile',
  admin: '/admin/profile',
};

export function homeFor(role) {
  return ROLE_HOME[role] ?? ROLE_HOME.student;
}

export function profileFor(role) {
  return ROLE_PROFILE[role] ?? ROLE_PROFILE.student;
}

// Top-level routes (as named in src/app) that belong to one role. A route
// that is not listed (settings, edit profile, login...) is open to every role.
// Add new role-specific routes here.
const ROUTE_ROLES = {
  '(tabs)': 'student',
  'deal-detail': 'student',
  'vendor-deals': 'student',
  'claim-qr': 'student',
  'orders/index': 'student',
  'orders/[id]': 'student',
  rewards: 'student',
  'food-profile': 'student',
  'food-preferences': 'student',
  'student-verification': 'student',
  vendor: 'vendor',
  admin: 'admin',
};

// The role a route needs, or null when any logged-in user may open it.
export function roleForRoute(routeName) {
  return ROUTE_ROLES[routeName] ?? null;
}

// Tabs per role. `name` is the route file inside that role's (tabs) folder.
// `shortLabel` is used on phones, where four long labels don't fit.
// `icon` is the web icon; `image` is the same icon as a PNG for phones.
export const ROLE_TABS = {
  student: [
    { name: 'index', href: '/', label: 'Home', icon: 'home-outline', image: require('../../assets/images/tabIcons/home.png') },
    { name: 'discover', href: '/discover', label: 'Explore', icon: 'compass-outline', image: require('../../assets/images/tabIcons/discover.png') },
    { name: 'explore', href: '/explore', label: 'AI Recipe', icon: 'creation', image: require('../../assets/images/tabIcons/ai-recipe.png') },
    { name: 'profile', href: '/profile', label: 'Profile', icon: 'account-circle-outline', image: require('../../assets/images/tabIcons/profile.png') },
  ],
  vendor: [
    { name: 'index', href: '/vendor', label: 'Shop Performance', shortLabel: 'Performance', icon: 'chart-line', image: require('../../assets/images/tabIcons/performance.png') },
    { name: 'deals', href: '/vendor/deals', label: 'My Listing', icon: 'tag-multiple-outline', image: require('../../assets/images/tabIcons/listing.png') },
    { name: 'orders', href: '/vendor/orders', label: 'Orders Received', shortLabel: 'Orders', icon: 'receipt-text-outline', image: require('../../assets/images/tabIcons/orders.png') },
    { name: 'profile', href: '/vendor/profile', label: 'Profile', icon: 'account-circle-outline', image: require('../../assets/images/tabIcons/profile.png') },
  ],
  admin: [
    { name: 'index', href: '/admin', label: 'Dashboard', icon: 'view-dashboard-outline', image: require('../../assets/images/tabIcons/dashboard.png') },
    { name: 'users', href: '/admin/users', label: 'Review Verification & Manage Users', shortLabel: 'Review & Users', icon: 'account-check-outline', image: require('../../assets/images/tabIcons/review.png') },
    { name: 'vendors', href: '/admin/vendors', label: 'Manage Vendors & All Deals', shortLabel: 'Shops & Deals', icon: 'storefront-outline', image: require('../../assets/images/tabIcons/vendors.png') },
    { name: 'profile', href: '/admin/profile', label: 'Profile', icon: 'account-circle-outline', image: require('../../assets/images/tabIcons/profile.png') },
  ],
};
