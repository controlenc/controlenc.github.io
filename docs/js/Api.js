import Options from "./Options.js";

let localAlert = async (message) => window.alert(message);

function decodeToken(token) {
  const parts = token.split('.');
  if (parts.length !== 3) throw new Error('El formato del token es invalido.');

  const decodePart = (str) => {
    const base64 = str.replace(/-/g, '+').replace(/_/g, '/');
    const padded = base64.padEnd(base64.length + (4 - base64.length % 4) % 4, '=');
    const value = atob(padded);
    return JSON.parse(value);
  };

  return {
    header: decodePart(parts[0]),
    payload: decodePart(parts[1]),
  };
}

async function request(resource, method, body = undefined, accessToken = null, credentials = false) {
  const start = Date.now();
  try {
    credentials = credentials ? 'include' : 'same-origin';

    const headers = {
      'Accept': 'application/json',
    };

    if (method.toUpperCase() !== 'GET' && body !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(body);
    }

    if (accessToken !== null) {
      headers['Authorization'] = `Bearer ${accessToken}`;
    }

    const options = {
      method,
      credentials,
      headers,
      body,
    };
    const response = await fetch(resource, options);
    if (!response.ok) {
      let message = response.statusText;
      if (response.headers.get('content-type') === 'application/json') {
        const body = await response.json();
        message = body.message ?? response.statusText;
        if (body.error) {
          console.error(body.error);
        }
      } else {
        console.error(await response.text());
      }
      throw new Error(`Error(${response.status}): '${message}'`);
    }
    return response.headers.get('content-type') === 'application/json'
      ? await response.json()
      : await response.text();
  } catch (error) {
    await localAlert(`${resource}\n\n${error.message}`);
    return undefined;
  } finally {
    console.log(`Request to ${resource} took ${Date.now() - start} millisecods`);
  }
}

async function postRequest(resource, body = undefined, accessToken = null, credentials = false) {
  return request(resource, 'POST', body, accessToken, credentials);
}

async function getRequest(resource, accessToken = null, credentials = false) {
  return request(resource, 'GET', undefined, accessToken, credentials);
}

function hasAccessToken() {
  return localStorage.getItem('accessToken') !== null;
}

function getAccessToken() {
  const accessToken = localStorage.getItem('accessToken');
  return accessToken ? decodeToken(accessToken) : accessToken;
}

function clearAccessToken() {
  localStorage.removeItem('accessToken');
}

function saveAccessToken(token) {
  localStorage.setItem('accessToken', token);
}

/** @var {null|string[]} */
let permissions = null;

/** @return {string[]} */
function loadPermissions() {
  if (permissions === null) {
    permissions = JSON.parse(localStorage.getItem('permissions') ?? []);
  }
  return permissions;
}

/** @param {string[]} newPermissions */
function savePermissions(newPermissions) {
  if (!Array.isArray(newPermissions)) {
    throw new Error('newPermissions is not an array.');
  }
  permissions = newPermissions.map(value => value.toLowerCase());
  localStorage.setItem('permissions', JSON.stringify(permissions));
}

function clearPermissions() {
  permissions = null;
  return localStorage.removeItem('permissions');
}

async function loadAccessToken() {
  let token = localStorage.getItem('accessToken');
  if (token) {
    const jwt = decodeToken(token);
    const expiresAt = ((jwt.payload.exp - Options.TokenLeeway) * 1000);
    // console.log('The access token expires at ' + new Date(expiresAt).toLocaleString());
    if (expiresAt <= Date.now()) {
      const response = await getRequest(`${Options.ApiRoot}/auth/refresh.php`, null, true);
      if (!response?.data || !response?.data.accessToken) {
        throw new Error('La sesion a expirado.');
      }

      token = response?.data.accessToken;
      saveAccessToken(token);
      if (response?.data?.permissions) {
        savePermissions(response?.data?.permissions);
      }
    }
  }
  return token;
}

function setLogoutFlag() {
  return localStorage.setItem('logout', Date.now().toString());
}
function clearLogoutFlag() {
  return localStorage.removeItem('logout');
}
function hasLogoutFlag() {
  return localStorage.getItem('logout') !== null;
}

function goToLoginPage() {
  const loginPage = `${Options.HttpRoot}/login.html`;
  if (window.location.pathname !== loginPage) {
    window.location.href = loginPage;
  }
}

