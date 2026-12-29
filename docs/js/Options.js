//Dirección base de los archivos http locales
const HTTP_ROOT = '';

//Dirección base de la api
const API_ROOT = 'https://controlenc.cu.ma/api';

//Segundos
const TOKEN_LEEWAY = 60;

export default class Options {
  static get HttpRoot() {
    return HTTP_ROOT;
  }
  static get ApiRoot() {
    return API_ROOT;
  }
  static get TokenLeeway() {
    return TOKEN_LEEWAY;
  }
}