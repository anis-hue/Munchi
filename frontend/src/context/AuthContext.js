// AuthContext: the single place that knows who is logged in.
//
// Any screen can call useAuth() to get:
//   session      - the Supabase login session (null when logged out)
//   profile      - the user's row from the "profiles" table (role, status...)
//   signUp / signIn / signOut / refreshProfile / updateProfile
//   changePassword / changeEmail / signOutEverywhere   (Supabase Auth)
//   uploadAvatar / removeAvatar / deleteAccount        (backend)
//
// Supabase Auth checks passwords and issues the session; the profile is
// loaded from our FastAPI backend (GET /users/me).
import { createContext, useCallback, useContext, useEffect, useMemo, useState } from 'react';
import { supabase } from '../lib/supabase';
import { apiRequest } from '../lib/api';

const AuthContext = createContext(null);

// Turn Supabase's technical error codes into friendly messages.
function friendlyAuthError(error) {
  switch (error?.code) {
    case 'invalid_credentials':
      return 'Incorrect email or password.';
    case 'email_not_confirmed':
      return 'Please confirm your email first. Check your inbox for the confirmation link.';
    case 'user_already_exists':
    case 'email_exists':
      return 'An account with this email already exists. Please log in instead.';
    case 'weak_password':
      return 'This password is too weak. Use at least 8 characters with letters and numbers.';
    case 'over_email_send_rate_limit':
    case 'over_request_rate_limit':
      return 'Too many attempts. Please wait a few minutes and try again.';
    default:
      if (error?.name === 'AuthRetryableFetchError') {
        return 'Cannot connect. Check your internet connection and try again.';
      }
      return error?.message || 'Something went wrong. Please try again.';
  }
}

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null);
  const [profile, setProfile] = useState(null);
  const [initializing, setInitializing] = useState(true);
  const [profileError, setProfileError] = useState(null);
  // A message for the login screen, e.g. "This account has been suspended".
  const [authNotice, setAuthNotice] = useState(null);

  // 1. On app start, restore a saved session, then listen for login/logout.
  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
      setInitializing(false);
    });

    const { data: listener } = supabase.auth.onAuthStateChange((_event, newSession) => {
      // Keep this callback simple: Supabase advises against calling other
      // Supabase functions inside it. Profile loading happens in effect 2.
      setSession(newSession);
      if (!newSession) {
        // Logged out: forget the previous user's profile.
        setProfile(null);
        setProfileError(null);
      }
    });

    return () => listener.subscription.unsubscribe();
  }, []);

  // Load the logged-in user's profile from the backend.
  const refreshProfile = useCallback(async () => {
    try {
      const data = await apiRequest('/users/me');
      setProfile(data.profile);
      setProfileError(null);
    } catch (error) {
      if (error.status === 401 || error.status === 403) {
        // Expired session, suspended account or missing profile:
        // log the user out and explain why on the login screen.
        setAuthNotice(error.message);
        await supabase.auth.signOut({ scope: 'local' });
      } else {
        // Backend unreachable or crashed: stay logged in and allow a retry.
        setProfileError(error.message);
      }
    }
  }, []);

  // 2. Whenever a different user logs in, load their profile.
  const userId = session?.user?.id;
  useEffect(() => {
    // Loading data from the server is a valid use of an effect; state is only
    // updated after the request finishes, which this lint rule can't detect.
    // eslint-disable-next-line react-hooks/set-state-in-effect
    if (userId) refreshProfile();
  }, [userId, refreshProfile]);

  // Create an account. Returns { needsConfirmation } so the screen can tell
  // the user to check their email (email confirmation is ON in Supabase).
  const signUp = useCallback(async ({ fullName, email, password, role }) => {
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
      // Saved as "user metadata"; the database trigger copies it into profiles.
      options: { data: { full_name: fullName.trim(), role } },
    });
    if (error) throw new Error(friendlyAuthError(error));

    // With email confirmation on, Supabase hides "email already registered"
    // by returning a user with no identities.
    if (data.user && data.user.identities?.length === 0) {
      throw new Error('An account with this email already exists. Please log in instead.');
    }
    return { needsConfirmation: !data.session };
  }, []);

  const signIn = useCallback(async ({ email, password }) => {
    setAuthNotice(null);
    const { error } = await supabase.auth.signInWithPassword({
      email: email.trim(),
      password,
    });
    if (error) throw new Error(friendlyAuthError(error));
    // No navigation needed: onAuthStateChange updates the session, and the
    // navigator switches to the app screens automatically.
  }, []);

  const signOut = useCallback(async () => {
    const { error } = await supabase.auth.signOut();
    // If the server can't be reached, still clear the session on this device.
    if (error) await supabase.auth.signOut({ scope: 'local' });
  }, []);

  // Save changes to the user's own profile (PATCH /users/me) and keep the
  // shared profile in sync so every screen shows the new values.
  const updateProfile = useCallback(async (changes) => {
    const data = await apiRequest('/users/me', { method: 'PATCH', body: changes });
    setProfile(data.profile);
    return data.profile;
  }, []);

  // Change password: first prove the current password by logging in with it,
  // so someone holding an unlocked phone cannot take over the account.
  const changePassword = useCallback(async ({ currentPassword, newPassword }) => {
    const email = session?.user?.email;
    const { error: checkError } = await supabase.auth.signInWithPassword({ email, password: currentPassword });
    if (checkError) {
      throw new Error(
        checkError.code === 'invalid_credentials' ? 'Your current password is incorrect.' : friendlyAuthError(checkError)
      );
    }
    const { error } = await supabase.auth.updateUser({ password: newPassword });
    if (error) {
      if (error.code === 'same_password') throw new Error('The new password must be different from the current one.');
      throw new Error(friendlyAuthError(error));
    }
  }, [session]);

  // Change email: Supabase emails a confirmation link; the email only changes
  // after it is confirmed (a database trigger then updates the profile).
  const changeEmail = useCallback(async (newEmail) => {
    const { error } = await supabase.auth.updateUser({ email: newEmail.trim().toLowerCase() });
    if (error) throw new Error(friendlyAuthError(error));
  }, []);

  // Log out on every phone and browser, not just this one.
  const signOutEverywhere = useCallback(async () => {
    const { error } = await supabase.auth.signOut({ scope: 'global' });
    if (error) await supabase.auth.signOut({ scope: 'local' });
  }, []);

  const uploadAvatar = useCallback(async (imageBase64) => {
    const data = await apiRequest('/users/me/avatar', { method: 'POST', body: { image_base64: imageBase64 } });
    setProfile(data.profile);
  }, []);

  const removeAvatar = useCallback(async () => {
    const data = await apiRequest('/users/me/avatar', { method: 'DELETE' });
    setProfile(data.profile);
  }, []);

  // Delete the account on the server, then forget the session on this device.
  const deleteAccount = useCallback(async () => {
    await apiRequest('/users/me', { method: 'DELETE', body: { confirm: 'DELETE' } });
    await supabase.auth.signOut({ scope: 'local' });
  }, []);

  const value = useMemo(
    () => ({
      session,
      user: session?.user ?? null,
      profile,
      initializing,
      profileError,
      authNotice,
      clearAuthNotice: () => setAuthNotice(null),
      signUp,
      signIn,
      signOut,
      refreshProfile,
      updateProfile,
      changePassword,
      changeEmail,
      signOutEverywhere,
      uploadAvatar,
      removeAvatar,
      deleteAccount,
    }),
    [
      session,
      profile,
      initializing,
      profileError,
      authNotice,
      signUp,
      signIn,
      signOut,
      refreshProfile,
      updateProfile,
      changePassword,
      changeEmail,
      signOutEverywhere,
      uploadAvatar,
      removeAvatar,
      deleteAccount,
    ]
  );

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
}

export function useAuth() {
  const context = useContext(AuthContext);
  if (!context) throw new Error('useAuth() must be used inside <AuthProvider>');
  return context;
}
