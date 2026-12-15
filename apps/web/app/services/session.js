import Service, { inject as service } from '@ember/service';
import { tracked } from '@glimmer/tracking';
import { action } from '@ember/object';
import config from 'ledgerline-web/config/environment';

const TOKEN_KEY = 'ledgerline.token';
const USER_KEY = 'ledgerline.user';

function readStorage(key) {
  try {
    return window.localStorage.getItem(key);
  } catch {
    return null;
  }
}

function writeStorage(key, value) {
  try {
    if (value === null) {
      window.localStorage.removeItem(key);
    } else {
      window.localStorage.setItem(key, value);
    }
  } catch {
    // Private-mode browsers deny localStorage; session stays in-memory only.
  }
}

function safeParse(raw) {
  if (!raw) return null;
  try {
    return JSON.parse(raw);
  } catch {
    return null;
  }
}

/**
 * Session holder: bearer token, current user, and demo-mode detection.
 *
 * Demo mode exists because the GitHub Pages deployment is a static frontend
 * with no API behind it — when demo mode is active the gql service resolves
 * against app/services/demo-data.js instead of hitting /api/graphql.
 */
export default class SessionService extends Service {
  @service gql;

  @tracked token = readStorage(TOKEN_KEY);
  @tracked user = safeParse(readStorage(USER_KEY));

  get demoMode() {
    if (this.token) {
      return false; // A real bearer token switches the app onto the live API.
    }
    return config.APP.demoEnabled !== false;
  }

  get userEmail() {
    return this.user?.email ?? null;
  }

  @action
  startDemo() {
    this.token = null;
    this.user = { id: 'demo-user', email: 'demo@ledgerline.app', name: 'Demo Operator', role: 'owner' };
    writeStorage(USER_KEY, JSON.stringify(this.user));
  }

  @action
  login(email, password) {
    return this.gql.request(LOGIN_MUTATION, { email, password }).then((data) => {
      this.token = data.login.token;
      this.user = data.login.user;
      writeStorage(TOKEN_KEY, this.token);
      writeStorage(USER_KEY, JSON.stringify(this.user));
      return data.login.user;
    });
  }

  @action
  logout() {
    this.token = null;
    this.user = null;
    writeStorage(TOKEN_KEY, null);
    writeStorage(USER_KEY, null);
  }
}

const LOGIN_MUTATION = `mutation Login($email: String!, $password: String!) {
  login(email: $email, password: $password) {
    token
    user { id email name role }
  }
}`;
