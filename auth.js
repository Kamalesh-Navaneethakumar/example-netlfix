// Simple front-end auth utilities using localStorage.
// NOTE: This is for demo purposes only and is NOT secure for production use.

const AUTH_STORAGE_KEYS = {
  USERS: "omdb_users",
  LOGGED_IN_USER: "omdb_loggedInUser"
};

function authGetUsers() {
  try {
    const raw = window.localStorage.getItem(AUTH_STORAGE_KEYS.USERS);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch (e) {
    return [];
  }
}

function authSaveUsers(users) {
  try {
    window.localStorage.setItem(
      AUTH_STORAGE_KEYS.USERS,
      JSON.stringify(users || [])
    );
  } catch (e) {
    // ignore write errors
  }
}

function authFindUserByEmail(email) {
  const users = authGetUsers();
  const lower = String(email || "").toLowerCase();
  return users.find((u) => String(u.email || "").toLowerCase() === lower) || null;
}

function authRegisterUser({ name, email, password }) {
  if (!name || !email || !password) {
    return { ok: false, error: "All fields are required." };
  }

  const existing = authFindUserByEmail(email);
  if (existing) {
    return { ok: false, error: "A user with this email already exists." };
  }

  const users = authGetUsers();
  const user = {
    id: Date.now(),
    name: name.trim(),
    email: email.trim(),
    password: password, // plain text for demo only
    createdAt: new Date().toISOString()
  };
  users.push(user);
  authSaveUsers(users);

  return { ok: true, user };
}

function authLoginUser(email, password) {
  if (!email || !password) {
    return { ok: false, error: "Email and password are required." };
  }

  const user = authFindUserByEmail(email);
  if (!user || user.password !== password) {
    return { ok: false, error: "Invalid email or password." };
  }

  // Store a lightweight logged-in user record
  const loggedIn = { id: user.id, name: user.name, email: user.email };
  try {
    window.localStorage.setItem(
      AUTH_STORAGE_KEYS.LOGGED_IN_USER,
      JSON.stringify(loggedIn)
    );
  } catch (e) {
    // ignore storage errors
  }

  return { ok: true, user: loggedIn };
}