class Auth {
  constructor() {
    if (hasLogoutFlag()) {
      localAlert('Se ha cerrado la session previamente.')
        .then(() => this.logout());
    } else if (!this.isAuthenticated()) {
      goToLoginPage();
    }
  }

  isAuthenticated() {
    if (hasLogoutFlag()) {
      return false;
    }
    return hasAccessToken();
  }

  get loginId() {
    if (hasLogoutFlag()) {
      return null;
    }
    return getAccessToken()?.payload.sub;
  }

  /** 
   * @param {string} permission 
   * @return {bool}
   */
  isGranted(permission) {
    if (hasLogoutFlag()) {
      return false;
    }
    const myPermissions = loadPermissions();
    return myPermissions.find((value) => value === permission.toLowerCase()) !== undefined;
  }

  /** 
   * @param {string[]} permissions
   * @return {bool}
   */
  isGrantedAll(permissions) {
    if (hasLogoutFlag() || permissions.length === 0) {
      return false;
    }
    const myPermissions = loadPermissions();
    for (const permission of permissions) {
      if (myPermissions.find((value) => value === permission.toLowerCase()) === undefined) {
        return false;
      }
    }
    return true;
  }

  /** 
   * @param {string[]} permissions
   * @return {bool}
   */
  isGrantedAny(permissions) {
    if (hasLogoutFlag() || permissions.length === 0) {
      return false;
    }
    const myPermissions = loadPermissions();
    for (const permission of permissions) {
      if (myPermissions.find((value) => value === permission.toLowerCase()) !== undefined) {
        return true;
      }
    }
    return false;
  }

  setLoginDate() {
    localStorage.setItem('loginDate', new Date().getDate().toString());
  }

  getLoginDate() {
    return localStorage.getItem('loginDate');
  }

  delLoginDate() {
    return localStorage.removeItem('loginDate');
  }

  async login(username, password) {
    if (hasLogoutFlag() || this.isAuthenticated()) {
      await localAlert('Se esta cerrado la session previamente abierta.');
      await this.logout();
    }
    const response = await postRequest(`${Options.ApiRoot}/auth/login.php`, { username, password }, null, true);
    if (response?.data) {
      if (!response.data.accessToken) {
        await localAlert(response?.message ?? 'Falta el token de acceso.');
        return null;
      }
      this.setLoginDate();
      saveAccessToken(response.data.accessToken);
      savePermissions(response.data.permissions ?? []);
    }
    return response;
  }

  async logout() {
    setLogoutFlag();
    clearAccessToken();
    clearPermissions();
    const response = await getRequest(`${Options.ApiRoot}/auth/logout.php`, null, true);
    if (response !== undefined) {
      clearLogoutFlag();
      this.delLoginDate();
    }
    goToLoginPage();
  }
}

export default class Api {
  static SetAlert(messageFun) {
    if (typeof messageFun === 'function') {
      localAlert = messageFun;
    }
  }

  async getAccessToken() {
    let accessToken = null;
    try {
      accessToken = await loadAccessToken();
      return accessToken;
    } catch (error) {
      console.error({ error, accessToken });
      await localAlert(error.message);
      await this.auth.logout();
      return null;
    }
  }

  constructor() {
    this.auth = new Auth();
    //El refresh token solo dura hasta la media noche.
    if (this.auth.isAuthenticated() && this.auth.getLoginDate() != new Date().getDate().toString()) {
      this.auth.logout();
    }
  }

  /** @param {string} resource */
  async postRequest(resource, body = undefined) {
    if (resource.startsWith('/')) {
      resource = `${Options.ApiRoot}${resource}`;
    }
    if (!this.auth.isAuthenticated()) {
      await localAlert('Se ha cerrado la session.');
      await this.auth.logout();
      return null;
    }
    let accessToken = await this.getAccessToken();
    return accessToken ? postRequest(resource, body, accessToken) : null;
  }

  async getRequest(resource) {
    if (resource.startsWith('/')) {
      resource = `${Options.ApiRoot}${resource}`;
    }
    if (!this.auth.isAuthenticated()) {
      await localAlert('Se ha cerrado la session.');
      await this.auth.logout();
      return null;
    }
    let accessToken = await this.getAccessToken();
    return accessToken ? getRequest(resource, accessToken) : null;
  }
}