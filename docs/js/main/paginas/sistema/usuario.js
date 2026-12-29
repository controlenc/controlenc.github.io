import Api from "../../../Api.js";
import MainNav from "../../../components/MainNav.js";
import { ConfirmDialog, InfoDialog } from "../../../Components.js";

class Model {
  static Roles = [
    "SysAdmin",
    "StdAdmin",
    "Academico",
    "Docente",
    "ReadOnly",
  ];

  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.prefix = '/sistema/usuario';
  }
  async getUser(loginId) {
    const params = new URLSearchParams();
    params.append('loginId', loginId);
    const response = await this.api.getRequest(`${this.prefix}/getUsuario.php?${params.toString()}`);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async setUser(body) {
    const response = await this.api.postRequest(`${this.prefix}/setUsuario.php`, body);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
  async delUser(loginId) {
    const body = {
      'usuarioId': loginId
    };
    const response = await this.api.postRequest(`${this.prefix}/delUsuario.php`, body);
    if (response?.error) {
      console.error(response?.error);
    }
    return response;
  }
}

class ViewModel {
  /** @param {Api} api */
  constructor(api) {
    this.api = api;
    this.model = new Model(api);

    this.info = new InfoDialog();
    this.info.register();
    Api.SetAlert(async (message) => this.info.open(message));

    this.confirm = new ConfirmDialog();
    this.confirm.register();

    const params = new URLSearchParams(window.location.search);
    const loginId = params.get('loginId') ?? null;
    this.id = loginId !== null ? parseInt(loginId) : null;
    this.name = ko.observable('');
    this.email = ko.observable('');
    this.password = ko.observable('');
    this.allRoles = Model.Roles;
    this.userRoles = ko.observableArray([]);

    this.title = this.id === null ? 'Creando Usuario' : `Editando Usuario`;
    this.canCreate = (this.id === null && this.api.auth.isGranted('CrearUsuarios'));
    this.canUpdate = (this.id !== null && this.api.auth.isGranted('EditarUsuarios'));
    this.canDelete = (this.id !== null && this.api.auth.isGranted('BorrarUsuarios') && this.id !== this.api.auth.loginId);
    this.mode = (this.canCreate || this.canUpdate) ? 'edit' : 'read';
    this.refresh();
  }
  goBack() {
    window.location = 'usuarios.html'
  }
  async refresh() {
    if (this.id !== null) {
      const response = await this.model.getUser(this.id);
      if (response?.data && response?.data.usuario) {
        this.name(response?.data.usuario.name);
        this.email(response?.data.usuario.email);
        this.password('');
        this.userRoles(response?.data.roles ?? []);
      } else {
        await this.info.open(response?.message ?? `No se recibio el usuario ${this.id}`);
        window.location = 'usuarios.html';
      }
    }
  }
  async save() {
    if ((this.id === null && !this.canCreate) || (this.id !== null && !this.canUpdate)) {
      await this.info.open('No tiene los permisos necesarios.');
      return;
    }

    const password = this.password();
    if ((this.id === null && password.length < 8) || (password.length && password.length < 8)) {
      await this.info.open('La contraseña tiene menos de 8 caracteres.');
      return;
    }

    const response = await this.model.setUser({
      'usuario': {
        'id': this.id,
        'name': this.name(),
        'email': this.email(),
        'password': password,
      },
      'roles': this.userRoles()
    });
    if (response?.message) {
      await this.info.open(response?.message);
    }
    if (response?.data && (response?.data.created || response?.data.updated)) {
      window.location = 'usuarios.html';
    }
  }

  async remove() {
    if (!this.canDelete) {
      await this.info.open('No tiene los permisos necesarios.');
      return;
    }
    if (!await this.confirm.open(`¿Esta seguro de eliminar '${this.name()}'?`)) {
      return;
    }
    const response = await this.model.delUser(this.id);
    if (response?.message) {
      await this.info.open(response?.message);
    }
    if (response?.data && response?.data.deleted) {
      window.location = 'usuarios.html';
    }
  }

  async cancel() {
    this.goBack();
  }
}

MainNav.register('main-nav');
ko.applyBindings(new ViewModel(new Api()));